'use client'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Search } from 'lucide-react'
import { formatClass } from '@/lib/class-utils'

interface StudentFiltersProps {
  search: string
  classFilter: string
  sectionFilter: string
  statusFilter: string
  resultAccessFilter: string
  sections: Array<{ id: string; name: string }>
  onSearchChange: (value: string) => void
  onClassChange: (value: string) => void
  onSectionChange: (value: string) => void
  onStatusChange: (value: string) => void
  onResultAccessChange: (value: string) => void
}

const classes = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']

export function StudentFilters({
  search,
  classFilter,
  sectionFilter,
  statusFilter,
  resultAccessFilter,
  sections,
  onSearchChange,
  onClassChange,
  onSectionChange,
  onStatusChange,
  onResultAccessChange,
}: StudentFiltersProps) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 md:gap-4">
      <div className="col-span-2 md:col-span-1 space-y-1">
        <Label htmlFor="search" className="text-xs font-medium text-slate-600">
          Search
        </Label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            id="search"
            placeholder="Name, roll no, email..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="class" className="text-xs font-medium text-slate-600">
          Class
        </Label>
        <Select value={classFilter || undefined} onValueChange={onClassChange}>
          <SelectTrigger id="class" className="w-full h-9 text-sm">
            <SelectValue placeholder="All Classes" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Classes</SelectItem>
            {classes.map((cls) => (
              <SelectItem key={cls} value={cls}>
                Class {formatClass(cls)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label htmlFor="section" className="text-xs font-medium text-slate-600">
          Section
        </Label>
        <Select
          value={sectionFilter || undefined}
          onValueChange={onSectionChange}
          disabled={!classFilter || classFilter === 'all'}
        >
          <SelectTrigger id="section" className="w-full h-9 text-sm">
            <SelectValue placeholder="All Sections" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sections</SelectItem>
            {sections.map((section) => (
              <SelectItem key={section.id} value={section.name}>
                {section.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label htmlFor="resultAccess" className="text-xs font-medium text-slate-600">
          Result Access
        </Label>
        <Select value={resultAccessFilter || undefined} onValueChange={onResultAccessChange}>
          <SelectTrigger id="resultAccess" className="w-full h-9 text-sm">
            <SelectValue placeholder="All Access" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Access</SelectItem>
            <SelectItem value="accessible">Accessible</SelectItem>
            <SelectItem value="blocked">Blocked</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label htmlFor="status" className="text-xs font-medium text-slate-600">
          Status
        </Label>
        <Select value={statusFilter || undefined} onValueChange={onStatusChange}>
          <SelectTrigger id="status" className="w-full h-9 text-sm">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="INACTIVE">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
