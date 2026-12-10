import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { calculatePercentage } from '@/lib/calculations'
import { getSubjectsForClass, getSubjectById, resolveLegacySubjectCode } from '@/lib/subjects'
import { getTermsForClass } from '@/lib/terms'

// GET - Fetch eligible students for promotion (for the class teacher's assigned class)
export async function GET(request: NextRequest) {
  try {
    const session = await auth()

    if (!session || session.user.role !== 'TEACHER') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const academicYear = searchParams.get('academicYear')

    if (!academicYear) {
      return NextResponse.json(
        { error: 'Academic year is required' },
        { status: 400 }
      )
    }

    // Check if this teacher is a class teacher
    const classTeacherAssignment = await prisma.classTeacher.findFirst({
      where: {
        teacherId: session.user.id,
      },
    })

    if (!classTeacherAssignment) {
      return NextResponse.json(
        { error: 'You are not assigned as a class teacher' },
        { status: 403 }
      )
    }

    // Check if Final Term results are already published for this class & year
    const finalTermPublish = await prisma.reportPublish.findFirst({
      where: {
        class: classTeacherAssignment.class,
        OR: [{ section: null }, { section: { isSet: false } }],
        term: 'Final Term',
        academicYear,
        isPublished: true,
      },
    })

    // Fetch students from the assigned class
    const students = await prisma.student.findMany({
      where: {
        class: classTeacherAssignment.class,
        ...(classTeacherAssignment.section ? { section: classTeacherAssignment.section } : {}),
        academicYear,
        status: 'ACTIVE',
      },
      include: {
        academicRecords: {
          where: {
            academicYear,
          },
        },
      },
      orderBy: {
        name: 'asc',
      },
    })

    // Calculate marks and determine eligibility based on average of all 4 terms
    const studentsWithMarks = students.map((student) => {
      let totalAveragePercentage = 0
      let numericSubjectCount = 0
      let hasMarks = false

      // Get the academic record bucket for this year
      const yearRecord = student.academicRecords[0] // Should only be one per year
      const termMaxMarksMap = new Map(
        getTermsForClass(student.class).map((t) => [t.name, t.maxMarks])
      )
      const choices = {
        secondLanguageSubject: student.secondLanguageSubject,
        thirdLanguageSubject: student.thirdLanguageSubject,
        sixthSubject: student.sixthSubject,
      }

      if (yearRecord) {
        // Get all unique subjects across all terms AND from class definition
        const allSubjects = new Set<string>()
        const allTerms = ['1st Unit Test', 'Mid Term', '2nd Unit Test', 'Final Term']
        
        // Add subjects from terms that have marks
        allTerms.forEach(termName => {
          const term = yearRecord.terms.find((t) => t.name === termName)
          if (term) {
            term.subjects.forEach((subject) => {
              const resolvedCode = resolveLegacySubjectCode(student.class, subject.subjectCode, {
                secondLanguageSubject: student.secondLanguageSubject,
                thirdLanguageSubject: student.thirdLanguageSubject,
                sixthSubject: student.sixthSubject,
              })
              allSubjects.add(resolvedCode)
            })
          }
        })

        // Also add all subjects from class definition (to show subjects with no marks)
        const classSubjects = getSubjectsForClass(student.class)
        classSubjects.forEach((subject) => {
          allSubjects.add(subject.id)
        })

        // For each subject, calculate average percentage across all terms
        allSubjects.forEach(subjectCode => {
          let subjectTotalObtained = 0
          let subjectTotalMax = 0
          let isAlphabetical = false
          let hasSubjectMarks = false

          // Check if this subject is alphabetical from definition
          const subjectDetail = getSubjectById(student.class, subjectCode)
          if (subjectDetail?.dataType === 'string') {
            isAlphabetical = true
          }

          if (!isAlphabetical) {
            allTerms.forEach(termName => {
              const term = yearRecord.terms.find((t) => t.name === termName)
              if (term) {
                const matchingSubjects = term.subjects.filter((s) => {
                  const resolvedCode = resolveLegacySubjectCode(student.class, s.subjectCode, choices)
                  return resolvedCode === subjectCode
                })
                const subject =
                  matchingSubjects.find((s) => s.subjectCode === subjectCode) ||
                  matchingSubjects[0]
                if (subject) {
                  const correctMaxMarks = termMaxMarksMap.get(termName) || subject.maxMarks || 100
                  subjectTotalObtained += subject.marks
                  subjectTotalMax += correctMaxMarks
                  hasMarks = true
                  hasSubjectMarks = true
                }
              }
            })

            // Calculate average percentage for this subject
            if (subjectTotalMax > 0) {
              const subjectAveragePercentage = (subjectTotalObtained / subjectTotalMax) * 100
              totalAveragePercentage += subjectAveragePercentage
              numericSubjectCount++
            }
          }
        })
      }

      // Total marks out of (numericSubjectCount * 100)
      const totalObtained = Math.round(totalAveragePercentage)
      const totalMax = numericSubjectCount * 100
      const percentage = totalMax > 0 ? calculatePercentage(totalObtained, totalMax) : 0
      const result = hasMarks ? (percentage >= 40 ? 'PASS' : 'FAIL') : 'NO_MARKS'

      const effectivePromotionStatus =
        !finalTermPublish && student.promotionStatus === 'PROMOTED'
          ? 'PENDING'
          : student.promotionStatus

      return {
        id: student.id,
        name: student.name,
        regNo: student.regNo,
        class: student.class,
        section: student.section,
        promotionStatus: effectivePromotionStatus,
        hasMarks,
        totalObtained,
        totalMax,
        percentage,
        result,
      }
    })

    return NextResponse.json({
      students: studentsWithMarks,
      isFinalTermPublished: Boolean(finalTermPublish),
    })
  } catch (error) {
    console.error('Error fetching eligible students:', error)
    return NextResponse.json(
      { error: 'Failed to fetch eligible students' },
      { status: 500 }
    )
  }
}
