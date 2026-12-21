import { useMemo, useState } from 'react'
import { App, Button, Drawer, Segmented, Select, Tag } from 'antd'
import { ClipboardList } from 'lucide-react'
import type { AssignmentTask, TaskType } from '../../console/types'
import { TASK_TYPE_META } from '../../console/types'
import { courseTitle, lessonLabel } from '../../console/helpers'
import type { MyTask, TaskState } from '../student-data'
import { TASK_STATE_META, MY_TASKS } from '../student-data'

type TypeFilter = 'all' | TaskType
type StateFilter = 'all' | TaskState

const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'knowledge', label: '知识学习' },
  { value: 'practice', label: '练习尝试' },
  { value: 'creation', label: '应用创作' },
]

const STATE_OPTIONS: { value: StateFilter; label: string }[] = [
  { value: 'all', label: '全部状态' },
  { value: 'todo', label: '待开始' },
  { value: 'doing', label: '进行中' },
  { value: 'submitted', label: '待批阅' },
  { value: 'reviewed', label: '已批阅' },
]

const TYPE_TAG_COLOR: Record<TaskType, string> = {
  knowledge: 'blue',
  practice: 'cyan',
  creation: 'purple',
}

function primaryAction(item: MyTask) {
  switch (item.state) {
    case 'todo':
      return { label: '开始学习', type: 'primary' as const }
    case 'doing':
      return { label: '继续作答', type: 'primary' as const }
    case 'submitted':
      return { label: '查看提交', type: 'default' as const }
    case 'reviewed':
      return { label: '查看反馈', type: 'default' as const }
  }
}

export default function Tasks() {
  const { message } = App.useApp()
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [stateFilter, setStateFilter] = useState<StateFilter>('all')
  const [detailTask, setDetailTask] = useState<AssignmentTask | null>(null)

  const visible = useMemo(
    () =>
      MY_TASKS.filter(
        (item) =>
          (typeFilter === 'all' || item.task.type === typeFilter) &&
          (stateFilter === 'all' || item.state === stateFilter),
      ),
    [typeFilter, stateFilter],
  )

  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">学习任务</h1>
          <div className="ab-page-sub">教师下发的知识学习、练习尝试与应用创作任务</div>
        </div>
      </div>

      <div className="ab-filters">
        <Segmented options={TYPE_OPTIONS} value={typeFilter} onChange={(value) => setTypeFilter(value as TypeFilter)} />
        <Select
          style={{ width: 140 }}
          options={STATE_OPTIONS}
          value={stateFilter}
          onChange={(value) => setStateFilter(value as StateFilter)}
        />
      </div>

      {visible.length === 0 ? (
        <div className="ab-empty">当前筛选下暂无任务</div>
      ) : (
        <div className="ab-task-list">
          {visible.map((item) => {
            const { task, state, progress } = item
            const action = primaryAction(item)
            return (
              <article key={task.id} className="ab-card ab-card-hover">
                <div className="ab-card-top">
                  <span className="ab-card-title">{task.title}</span>
                  <span>
                    <Tag color={TYPE_TAG_COLOR[task.type]}>{TASK_TYPE_META[task.type].label}</Tag>
                    <span className={task.required ? 'ab-tag-required' : 'ab-tag-optional'}>
                      {task.required ? '必做' : '选做'}
                    </span>
                    <Tag color={TASK_STATE_META[state].color}>{TASK_STATE_META[state].label}</Tag>
                  </span>
                </div>

                <div className="ab-card-meta">
                  <span><b>课程</b>{courseTitle(task.courseId)}</span>
                  <span><b>课节</b>{TASK_TYPE_META[task.type].lessonBound ? lessonLabel(task.lessonId) : '不按课节标明'}</span>
                  <span><b>截止时间</b>{task.deadline ?? '未设置'}</span>
                  {typeof task.tokenQuota === 'number' && task.tokenQuota > 0 && (
                    <span><b>课堂额度</b>{task.tokenQuota.toLocaleString()} Token/人</span>
                  )}
                </div>

                {task.description && <p className="ab-card-desc">{task.description}</p>}

                {task.materials.length > 0 && (
                  <div className="ab-materials">
                    {task.materials.map((material) => (
                      <span key={material} className="ab-material">{material}</span>
                    ))}
                  </div>
                )}

                {(state === 'doing' || state === 'todo') && (
                  <div className="ab-progress">
                    <div className="ab-progress-track">
                      <div className="ab-progress-bar" style={{ width: `${progress}%` }} />
                    </div>
                    <span className="ab-progress-value">{progress}%</span>
                  </div>
                )}

                <div className="ab-card-actions">
                  <Button icon={<ClipboardList size={15} />} onClick={() => setDetailTask(task)}>
                    任务要求
                  </Button>
                  <Button
                    type={action.type}
                    onClick={() => message.info(`演示数据：${action.label}「${task.title}」`)}
                  >
                    {action.label}
                  </Button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <Drawer
        title="任务要求"
        width={460}
        open={detailTask !== null}
        onClose={() => setDetailTask(null)}
        footer={
          <Button type="primary" block onClick={() => setDetailTask(null)}>
            我知道了
          </Button>
        }
      >
        {detailTask && (
          <div className="ab-detail">
            <div className="ab-detail-head">
              <span className="ab-card-title">{detailTask.title}</span>
              <span>
                <Tag color={TYPE_TAG_COLOR[detailTask.type]}>
                  {TASK_TYPE_META[detailTask.type].label}
                </Tag>
                <span className={detailTask.required ? 'ab-tag-required' : 'ab-tag-optional'}>
                  {detailTask.required ? '必做' : '选做'}
                </span>
              </span>
            </div>

            <div className="ab-detail-grid">
              <div><b>课程</b>{courseTitle(detailTask.courseId)}</div>
              <div>
                <b>课节</b>
                {TASK_TYPE_META[detailTask.type].lessonBound
                  ? lessonLabel(detailTask.lessonId)
                  : '不按课节标明'}
              </div>
              <div><b>截止时间</b>{detailTask.deadline ?? '未设置'}</div>
              {typeof detailTask.tokenQuota === 'number' && detailTask.tokenQuota > 0 && (
                <div><b>课堂额度</b>{detailTask.tokenQuota.toLocaleString()} Token/人</div>
              )}
            </div>

            {detailTask.description && (
              <div className="ab-detail-block">
                <div className="ab-detail-label">任务说明</div>
                <p>{detailTask.description}</p>
              </div>
            )}

            {detailTask.materials.length > 0 && (
              <div className="ab-detail-block">
                <div className="ab-detail-label">配套资料</div>
                <div className="ab-materials">
                  {detailTask.materials.map((material) => (
                    <span key={material} className="ab-material">{material}</span>
                  ))}
                </div>
              </div>
            )}

            {detailTask.evaluation && (
              <div className="ab-detail-block">
                <div className="ab-detail-label">评价要求</div>
                <p>{detailTask.evaluation}</p>
              </div>
            )}

            {detailTask.rubric && detailTask.rubric.length > 0 && (
              <div className="ab-detail-block">
                <div className="ab-detail-label">作品评价量表</div>
                <div className="ab-rubric-list">
                  {detailTask.rubric.map((item) => (
                    <div key={item.id} className="ab-rubric-item">
                      <div className="ab-rubric-item-top">
                        <span>{item.label}</span>
                        <b>{item.weight}%</b>
                      </div>
                      <div className="ab-rubric-track">
                        <div className="ab-rubric-bar" style={{ width: `${item.weight}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="ab-quota-note">
              额度仅用于 AI 助教调用计量与课堂资源分配，模型用量不作为课程成绩依据；额度不足时可向教师申请追加。
            </div>
          </div>
        )}
      </Drawer>
    </section>
  )
}
