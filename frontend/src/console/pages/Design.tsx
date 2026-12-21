import { useMemo, useState } from 'react'
import { App, Button, Segmented, Select, Tag } from 'antd'
import { Plus } from 'lucide-react'
import { INITIAL_TASKS } from '../data'
import type { AssignmentTask, TaskStatus, TaskType } from '../types'
import { TASK_STATUS_META, TASK_TYPE_META } from '../types'
import TaskModal from '../TaskModal'
import type { TaskPayload } from '../TaskModal'
import { courseTitle, lessonLabel, classTitle } from '../helpers'

type TypeFilter = 'all' | TaskType
type StatusFilter = 'all' | TaskStatus

const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'knowledge', label: '知识学习' },
  { value: 'practice', label: '练习尝试' },
  { value: 'creation', label: '应用创作' },
]

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: '全部状态' },
  { value: 'published', label: '已发布' },
  { value: 'draft', label: '草稿' },
  { value: 'revoked', label: '已撤回' },
]

const TYPE_TAG_COLOR: Record<TaskType, string> = {
  knowledge: 'blue',
  practice: 'cyan',
  creation: 'purple',
}

function nowStamp() {
  const pad = (n: number) => String(n).padStart(2, '0')
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function Design() {
  const { message } = App.useApp()
  const [tasks, setTasks] = useState<AssignmentTask[]>(INITIAL_TASKS)
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<AssignmentTask | null>(null)

  const visible = useMemo(
    () =>
      tasks.filter(
        (task) =>
          (typeFilter === 'all' || task.type === typeFilter) &&
          (statusFilter === 'all' || task.status === statusFilter),
      ),
    [tasks, typeFilter, statusFilter],
  )

  function openCreate() {
    setEditing(null)
    setModalOpen(true)
  }

  function openEdit(task: AssignmentTask) {
    setEditing(task)
    setModalOpen(true)
  }

  function handleSubmit(payload: TaskPayload) {
    if (editing) {
      setTasks((prev) =>
        prev.map((task) =>
          task.id === editing.id ? { ...task, ...payload, updatedAt: nowStamp() } : task,
        ),
      )
      message.success('任务修改已保存')
    } else {
      const created: AssignmentTask = {
        ...payload,
        id: `t${Date.now()}`,
        status: 'published',
        updatedAt: nowStamp(),
      }
      setTasks((prev) => [created, ...prev])
      message.success('任务已发布')
    }
    setModalOpen(false)
    setEditing(null)
  }

  function changeStatus(task: AssignmentTask, status: TaskStatus) {
    setTasks((prev) =>
      prev.map((item) => (item.id === task.id ? { ...item, status, updatedAt: nowStamp() } : item)),
    )
    message.success(status === 'published' ? '任务已重新发布' : status === 'revoked' ? '任务已撤回' : '任务已发布')
  }

  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">教学设计</h1>
          <div className="ab-page-sub">为数字经济 1 班分发知识学习、练习尝试与应用创作任务</div>
        </div>
        <Button type="primary" icon={<Plus size={16} />} onClick={openCreate}>
          新建任务
        </Button>
      </div>

      <div className="ab-filters">
        <Segmented options={TYPE_OPTIONS} value={typeFilter} onChange={(value) => setTypeFilter(value as TypeFilter)} />
        <Select
          style={{ width: 140 }}
          options={STATUS_OPTIONS}
          value={statusFilter}
          onChange={(value) => setStatusFilter(value as StatusFilter)}
        />
      </div>

      {visible.length === 0 ? (
        <div className="ab-empty">当前筛选下暂无任务</div>
      ) : (
        <div className="ab-task-list">
          {visible.map((task) => {
            const bound = TASK_TYPE_META[task.type].lessonBound
            return (
              <article key={task.id} className="ab-card ab-card-hover">
                <div className="ab-card-top">
                  <span className="ab-card-title">{task.title}</span>
                  <span>
                    <Tag color={TYPE_TAG_COLOR[task.type]}>{TASK_TYPE_META[task.type].label}</Tag>
                    <span className={task.required ? 'ab-tag-required' : 'ab-tag-optional'}>
                      {task.required ? '必做' : '选做'}
                    </span>
                    <Tag color={task.status === 'published' ? 'blue' : 'default'}>
                      {TASK_STATUS_META[task.status].label}
                    </Tag>
                  </span>
                </div>

                <div className="ab-card-meta">
                  <span><b>课程</b>{courseTitle(task.courseId)}</span>
                  <span>
                    <b>课节</b>
                    {bound ? lessonLabel(task.lessonId) : '不按课节标明'}
                  </span>
                  <span><b>班级</b>{classTitle(task.classId)}</span>
                  <span><b>截止时间</b>{task.deadline ?? '未设置'}</span>
                  {typeof task.tokenQuota === 'number' && task.tokenQuota > 0 && (
                    <span><b>课堂额度</b>{task.tokenQuota.toLocaleString()} Token/人</span>
                  )}
                </div>

                {task.description && <p className="ab-card-desc">{task.description}</p>}

                {task.evaluation && (
                  <div className="ab-card-eval">
                    <span className="ab-card-eval-label">评价要求</span>
                    <span className="ab-card-eval-text">{task.evaluation}</span>
                  </div>
                )}

                {task.rubric && task.rubric.length > 0 && (
                  <div className="ab-rubric-chips">
                    <span className="ab-rubric-chips-label">评价量表</span>
                    {task.rubric.map((item) => (
                      <span key={item.id} className="ab-rubric-chip">
                        {item.label} {item.weight}%
                      </span>
                    ))}
                  </div>
                )}

                {task.materials.length > 0 && (
                  <div className="ab-materials">
                    {task.materials.map((material) => (
                      <span key={material} className="ab-material">{material}</span>
                    ))}
                  </div>
                )}

                <div className="ab-card-actions">
                  <Button onClick={() => openEdit(task)}>编辑</Button>
                  {task.status === 'published' && (
                    <Button danger onClick={() => changeStatus(task, 'revoked')}>撤回</Button>
                  )}
                  {task.status === 'draft' && (
                    <Button type="primary" onClick={() => changeStatus(task, 'published')}>发布</Button>
                  )}
                  {task.status === 'revoked' && (
                    <Button type="primary" onClick={() => changeStatus(task, 'published')}>重新发布</Button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      <TaskModal
        open={modalOpen}
        initial={editing}
        onCancel={() => {
          setModalOpen(false)
          setEditing(null)
        }}
        onSubmit={handleSubmit}
      />
    </section>
  )
}
