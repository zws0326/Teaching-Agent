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

/** 作品评价量表维度（应用创作等综合任务使用） */
export interface RubricDimension {
  id: string
  label: string
  /** 权重，单位 %，同一任务各维度合计建议为 100 */
  weight: number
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
  /** 必做任务 / 选做任务 */
  required: boolean
  /** 评价要求：教师发布时填写的评分口径与提交要求 */
  evaluation?: string
  /** 作品评价量表，主要用于应用创作任务 */
  rubric?: RubricDimension[]
  /** 本任务分配给每名学生的课堂模型额度上限（Token，演示字段，后续接额度服务） */
  tokenQuota?: number | null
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

export interface Student {
  id: string
  name: string
  studentNo: string
}

export type ResourceKind = '课件' | '视频' | '文档' | '互动网页' | '交互组件'

export type ResourceSource = 'import' | 'ai' | 'market' | 'builtin'

export interface ResourceItem {
  id: string
  title: string
  kind: ResourceKind
  courseId: string
  lessonId: string | null
  updatedAt: string
  size: string
  /** 更细的知识点名称；缺省时以归属课节作为知识节点 */
  knowledgePoint?: string
  /** 互动组件/网页的初始条件或预设参数 */
  initialConfig?: string
  /** 来源：本地上传、备课智能体生成、课程市场或内置 */
  source?: ResourceSource
}

export type SubmissionStatus = 'pending' | 'reviewed'

export interface Submission {
  id: string
  studentId: string
  taskId: string
  submittedAt: string
  duration: string
  status: SubmissionStatus
  score: number | null
  comment: string
  versions: string[]
}

export interface GradeRow {
  studentId: string
  knowledge: number | null
  practice: number | null
  creation: number | null
  average: number | null
}

export type QuotaKind = '备课' | '课堂' | '自由探索'

export interface QuotaRecord {
  id: string
  studentId: string | null
  taskTitle: string
  kind: QuotaKind
  usedToken: number
  balanceToken: number
  time: string
}

export interface ClassMember {
  id: string
  studentId: string
  role: string
  joinedAt: string
  active: boolean
}

export type ReportStepState = 'done' | 'todo'

export interface ReportStep {
  key: string
  label: string
  caption: string
  state: ReportStepState
}

export interface ReportCard {
  id: string
  title: string
  courseTitle: string
  lesson: string
  version: string
  tag: string
  steps: ReportStep[]
}
