import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { normalizeSection } from '@/lib/class-utils'
import { subjectsByClass } from '@/lib/subjects'
import { buildMarksSheetResponse } from '@/lib/marks-sheet'

// GET - Admin download of the class marks sheet for any class/section
export async function GET(request: NextRequest) {
  try {
    const session = await auth()

    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const classValue = searchParams.get('class')
    const sectionParam = searchParams.get('section')
    const section = sectionParam && sectionParam !== 'all' ? normalizeSection(sectionParam) : null

    if (!classValue || !subjectsByClass[classValue]) {
      return NextResponse.json({ error: 'A valid class is required' }, { status: 400 })
    }

    const academicYear =
      searchParams.get('academicYear') ||
      (await prisma.academicYear.findFirst({ where: { isActive: true } }))?.year

    if (!academicYear) {
      return NextResponse.json({ error: 'Academic year is required' }, { status: 400 })
    }

    return await buildMarksSheetResponse(classValue, section, academicYear)
  } catch (error) {
    console.error('Admin export marks sheet error:', error)
    return NextResponse.json(
      { error: 'Failed to export marks sheet' },
      { status: 500 }
    )
  }
}
