import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { studentSchema } from '@/lib/validations'
import { normalizeSection } from '@/lib/class-utils'
// import { logAdminAction, AdminActions } from '@/lib/admin-log'
import { auth } from '@/lib/auth'
import { ZodError } from 'zod'

interface RouteParams {
  params: Promise<{ id: string }>
}

// GET single student
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth()
    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    
    const student = await prisma.student.findUnique({
      where: { id },
      omit: { password: true },
    })

    if (!student) {
      return NextResponse.json(
        { error: 'Student not found' },
        { status: 404 }
      )
    }

    return NextResponse.json(student)
  } catch (error) {
    console.error('Error fetching student:', error)
    return NextResponse.json(
      { error: 'Failed to fetch student' },
      { status: 500 }
    )
  }
}

// PUT update student
export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth()
    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const validatedData = studentSchema.parse(body)
    const section = normalizeSection(validatedData.section)

    if (section) {
      const existingSection = await prisma.classSection.findFirst({
        where: { class: validatedData.class, name: section, isActive: true },
      })

      if (!existingSection) {
        return NextResponse.json(
          { error: 'Selected section was not found for this class' },
          { status: 400 }
        )
      }
    }

    const student = await prisma.student.update({
      where: { id },
      data: {
        ...validatedData,
        section,
      },
      omit: { password: true },
    })

    await prisma.academicRecord.updateMany({
      where: {
        studentId: id,
        academicYear: student.academicYear,
      },
      data: {
        class: student.class,
        section: student.section || null,
      },
    })

    return NextResponse.json(student)
  } catch (error) {
    console.error('Error updating student:', error)
    
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: 'Validation failed', details: error.issues },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Failed to update student' },
      { status: 500 }
    )
  }
}

// DELETE student (soft delete - mark as inactive)
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    
    const session = await auth()
    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    // Get student info before marking inactive
    const studentBefore = await prisma.student.findUnique({
      where: { id },
      select: { name: true, regNo: true, class: true }
    })

    if (!studentBefore) {
      return NextResponse.json(
        { error: 'Student not found' },
        { status: 404 }
      )
    }

    // Mark student as inactive instead of deleting
    const student = await prisma.student.update({
      where: { id },
      data: { status: 'INACTIVE' },
      omit: { password: true },
    })

    // Log the action if admin is logged in
    // if (session?.user?.id) {
    //   await logAdminAction({
    //     adminId: session.user.id,
    //     action: AdminActions.DELETE_STUDENT,
    //     entityType: 'Student',
    //     entityId: id,
    //     description: `Marked student as inactive: ${studentBefore.name} (Reg. Number: ${studentBefore.regNo}, Class: ${studentBefore.class})`,
    //     metadata: {
    //       studentName: studentBefore.name,
    //       regNo: studentBefore.regNo,
    //       class: studentBefore.class,
    //       action: 'marked_inactive'
    //     }
    //   })
    // }

    return NextResponse.json(student)
  } catch (error) {
    console.error('Error deleting student:', error)
    return NextResponse.json(
      { error: 'Failed to delete student' },
      { status: 500 }
    )
  }
}
