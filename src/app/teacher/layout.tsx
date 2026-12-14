import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { TeacherLayoutWrapper } from '@/components/layout/TeacherLayoutWrapper'

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()

  if (!session?.user || session?.user?.role !== 'TEACHER') {
    redirect('/login')
  }

  // Fetch teacher profile picture
  const [teacher, classTeacherAssignment] = await Promise.all([
    prisma.teacher.findUnique({
      where: { id: session.user.id },
      select: { profilePicture: true },
    }),
    prisma.classTeacher.findFirst({
      where: { teacherId: session.user.id },
      select: { id: true },
    }),
  ])

  return (
    <TeacherLayoutWrapper
      userName={session.user.name || 'Teacher'}
      userEmail={session.user.email || ''}
      profilePicture={teacher?.profilePicture || null}
      isClassTeacher={!!classTeacherAssignment}
    >
      {children}
    </TeacherLayoutWrapper>
  )
}
