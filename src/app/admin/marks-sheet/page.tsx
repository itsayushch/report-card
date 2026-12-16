'use client'

import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Loader2, Download, FileSpreadsheet } from 'lucide-react'
import { toast } from 'sonner'
import { formatClass } from '@/lib/class-utils'

interface AcademicYear {
  id: string
  year: string
  isActive: boolean
}

const classes = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']

export default function AdminMarksSheetPage() {
  const [classValue, setClassValue] = useState('')
  const [section, setSection] = useState('all')
  const [year, setYear] = useState('')
  const [exporting, setExporting] = useState(false)

  const { data: academicYears = [], isLoading: yearsLoading } = useQuery<AcademicYear[]>({
    queryKey: ['academic-years'],
    queryFn: async () => {
      const response = await fetch('/api/academic-years')
      if (!response.ok) throw new Error('Failed to fetch academic years')
      const data = await response.json()
      return data.academicYears || []
    },
  })

  const { data: sections = [] } = useQuery<Array<{ id: string; name: string }>>({
    queryKey: ['sections', classValue],
    enabled: Boolean(classValue),
    queryFn: async () => {
      const response = await fetch(`/api/admin/sections?class=${classValue}&activeOnly=true`)
      if (!response.ok) throw new Error('Failed to fetch sections')
      const data = await response.json()
      return data.sections || []
    },
  })

  // Default to the active academic year once the list loads
  useEffect(() => {
    if (year || academicYears.length === 0) return
    const active = academicYears.find((y) => y.isActive) || academicYears[0]
    setYear(active.year)
  }, [academicYears, year])

  const handleDownload = async () => {
    if (!classValue || !year) {
      toast.error('Select a class and academic year')
      return
    }

    try {
      setExporting(true)
      const params = new URLSearchParams({ class: classValue, academicYear: year })
      if (section !== 'all') params.set('section', section)

      const response = await fetch(`/api/admin/marks-sheet?${params}`)

      if (!response.ok) {
        const error = await response.json().catch(() => ({}))
        throw new Error(error.error || 'Failed to download marks sheet')
      }

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      const sectionPart = section !== 'all' ? `_section_${section.replace(/[^a-z0-9]+/gi, '_')}` : ''
      link.download = `class_${classValue}${sectionPart}_marks_${year}.xlsx`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to download marks sheet')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Marks Sheet</h1>
        <p className="text-gray-500 mt-1">
          Download the class-wise marks sheet for any class and section.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Download Full Marks Sheet</CardTitle>
          <CardDescription>
            An Excel sheet with all active students and their marks across every term.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3 max-w-2xl">
            <div className="space-y-1">
              <Label htmlFor="class" className="text-xs font-medium text-slate-600">Class</Label>
              <Select
                value={classValue || undefined}
                onValueChange={(value) => {
                  setClassValue(value)
                  setSection('all')
                }}
              >
                <SelectTrigger id="class" className="w-full h-9 text-sm">
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {classes.map((cls) => (
                    <SelectItem key={cls} value={cls}>
                      Class {formatClass(cls)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="section" className="text-xs font-medium text-slate-600">Section</Label>
              <Select value={section} onValueChange={setSection} disabled={!classValue}>
                <SelectTrigger id="section" className="w-full h-9 text-sm">
                  <SelectValue placeholder="All Sections" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sections</SelectItem>
                  {sections.map((s) => (
                    <SelectItem key={s.id} value={s.name}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="year" className="text-xs font-medium text-slate-600">Academic Year</Label>
              <Select value={year || undefined} onValueChange={setYear} disabled={yearsLoading}>
                <SelectTrigger id="year" className="w-full h-9 text-sm">
                  <SelectValue placeholder="Select year" />
                </SelectTrigger>
                <SelectContent>
                  {academicYears.map((y) => (
                    <SelectItem key={y.id} value={y.year}>
                      {y.year}{y.isActive ? ' (Active)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Button
              onClick={handleDownload}
              disabled={exporting || !classValue || !year}
              className="gap-2"
            >
              {exporting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Preparing...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Download XLSX
                </>
              )}
            </Button>
            <div className="mt-4 flex items-center gap-2 text-sm text-gray-500">
              <FileSpreadsheet className="h-4 w-4" />
              Opens in Excel, Numbers, or Google Sheets.
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
