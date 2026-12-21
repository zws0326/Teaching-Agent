import { useMemo, useState } from 'react'
import { Select, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { BookMarked, CheckCircle2, Clock3, Medal } from 'lucide-react'
import { COURSES, INITIAL_TASKS, LESSONS } from '../../console/data'
import type { LessonGrade } from '../student-data'
import { LESSON_GRADES } from '../student-data'
import { TASK_TYPE_META } from '../../console/types'
import type { TaskType } from '../../console/types'

function level(score: number | null): { label: string; color: string } {
  if (score === null) return { label: '待批阅', color: 'gold' }
  if (score >= 88) return { label: '优秀', color: 'geekblue' }
  if (score >= 80) return { label: '良好', color: 'blue' }
  return { label: '待提高', color: 'gold' }
}

const TYPE_TAG_COLOR: Record<TaskType, string> = {
  knowledge: 'blue',
  practice: 'cyan',
  creation: 'purple',
}

function lessonOf(lessonId: string | null) {
  return LESSONS.find((l) => l.id === lessonId)
}

function gradeCourseId(row: LessonGrade) {
  if (row.lessonId) return lessonOf(row.lessonId)?.courseId
  return INITIAL_TASKS.find((task) => task.id === row.taskId)?.courseId
}

export default function Grades() {
  const [courseId, setCourseId] = useState<string>('all')
  const [lessonId, setLessonId] = useState<string>('all')

  const courseLessons = useMemo(
    () => LESSONS.filter((l) => courseId === 'all' || l.courseId === courseId),
    [courseId],
  )

  const visible = useMemo(
    () =>
      LESSON_GRADES.filter(
        (row) =>
          (courseId === 'all' || gradeCourseId(row) === courseId) &&
          (lessonId === 'all' || row.lessonId === lessonId),
      ),
    [courseId, lessonId],
  )

  const reviewed = LESSON_GRADES.filter((g) => g.score !== null)
  const average = reviewed.length
    ? Math.round(reviewed.reduce((sum, g) => sum + (g.score ?? 0), 0) / reviewed.length)
    : null
  const pending = LESSON_GRADES.filter((g) => g.score === null).length

  const summary = [
    { label: '平均成绩', value: average === null ? '—' : String(average), icon: Medal },
    { label: '已批阅', value: String(reviewed.length), icon: CheckCircle2 },
    { label: '待批阅 / 进行中', value: String(pending), icon: Clock3 },
    { label: '在读课程', value: String(COURSES.length), icon: BookMarked },
  ]

  const columns: ColumnsType<LessonGrade> = [
    {
      title: '课节',
      dataIndex: 'lessonId',
      render: (id: string | null, row: LessonGrade) => {
        if (!TASK_TYPE_META[row.type].lessonBound || !id) return '不按课节标明'
        const lesson = lessonOf(id)
        return lesson ? `第 ${lesson.index} 课 · ${lesson.title}` : '不按课节标明'
      },
    },
    {
      title: '任务',
      dataIndex: 'taskId',
      render: (id: string, row: LessonGrade) =>
        row.title ?? INITIAL_TASKS.find((t) => t.id === id)?.title ?? '—',
    },
    {
      title: '类型',
      dataIndex: 'type',
      render: (type: TaskType) => (
        <Tag color={TYPE_TAG_COLOR[type]}>{TASK_TYPE_META[type].label}</Tag>
      ),
    },
    {
      title: '得分',
      dataIndex: 'score',
      render: (score: number | null) => (score === null ? '—' : score),
    },
    {
      title: '评定',
      dataIndex: 'score',
      render: (score: number | null) => {
        const meta = level(score)
        return <Tag color={meta.color}>{meta.label}</Tag>
      },
    },
    {
      title: '教师评语',
      dataIndex: 'comment',
      render: (comment: string) => comment || '—',
    },
    {
      title: '批阅时间',
      dataIndex: 'reviewedAt',
      render: (time: string | null) => time ?? '—',
    },
    {
      title: '版本',
      dataIndex: 'version',
    },
  ]

  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">成绩查询</h1>
          <div className="ab-page-sub">按课程与课节查看本人任务得分、评定与教师评语</div>
        </div>
      </div>

      <div className="ab-grade-summary">
        {summary.map((item) => (
          <div key={item.label} className="ab-stat-card">
            <span className="ab-stat-icon"><item.icon size={20} /></span>
            <div>
              <div className="ab-stat-value">{item.value}</div>
              <div className="ab-stat-label">{item.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="ab-filters">
        <Select
          style={{ width: 200 }}
          value={courseId}
          onChange={(value) => {
            setCourseId(value)
            setLessonId('all')
          }}
          options={[
            { value: 'all', label: '全部课程' },
            ...COURSES.map((c) => ({ value: c.id, label: c.title })),
          ]}
        />
        <Select
          style={{ width: 220 }}
          value={lessonId}
          onChange={(value) => setLessonId(value)}
          options={[
            { value: 'all', label: '全部课节' },
            ...courseLessons.map((l) => ({ value: l.id, label: `第 ${l.index} 课 · ${l.title}` })),
          ]}
        />
      </div>

      <div className="ab-quota-note ab-grade-boundary">
        这里展示各课节单次任务得分与评语；课程综合成绩由课后成绩模块按知识 20%、练习 30%、创作 50% 汇总后发布。
      </div>

      <div className="ab-card ab-table-card">
        <Table<LessonGrade>
          rowKey="id"
          columns={columns}
          dataSource={visible}
          pagination={false}
        />
      </div>
    </section>
  )
}
