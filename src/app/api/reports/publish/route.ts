import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function POST(request: NextRequest) {
  try {
    const session = await auth()

    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { class: className, term, academicYear } = body
    const section = null

    if (!className || !term || !academicYear) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Check if already published
    const existing = await prisma.reportPublish.findFirst({
      where: {
        class: className,
        OR: [
          { section },
          { section: { isSet: false } },
        ],
        term,
        academicYear,
      },
    })

    if (existing && existing.isPublished) {
      return NextResponse.json(
        { error: 'Reports already published for this class and term' },
        { status: 400 }
      )
    }

    // Create or update publish record
    const publishRecord = existing
      ? await prisma.reportPublish.update({
          where: { id: existing.id },
          data: {
            isPublished: true,
            publishedAt: new Date(),
            publishedById: session.user.id,
          },
        })
      : await prisma.reportPublish.create({
          data: {
            class: className,
            section,
            term,
            academicYear,
            isPublished: true,
            publishedAt: new Date(),
            publishedById: session.user.id,
          },
        })
    

    // Auto-promote all non-detained (PENDING) students when Final Term is published
    let autoPromotedCount = 0
    if (term === 'Final Term') {
      const promoteResult = await prisma.student.updateMany({
        where: {
          class: className,
          academicYear,
          status: 'ACTIVE',
          promotionStatus: 'PENDING',
        },
        data: {
          promotionStatus: 'PROMOTED',
        },
      })
      autoPromotedCount = promoteResult.count
    }

    return NextResponse.json({
      success: true,
      message:
        term === 'Final Term' && autoPromotedCount > 0
          ? `Reports published successfully (${autoPromotedCount} student(s) automatically promoted)`
          : 'Reports published successfully',
      data: publishRecord,
      autoPromotedCount,
    })
  } catch (error) {
    console.error('Publish reports error:', error)
    return NextResponse.json(
      { error: 'Failed to publish reports' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth()

    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const className = searchParams.get('class')
    const section = null
    const term = searchParams.get('term')
    const academicYear = searchParams.get('academicYear')

    if (!className || !term || !academicYear) {
      return NextResponse.json(
        { error: 'Missing required parameters' },
        { status: 400 }
      )
    }

    // Unpublish by setting isPublished to false
    await prisma.reportPublish.updateMany({
      where: {
        class: className,
        OR: [
          { section },
          { section: { isSet: false } },
        ],
        term,
        academicYear,
      },
      data: {
        isPublished: false,
        publishedAt: null,
        publishedById: null,
      },
    })

    // Revert auto-promoted students back to PENDING when Final Term is unpublished (keep DETAINED)
    if (term === 'Final Term') {
      await prisma.student.updateMany({
        where: {
          class: className,
          academicYear,
          status: 'ACTIVE',
          promotionStatus: 'PROMOTED',
        },
        data: {
          promotionStatus: 'PENDING',
        },
      })
    }

    return NextResponse.json({
      success: true,
      message: 'Reports unpublished successfully',
    })
  } catch (error) {
    console.error('Unpublish reports error:', error)
    return NextResponse.json(
      { error: 'Failed to unpublish reports' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth()

    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const academicYear = searchParams.get('academicYear')

    const where: { academicYear?: string } = {}
    if (academicYear) {
      where.academicYear = academicYear
    }

    const publishedReports = await prisma.reportPublish.findMany({
      where,
      include: {
        publishedBy: {
          select: {
            name: true,
          },
        },
      },
      orderBy: [
        { academicYear: 'desc' },
        { class: 'asc' },
        { section: 'asc' },
      ],
    })

    return NextResponse.json(
      publishedReports.map((record) => ({
        ...record,
        publishedBy: record.publishedBy?.name || null,
      }))
    )
  } catch (error) {
    console.error('Get published reports error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch published reports' },
      { status: 500 }
    )
  }
}
