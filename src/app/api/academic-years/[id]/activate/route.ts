import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { promoteStudentsForAcademicYear } from "@/lib/academic-year-promotion";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// PUT activate academic year
export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth()
    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const { id } = await params;

    const [yearToActivate, currentActiveYear] = await Promise.all([
      prisma.academicYear.findUnique({
        where: { id },
      }),
      prisma.academicYear.findFirst({
        where: { isActive: true },
      }),
    ]);

    if (!yearToActivate) {
      return NextResponse.json(
        { error: "Academic year not found" },
        { status: 404 }
      );
    }

    // Deactivate all other years
    await prisma.academicYear.updateMany({
      where: { isActive: true },
      data: { isActive: false },
    });

    // Activate this year
    const academicYear = await prisma.academicYear.update({
      where: { id },
      data: { isActive: true },
    });

    // Only promote students if the new active year is greater than the previous active year
    const shouldPromote =
      !currentActiveYear ||
      parseInt(yearToActivate.year) > parseInt(currentActiveYear.year);

    if (shouldPromote) {
      await promoteStudentsForAcademicYear(yearToActivate.year);
    }

    return NextResponse.json(academicYear);
  } catch (error) {
    console.error("Error activating academic year:", error);
    return NextResponse.json(
      { error: "Failed to activate academic year" },
      { status: 500 }
    );
  }
}
