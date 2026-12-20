import { App, Button, Tag } from 'antd'
import { ArrowUpRight, BookMarked, ClipboardList, FolderUp, Medal } from 'lucide-react'
import { COURSES } from '../../console/data'
import { courseTitle } from '../../console/helpers'
import { LESSON_GRADES, MY_COURSES, MY_SUBMISSIONS, MY_TASKS } from '../student-data'

export default function Courses() {
  const { message } = App.useApp()

  const reviewed = LESSON_GRADES.filter((g) => g.score !== null)
  const average = reviewed.length
    ? Math.round(reviewed.reduce((sum, g) => sum + (g.score ?? 0), 0) / reviewed.length)
    : null

  const stats = [
    { key: 'courses', label: '在读课程', value: String(MY_COURSES.length), icon: BookMarked },
    {
      key: 'doing',
      label: '待完成任务',
      value: String(MY_TASKS.filter((t) => t.state === 'todo' || t.state === 'doing').length),
      icon: ClipboardList,
    },
    { key: 'submitted', label: '累计提交', value: String(MY_SUBMISSIONS.length), icon: FolderUp },
    { key: 'average', label: '平均成绩', value: average === null ? '—' : String(average), icon: Medal },
  ]

  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">我的课程</h1>
          <div className="ab-page-sub">已授权课程、任课教师与个人学习进度</div>
        </div>
      </div>

      <div className="ab-stat-grid">
        {stats.map((stat) => (
          <div key={stat.key} className="ab-stat-card">
            <span className="ab-stat-icon"><stat.icon size={20} /></span>
            <div>
              <div className="ab-stat-value">{stat.value}</div>
              <div className="ab-stat-label">{stat.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="ab-section-title">已选课程</div>
      <div className="ab-course-grid">
        {MY_COURSES.map((enrolled) => {
          const course = COURSES.find((c) => c.id === enrolled.id)
          const courseTasks = MY_TASKS.filter((t) => t.task.courseId === enrolled.id)
          const submitted = courseTasks.filter((t) => t.state === 'submitted' || t.state === 'reviewed').length
          return (
            <div key={enrolled.id} className="ab-card ab-card-hover">
              <div className="ab-card-top">
                <span className="ab-card-title">{course?.title ?? courseTitle(enrolled.id)}</span>
                {enrolled.status === 'active' ? (
                  <Tag color="blue">进行中</Tag>
                ) : (
                  <Tag color="default">已结课</Tag>
                )}
              </div>
              <div className="ab-course-meta">
                <span><b>任课教师</b>{enrolled.teacher}</span>
                <span><b>选课时间</b>{enrolled.enrolledAt}</span>
                <span><b>任务</b>{courseTasks.length} 项</span>
                <span><b>已提交</b>{submitted} 项</span>
              </div>
              {courseTasks.length === 0 && (
                <p className="ab-card-desc">暂无新任务，等待教师发布。</p>
              )}
              <div className="ab-progress">
                <div className="ab-progress-track">
                  <div className="ab-progress-bar" style={{ width: `${enrolled.progress}%` }} />
                </div>
                <span className="ab-progress-value">{enrolled.progress}%</span>
              </div>
              <div className="ab-card-actions">
                <Button
                  type={enrolled.status === 'active' ? 'primary' : 'default'}
                  onClick={() => message.info('演示数据：进入课程学习')}
                >
                  {enrolled.status === 'active' ? '进入课程' : '查看课程'} <ArrowUpRight size={15} />
                </Button>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
