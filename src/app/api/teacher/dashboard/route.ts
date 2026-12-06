import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { getSubjectById, resolveLegacySubjectCode } from '@/lib/subjects'
import { allTerms, getTermsForClass } from '@/lib/terms'

export async function GET(request: NextRequest) {
  try {
    const session = await auth()

    if (!session || session.user.role !== 'TEACHER') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get teacher data and active year in parallel
    const [teacher, activeYear] = await Promise.all([
      prisma.teacher.findUnique({
        where: { email: session.user.email! },
      }),
      prisma.academicYear.findFirst({
        where: { isActive: true },
      }),
    ])

    if (!teacher) {
      return NextResponse.json({ error: 'Teacher not found' }, { status: 404 })
    }

    // A null section means the teacher teaches every active section of that
    // class. Resolve those assignments from ClassSection instead of assuming
    // which sections a class has.
    const assignedClasses = Array.from(new Set(teacher.classSubjectPairs.map(p => p.classAssigned)))
      .sort((a, b) => parseInt(a) - parseInt(b))
    const activeSections = assignedClasses.length
      ? await prisma.classSection.findMany({
          where: { class: { in: assignedClasses }, isActive: true },
          select: { class: true, name: true },
          orderBy: [{ name: 'asc' }],
        })
      : []

    const sectionsByClass = new Map<string, string[]>()
    for (const section of activeSections) {
      const sections = sectionsByClass.get(section.class) || []
      sections.push(section.name)
      sectionsByClass.set(section.class, sections)
    }

    const assignedClassSections = Array.from(
      new Map(
        teacher.classSubjectPairs.flatMap(pair => {
          if (pair.section) {
            return [[`${pair.classAssigned}::${pair.section}`, {
              class: pair.classAssigned,
              section: pair.section,
            }]] as const
          }

          const sections = sectionsByClass.get(pair.classAssigned) || []
          return (sections.length ? sections : [null]).map(section => [
            `${pair.classAssigned}::${section || ''}`,
            { class: pair.classAssigned, section },
          ] as const)
        })
      ).values()
    ).sort((a, b) =>
      parseInt(a.class) - parseInt(b.class) || (a.section || '').localeCompare(b.section || '')
    )
    
    // Convert subject IDs to subject details using the subjects utility
    const subjectDetails = teacher.classSubjectPairs.map(pair => {
      const subject = getSubjectById(pair.classAssigned, pair.subject)
      return subject ? {
        id: subject.id,
        name: subject.name,
        class: pair.classAssigned,
      } : null
    }).filter(Boolean)

    // Get unique subjects
    const uniqueSubjects = Array.from(
      new Map(subjectDetails.map(s => [s!.id, s])).values()
    )

    // Prisma's MongoDB connector cannot group by a nullable field reliably.
    // Fetch only the fields needed for the lightweight per-section count + analytics
    const assignedStudents = assignedClasses.length
      ? await prisma.student.findMany({
          where: {
            class: { in: assignedClasses },
            status: 'ACTIVE',
            ...(activeYear?.year ? { academicYear: activeYear.year } : {}),
          },
          select: {
            id: true,
            class: true,
            section: true,
            secondLanguageSubject: true,
            thirdLanguageSubject: true,
            sixthSubject: true,
          },
        })
      : []

    const studentCountMap = new Map<string, number>()
    const classStudentCountMap = new Map<string, number>()
    for (const student of assignedStudents) {
      const classSectionKey = `${student.class}::${student.section || ''}`
      studentCountMap.set(
        classSectionKey,
        (studentCountMap.get(classSectionKey) || 0) + 1
      )
      classStudentCountMap.set(
        student.class,
        (classStudentCountMap.get(student.class) || 0) + 1
      )
    }

    const studentCounts = assignedClassSections.map(({ class: classValue, section }) => ({
      class: classValue,
      section,
      count: section
        ? studentCountMap.get(`${classValue}::${section}`) ?? 0
        : classStudentCountMap.get(classValue) ?? 0,
    }))

    const totalStudents = studentCounts.reduce(
      (sum: number, item: { class: string; count: number }) => sum + item.count,
      0
    )

    // Get recent marks entries safely: fetch records and then join students manually to avoid null relation issues
    const recentRecordsWithMarks = await prisma.academicRecord.findMany({
      where: {
        terms: {
          some: {
            enteredBy: teacher.id,
          },
        },
      },
      select: {
        studentId: true,
        terms: true,
        updatedAt: true,
      },
      orderBy: {
        updatedAt: 'desc',
      },
      take: 20,
    })

    const studentIds = Array.from(
      new Set(
        recentRecordsWithMarks
          .map(record => record.studentId)
          .filter((id): id is string => Boolean(id))
      )
    )

    const students = await prisma.student.findMany({
      where: { id: { in: studentIds } },
      select: { id: true, name: true, regNo: true, class: true },
    })

    const studentMap = new Map(students.map(s => [s.id, s]))

    // Transform to match expected format and flatten
    const recentMarks = recentRecordsWithMarks
      .flatMap(record => {
        const student = studentMap.get(record.studentId)
        if (!student) return []

        return record.terms
          .filter(term => term.enteredBy === teacher.id)
          .flatMap(term =>
            term.subjects.map(subject => ({
              id: `${student.regNo}-${term.name}-${subject.subjectCode}`,
              marks: subject.marks,
              term: term.name,
              createdAt: term.enteredAt,
              student: {
                name: student.name,
                regNo: student.regNo,
                class: student.class,
              },
              subject: {
                name: subject.subjectCode,
              },
            }))
          )
      })
      .slice(0, 5)

    // Compute term-wise average percentage & grade distribution for teacher's assigned class+subject pairs
    const assignedStudentIds = assignedStudents.map((s) => s.id)
    const assignedStudentMap = new Map(assignedStudents.map((s) => [s.id, s]))

    const teacherPairKeys = new Set(
      teacher.classSubjectPairs.map(
        (p) => `${p.classAssigned}::${p.section || '*'}::${p.subject}`
      )
    )

    const yearRecords =
      activeYear?.year && assignedStudentIds.length > 0
        ? await prisma.academicRecord.findMany({
            where: {
              academicYear: activeYear.year,
              studentId: { in: assignedStudentIds },
            },
            select: {
              studentId: true,
              terms: true,
            },
          })
        : []

    const termTotals = new Map<string, { sumPct: number; count: number }>()
    const gradeBuckets = {
      excellent: 0, // >= 90%
      good: 0,      // 75-89%
      average: 0,   // 60-74%
      pass: 0,      // 45-59%
      support: 0,   // < 45%
    }
    let totalPctSum = 0
    let totalGradedEntries = 0

    for (const record of yearRecords) {
      const st = assignedStudentMap.get(record.studentId)
      if (!st) continue

      const termMaxMarksMap = new Map(
        getTermsForClass(st.class).map((t) => [t.name, t.maxMarks])
      )

      for (const term of record.terms) {
        const correctMaxMarks = termMaxMarksMap.get(term.name) || 100
        const dedupedTermSubjects = new Map<string, { marks: number; maxMarks: number }>()

        for (const subj of term.subjects) {
          const resolvedCode = resolveLegacySubjectCode(st.class, subj.subjectCode, {
            secondLanguageSubject: st.secondLanguageSubject,
            thirdLanguageSubject: st.thirdLanguageSubject,
            sixthSubject: st.sixthSubject,
          })

          const matchesPair =
            teacherPairKeys.has(`${st.class}::${st.section || '*'}::${resolvedCode}`) ||
            teacherPairKeys.has(`${st.class}::*::${resolvedCode}`) ||
            teacherPairKeys.has(`${st.class}::${st.section || '*'}::${subj.subjectCode}`) ||
            teacherPairKeys.has(`${st.class}::*::${subj.subjectCode}`)

          if (!matchesPair) continue

          const subjectDetail = getSubjectById(st.class, resolvedCode)
          if (!subjectDetail || subjectDetail.dataType === 'string' || correctMaxMarks <= 0) {
            continue
          }

          const existing = dedupedTermSubjects.get(resolvedCode)
          if (!existing || subj.subjectCode === resolvedCode) {
            dedupedTermSubjects.set(resolvedCode, {
              marks: subj.marks,
              maxMarks: correctMaxMarks,
            })
          }
        }

        for (const subj of dedupedTermSubjects.values()) {
          const pct = (subj.marks / subj.maxMarks) * 100
          const current = termTotals.get(term.name) || { sumPct: 0, count: 0 }
          current.sumPct += pct
          current.count += 1
          termTotals.set(term.name, current)

          totalPctSum += pct
          totalGradedEntries += 1

          if (pct >= 90) gradeBuckets.excellent += 1
          else if (pct >= 75) gradeBuckets.good += 1
          else if (pct >= 60) gradeBuckets.average += 1
          else if (pct >= 45) gradeBuckets.pass += 1
          else gradeBuckets.support += 1
        }
      }
    }

    const termAnalytics = allTerms
      .map((termName) => {
        const entry = termTotals.get(termName)
        return {
          term: termName,
          averagePercentage:
            entry && entry.count > 0 ? Math.round((entry.sumPct / entry.count) * 10) / 10 : 0,
          entriesCount: entry?.count || 0,
        }
      })
      .filter((t) => t.entriesCount > 0)

    const overallAverage =
      totalGradedEntries > 0 ? Math.round((totalPctSum / totalGradedEntries) * 10) / 10 : 0

    return NextResponse.json({
      teacher: {
        id: teacher.id,
        name: teacher.name,
        email: teacher.email,
        assignedClasses,
        assignedClassSections,
        subjects: uniqueSubjects,
        classSubjectPairs: teacher.classSubjectPairs,
      },
      stats: {
        totalStudents,
        totalClasses: assignedClassSections.length,
        totalSubjects: uniqueSubjects.length,
        studentCounts,
      },
      analytics: {
        termAnalytics,
        gradeBuckets,
        overallAverage,
        totalGradedEntries,
      },
      recentMarks,
      activeYear,
    })
  } catch (error) {
    console.error('Teacher dashboard error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch teacher dashboard data' },
      { status: 500 }
    )
  }
}
