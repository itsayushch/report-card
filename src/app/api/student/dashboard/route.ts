import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { getStudentYearRecords } from '@/lib/academic-records'
import { calculateGrade } from '@/lib/calculations'
import { getSubjectById, resolveLegacySubjectCode } from '@/lib/subjects'
import { allTerms, getTermsForClass } from '@/lib/terms'

export async function GET(request: NextRequest) {
  try {
    const session = await auth()

    if (!session || session.user.role !== 'STUDENT') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get student data and active academic year in parallel
    const [student, activeYear] = await Promise.all([
      prisma.student.findUnique({
        where: { regNo: session.user.email! }, // session.user.email contains regNo for students
      }),
      prisma.academicYear.findFirst({
        where: { isActive: true },
      }),
    ])

    if (!student) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 })
    }

    if (!activeYear) {
      return NextResponse.json({
        student: {
          ...student,
          promotionStatus: 'PENDING',
        },
        activeYear: null,
        latestTermSummary: null,
        isFinalTermPublished: false,
      })
    }

    // Fetch all published reports for this student's class & active year
    const [publishedReports, yearRecord] = await Promise.all([
      prisma.reportPublish.findMany({
        where: {
          class: student.class,
          OR: [
            { section: student.section || null },
            { section: null },
            { section: { isSet: false } },
          ],
          academicYear: activeYear.year,
          isPublished: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      !student.isResultBlocked
        ? getStudentYearRecords(student.id, activeYear.year)
        : Promise.resolve(null),
    ])

    const publishedTermNames = new Set(publishedReports.map((r) => r.term))
    const isFinalTermPublished = publishedTermNames.has('Final Term')
    const termConfigs = getTermsForClass(student.class)
    const termMaxMarksMap = new Map(termConfigs.map((t) => [t.name, t.maxMarks]))
    const choices = {
      secondLanguageSubject: student.secondLanguageSubject,
      thirdLanguageSubject: student.thirdLanguageSubject,
      sixthSubject: student.sixthSubject,
    }

    const deduplicatedSubjectsByTerm = new Map<
      string,
      Array<{ code: string; name: string; marks: number; maxMarks: number }>
    >()

    const termStatuses = allTerms.map((termName) => {
      const isTermPublished = publishedTermNames.has(termName)

      if (!isTermPublished || student.isResultBlocked || !yearRecord) {
        return {
          term: termName,
          isPublished: isTermPublished,
          hasMarks: false,
          totalObtained: 0,
          totalMax: 0,
          percentage: 0,
          grade: '-',
        }
      }

      const termRecord = yearRecord.terms.find((t) => t.name === termName)
      if (!termRecord || termRecord.subjects.length === 0) {
        return {
          term: termName,
          isPublished: true,
          hasMarks: false,
          totalObtained: 0,
          totalMax: 0,
          percentage: 0,
          grade: '-',
        }
      }

      const correctMaxMarks = termMaxMarksMap.get(termName) || 100
      const subjectMap = new Map<
        string,
        { code: string; name: string; marks: number; maxMarks: number }
      >()

      termRecord.subjects.forEach((subject) => {
        const resolvedCode = resolveLegacySubjectCode(student.class, subject.subjectCode, choices)
        const subjectDetail = getSubjectById(student.class, resolvedCode)
        if (!subjectDetail || subjectDetail.dataType === 'string') return

        const current = subjectMap.get(resolvedCode)
        const prefersCurrent = subject.subjectCode === resolvedCode
        if (!current || prefersCurrent) {
          subjectMap.set(resolvedCode, {
            code: resolvedCode,
            name: subjectDetail.name,
            marks: subject.marks,
            maxMarks: correctMaxMarks,
          })
        }
      })

      const dedupedSubjects = Array.from(subjectMap.values())
      deduplicatedSubjectsByTerm.set(termName, dedupedSubjects)

      const totalObtained = dedupedSubjects.reduce((sum, s) => sum + s.marks, 0)
      const totalMax = dedupedSubjects.reduce((sum, s) => sum + s.maxMarks, 0)
      const percentage = totalMax > 0 ? (totalObtained / totalMax) * 100 : 0
      const grade = totalMax > 0 ? calculateGrade(percentage) : '-'

      return {
        term: termName,
        isPublished: true,
        hasMarks: totalMax > 0,
        totalObtained,
        totalMax,
        percentage,
        grade,
      }
    })

    const latestPublishedWithMarks = [...termStatuses]
      .reverse()
      .find((t) => t.isPublished && t.hasMarks)

    const subjectBreakdown: Array<{
      code: string
      name: string
      marks: number
      maxMarks: number
      percentage: number
      grade: string
    }> = []

    if (latestPublishedWithMarks && !student.isResultBlocked) {
      const latestSubjects = deduplicatedSubjectsByTerm.get(latestPublishedWithMarks.term) || []
      for (const subject of latestSubjects) {
        if (subject.maxMarks > 0) {
          const pct = (subject.marks / subject.maxMarks) * 100
          subjectBreakdown.push({
            code: subject.code,
            name: subject.name,
            marks: subject.marks,
            maxMarks: subject.maxMarks,
            percentage: Math.round(pct * 10) / 10,
            grade: calculateGrade(pct),
          })
        }
      }
      subjectBreakdown.sort((a, b) => b.percentage - a.percentage)
    }

    const latestTermSummary = latestPublishedWithMarks
      ? {
          term: latestPublishedWithMarks.term,
          totalSubjects:
            yearRecord?.terms.find((t) => t.name === latestPublishedWithMarks.term)?.subjects
              .length || 0,
          totalObtained: latestPublishedWithMarks.totalObtained,
          totalMax: latestPublishedWithMarks.totalMax,
          percentage: latestPublishedWithMarks.percentage,
          grade: latestPublishedWithMarks.grade,
          result: latestPublishedWithMarks.percentage >= 33 ? 'PASS' : 'FAIL',
        }
      : null

    const visibleStudent = {
      ...student,
      promotionStatus:
        isFinalTermPublished && !student.isResultBlocked
          ? student.promotionStatus
          : 'PENDING',
    }

    return NextResponse.json({
      student: visibleStudent,
      activeYear,
      latestTermSummary,
      termStatuses,
      subjectBreakdown,
      isPublished: publishedReports.length > 0,
      isFinalTermPublished,
      isResultBlocked: Boolean(student.isResultBlocked),
    })
  } catch (error) {
    console.error('Student dashboard error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch student dashboard data' },
      { status: 500 }
    )
  }
}
