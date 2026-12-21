import type {
  AssignmentTask,
  ClassGroup,
  ClassMember,
  Course,
  GradeRow,
  Lesson,
  QuotaRecord,
  ReportCard,
  ResourceItem,
  Student,
  Submission,
} from './types'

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

export const MATERIAL_POOL = [
  '课件 PPT',
  '讲解视频',
  '阅读文档',
  '数据集素材',
  '代码示例',
  '创作任务书',
  '报告模板',
]

export const STUDENTS: Student[] = [
  { id: 's1', name: '李明', studentNo: '20230101' },
  { id: 's2', name: '王芳', studentNo: '20230102' },
  { id: 's3', name: '张伟', studentNo: '20230103' },
  { id: 's4', name: '刘洋', studentNo: '20230104' },
  { id: 's5', name: '陈静', studentNo: '20230105' },
  { id: 's6', name: '杨帆', studentNo: '20230106' },
  { id: 's7', name: '赵磊', studentNo: '20230107' },
  { id: 's8', name: '周敏', studentNo: '20230108' },
]

export const CLASS_MEMBERS: ClassMember[] = [
  { id: 'm1', studentId: 's1', role: '学生', joinedAt: '2026-02-18', active: true },
  { id: 'm2', studentId: 's2', role: '学生', joinedAt: '2026-02-18', active: true },
  { id: 'm3', studentId: 's3', role: '学生', joinedAt: '2026-02-18', active: true },
  { id: 'm4', studentId: 's4', role: '学生', joinedAt: '2026-02-18', active: true },
  { id: 'm5', studentId: 's5', role: '学生', joinedAt: '2026-02-19', active: true },
  { id: 'm6', studentId: 's6', role: '学生', joinedAt: '2026-02-19', active: true },
  { id: 'm7', studentId: 's7', role: '学生', joinedAt: '2026-02-20', active: false },
  { id: 'm8', studentId: 's8', role: '学生', joinedAt: '2026-02-20', active: true },
]

export const RESOURCES: ResourceItem[] = [
  { id: 'r1', title: '提示词与上下文 · 课件 PPT', kind: '课件', courseId: 'c1', lessonId: 'l2', updatedAt: '2026-12-19 18:20', size: '4.2 MB' },
  { id: 'r2', title: '提示词工程讲解视频', kind: '视频', courseId: 'c1', lessonId: 'l2', updatedAt: '2026-12-19 18:05', size: '86.5 MB' },
  { id: 'r3', title: 'RAG 知识库智能体 · 讲义', kind: '文档', courseId: 'c1', lessonId: 'l3', updatedAt: '2026-12-18 15:40', size: '1.8 MB' },
  { id: 'r4', title: '知识库检索代码示例', kind: '文档', courseId: 'c1', lessonId: 'l3', updatedAt: '2026-12-18 15:12', size: '320 KB' },
  { id: 'r5', title: 'AI 与计算思维 · 阅读文档', kind: '文档', courseId: 'c2', lessonId: 'l4', updatedAt: '2026-12-17 09:30', size: '960 KB' },
  { id: 'r6', title: '通识基础导学视频', kind: '视频', courseId: 'c2', lessonId: 'l4', updatedAt: '2026-12-16 20:11', size: '54.0 MB' },
  {
    id: 'r7',
    title: '注意力机制交互演示.html',
    kind: '互动网页',
    courseId: 'c1',
    lessonId: 'l2',
    updatedAt: '2026-12-20 10:12',
    size: '1.1 MB',
    knowledgePoint: '上下文窗口与注意力权重',
    source: 'ai',
    initialConfig: '预设示例：“猫追老鼠”句中的指代关系；可切换注意力头并查看权重连线。',
  },
  {
    id: 'r8',
    title: 'Token 用量模拟计算器',
    kind: '交互组件',
    courseId: 'c1',
    lessonId: 'l3',
    updatedAt: '2026-12-20 09:40',
    size: '组件 v1.2',
    knowledgePoint: '模型调用与额度计量',
    source: 'market',
    initialConfig: '初始课堂额度 2,000 Token；示例问答输入 180 / 输出 140 Token，支持教师预设单价与班级人数。',
  },
]

export const SUBMISSIONS: Submission[] = [
  { id: 'sb1', studentId: 's1', taskId: 't2', submittedAt: '2026-12-20 09:12', duration: '35 分钟', status: 'pending', score: null, comment: '', versions: ['V1'] },
  { id: 'sb2', studentId: 's2', taskId: 't2', submittedAt: '2026-12-20 09:48', duration: '42 分钟', status: 'pending', score: null, comment: '', versions: ['V1'] },
  { id: 'sb3', studentId: 's3', taskId: 't1', submittedAt: '2026-12-19 21:03', duration: '28 分钟', status: 'reviewed', score: 92, comment: '上下文补充完整，回答准确，可作为范例。', versions: ['V1', 'V2'] },
  { id: 'sb4', studentId: 's4', taskId: 't1', submittedAt: '2026-12-19 20:41', duration: '31 分钟', status: 'reviewed', score: 85, comment: '基本达标，注意补充提示词中的约束条件。', versions: ['V1'] },
  { id: 'sb5', studentId: 's5', taskId: 't4', submittedAt: '2026-12-19 18:26', duration: '2 小时 10 分', status: 'pending', score: null, comment: '', versions: ['V1'] },
  { id: 'sb6', studentId: 's6', taskId: 't4', submittedAt: '2026-12-19 17:55', duration: '1 小时 48 分', status: 'reviewed', score: 88, comment: '方案清晰，作品完成度较高，可继续打磨交互细节。', versions: ['V1', 'V2'] },
]

export const GRADES: GradeRow[] = [
  { studentId: 's1', knowledge: 90, practice: 86, creation: null, average: 88 },
  { studentId: 's2', knowledge: 88, practice: 91, creation: 84, average: 88 },
  { studentId: 's3', knowledge: 92, practice: 79, creation: 87, average: 86 },
  { studentId: 's4', knowledge: 85, practice: 82, creation: null, average: 84 },
  { studentId: 's5', knowledge: 78, practice: null, creation: 81, average: 80 },
  { studentId: 's6', knowledge: 91, practice: 88, creation: 88, average: 89 },
  { studentId: 's7', knowledge: 83, practice: 80, creation: null, average: 82 },
  { studentId: 's8', knowledge: 87, practice: 84, creation: 85, average: 85 },
]

export const QUOTA_RECORDS: QuotaRecord[] = [
  { id: 'q1', studentId: 's1', taskTitle: '知识库检索代码小题', kind: '课堂', usedToken: 320, balanceToken: 1089, time: '2026-12-20 09:12' },
  { id: 'q2', studentId: 's2', taskTitle: '知识库检索代码小题', kind: '课堂', usedToken: 410, balanceToken: 1590, time: '2026-12-20 09:48' },
  { id: 'q3', studentId: null, taskTitle: '提示词与上下文课件备课', kind: '备课', usedToken: 1260, balanceToken: 3740, time: '2026-12-19 16:30' },
  { id: 'q4', studentId: 's3', taskTitle: '提示词与上下文 · 随堂学习', kind: '课堂', usedToken: 286, balanceToken: 1714, time: '2026-12-19 21:03' },
  { id: 'q5', studentId: 's6', taskTitle: '自选主题智能体小项目', kind: '课堂', usedToken: 530, balanceToken: 1470, time: '2026-12-19 17:55' },
  { id: 'q6', studentId: 's1', taskTitle: '自由探索 · 智能体创意问答', kind: '自由探索', usedToken: 120, balanceToken: 380, time: '2026-12-20 12:05' },
]

export const REPORT_CARDS: ReportCard[] = [
  {
    id: 'rp1',
    title: 'RAG 知识库智能体',
    courseTitle: '数字经济与智能体实训',
    lesson: '第 3 课',
    version: 'V1',
    tag: '待学习',
    steps: [
      { key: 'publish', label: '发布课节', caption: '已发布 V1', state: 'done' },
      { key: 'progress', label: '学习进度', caption: '待学习', state: 'todo' },
      { key: 'submit', label: '实验提交', caption: '待提交', state: 'todo' },
      { key: 'feedback', label: '教师反馈', caption: '等待提交', state: 'todo' },
    ],
  },
  {
    id: 'rp2',
    title: '提示词与上下文',
    courseTitle: '数字经济与智能体实训',
    lesson: '第 2 课',
    version: 'V1',
    tag: '进行中',
    steps: [
      { key: 'publish', label: '发布课节', caption: '已发布 V1', state: 'done' },
      { key: 'progress', label: '学习进度', caption: '68%', state: 'done' },
      { key: 'submit', label: '实验提交', caption: '待提交', state: 'todo' },
      { key: 'feedback', label: '教师反馈', caption: '等待提交', state: 'todo' },
    ],
  },
]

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
    required: true,
    evaluation: '随堂检测需达到 80 分；可多次作答，以最后一次成绩为准。作答时可向 AI 助教提问，但需自行完成答案。',
    tokenQuota: 500,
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
    required: true,
    evaluation: '代码需可从头运行，检索结果正确，并保留运行输出截图；鼓励先独立调试，再向 AI 助教提问。模型调用用量仅作额度核对，不作为评分依据。',
    tokenQuota: 800,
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
    required: false,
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
    materials: ['创作任务书', '报告模板'],
    required: true,
    evaluation:
      '按任务书要求提交可演示作品与项目报告；报告中引用的实验结果需可追溯到当次运行的代码与参数。评价维度与课后 AI 初评一致：功能实现 45 分、证据引用 35 分、迭代改进 20 分，教师结合历次版本复核。',
    rubric: [
      { id: 'rb1', label: '功能实现', weight: 45 },
      { id: 'rb2', label: '证据引用', weight: 35 },
      { id: 'rb3', label: '迭代改进', weight: 20 },
    ],
    tokenQuota: 2000,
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
    required: false,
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
    required: false,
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
    required: false,
    status: 'draft',
    updatedAt: '2026-12-19 10:02',
  },
]
