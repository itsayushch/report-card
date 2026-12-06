import { prisma } from '@/lib/prisma'

/**
 * Advance all active, non-detained students from older academic years to the next class
 * for `targetYear`, while keeping detained students in their current class.
 * Students already in `targetYear` (or a newer year) are skipped to prevent double promotion.
 */
export async function promoteStudentsForAcademicYear(targetYear: string) {
  const targetYearNum = parseInt(targetYear)

  const activeStudents = await prisma.student.findMany({
    where: {
      status: 'ACTIVE',
      academicYear: { not: targetYear },
    },
    select: {
      id: true,
      class: true,
      academicYear: true,
      promotionStatus: true,
    },
  })

  // Only roll over students from strictly older academic years
  const eligibleStudents = activeStudents.filter((student) => {
    const studentYearNum = parseInt(student.academicYear)
    if (!isNaN(targetYearNum) && !isNaN(studentYearNum)) {
      return studentYearNum < targetYearNum
    }
    return student.academicYear !== targetYear
  })

  if (eligibleStudents.length === 0) {
    return { totalUpdated: 0, promotedCount: 0, detainedCount: 0 }
  }

  const promotedByClass = new Map<string, string[]>()
  const detainedIds: string[] = []

  for (const student of eligibleStudents) {
    if (student.promotionStatus === 'DETAINED') {
      detainedIds.push(student.id)
    } else {
      const list = promotedByClass.get(student.class) || []
      list.push(student.id)
      promotedByClass.set(student.class, list)
    }
  }

  const queries = []
  let graduatedCount = 0

  for (const [currentClass, studentIds] of promotedByClass.entries()) {
    const classNum = parseInt(currentClass)

    if (!isNaN(classNum) && classNum >= 12) {
      graduatedCount += studentIds.length
      queries.push(
        prisma.student.updateMany({
          where: { id: { in: studentIds } },
          data: {
            status: 'INACTIVE',
            promotionStatus: 'PROMOTED',
          },
        })
      )
      continue
    }

    const nextClass = isNaN(classNum)
      ? currentClass
      : (classNum + 1).toString()

    queries.push(
      prisma.student.updateMany({
        where: { id: { in: studentIds } },
        data: {
          class: nextClass,
          academicYear: targetYear,
          promotionStatus: 'PENDING',
        },
      })
    )
  }

  if (detainedIds.length > 0) {
    queries.push(
      prisma.student.updateMany({
        where: { id: { in: detainedIds } },
        data: {
          academicYear: targetYear,
          promotionStatus: 'PENDING',
        },
      })
    )
  }

  const results = await prisma.$transaction(queries)
  const totalUpdated = results.reduce((sum, r) => sum + r.count, 0)
  const promotedCount = eligibleStudents.length - detainedIds.length - graduatedCount

  console.log(
    `Updated ${totalUpdated} students (${promotedCount} promoted to next class, ${graduatedCount} graduated/inactive, ${detainedIds.length} detained) for academic year ${targetYear}`
  )

  return {
    totalUpdated,
    promotedCount,
    graduatedCount,
    detainedCount: detainedIds.length,
  }
}
