import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth'

export async function PATCH(request: NextRequest) {
  try {
    const session = await auth()

    if (!session || (session.user.role !== 'ADMIN' && !session.user.isAdmin)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { studentIds, allMatching, filters, isResultBlocked } = await request.json()

    if (typeof isResultBlocked !== 'boolean') {
      return NextResponse.json(
        { error: 'isResultBlocked boolean is required' },
        { status: 400 }
      )
    }

    if (!allMatching && (!studentIds || !Array.isArray(studentIds) || studentIds.length === 0)) {
      return NextResponse.json(
        { error: 'Student IDs are required' },
        { status: 400 }
      )
    }

    const where: Prisma.StudentWhereInput = allMatching
      ? {}
      : { id: { in: studentIds } }

    if (allMatching) {
      const search = typeof filters?.search === 'string' ? filters.search.trim() : ''
      const classFilter = typeof filters?.classFilter === 'string' ? filters.classFilter : ''
      const sectionFilter = typeof filters?.sectionFilter === 'string' ? filters.sectionFilter : ''
      const statusFilter = typeof filters?.statusFilter === 'string' ? filters.statusFilter : ''
      const resultAccessFilter = typeof filters?.resultAccessFilter === 'string' ? filters.resultAccessFilter : ''

      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { regNo: { contains: search, mode: 'insensitive' } },
        ]
      }

      if (classFilter && classFilter !== 'all') {
        where.class = classFilter
      }

      if (sectionFilter && sectionFilter !== 'all') {
        where.section = sectionFilter
      }

      if (statusFilter === 'ACTIVE' || statusFilter === 'INACTIVE') {
        where.status = statusFilter
      }

      if (resultAccessFilter === 'blocked') {
        where.isResultBlocked = true
      } else if (resultAccessFilter === 'accessible') {
        where.AND = [
          {
            OR: [
              { isResultBlocked: false },
              { isResultBlocked: { isSet: false } },
            ],
          },
        ]
      }
    }

    const result = await prisma.student.updateMany({
      where,
      data: {
        isResultBlocked,
        updatedAt: new Date().toISOString(),
      },
    })

    return NextResponse.json({
      success: true,
      count: result.count,
    })
  } catch (error) {
    console.error('Error updating bulk result access:', error)
    return NextResponse.json(
      { error: 'Failed to update student result access' },
      { status: 500 }
    )
  }
}
