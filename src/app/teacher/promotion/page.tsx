'use client'

import { useState, useEffect, useRef } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  isInteractiveRowTarget,
} from '@/components/ui/table'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'
import {
  Loader2,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Info,
  X,
} from 'lucide-react'
import { formatClass, formatClassSection } from '@/lib/class-utils'
import Link from 'next/link'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'

interface Student {
  id: string
  name: string
  regNo: string
  class: string
  section?: string | null
  promotionStatus: string
  hasMarks: boolean
  totalObtained: number
  totalMax: number
  percentage: number
  result: string
}

interface ClassTeacherInfo {
  isClassTeacher: boolean
  class?: string
  section?: string | null
  message?: string
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0][0].toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export default function TeacherPromotionPage() {
  const [classTeacherInfo, setClassTeacherInfo] = useState<ClassTeacherInfo | null>(null)
  const [activeAcademicYear, setActiveAcademicYear] = useState<string>('')
  const [isFinalTermPublished, setIsFinalTermPublished] = useState(false)
  const [students, setStudents] = useState<Student[]>([])
  const [selectedStudents, setSelectedStudents] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [confirmAction, setConfirmAction] = useState<'DETAIN' | 'UNDETAIN'>('DETAIN')
  const [activeTab, setActiveTab] = useState('promoting')
  const lastAnchorRef = useRef<{ index: number; selected: boolean } | null>(null)
  const shiftPressedRef = useRef(false)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') shiftPressedRef.current = true
    }
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') shiftPressedRef.current = false
    }
    const handleBlur = () => {
      shiftPressedRef.current = false
    }
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleBlur)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleBlur)
    }
  }, [])

  useEffect(() => {
    checkClassTeacherStatus()
  }, [])

  const checkClassTeacherStatus = async () => {
    try {
      setLoading(true)

      const yearResponse = await fetch('/api/academic-years')
      const yearData = await yearResponse.json()
      const activeYear = yearData.academicYears?.find(
        (y: { isActive: boolean; year: string }) => y.isActive
      )

      if (!activeYear) {
        setClassTeacherInfo({
          isClassTeacher: false,
          message: 'No active academic year found',
        })
        return
      }

      setActiveAcademicYear(activeYear.year)

      const response = await fetch('/api/teacher/class-teacher-status')
      const data = await response.json()
      setClassTeacherInfo(data)

      if (data.isClassTeacher) {
        await fetchEligibleStudents(activeYear.year)
      }
    } catch {
      toast.error('Failed to check class teacher status')
    } finally {
      setLoading(false)
    }
  }

  const fetchEligibleStudents = async (academicYear: string) => {
    setSelectedStudents(new Set())
    lastAnchorRef.current = null
    try {
      const response = await fetch(
        `/api/teacher/promotion/eligible?academicYear=${academicYear}`
      )

      if (!response.ok) {
        throw new Error('Failed to fetch students')
      }

      const data = await response.json()
      setStudents(Array.isArray(data.students) ? data.students : [])
      setIsFinalTermPublished(Boolean(data.isFinalTermPublished))
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch students'
      toast.error(message)
      setStudents([])
    }
  }

  const handleTabChange = (tab: string) => {
    setActiveTab(tab)
    setSelectedStudents(new Set())
    lastAnchorRef.current = null
  }

  const handleRowSelection = (
    list: Student[],
    index: number,
    studentId: string,
    currentlySelected: boolean,
    shiftKey: boolean
  ) => {
    const newSelected = new Set(selectedStudents)
    const isShift = shiftKey || shiftPressedRef.current

    if (isShift) {
      const anchorIndex =
        lastAnchorRef.current !== null && lastAnchorRef.current.index < list.length
          ? lastAnchorRef.current.index
          : 0
      const anchorSelected =
        lastAnchorRef.current !== null ? lastAnchorRef.current.selected : true
      const start = Math.min(anchorIndex, index)
      const end = Math.max(anchorIndex, index)
      for (let i = start; i <= end; i++) {
        if (anchorSelected) {
          newSelected.add(list[i].id)
        } else {
          newSelected.delete(list[i].id)
        }
      }
      if (lastAnchorRef.current === null) {
        lastAnchorRef.current = { index: anchorIndex, selected: anchorSelected }
      }
    } else {
      const nextSelected = !currentlySelected
      if (nextSelected) {
        newSelected.add(studentId)
      } else {
        newSelected.delete(studentId)
      }
      lastAnchorRef.current = { index, selected: nextSelected }
    }

    setSelectedStudents(newSelected)
  }

  const toggleAll = (filteredStudents: Student[]) => {
    const filteredIds = filteredStudents.map((s) => s.id)
    const allSelected = filteredIds.every((id) => selectedStudents.has(id))

    if (allSelected) {
      const newSet = new Set(selectedStudents)
      filteredIds.forEach((id) => newSet.delete(id))
      setSelectedStudents(newSet)
    } else {
      setSelectedStudents(new Set([...selectedStudents, ...filteredIds]))
    }
  }

  const openConfirmDialog = (action: 'DETAIN' | 'UNDETAIN') => {
    if (selectedStudents.size === 0) {
      toast.error('Please select at least one student')
      return
    }
    setConfirmAction(action)
    setShowConfirmDialog(true)
  }

  const confirmPromotionAction = async () => {
    setProcessing(true)
    try {
      const response = await fetch('/api/teacher/promotion/promote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentIds: Array.from(selectedStudents),
          action: confirmAction,
          academicYear: activeAcademicYear,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update promotion status')
      }

      toast.success(data.message)
      setShowConfirmDialog(false)
      setSelectedStudents(new Set())

      if (activeAcademicYear) {
        await fetchEligibleStudents(activeAcademicYear)
      }
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Failed to update promotion status'
      toast.error(message)
    } finally {
      setProcessing(false)
    }
  }

  const getResultBadge = (result: string) => {
    switch (result) {
      case 'PASS':
        return (
          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 border border-emerald-200">
            Pass
          </span>
        )
      case 'FAIL':
        return (
          <span className="inline-flex items-center rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 border border-red-200">
            Fail
          </span>
        )
      case 'NO_MARKS':
        return (
          <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 border border-slate-200">
            No Marks
          </span>
        )
      default:
        return <Badge variant="outline">{result}</Badge>
    }
  }

  const getPromotionStatusBadge = (status: string) => {
    if (status === 'DETAINED') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-medium text-orange-700 border border-orange-200">
          <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
          Detained
        </span>
      )
    }

    if (!isFinalTermPublished) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 border border-amber-200">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
          Pending
        </span>
      )
    }

    if (status === 'PROMOTED') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 border border-blue-200">
          <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
          Promoted
        </span>
      )
    }

    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 border border-indigo-200">
        <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
        Pending
      </span>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[600px]">
        <div className="text-center space-y-4">
          <div className="relative">
            <div className="w-20 h-20 border-4 border-blue-200 rounded-full animate-pulse mx-auto"></div>
            <Loader2 className="h-12 w-12 animate-spin text-blue-600 absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2" />
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-semibold text-gray-900">Loading Promotion Data</h3>
            <p className="text-sm text-muted-foreground">
              Fetching student records and calculating marks...
            </p>
          </div>
        </div>
      </div>
    )
  }

  if (!classTeacherInfo?.isClassTeacher) {
    return (
      <div className="p-6">
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {classTeacherInfo?.message || 'You are not assigned as a class teacher.'}
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  const promotingStudents = students.filter((s) => s.promotionStatus !== 'DETAINED')
  const detainedStudents = students.filter((s) => s.promotionStatus === 'DETAINED')

  const renderStudentTable = (list: Student[]) => (
    <div>
      <p className="px-4 md:px-6 py-2.5 text-xs text-slate-500 border-y border-slate-100 bg-slate-50/40">
        Tip: Click anywhere on a row to select, or Shift+click to select a range.
      </p>
      <div className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-12">
                <Checkbox
                  checked={list.length > 0 && list.every((s) => selectedStudents.has(s.id))}
                  onCheckedChange={() => toggleAll(list)}
                  aria-label="Select all students"
                />
              </TableHead>
              <TableHead className="min-w-[100px]">Reg No</TableHead>
              <TableHead className="min-w-[180px]">Student</TableHead>
              <TableHead className="min-w-[90px]">Class</TableHead>
              <TableHead className="min-w-[100px] hidden md:table-cell">Total Marks</TableHead>
              <TableHead className="min-w-[100px]">Percentage</TableHead>
              <TableHead className="min-w-[90px]">Result</TableHead>
              <TableHead className="min-w-[120px]">Action</TableHead>
              <TableHead className="min-w-[120px]">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map((student, index) => {
              const isSelected = selectedStudents.has(student.id)

              return (
                <TableRow
                  key={student.id}
                  data-state={isSelected ? 'selected' : undefined}
                  onMouseDown={(e) => {
                    if (e.shiftKey) e.preventDefault()
                  }}
                  onClick={(e) => {
                    if (isInteractiveRowTarget(e.target)) return
                    handleRowSelection(list, index, student.id, isSelected, e.shiftKey)
                  }}
                  className="cursor-pointer select-none"
                >
                  <TableCell
                    onMouseDown={(e) => {
                      if (e.shiftKey || shiftPressedRef.current) e.preventDefault()
                    }}
                    onClick={(e) => {
                      e.stopPropagation()
                      handleRowSelection(list, index, student.id, isSelected, e.shiftKey)
                    }}
                  >
                    <Checkbox
                      checked={isSelected}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleRowSelection(list, index, student.id, isSelected, e.shiftKey)
                      }}
                      onCheckedChange={() => {}}
                      aria-label={`Select ${student.name}`}
                    />
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
                      {student.regNo}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700 border border-indigo-100">
                        {getInitials(student.name)}
                      </div>
                      <span className="font-medium text-slate-900">{student.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="bg-white text-xs font-medium text-slate-700">
                      {formatClass(student.class)}
                      {student.section ? ` - ${student.section}` : ''}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden md:table-cell tabular-nums">
                    {student.hasMarks ? (
                      <span className="text-sm text-slate-700">
                        {student.totalObtained}/{student.totalMax}
                      </span>
                    ) : (
                      <span className="text-sm text-slate-400">No marks</span>
                    )}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {student.hasMarks ? (
                      <span className="text-xs md:text-sm font-semibold text-slate-900">
                        {student.percentage.toFixed(2)}%
                      </span>
                    ) : (
                      <span className="text-xs md:text-sm text-slate-400">-</span>
                    )}
                  </TableCell>
                  <TableCell>{getResultBadge(student.result)}</TableCell>
                  <TableCell>
                    {student.hasMarks ? (
                      <Link
                        href={`/result/${student.id}?year=${activeAcademicYear}&term=Final%20Term`}
                        target="_blank"
                      >
                        <Button variant="outline" size="sm" className="gap-1 text-xs h-8">
                          <ExternalLink className="h-3 w-3" />
                          View Result
                        </Button>
                      </Link>
                    ) : (
                      <span className="text-xs text-slate-400">No result</span>
                    )}
                  </TableCell>
                  <TableCell>{getPromotionStatusBadge(student.promotionStatus)}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  )

  return (
    <div className="p-4 md:p-6 pb-24 space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Student Promotion</h1>
        <p className="text-sm md:text-base text-muted-foreground">
          Manage detentions for your class:{' '}
          {formatClassSection(classTeacherInfo.class!, classTeacherInfo.section)}
        </p>
      </div>

      <Alert className="border-indigo-200 bg-indigo-50/50 text-indigo-950">
        <Info className="h-4 w-4 text-indigo-600" />
        <AlertDescription>
          {isFinalTermPublished
            ? 'Final Term results are published. All non-detained students have been marked as Promoted and will move to the next class when a new academic year is activated.'
            : 'All non-detained students will be automatically promoted once the Final Term results are published. Select and detain only the students who should remain in the same class.'}
        </AlertDescription>
      </Alert>

      <Card className="w-full border-slate-200 shadow-sm overflow-hidden">
        <CardContent className="pt-4 md:pt-6 px-0 pb-0">
          <Tabs value={activeTab} onValueChange={handleTabChange}>
            <div className="px-4 md:px-6">
              <TabsList className="grid w-full grid-cols-2 h-auto">
                <TabsTrigger value="promoting">
                  Promoting ({promotingStudents.length})
                </TabsTrigger>
                <TabsTrigger value="detained">
                  Detained ({detainedStudents.length})
                </TabsTrigger>
              </TabsList>
            </div>

            {/* Promoting Tab */}
            <TabsContent value="promoting" className="mt-4 md:mt-6">
              <div className="px-4 md:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
                <div>
                  <h3 className="text-base md:text-lg font-semibold text-slate-900">
                    {isFinalTermPublished ? 'Promoted Students' : 'Students Scheduled for Promotion'}
                  </h3>
                  <p className="text-xs md:text-sm text-muted-foreground">
                    {selectedStudents.size} of {promotingStudents.length} selected • Marks shown are average of all 4 terms
                  </p>
                </div>
                {promotingStudents.length > 0 && (
                  <Button
                    variant="destructive"
                    onClick={() => openConfirmDialog('DETAIN')}
                    disabled={selectedStudents.size === 0 || processing}
                    className="w-full sm:w-auto text-sm"
                    size="sm"
                  >
                    {processing ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <TrendingDown className="mr-2 h-4 w-4" />
                    )}
                    Detain Selected
                  </Button>
                )}
              </div>
              {promotingStudents.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <CheckCircle2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="text-sm md:text-base">No students in the promotion list</p>
                </div>
              ) : (
                renderStudentTable(promotingStudents)
              )}
            </TabsContent>

            {/* Detained Tab */}
            <TabsContent value="detained" className="mt-4 md:mt-6">
              <div className="px-4 md:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
                <div>
                  <h3 className="text-base md:text-lg font-semibold text-slate-900">
                    Detained Students
                  </h3>
                  <p className="text-xs md:text-sm text-muted-foreground">
                    {selectedStudents.size} of {detainedStudents.length} selected • These students will remain in the same class
                  </p>
                </div>
                {detainedStudents.length > 0 && (
                  <Button
                    variant="outline"
                    onClick={() => openConfirmDialog('UNDETAIN')}
                    disabled={selectedStudents.size === 0 || processing}
                    className="w-full sm:w-auto text-sm"
                    size="sm"
                  >
                    {processing ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <TrendingUp className="mr-2 h-4 w-4" />
                    )}
                    Un-detain Selected
                  </Button>
                )}
              </div>
              {detainedStudents.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <CheckCircle2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="text-sm md:text-base">No detained students in your class</p>
                </div>
              ) : (
                renderStudentTable(detainedStudents)
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Floating contextual bulk action bar */}
      {selectedStudents.size > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-xl">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-900 px-4 py-3 text-white shadow-xl">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-indigo-500 px-2 text-xs font-semibold">
                {selectedStudents.size}
              </span>
              <span className="text-sm font-medium">
                student{selectedStudents.size === 1 ? '' : 's'} selected
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedStudents(new Set())}
                className="text-slate-300 hover:text-white hover:bg-slate-800 h-8"
              >
                <X className="h-4 w-4 mr-1" />
                Clear
              </Button>
              {activeTab === 'promoting' ? (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => openConfirmDialog('DETAIN')}
                  disabled={processing}
                  className="h-8"
                >
                  <TrendingDown className="h-4 w-4 mr-1.5" />
                  Detain Selected
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => openConfirmDialog('UNDETAIN')}
                  disabled={processing}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white h-8"
                >
                  <TrendingUp className="h-4 w-4 mr-1.5" />
                  Un-detain Selected
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent className="w-[95vw] max-w-md mx-auto">
          <DialogHeader>
            <DialogTitle className="text-lg md:text-xl">
              Confirm {confirmAction === 'DETAIN' ? 'Detention' : 'Un-detain'}
            </DialogTitle>
            <DialogDescription className="text-sm">
              Are you sure you want to{' '}
              {confirmAction === 'DETAIN' ? 'detain' : 'un-detain'}{' '}
              {selectedStudents.size} student(s)?
              {confirmAction === 'DETAIN' ? (
                <span className="block mt-2 font-medium">
                  Detained students will remain in the same class when the new academic year begins.
                </span>
              ) : (
                <span className="block mt-2 font-medium">
                  {isFinalTermPublished
                    ? 'These students will be marked as Promoted and will move to the next class when a new academic year begins.'
                    : 'These students will be automatically promoted when Final Term results are published.'}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={() => setShowConfirmDialog(false)}
              disabled={processing}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              variant={confirmAction === 'DETAIN' ? 'destructive' : 'default'}
              onClick={confirmPromotionAction}
              disabled={processing}
              className="w-full sm:w-auto"
            >
              {processing && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
