'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Users,
  BookOpen,
  GraduationCap,
  ClipboardEdit,
  Calendar,
  ArrowRight,
  User,
  TrendingUp,
  PieChart,
} from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import Link from 'next/link'
import { toast } from 'sonner'
import { formatClassSection } from '@/lib/class-utils'
import { TermTrendChart, DonutDistributionChart } from '@/components/dashboard/AnalyticsCharts'

interface TeacherStats {
  totalStudents: number
  totalClasses: number
  totalSubjects: number
  studentCounts: { class: string; section: string | null; count: number }[]
}

interface TeacherAnalytics {
  termAnalytics: Array<{
    term: string
    averagePercentage: number
    entriesCount: number
  }>
  gradeBuckets: {
    excellent: number
    good: number
    average: number
    pass: number
    support: number
  }
  overallAverage: number
  totalGradedEntries: number
}

interface Subject {
  id: string
  name: string
  maxMarks: number
  passingMarks: number
}

export default function TeacherDashboardPage() {
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<TeacherStats | null>(null)
  const [analytics, setAnalytics] = useState<TeacherAnalytics | null>(null)
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [teacherName, setTeacherName] = useState<string>('')
  const [activeYear, setActiveYear] = useState<string>('')

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const fetchDashboardData = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/teacher/dashboard')
      if (!response.ok) throw new Error('Failed to fetch data')

      const data = await response.json()
      setStats(data.stats)
      setAnalytics(data.analytics || null)
      setSubjects(data.teacher?.subjects || [])
      setTeacherName(data.teacher?.name || '')
      setActiveYear(data.activeYear?.year || '')
    } catch (error) {
      toast.error('Failed to load dashboard data')
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="p-4 md:p-6 space-y-6">
        <Skeleton className="h-16 w-64 rounded-xl" />
        <div className="grid gap-4 grid-cols-2 md:grid-cols-3">
          {[...Array(3)].map((_, i) => (
            <Card key={i} className="py-0">
              <CardContent className="p-4">
                <Skeleton className="h-4 w-24 mb-2" />
                <Skeleton className="h-8 w-16 mb-1" />
                <Skeleton className="h-3 w-32" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-64 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    )
  }

  const maxStudentsInClass = Math.max(
    ...(stats?.studentCounts.map((c) => c.count) || [1]),
    1
  )

  const termTrendPoints = (analytics?.termAnalytics || []).map((t) => ({
    label: t.term.replace(' Unit Test', ' UT'),
    value: t.averagePercentage,
    sublabel: `${t.entriesCount} mark entries`,
  }))

  const gradeSegments = analytics
    ? [
        { label: '90–100% (A+)', count: analytics.gradeBuckets.excellent, color: '#10b981' },
        { label: '75–89% (A / B+)', count: analytics.gradeBuckets.good, color: '#4f46e5' },
        { label: '60–74% (B)', count: analytics.gradeBuckets.average, color: '#0ea5e9' },
        { label: '45–59% (C / D)', count: analytics.gradeBuckets.pass, color: '#f59e0b' },
        { label: '< 45% (Needs Support)', count: analytics.gradeBuckets.support, color: '#ef4444' },
      ]
    : []

  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* Clean Light Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
              {teacherName ? `Welcome, ${teacherName}` : 'Teacher Dashboard'}
            </h1>
            <Badge
              variant="secondary"
              className="bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium"
            >
              <Calendar className="h-3 w-3 mr-1" />
              {activeYear || 'Not set'}
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Overview of your assigned classes, subjects, and student performance
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button asChild variant="outline" size="sm" className="border-slate-200">
            <Link href="/teacher/profile">
              <User className="h-4 w-4 mr-1.5 text-slate-500" />
              Profile
            </Link>
          </Button>
          <Button asChild size="sm" className="bg-indigo-600 hover:bg-indigo-700">
            <Link href="/teacher/marks-entry">
              <ClipboardEdit className="h-4 w-4 mr-1.5" />
              Enter Marks
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-3 sm:gap-4 grid-cols-2 md:grid-cols-3">
        <Card className="py-0 border-slate-200/90 bg-white shadow-xs">
          <CardContent className="p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">Total Students</span>
              <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
                <Users className="h-4 w-4" />
              </div>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {stats?.totalStudents || 0}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Across assigned classes</p>
          </CardContent>
        </Card>

        <Card className="py-0 border-slate-200/90 bg-white shadow-xs">
          <CardContent className="p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">Assigned Classes</span>
              <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
                <GraduationCap className="h-4 w-4" />
              </div>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {stats?.totalClasses || 0}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Active class sections</p>
          </CardContent>
        </Card>

        <Card className="col-span-2 md:col-span-1 py-0 border-slate-200/90 bg-white shadow-xs">
          <CardContent className="p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">Subjects</span>
              <div className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
                <BookOpen className="h-4 w-4" />
              </div>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {stats?.totalSubjects || 0}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Currently teaching</p>
          </CardContent>
        </Card>
      </div>

      {/* Analytics Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-slate-200/90 bg-white shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-indigo-600" />
              Class Average by Term
            </CardTitle>
            <CardDescription className="text-xs">
              Average score across your assigned subjects in {activeYear || 'current session'}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <TermTrendChart
              points={termTrendPoints}
              emptyMessage="Enter marks for your classes to see term averages."
            />
          </CardContent>
        </Card>

        <Card className="border-slate-200/90 bg-white shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <PieChart className="h-4 w-4 text-indigo-600" />
              Score Distribution
            </CardTitle>
            <CardDescription className="text-xs">
              Performance breakdown across {analytics?.totalGradedEntries || 0} mark entries
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DonutDistributionChart
              segments={gradeSegments}
              centerValue={`${analytics?.overallAverage || 0}%`}
              centerLabel="Overall Avg"
            />
          </CardContent>
        </Card>
      </div>

      {/* Assigned Classes & Subjects */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-slate-200/90 bg-white shadow-xs">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold text-slate-900">
                Class Distribution
              </CardTitle>
              <CardDescription className="text-xs">Students per assigned class</CardDescription>
            </div>
            <Link
              href="/teacher/marks-entry"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              Marks entry
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {stats?.studentCounts && stats.studentCounts.length > 0 ? (
              <div className="space-y-3">
                {stats.studentCounts.map((item) => {
                  const pct = Math.max((item.count / maxStudentsInClass) * 100, 6)
                  return (
                    <div
                      key={`${item.class}-${item.section || 'all'}`}
                      className="flex items-center gap-3"
                    >
                      <span className="w-28 text-xs font-medium text-slate-700 truncate shrink-0">
                        {formatClassSection(item.class, item.section)}
                      </span>
                      <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-10 text-right text-xs font-semibold text-slate-700 tabular-nums">
                        {item.count}
                      </span>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="text-sm text-slate-500 py-6 text-center">No classes assigned yet.</p>
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-200/90 bg-white shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-slate-900">Your Subjects</CardTitle>
            <CardDescription className="text-xs">
              Subjects you are currently teaching
            </CardDescription>
          </CardHeader>
          <CardContent>
            {subjects.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {subjects.map((subject) => (
                  <div
                    key={subject.id}
                    className="inline-flex items-center gap-2 px-3 py-1.5 border border-slate-200 rounded-lg bg-slate-50 text-xs sm:text-sm font-medium text-slate-700"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                    <span>{subject.name}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 py-6 text-center">No subjects assigned yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
