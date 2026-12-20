import { CLASSES, COURSES, LESSONS, STUDENTS, INITIAL_TASKS } from './data'

export function courseTitle(id: string): string {
  return COURSES.find((c) => c.id === id)?.title ?? id
}

export function classTitle(id: string): string {
  return CLASSES.find((c) => c.id === id)?.title ?? id
}

export function studentName(id: string): string {
  return STUDENTS.find((s) => s.id === id)?.name ?? id
}

export function studentNo(id: string): string {
  return STUDENTS.find((s) => s.id === id)?.studentNo ?? id
}

export function taskTitle(id: string): string {
  return INITIAL_TASKS.find((t) => t.id === id)?.title ?? id
}

export function lessonLabel(lessonId: string | null): string {
  const lesson = LESSONS.find((l) => l.id === lessonId)
  return lesson ? `第 ${lesson.index} 课 · ${lesson.title}` : '不按课节标明'
}
