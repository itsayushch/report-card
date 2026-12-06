'use client'

import { useEffect, useRef } from 'react'
import { Student } from '@prisma/client'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  isInteractiveRowTarget,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Edit, Trash2, Check, Lock, Unlock, Loader2 } from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import { formatClass, formatSection } from '@/lib/class-utils'

interface StudentTableProps {
  students: Student[]
  onEdit: (student: Student) => void
  onDelete: (id: string) => void
  onRestore: (id: string) => void
  onPermanentDelete: (id: string) => void
  onToggleResultAccess: (student: Student) => void
  togglingResultAccessId?: string | null
  selectedStudents: string[]
  allMatchingSelected?: boolean
  onSelectStudent: (id: string) => void
  onSelectMany?: (ids: string[], selected: boolean) => void
  onSelectAll: () => void
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0][0].toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function StudentTable({
  students,
  onEdit,
  onDelete,
  onRestore,
  onPermanentDelete,
  onToggleResultAccess,
  togglingResultAccessId = null,
  selectedStudents,
  allMatchingSelected = false,
  onSelectStudent,
  onSelectMany,
  onSelectAll,
}: StudentTableProps) {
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

  // Sort students: ACTIVE first, then INACTIVE
  const sortedStudents = [...students].sort((a, b) => {
    if (a.status === 'ACTIVE' && b.status === 'INACTIVE') return -1
    if (a.status === 'INACTIVE' && b.status === 'ACTIVE') return 1
    return 0
  })

  const allLoadedSelected =
    students.length > 0 && students.every((student) => selectedStudents.includes(student.id))

  const handleRowSelection = (
    index: number,
    studentId: string,
    currentlySelected: boolean,
    shiftKey: boolean
  ) => {
    const isShift = shiftKey || shiftPressedRef.current

    if (isShift && onSelectMany) {
      const anchorIndex =
        lastAnchorRef.current !== null && lastAnchorRef.current.index < sortedStudents.length
          ? lastAnchorRef.current.index
          : 0
      const anchorSelected =
        lastAnchorRef.current !== null ? lastAnchorRef.current.selected : true
      const start = Math.min(anchorIndex, index)
      const end = Math.max(anchorIndex, index)
      const rangeIds = sortedStudents.slice(start, end + 1).map((s) => s.id)
      onSelectMany(rangeIds, anchorSelected)
      if (lastAnchorRef.current === null) {
        lastAnchorRef.current = { index: anchorIndex, selected: anchorSelected }
      }
    } else {
      onSelectStudent(studentId)
      lastAnchorRef.current = { index, selected: !currentlySelected }
    }
  }

  return (
    <div>
      {sortedStudents.length > 0 && (
        <p className="px-4 sm:px-6 py-2.5 text-xs text-slate-500 border-b border-slate-100 bg-slate-50/40">
          Tip: Click anywhere on a row to select, or Shift+click to select a range.
        </p>
      )}
      <div className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-12">
                <Checkbox
                  checked={allMatchingSelected || allLoadedSelected}
                  onCheckedChange={onSelectAll}
                  aria-label="Select all students"
                />
              </TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Reg. Number</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Section</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Result Access</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedStudents.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={8} className="text-center py-12 text-slate-500">
                  No students found
                </TableCell>
              </TableRow>
            ) : (
              sortedStudents.map((student, index) => {
                const isSelected =
                  allMatchingSelected || selectedStudents.includes(student.id)

                return (
                  <TableRow
                    key={student.id}
                    data-state={isSelected ? 'selected' : undefined}
                    onMouseDown={(e) => {
                      if (e.shiftKey) e.preventDefault()
                    }}
                    onClick={(e) => {
                      if (isInteractiveRowTarget(e.target)) return
                      handleRowSelection(index, student.id, isSelected, e.shiftKey)
                    }}
                    className="cursor-pointer select-none"
                  >
                    <TableCell
                      onMouseDown={(e) => {
                        if (e.shiftKey || shiftPressedRef.current) e.preventDefault()
                      }}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleRowSelection(index, student.id, isSelected, e.shiftKey)
                      }}
                    >
                      <Checkbox
                        checked={isSelected}
                        onClick={(e) => {
                          e.stopPropagation()
                          handleRowSelection(index, student.id, isSelected, e.shiftKey)
                        }}
                        onCheckedChange={() => {}}
                        aria-label={`Select ${student.name}`}
                      />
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
                      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
                        {student.regNo}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="bg-white font-medium text-slate-700">
                        Class {formatClass(student.class)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-slate-600">
                      {formatSection(student.section)}
                    </TableCell>
                    <TableCell>
                      {student.status === 'ACTIVE' ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 border border-emerald-200">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 border border-slate-200">
                          <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                          Inactive
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {student.isResultBlocked ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 border border-red-200">
                          <Lock className="h-3 w-3" />
                          Blocked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 border border-emerald-200">
                          <Unlock className="h-3 w-3" />
                          Accessible
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        {student.status === 'INACTIVE' ? (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => onRestore(student.id)}
                              className="h-8 w-8 text-green-600 hover:text-green-700 hover:bg-green-50"
                              title="Restore student"
                            >
                              <Check className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => onPermanentDelete(student.id)}
                              className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50"
                              title="Permanently delete student"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => onToggleResultAccess(student)}
                              disabled={togglingResultAccessId === student.id}
                              className={
                                student.isResultBlocked
                                  ? 'h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50'
                                  : 'h-8 w-8 text-amber-600 hover:text-amber-700 hover:bg-amber-50'
                              }
                              title={
                                student.isResultBlocked
                                  ? 'Unblock result access'
                                  : 'Block result (unpaid fee)'
                              }
                            >
                              {togglingResultAccessId === student.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : student.isResultBlocked ? (
                                <Unlock className="h-4 w-4" />
                              ) : (
                                <Lock className="h-4 w-4" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => onEdit(student)}
                              className="h-8 w-8 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                              title="Edit student"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => onDelete(student.id)}
                              className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50"
                              title="Deactivate student"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
