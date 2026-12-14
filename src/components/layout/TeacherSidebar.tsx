'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { signOut } from 'next-auth/react'
import { useState } from 'react'
import {
  LayoutDashboard,
  ClipboardEdit,
  BarChart3,
  User,
  LogOut,
  TrendingUp,
  MessageSquare,
  Loader2,
  BookOpen,
  FileSpreadsheet,
} from 'lucide-react'

const menuItems = [
  {
    title: 'Dashboard',
    href: '/teacher/dashboard',
    icon: LayoutDashboard,
  },
  {
    title: 'Marks Entry',
    href: '/teacher/marks-entry',
    icon: ClipboardEdit,
  },
  // {
  //   title: 'Analytics',
  //   href: '/teacher/analytics',
  //   icon: BarChart3,
  // },
  {
    title: 'My Profile',
    href: '/teacher/profile',
    icon: User,
  },
]

export function TeacherSidebar({ isClassTeacher = false }: { isClassTeacher?: boolean }) {
  const pathname = usePathname()
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const handleSignOut = async () => {
    try {
      setIsLoggingOut(true)
      await signOut({ callbackUrl: '/login' })
    } catch (error) {
      console.error('Logout failed:', error)
      setIsLoggingOut(false)
    }
  }

  // Add promotion and class remarks to menu items if teacher is a class teacher
  const dynamicMenuItems = [
    ...menuItems,
    ...(isClassTeacher
      ? [
          {
            title: 'Class Remarks',
            href: '/teacher/class-remarks',
            icon: MessageSquare,
          },
          {
            title: 'Subject Choices',
            href: '/teacher/subject-choices',
            icon: BookOpen,
          },
          {
            title: 'Marks Sheet',
            href: '/teacher/marks-sheet',
            icon: FileSpreadsheet,
          },
          {
            title: 'Promotions',
            href: '/teacher/promotion',
            icon: TrendingUp,
          },
        ]
      : []),
  ]

  return (
    <div className="flex h-full flex-col bg-gray-900">
      {/* Logo */}
      <div className="flex h-16 items-center border-b border-gray-800 px-2">
        <div className="flex items-center gap-3">
          <Image unoptimized src="/logo/small-256.png" alt="St. Helen's" width={32} height={32} className="h-8 w-8" />
          <h1 className="text-xl font-bold text-white">St. Helen&apos;s School</h1>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 p-4">
        {dynamicMenuItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-indigo-600 text-white'
                  : 'text-gray-300 hover:bg-gray-800 hover:text-white'
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.title}</span>
            </Link>
          )
        })}
        
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-gray-800">
        <button
          onClick={handleSignOut}
          disabled={isLoggingOut}
          type="button"
          className={cn(
            "flex items-center gap-3 px-4 py-3 rounded-lg text-gray-300 hover:bg-gray-800 hover:text-white transition-colors w-full disabled:opacity-50 disabled:cursor-not-allowed",
            isLoggingOut && "bg-gray-800 text-white"
          )}
        >
          {isLoggingOut ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <LogOut className="h-5 w-5" />
          )}
          <span className="font-medium">
            {isLoggingOut ? 'Signing Out...' : 'Sign Out'}
          </span>
        </button>
      </div>
    </div>
  )
}
