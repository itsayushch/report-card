import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Users,
  GraduationCap,
  Calendar,
  ArrowRight,
  TrendingUp,
  UserCheck,
  Layers,
  CheckCircle2,
  Lock,
  AlertTriangle,
  FileCheck2,
} from 'lucide-react'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { allTerms } from '@/lib/terms'

async function getDashboardData() {
  try {
    const activeYearRecord = await prisma.academicYear.findFirst({
      where: { isActive: true },
      select: { year: true },
    })
    const activeYear = activeYearRecord?.year || null

    const [
      totalStudents,
      totalTeachers,
      totalClassTeachers,
      activeSections,
      blockedCount,
      detainedCount,
      activeClassesRaw,
      publishedReports,
    ] = await Promise.all([
      prisma.student.count({ where: { status: 'ACTIVE' } }),
      prisma.teacher.count(),
      prisma.classTeacher.count(),
      prisma.classSection.count({ where: { isActive: true } }),
      prisma.student.count({ where: { status: 'ACTIVE', isResultBlocked: true } }),
      prisma.student.count({ where: { status: 'ACTIVE', promotionStatus: 'DETAINED' } }),
      prisma.student.groupBy({
        by: ['class'],
        where: { status: 'ACTIVE' },
      }),
      activeYear
        ? prisma.reportPublish.findMany({
            where: { academicYear: activeYear, isPublished: true },
            select: { class: true, term: true },
          })
        : Promise.resolve([]),
    ])

    const totalActiveClasses = activeClassesRaw.length

    const termProgress = allTerms.map((term) => {
      const publishedClasses = new Set(
        publishedReports.filter((r) => r.term === term).map((r) => r.class)
      ).size
      return {
        term,
        publishedClasses,
        totalClasses: totalActiveClasses,
      }
    })

    return {
      totalStudents,
      totalTeachers,
      totalClassTeachers,
      activeSections,
      blockedCount,
      detainedCount,
      activeAcademicYear: activeYear || 'Not set',
      termProgress,
    }
  } catch (error) {
    console.error('Error fetching dashboard stats:', error)
    return {
      totalStudents: 0,
      totalTeachers: 0,
      totalClassTeachers: 0,
      activeSections: 0,
      blockedCount: 0,
      detainedCount: 0,
      activeAcademicYear: 'Not set',
      termProgress: allTerms.map((term) => ({
        term,
        publishedClasses: 0,
        totalClasses: 0,
      })),
    }
  }
}

export default async function AdminDashboard() {
  const data = await getDashboardData()

  const statCards = [
    {
      title: 'Active Students',
      value: data.totalStudents,
      icon: Users,
      accent: 'text-indigo-600 bg-indigo-50',
      href: '/admin/students',
      sub: data.blockedCount > 0 ? `${data.blockedCount} result blocked` : 'All results accessible',
    },
    {
      title: 'Teachers',
      value: data.totalTeachers,
      icon: GraduationCap,
      accent: 'text-emerald-600 bg-emerald-50',
      href: '/admin/teachers',
      sub: `${data.totalClassTeachers} class teachers`,
    },
    {
      title: 'Active Sections',
      value: data.activeSections,
      icon: Layers,
      accent: 'text-sky-600 bg-sky-50',
      href: '/admin/sections',
      sub: 'Configured sections',
    },
    {
      title: 'Academic Year',
      value: data.activeAcademicYear,
      icon: Calendar,
      accent: 'text-amber-600 bg-amber-50',
      href: '/admin/academic-years',
      sub: 'Active session',
    },
  ]

  const quickActions = [
    {
      title: 'Students',
      href: '/admin/students',
      icon: Users,
      accent: 'text-indigo-600 bg-indigo-50',
      description: 'Enrollments & result access',
    },
    {
      title: 'Teachers',
      href: '/admin/teachers',
      icon: GraduationCap,
      accent: 'text-emerald-600 bg-emerald-50',
      description: 'Staff & subject assignments',
    },
    {
      title: 'Class Teachers',
      href: '/admin/class-teachers',
      icon: UserCheck,
      accent: 'text-violet-600 bg-violet-50',
      description: 'Assignments & signatures',
    },
    {
      title: 'Publish Reports',
      href: '/admin/reports',
      icon: TrendingUp,
      accent: 'text-amber-600 bg-amber-50',
      description: 'Release term report cards',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Clean Light Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
              Overview
            </h1>
            <Badge
              variant="secondary"
              className="bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium"
            >
              <Calendar className="h-3 w-3 mr-1" />
              {data.activeAcademicYear}
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            St. Helen&apos;s School academic overview and report publishing status
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/admin/academic-years"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <Calendar className="h-4 w-4 text-slate-500" />
            Academic Years
          </Link>
          <Link
            href="/admin/reports"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 transition-colors"
          >
            <TrendingUp className="h-4 w-4" />
            Publish Reports
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon
          return (
            <Link key={card.title} href={card.href} className="group">
              <Card className="h-full py-0 border-slate-200/90 bg-white shadow-xs transition-all hover:border-indigo-200 hover:shadow-sm">
                <CardContent className="p-3.5 sm:p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500">{card.title}</span>
                    <div className={`p-1.5 rounded-lg ${card.accent}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="text-2xl font-bold tracking-tight text-slate-900 mt-1 tabular-nums">
                    {card.value}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{card.sub}</p>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>

      {/* Term Publishing + Attention + Quick Actions */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Term Publishing Progress */}
        <Card className="lg:col-span-2 border-slate-200/90 bg-white shadow-xs">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-indigo-600" />
                Report Publishing Status
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Published classes per term for {data.activeAcademicYear}
              </CardDescription>
            </div>
            <Link
              href="/admin/reports"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              Manage
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {data.termProgress.map((item) => {
                const pct =
                  item.totalClasses > 0
                    ? Math.round((item.publishedClasses / item.totalClasses) * 100)
                    : 0
                const isAllPublished =
                  item.totalClasses > 0 && item.publishedClasses >= item.totalClasses
                const isPartial = item.publishedClasses > 0 && !isAllPublished

                return (
                  <Link key={item.term} href="/admin/reports" className="block group">
                    <div className="rounded-xl border border-slate-200/80 p-4 hover:border-indigo-200 hover:bg-slate-50/70 transition-all">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">{item.term}</span>
                        {isAllPublished ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="h-3 w-3" />
                            Published
                          </span>
                        ) : isPartial ? (
                          <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 border border-amber-200">
                            Partial
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                            Not Published
                          </span>
                        )}
                      </div>
                      <div className="mt-3 space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>
                            {item.publishedClasses} of {item.totalClasses} classes
                          </span>
                          <span className="font-semibold text-slate-700 tabular-nums">{pct}%</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isAllPublished ? 'bg-emerald-500' : 'bg-indigo-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>

            {/* Attention Items */}
            <div className="grid gap-3 sm:grid-cols-2 pt-1">
              <Link href="/admin/students" className="block">
                <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/50 px-4 py-3 hover:border-amber-200 hover:bg-amber-50/30 transition-colors">
                  <div className="flex items-center gap-2.5">
                    <Lock className="h-4 w-4 text-amber-600 shrink-0" />
                    <span className="text-xs sm:text-sm font-medium text-slate-700">
                      Result Access Blocked
                    </span>
                  </div>
                  <span className="text-sm font-bold text-slate-900 tabular-nums">
                    {data.blockedCount}
                  </span>
                </div>
              </Link>
              <Link href="/admin/students" className="block">
                <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/50 px-4 py-3 hover:border-orange-200 hover:bg-orange-50/30 transition-colors">
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle className="h-4 w-4 text-orange-600 shrink-0" />
                    <span className="text-xs sm:text-sm font-medium text-slate-700">
                      Students Detained
                    </span>
                  </div>
                  <span className="text-sm font-bold text-slate-900 tabular-nums">
                    {data.detainedCount}
                  </span>
                </div>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card className="border-slate-200/90 bg-white shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-slate-900">Quick Actions</CardTitle>
            <CardDescription className="text-xs">Common management tasks</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {quickActions.map((action) => {
              const Icon = action.icon
              return (
                <Link key={action.title} href={action.href} className="block">
                  <div className="group flex items-center gap-3 rounded-lg border border-slate-200/80 p-3 hover:border-indigo-200 hover:bg-slate-50/80 transition-all">
                    <div className={`p-2 rounded-lg shrink-0 ${action.accent}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 leading-none">
                        {action.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-1 truncate">{action.description}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                  </div>
                </Link>
              )
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
