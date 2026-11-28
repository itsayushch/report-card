import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth'

interface RouteParams {
  params: Promise<{ id: string }>
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth()

    if (!session || (session.user.role !== 'ADMIN' && !session.user.isAdmin)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { isResultBlocked } = body

    if (typeof isResultBlocked !== 'boolean') {
      return NextResponse.json(
        { error: 'isResultBlocked boolean is required' },
        { status: 400 }
      )
    }

    const existingStudent = await prisma.student.findUnique({
      where: { id },
      select: { id: true },
    })

    if (!existingStudent) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 })
    }

    const student = await prisma.student.update({
      where: { id },
      data: {
        isResultBlocked,
        updatedAt: new Date().toISOString(),
      },
      select: {
        id: true,
        name: true,
        regNo: true,
        isResultBlocked: true,
      },
    })

    return NextResponse.json({
      success: true,
      student,
    })
  } catch (error) {
    console.error('Error updating student result access:', error)
    return NextResponse.json(
      { error: 'Failed to update student result access' },
      { status: 500 }
    )
  }
}
