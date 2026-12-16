import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { buildMarksSheetResponse } from '@/lib/marks-sheet'

export async function GET(request: NextRequest) {
  try {
    const session = await auth()

    if (!session || session.user.role !== 'TEACHER') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const academicYearParam = searchParams.get('academicYear')

    const [classTeacherAssignment, activeYear] = await Promise.all([
      prisma.classTeacher.findFirst({
        where: {
          teacherId: session.user.id,
        },
      }),
      prisma.academicYear.findFirst({
        where: { isActive: true },
      }),
    ])

    if (!classTeacherAssignment) {
      return NextResponse.json({ error: 'You are not assigned as a class teacher' }, { status: 403 })
    }

    const academicYear = academicYearParam || activeYear?.year

    if (!academicYear) {
      return NextResponse.json({ error: 'Academic year is required' }, { status: 400 })
    }

    const classValue = classTeacherAssignment.class
    const sectionValue = classTeacherAssignment.section

    return await buildMarksSheetResponse(classValue, sectionValue, academicYear)
  } catch (error) {
    console.error('Export marks sheet error:', error)
    return NextResponse.json(
      { error: 'Failed to export marks sheet' },
      { status: 500 }
    )
  }
}
