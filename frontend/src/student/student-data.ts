import type { AssignmentTask, QuotaRecord, ResourceItem, TaskType } from '../console/types'
import { INITIAL_TASKS, RESOURCES } from '../console/data'

/** 当前登录的演示学生（与教师端演示数据同一班级） */
export const ME = {
  id: 's1',
  name: '李明',
  studentNo: '20230101',
  classId: 'cl1',
  teacher: '陈老师',
  term: '2026 秋季学期',
}

export type TaskState = 'todo' | 'doing' | 'submitted' | 'reviewed'

export const TASK_STATE_META: Record<TaskState, { label: string; color: string }> = {
  todo: { label: '待开始', color: 'default' },
  doing: { label: '进行中', color: 'blue' },
  submitted: { label: '待批阅', color: 'gold' },
  reviewed: { label: '已批阅', color: 'geekblue' },
}

export interface MyCourse {
  id: string
  teacher: string
  progress: number
  enrolledAt: string
  status: 'active' | 'ended'
}

export const MY_COURSES: MyCourse[] = [
  { id: 'c1', teacher: '陈老师', progress: 68, enrolledAt: '2026-02-18', status: 'active' },
  { id: 'c2', teacher: '陈老师', progress: 45, enrolledAt: '2026-02-18', status: 'ended' },
]

export interface MyTask {
  task: AssignmentTask
  state: TaskState
  progress: number
}

/** 学生侧只可见教师已发布的任务 */
export const MY_TASKS: MyTask[] = INITIAL_TASKS.filter((task) => task.status === 'published')
  .map((task) => {
    const state: TaskState =
      task.id === 't1' ? 'reviewed' : task.id === 't2' ? 'submitted' : 'doing'
    const progress = task.id === 't1' ? 100 : task.id === 't2' ? 100 : 62
    return { task, state, progress }
  })

export interface MySubmission {
  id: string
  taskId: string
  /** 历史提交可覆盖展示任务名与课节 */
  title?: string
  lessonId?: string
  submittedAt: string
  duration: string
  versions: string[]
  status: 'pending' | 'reviewed'
  score: number | null
  comment: string
}

export const MY_SUBMISSIONS: MySubmission[] = [
  {
    id: 'my1',
    taskId: 't1',
    submittedAt: '2026-12-19 21:03',
    duration: '28 分钟',
    versions: ['V1'],
    status: 'reviewed',
    score: 90,
    comment: '上下文补充完整，回答准确，可作为范例。',
  },
  {
    id: 'my2',
    taskId: 't2',
    submittedAt: '2026-12-20 09:12',
    duration: '35 分钟',
    versions: ['V1'],
    status: 'pending',
    score: null,
    comment: '',
  },
  {
    id: 'my3',
    taskId: 't1',
    title: '大语言模型的由来 · 阅读检测',
    lessonId: 'l1',
    submittedAt: '2026-12-15 20:11',
    duration: '25 分钟',
    versions: ['V1'],
    status: 'reviewed',
    score: 88,
    comment: '阅读检测完成度较好，概念表述准确。',
  },
  {
    id: 'my4',
    taskId: 't1',
    title: '大语言模型的由来 · 随堂练习',
    lessonId: 'l1',
    submittedAt: '2026-12-15 20:40',
    duration: '30 分钟',
    versions: ['V1'],
    status: 'reviewed',
    score: 84,
    comment: '代码小题运行通过，注释可再补充。',
  },
]

export interface LessonGrade {
  id: string
  lessonId: string
  taskId: string
  type: TaskType
  score: number | null
  comment: string
  reviewedAt: string | null
  version: string
}

export const LESSON_GRADES: LessonGrade[] = [
  {
    id: 'g1',
    lessonId: 'l1',
    taskId: 't1',
    type: 'knowledge',
    score: 88,
    comment: '阅读检测完成度较好，概念表述准确。',
    reviewedAt: '2026-12-15 20:11',
    version: 'V1',
  },
  {
    id: 'g2',
    lessonId: 'l1',
    taskId: 't1',
    type: 'practice',
    score: 84,
    comment: '代码小题运行通过，注释可再补充。',
    reviewedAt: '2026-12-15 20:40',
    version: 'V1',
  },
  {
    id: 'g3',
    lessonId: 'l2',
    taskId: 't1',
    type: 'knowledge',
    score: 90,
    comment: '上下文补充完整，回答准确，可作为范例。',
    reviewedAt: '2026-12-19 21:03',
    version: 'V1',
  },
  {
    id: 'g4',
    lessonId: 'l3',
    taskId: 't2',
    type: 'practice',
    score: null,
    comment: '',
    reviewedAt: null,
    version: 'V1',
  },
  {
    id: 'g5',
    lessonId: 'l3',
    taskId: 't4',
    type: 'creation',
    score: null,
    comment: '',
    reviewedAt: null,
    version: 'V1',
  },
]

export const MY_RESOURCES: ResourceItem[] = RESOURCES

export const MY_QUOTA: QuotaRecord[] = [
  {
    id: 'mq1',
    studentId: ME.id,
    taskTitle: '大语言模型的由来 · 随堂练习',
    kind: '课堂',
    usedToken: 305,
    balanceToken: 1695,
    time: '2026-12-15 20:40',
  },
  {
    id: 'mq2',
    studentId: ME.id,
    taskTitle: '提示词与上下文 · 随堂学习',
    kind: '课堂',
    usedToken: 286,
    balanceToken: 1409,
    time: '2026-12-19 21:03',
  },
  {
    id: 'mq3',
    studentId: ME.id,
    taskTitle: '知识库检索代码小题',
    kind: '课堂',
    usedToken: 320,
    balanceToken: 1089,
    time: '2026-12-20 09:12',
  },
]

export const QUOTA_SUMMARY = {
  total: 2000,
  used: 911,
  balance: 1089,
}
