import type { AssignmentTask, ClassGroup, Course, Lesson } from './types'

export const COURSES: Course[] = [
  { id: 'c1', title: '数字经济与智能体实训' },
  { id: 'c2', title: '人工智能通识基础' },
]

export const CLASSES: ClassGroup[] = [
  { id: 'cl1', title: '数字经济 1 班' },
]

export const LESSONS: Lesson[] = [
  { id: 'l1', courseId: 'c1', index: 1, title: '大语言模型的由来' },
  { id: 'l2', courseId: 'c1', index: 2, title: '提示词与上下文' },
  { id: 'l3', courseId: 'c1', index: 3, title: 'RAG 知识库智能体' },
  { id: 'l4', courseId: 'c2', index: 1, title: 'AI 与计算思维' },
]

export const MATERIAL_POOL = ['课件 PPT', '讲解视频', '阅读文档', '数据集素材', '代码示例']

export const INITIAL_TASKS: AssignmentTask[] = [
  {
    id: 't1',
    type: 'knowledge',
    title: '提示词与上下文 · 随堂学习',
    courseId: 'c1',
    lessonId: 'l2',
    classId: 'cl1',
    deadline: '2026-12-25 23:59',
    description: '阅读提示词与上下文课件，完成 AI 随堂出题，答题通过后进入下一学习节点。',
    materials: ['课件 PPT', '讲解视频'],
    status: 'published',
    updatedAt: '2026-12-19 18:20',
  },
  {
    id: 't2',
    type: 'practice',
    title: '知识库检索代码小题',
    courseId: 'c1',
    lessonId: 'l3',
    classId: 'cl1',
    deadline: '2026-12-26 23:59',
    description: '在 Jupyter 环境完成知识库检索代码小题，提交可运行的代码与结果截图。',
    materials: ['代码示例'],
    status: 'published',
    updatedAt: '2026-12-19 17:42',
  },
  {
    id: 't3',
    type: 'practice',
    title: 'RAG 智能体搭建练习',
    courseId: 'c1',
    lessonId: 'l3',
    classId: 'cl1',
    deadline: null,
    description: '在 Agent 画布上搭一个 RAG 知识库智能体，完成节点连线即可提交。',
    materials: [],
    status: 'draft',
    updatedAt: '2026-12-19 16:05',
  },
  {
    id: 't4',
    type: 'creation',
    title: '自选主题智能体小项目',
    courseId: 'c1',
    lessonId: null,
    classId: 'cl1',
    deadline: '2026-12-30 23:59',
    description: '围绕自选主题完成一个智能体小项目：先提交方案设计，再实现作品，最后提交教师评价。',
    materials: ['阅读文档'],
    status: 'published',
    updatedAt: '2026-12-18 20:11',
  },
  {
    id: 't5',
    type: 'knowledge',
    title: 'AI 与计算思维 · 章节阅读',
    courseId: 'c2',
    lessonId: 'l4',
    classId: 'cl1',
    deadline: '2026-12-22 23:59',
    description: '阅读 AI 与计算思维章节，完成随堂检测题。',
    materials: ['阅读文档'],
    status: 'revoked',
    updatedAt: '2026-12-17 09:30',
  },
  {
    id: 't6',
    type: 'practice',
    title: '知识库应用问答练习',
    courseId: 'c2',
    lessonId: 'l4',
    classId: 'cl1',
    deadline: null,
    description: '调用知识库接口完成一次问答应用练习，记录调用过程与回答效果。',
    materials: ['代码示例', '数据集素材'],
    status: 'draft',
    updatedAt: '2026-12-19 11:26',
  },
  {
    id: 't7',
    type: 'creation',
    title: '个人 AI 辅助作品创作',
    courseId: 'c2',
    lessonId: null,
    classId: 'cl1',
    deadline: null,
    description: '结合课程内容创作一个个人 AI 辅助作品，提交方案与成品供教师点评。',
    materials: [],
    status: 'draft',
    updatedAt: '2026-12-19 10:02',
  },
]
