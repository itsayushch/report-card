'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Calendar,
  FileText,
  ArrowRight,
  ShieldAlert,
  CheckCircle2,
  Clock,
  TrendingUp,
  TrendingDown,
  Award,
  Sparkles,
  Target,
  PartyPopper,
  AlertTriangle,
} from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { formatClass } from '@/lib/class-utils'
import { getNextClass } from '@/lib/calculations'
import { TermTrendChart } from '@/components/dashboard/AnalyticsCharts'

interface TermStatus {
  term: string
  isPublished: boolean
  hasMarks: boolean
  totalObtained: number
  totalMax: number
  percentage: number
  grade: string
}

interface SubjectBreakdownItem {
  code: string
  name: string
  marks: number
  maxMarks: number
  percentage: number
  grade: string
}

interface DashboardData {
  student: {
    id: string
    name: string
    regNo: string
    class: string
    section?: string | null
    email: string
    academicYear: string
    promotionStatus: string
    isResultBlocked?: boolean
  }
  activeYear: {
    year: string
    terms: Array<{ name: string }>
  } | null
  latestTermSummary?: {
    term: string
    totalSubjects: number
    totalObtained: number
    totalMax: number
    percentage: number
    grade: string
    result: string
  } | null
  termStatuses?: TermStatus[]
  subjectBreakdown?: SubjectBreakdownItem[]
  isFinalTermPublished?: boolean
  isResultBlocked?: boolean
}

export default function StudentDashboard() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const fetchDashboardData = async () => {
    try {
      const response = await fetch('/api/student/dashboard', { cache: 'no-store' })
      if (!response.ok) throw new Error('Failed to fetch')
      const dashboardData = await response.json()
      setData(dashboardData)
    } catch (error) {
      console.error('Error fetching dashboard:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading || !data) {
    return (
      <div className="p-4 md:p-6 space-y-6">
        <Skeleton className="h-24 w-full rounded-xl" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-36 w-full rounded-xl" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-64 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    )
  }

  const initials =
    data?.student?.name
      ?.split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || ''

  const showPromotionBadge =
    data.isFinalTermPublished &&
    !data.isResultBlocked &&
    !data.student.isResultBlocked &&
    data.student.promotionStatus !== 'PENDING'

  const isBlocked = Boolean(data.isResultBlocked || data.student?.isResultBlocked)
  const terms = data.termStatuses || []
  const subjects = data.subjectBreakdown || []

  const trendPoints = !isBlocked
    ? terms
        .filter((t) => t.isPublished && t.hasMarks)
        .map((t) => ({
          label: t.term.replace(' Unit Test', ' UT'),
          value: t.percentage,
          sublabel: `${t.totalObtained}/${t.totalMax} marks`,
        }))
    : []

  const trendDelta =
    trendPoints.length >= 2
      ? trendPoints[trendPoints.length - 1].value - trendPoints[trendPoints.length - 2].value
      : null

  const topSubject = subjects.length > 0 ? subjects[0] : null
  const focusSubject = subjects.length > 1 ? subjects[subjects.length - 1] : null

  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* Student Profile Strip */}
      <Card className="py-0 border-slate-200/90 bg-white shadow-xs">
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <Avatar className="h-12 w-12 sm:h-14 sm:w-14 border border-indigo-200 shrink-0">
                <AvatarFallback className="bg-indigo-50 text-indigo-700 text-base sm:text-lg font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div>
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                  {data.student.name}
                </h1>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span className="text-xs sm:text-sm font-medium text-slate-600">
                    Class {formatClass(data.student.class)}
                    {data.student.section ? ` - ${data.student.section}` : ''}
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="font-mono text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                    {data.student.regNo}
                  </span>
                  <Badge
                    variant="secondary"
                    className="bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium text-xs"
                  >
                    <Calendar className="h-3 w-3 mr-1" />
                    {data.student.academicYear}
                  </Badge>
                  {showPromotionBadge && (
                    <Badge
                      className={
                        data.student.promotionStatus === 'PROMOTED'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-50'
                          : 'bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-50'
                      }
                    >
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      {data.student.promotionStatus}
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            <Button asChild size="sm" className="bg-indigo-600 hover:bg-indigo-700 shrink-0">
              <Link href="/student/report-card">
                <FileText className="h-4 w-4 mr-1.5" />
                View Report Cards
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Prominent Promotion Banner (only after Final Term is published) */}
      {showPromotionBadge && (
        <Card
          className={`py-0 shadow-xs ${
            data.student.promotionStatus === 'PROMOTED'
              ? 'border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50/70'
              : 'border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50/70'
          }`}
        >
          <CardContent className="p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-4">
                <div
                  className={`p-3 rounded-xl shrink-0 ${
                    data.student.promotionStatus === 'PROMOTED'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-orange-100 text-orange-700'
                  }`}
                >
                  {data.student.promotionStatus === 'PROMOTED' ? (
                    <PartyPopper className="h-6 w-6" />
                  ) : (
                    <AlertTriangle className="h-6 w-6" />
                  )}
                </div>
                <div>
                  <p
                    className={`text-xs font-semibold uppercase tracking-wider ${
                      data.student.promotionStatus === 'PROMOTED'
                        ? 'text-emerald-700'
                        : 'text-orange-700'
                    }`}
                  >
                    Final Term Result &bull; Promotion Status
                  </p>
                  <h2
                    className={`text-xl sm:text-2xl font-bold mt-0.5 ${
                      data.student.promotionStatus === 'PROMOTED'
                        ? 'text-emerald-950'
                        : 'text-orange-950'
                    }`}
                  >
                    {data.student.promotionStatus === 'PROMOTED'
                      ? data.student.class === '10'
                        ? 'Congratulations! Eligible for ICSE'
                        : getNextClass(data.student.class) === 'GRADUATED'
                          ? 'Congratulations! Graduated'
                          : `Congratulations! Promoted to Class ${formatClass(getNextClass(data.student.class))}`
                      : data.student.class === '10'
                        ? 'Not Eligible for ICSE'
                        : `Detained in Class ${formatClass(data.student.class)}`}
                  </h2>
                  <p
                    className={`text-xs sm:text-sm mt-1 ${
                      data.student.promotionStatus === 'PROMOTED'
                        ? 'text-emerald-800'
                        : 'text-orange-800'
                    }`}
                  >
                    {data.student.promotionStatus === 'PROMOTED'
                      ? 'You have successfully cleared this academic session.'
                      : 'You will remain in the same class for the upcoming academic session.'}
                  </p>
                </div>
              </div>
              <Button
                asChild
                size="sm"
                className={
                  data.student.promotionStatus === 'PROMOTED'
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white shrink-0'
                    : 'bg-orange-600 hover:bg-orange-700 text-white shrink-0'
                }
              >
                <Link
                  href={`/result/${data.student.id}?year=${data.activeYear?.year || data.student.academicYear}&term=${encodeURIComponent('Final Term')}`}
                >
                  View Final Result
                  <ArrowRight className="h-4 w-4 ml-1.5" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Blocked Alert */}
      {isBlocked && (
        <Card className="py-0 border-red-200 bg-red-50 shadow-xs">
          <CardContent className="p-4">
            <div className="flex items-start gap-3 text-red-800">
              <ShieldAlert className="h-5 w-5 text-red-600 mt-0.5 shrink-0" />
              <div>
                <h3 className="font-semibold text-sm">Result Access Restricted</h3>
                <p className="text-xs sm:text-sm text-red-700 mt-0.5">
                  Your result access has been restricted due to pending fee payment. Please contact
                  the school administration.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Term Results Grid */}
      <div className="space-y-3">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-slate-900">
            Term Results ({data.activeYear?.year || data.student.academicYear})
          </h2>
          <p className="text-xs text-slate-500">
            Published report cards and term-wise performance
          </p>
        </div>

        <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {terms.map((item) => {
            const publishedAndVisible = item.isPublished && !isBlocked
            return (
              <Card
                key={item.term}
                className="py-0 border-slate-200/90 bg-white shadow-xs transition-all hover:border-indigo-200 hover:shadow-sm"
              >
                <CardContent className="p-4 flex flex-col justify-between h-full space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{item.term}</span>
                    {publishedAndVisible ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 border border-emerald-200 shrink-0">
                        <CheckCircle2 className="h-3 w-3" />
                        Published
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 shrink-0">
                        <Clock className="h-3 w-3" />
                        Pending
                      </span>
                    )}
                  </div>

                  {publishedAndVisible && item.hasMarks ? (
                    <div className="space-y-2.5">
                      <div className="flex items-baseline justify-between">
                        <span className="text-2xl font-bold text-slate-900 tabular-nums">
                          {item.percentage.toFixed(1)}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-500"
                          style={{ width: `${Math.min(Math.max(item.percentage, 0), 100)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs text-slate-500 tabular-nums">
                          {item.totalObtained}/{item.totalMax} marks
                        </span>
                        <Link
                          href={`/result/${data.student.id}?year=${data.activeYear?.year || data.student.academicYear}&term=${encodeURIComponent(item.term)}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                        >
                          View
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      {isBlocked
                        ? 'Access restricted'
                        : item.isPublished
                          ? 'No marks recorded for this term'
                          : 'Results will appear here once published'}
                    </p>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>

      {/* Performance Analytics Row */}
      {!isBlocked && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Term Progress Trend */}
          <Card className="border-slate-200/90 bg-white shadow-xs">
            <CardHeader className="pb-2 flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-indigo-600" />
                  Academic Progress Trend
                </CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  Overall percentage across published terms
                </CardDescription>
              </div>
              {trendDelta !== null && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                    trendDelta >= 0
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}
                >
                  {trendDelta >= 0 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {trendDelta >= 0 ? '+' : ''}
                  {trendDelta.toFixed(1)}%
                </span>
              )}
            </CardHeader>
            <CardContent className="pt-2">
              <TermTrendChart
                points={trendPoints}
                emptyMessage="Progress chart will appear once term results are published."
              />
            </CardContent>
          </Card>

          {/* Subject Mastery Breakdown */}
          <Card className="border-slate-200/90 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Award className="h-4 w-4 text-indigo-600" />
                Subject Performance
              </CardTitle>
              <CardDescription className="text-xs">
                {data.latestTermSummary
                  ? `Breakdown for ${data.latestTermSummary.term}`
                  : 'Subject-wise strengths and focus areas'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {subjects.length > 0 ? (
                <div className="space-y-4">
                  {(topSubject || focusSubject) && (
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {topSubject && (
                        <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2">
                          <Sparkles className="h-4 w-4 text-emerald-600 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium text-emerald-700">
                              Strongest Subject
                            </p>
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {topSubject.name} ({topSubject.percentage.toFixed(1)}%)
                            </p>
                          </div>
                        </div>
                      )}
                      {focusSubject && (
                        <div className="flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2">
                          <Target className="h-4 w-4 text-amber-600 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium text-amber-700">Focus Area</p>
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {focusSubject.name} ({focusSubject.percentage.toFixed(1)}%)
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                    {subjects.map((subj) => {
                      const barColor =
                        subj.percentage >= 80
                          ? 'bg-emerald-500'
                          : subj.percentage >= 60
                            ? 'bg-indigo-500'
                            : subj.percentage >= 45
                              ? 'bg-amber-500'
                              : 'bg-red-500'

                      return (
                        <div key={subj.code} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-700 truncate pr-2">
                              {subj.name}
                            </span>
                            <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                              {subj.marks}/{subj.maxMarks}{' '}
                              <span className="text-slate-400 font-normal">
                                ({subj.percentage.toFixed(0)}%)
                              </span>
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${barColor}`}
                              style={{ width: `${Math.min(Math.max(subj.percentage, 0), 100)}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs sm:text-sm text-slate-500">
                  Subject breakdown will appear once term results are published.
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
