export type TaskType = 'knowledge' | 'practice' | 'creation'
export type TaskStatus = 'published' | 'draft' | 'revoked'

export interface Course {
  id: string
  title: string
}

export interface ClassGroup {
  id: string
  title: string
}

export interface Lesson {
  id: string
  courseId: string
  index: number
  title: string
}

export interface AssignmentTask {
  id: string
  type: TaskType
  title: string
  courseId: string
  /** 应用创作任务不按课节标明，lessonId 为 null */
  lessonId: string | null
  classId: string
  deadline: string | null
  description: string
  materials: string[]
  status: TaskStatus
  updatedAt: string
}

export const TASK_TYPE_META: Record<TaskType, { label: string; lessonBound: boolean; hint: string }> = {
  knowledge: { label: '知识学习', lessonBound: true, hint: '对应课中知识学习场景，按课节标明' },
  practice: { label: '练习尝试', lessonBound: true, hint: '对应课中练习尝试场景，按课节标明' },
  creation: { label: '应用创作', lessonBound: false, hint: '对应课中应用创作场景，不按课节标明' },
}

export const TASK_STATUS_META: Record<TaskStatus, { label: string }> = {
  published: { label: '已发布' },
  draft: { label: '草稿' },
  revoked: { label: '已撤回' },
}
