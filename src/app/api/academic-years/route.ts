import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { academicYearSchema } from '@/lib/validations'
import { allTerms } from '@/lib/terms'
import { promoteStudentsForAcademicYear } from '@/lib/academic-year-promotion'

// GET all academic years
export async function GET() {
  try {
    const academicYears = await prisma.academicYear.findMany({
      orderBy: { startDate: 'desc' },
    })

    // Add terms to each academic year
    const academicYearsWithTerms = academicYears.map(year => ({
      ...year,
      terms: allTerms.map(term => ({ name: term }))
    }))

    return NextResponse.json(
      { academicYears: academicYearsWithTerms },
      { headers: { 'Cache-Control': 'private, max-age=60, stale-while-revalidate=300' } }
    )
  } catch (error) {
    console.error('Error fetching academic years:', error)
    return NextResponse.json(
      { error: 'Failed to fetch academic years' },
      { status: 500 }
    )
  }
}

// POST create new academic year
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const body = await request.json()
    const validatedData = academicYearSchema.parse(body)

    // Convert string dates to Date objects if needed
    const data = {
      ...validatedData,
      startDate: new Date(validatedData.startDate),
      endDate: new Date(validatedData.endDate),
    }

    // Check if year already exists
    const existingYear = await prisma.academicYear.findUnique({
      where: { year: data.year },
    })

    if (existingYear) {
      return NextResponse.json(
        { error: 'Academic year already exists' },
        { status: 400 }
      )
    }

    // If this is set as active, deactivate others
    if (data.isActive) {
      await prisma.academicYear.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      })
    }

    // Create academic year
    const academicYear = await prisma.academicYear.create({
      data,
    })

    // Only promote students if this new year is set as active AND is newer than previous years
    if (data.isActive) {
      // Get the previous active academic year (or most recent year)
      const previousYears = await prisma.academicYear.findMany({
        where: {
          year: { not: data.year },
        },
        orderBy: { year: 'desc' },
        take: 1,
      })

      const previousYear = previousYears[0]
      const shouldPromote = !previousYear || parseInt(data.year) > parseInt(previousYear.year)

      if (shouldPromote) {
        await promoteStudentsForAcademicYear(data.year)
      }
    }

    return NextResponse.json(academicYear, { status: 201 })
  } catch (error: any) {
    console.error('Error creating academic year:', error)
    
    if (error.name === 'ZodError') {
      return NextResponse.json(
        { error: 'Validation failed', details: error.errors },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Failed to create academic year' },
      { status: 500 }
    )
  }
}
