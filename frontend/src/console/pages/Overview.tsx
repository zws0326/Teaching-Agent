import { App, Button } from 'antd'
import {
  ArrowUpRight,
  ChartLine,
  ClipboardCheck,
  FileText,
  Users,
} from 'lucide-react'
import { COURSES, INITIAL_TASKS, STUDENTS, SUBMISSIONS } from '../data'

const STATS = [
  { key: 'students', label: '在册学生', value: String(STUDENTS.length * 5 + 2), icon: Users },
  { key: 'tasks', label: '已发布任务', value: String(INITIAL_TASKS.filter((t) => t.status === 'published').length), icon: FileText },
  { key: 'pending', label: '待批阅提交', value: String(SUBMISSIONS.filter((s) => s.status === 'pending').length), icon: ClipboardCheck },
  { key: 'progress', label: '平均学习进度', value: '68%', icon: ChartLine },
]

const COURSE_PROGRESS: Record<string, number> = { c1: 68, c2: 45 }

const ACTIVITIES = [
  { text: '李明 提交了「知识库检索代码小题」', time: '今天 09:12' },
  { text: '王芳 提交了「知识库检索代码小题」', time: '今天 09:48' },
  { text: '教师 发布了「提示词与上下文 · 随堂学习」', time: '昨天 18:20' },
  { text: '周敏 提交了「自选主题智能体小项目」', time: '昨天 17:55' },
]

export default function Overview() {
  const { message } = App.useApp()

  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">课堂概览</h1>
          <div className="ab-page-sub">数字经济 1 班 · 本学期教学概况一览</div>
        </div>
      </div>

      <div className="ab-stat-grid">
        {STATS.map((stat) => (
          <div key={stat.key} className="ab-stat-card">
            <span className="ab-stat-icon"><stat.icon size={20} /></span>
            <div>
              <div className="ab-stat-value">{stat.value}</div>
              <div className="ab-stat-label">{stat.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="ab-section-title">进行中的课程</div>
      <div className="ab-course-grid">
        {COURSES.map((course) => {
          const progress = COURSE_PROGRESS[course.id] ?? 0
          const taskCount = INITIAL_TASKS.filter((t) => t.courseId === course.id).length
          return (
            <div key={course.id} className="ab-card ab-course-card">
              <div className="ab-card-top">
                <span className="ab-card-title">{course.title}</span>
                <Button type="text" onClick={() => message.info('演示数据：进入课程')}>
                  进入 <ArrowUpRight size={15} />
                </Button>
              </div>
              <div className="ab-course-meta">
                <span>发布任务 {taskCount}</span>
                <span>提交 {SUBMISSIONS.length} 份</span>
              </div>
              <div className="ab-progress">
                <div className="ab-progress-track">
                  <div className="ab-progress-bar" style={{ width: `${progress}%` }} />
                </div>
                <span className="ab-progress-value">{progress}%</span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="ab-section-title">最近动态</div>
      <div className="ab-card ab-activity-list">
        {ACTIVITIES.map((activity, index) => (
          <div key={index} className="ab-activity-item">
            <span className="ab-activity-dot" />
            <span className="ab-activity-text">{activity.text}</span>
            <span className="ab-activity-time">{activity.time}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
