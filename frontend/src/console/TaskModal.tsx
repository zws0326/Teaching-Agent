import { useEffect } from 'react'
import { Button, DatePicker, Form, Input, InputNumber, Modal, Radio, Select } from 'antd'
import { Plus, Trash2 } from 'lucide-react'
import dayjs, { type Dayjs } from 'dayjs'
import { CLASSES, COURSES, LESSONS, MATERIAL_POOL } from './data'
import type { AssignmentTask, RubricDimension, TaskType } from './types'
import { TASK_TYPE_META } from './types'

export type TaskPayload = Omit<AssignmentTask, 'id' | 'status' | 'updatedAt'>

interface TaskModalProps {
  open: boolean
  initial: AssignmentTask | null
  onCancel: () => void
  onSubmit: (payload: TaskPayload) => void
}

interface FormValues {
  type: TaskType
  title: string
  courseId: string
  lessonId: string | null
  classId: string
  deadline: Dayjs | null
  materials: string[]
  description: string
  required: boolean
  evaluation?: string
  tokenQuota?: number | null
  rubric?: RubricDimension[]
}

const TYPE_OPTIONS = (Object.keys(TASK_TYPE_META) as TaskType[]).map((value) => ({
  value,
  label: TASK_TYPE_META[value].label,
}))

/** 与课后批阅 AI 初评分项保持一致的创作量表 */
const CREATION_RUBRIC_PRESET = [
  { label: '功能实现', weight: 45 },
  { label: '证据引用', weight: 35 },
  { label: '迭代改进', weight: 20 },
]

export default function TaskModal({ open, initial, onCancel, onSubmit }: TaskModalProps) {
  const [form] = Form.useForm<FormValues>()
  const type = Form.useWatch('type', form) ?? 'knowledge'
  const courseId = Form.useWatch('courseId', form)
  const rubricValues = Form.useWatch('rubric', form) as RubricDimension[] | undefined
  const rubricWeightSum = (rubricValues ?? []).reduce((sum, item) => sum + (Number(item?.weight) || 0), 0)

  useEffect(() => {
    if (!open) return
    if (initial) {
      form.setFieldsValue({
        type: initial.type,
        title: initial.title,
        courseId: initial.courseId,
        lessonId: initial.lessonId,
        classId: initial.classId,
        deadline: initial.deadline ? dayjs(initial.deadline, 'YYYY-MM-DD HH:mm') : null,
        materials: initial.materials,
        description: initial.description,
        required: initial.required,
        evaluation: initial.evaluation ?? '',
        tokenQuota: initial.tokenQuota ?? null,
        rubric: initial.rubric ?? [],
      })
    } else {
      form.resetFields()
      form.setFieldsValue({
        type: 'knowledge',
        courseId: COURSES[0].id,
        lessonId: null,
        classId: CLASSES[0].id,
        materials: [],
        deadline: null,
        required: true,
        evaluation: '',
        tokenQuota: null,
        rubric: [],
      })
    }
  }, [open, initial, form])

  const bound = TASK_TYPE_META[type].lessonBound
  const lessonOptions = LESSONS.filter((lesson) => lesson.courseId === courseId)

  function handleFinish(values: FormValues) {
    const rubric =
      values.type === 'creation'
        ? (values.rubric ?? [])
            .filter((item) => item.label && item.label.trim())
            .map((item, index) => ({
              id: item.id || `rb-${Date.now()}-${index}`,
              label: item.label.trim(),
              weight: Number(item.weight) || 0,
            }))
        : []

    onSubmit({
      type: values.type,
      title: values.title.trim(),
      courseId: values.courseId,
      lessonId: values.type === 'creation' ? null : values.lessonId,
      classId: values.classId,
      deadline: values.deadline ? values.deadline.format('YYYY-MM-DD HH:mm') : null,
      description: values.description.trim(),
      materials: values.materials,
      required: values.required,
      evaluation: values.evaluation?.trim() || '',
      tokenQuota: values.tokenQuota ?? null,
      rubric,
    })
  }

  return (
    <Modal
      title={initial ? '编辑任务' : '新建任务'}
      open={open}
      onCancel={onCancel}
      width={580}
      className="ab-task-modal"
      footer={
        <>
          <Button onClick={onCancel}>取消</Button>
          <Button type="primary" onClick={() => form.submit()}>
            {initial ? '保存修改' : '发布任务'}
          </Button>
        </>
      }
    >
      <Form form={form} layout="vertical" onFinish={handleFinish} requiredMark="optional">
        <Form.Item label="任务类型" name="type" rules={[{ required: true }]}>
          <Radio.Group options={TYPE_OPTIONS} optionType="button" />
        </Form.Item>
        <div className="ab-modal-hint">{TASK_TYPE_META[type].hint}</div>

        <Form.Item
          label="任务标题"
          name="title"
          rules={[{ required: true, message: '请填写任务标题' }]}
        >
          <Input placeholder="例如：提示词与上下文 · 随堂学习" maxLength={60} />
        </Form.Item>

        <Form.Item label="所属课程" name="courseId" rules={[{ required: true }]}>
          <Select options={COURSES.map((course) => ({ value: course.id, label: course.title }))} />
        </Form.Item>

        {bound && (
          <Form.Item
            label="归属课节"
            name="lessonId"
            rules={[{ required: true, message: '请选择归属课节' }]}
          >
            <Select
              placeholder="选择本节课"
              options={lessonOptions.map((lesson) => ({
                value: lesson.id,
                label: `第 ${lesson.index} 课 · ${lesson.title}`,
              }))}
            />
          </Form.Item>
        )}
        {!bound && <div className="ab-form-lesson-note">创作任务不按课节标明，无需选择课节。</div>}

        <Form.Item label="发放班级" name="classId" rules={[{ required: true }]}>
          <Select options={CLASSES.map((cls) => ({ value: cls.id, label: cls.title }))} />
        </Form.Item>

        <Form.Item label="截止时间" name="deadline">
          <DatePicker showTime format="YYYY-MM-DD HH:mm" style={{ width: '100%' }} />
        </Form.Item>

        <Form.Item label="任务要求" name="required">
          <Radio.Group
            options={[
              { value: true, label: '必做' },
              { value: false, label: '选做' },
            ]}
            optionType="button"
          />
        </Form.Item>

        <Form.Item label="学习资料" name="materials">
          <Select
            mode="multiple"
            placeholder="选择配套课件、视频或文档"
            options={MATERIAL_POOL.map((material) => ({ value: material, label: material }))}
          />
        </Form.Item>

        <Form.Item label="任务说明" name="description">
          <Input.TextArea rows={3} placeholder="说明任务要求、提交方式与注意事项" maxLength={300} />
        </Form.Item>

        <div className="ab-form-section">评价要求与课堂额度</div>

        <Form.Item
          label="评价要求"
          name="evaluation"
          extra="发布时向学生明确评分口径、提交次数与引用要求；模型用量仅用于额度核对，不作为成绩依据。"
        >
          <Input.TextArea
            rows={3}
            placeholder={
              type === 'creation'
                ? '例如：按任务书提交作品与报告，报告中的实验结果需可追溯到当次代码与参数……'
                : '例如：达标分数、可作答次数、是否允许求助 AI 助教等'
            }
            maxLength={400}
            showCount
          />
        </Form.Item>

        {type === 'creation' && (
          <Form.Item label="作品评价量表" required={false}>
            <Form.List name="rubric">
              {(fields, { add, remove }) => (
                <div className="ab-rubric-editor">
                  {fields.map((field) => (
                    <div key={field.key} className="ab-rubric-row">
                      <Form.Item
                        name={[field.name, 'label']}
                        rules={[{ required: true, message: '维度名称' }]}
                        style={{ flex: 1, marginBottom: 8 }}
                      >
                        <Input placeholder="评价维度，如方案设计与技术运用" maxLength={30} />
                      </Form.Item>
                      <Form.Item
                        name={[field.name, 'weight']}
                        rules={[{ required: true, message: '权重' }]}
                        style={{ width: 110, marginBottom: 8 }}
                      >
                        <InputNumber min={0} max={100} addonAfter="%" placeholder="权重" />
                      </Form.Item>
                      <Button
                        type="text"
                        danger
                        icon={<Trash2 size={15} />}
                        onClick={() => remove(field.name)}
                      />
                    </div>
                  ))}
                  <div className="ab-rubric-foot">
                    <span className="ab-rubric-actions">
                      <Button
                        type="dashed"
                        icon={<Plus size={14} />}
                        onClick={() => add({ id: `rb-new-${fields.length}`, label: '', weight: 0 })}
                      >
                        添加维度
                      </Button>
                      <Button
                        type="link"
                        onClick={() =>
                          form.setFieldValue(
                            'rubric',
                            CREATION_RUBRIC_PRESET.map((item, index) => ({
                              id: `rb-preset-${Date.now()}-${index}`,
                              ...item,
                            })),
                          )
                        }
                      >
                        对齐课后评分项（45/35/20）
                      </Button>
                    </span>
                    <span
                      className={
                        rubricWeightSum === 100 ? 'ab-rubric-sum is-ok' : 'ab-rubric-sum is-warn'
                      }
                    >
                      {rubricWeightSum === 0 ? '可手动添加或套用课后评分项' : `权重合计 ${rubricWeightSum}%${rubricWeightSum === 100 ? '' : '，建议为 100%'}`}
                    </span>
                  </div>
                </div>
              )}
            </Form.List>
          </Form.Item>
        )}

        <Form.Item
          label="课堂模型额度（每生）"
          name="tokenQuota"
          extra="按本任务分配给每名学生的 Token 上限，属于课堂必做额度；教师备课额度由学院单独核算。仅作前端演示，后续对接额度服务。"
        >
          <InputNumber
            min={0}
            step={100}
            style={{ width: '100%' }}
            placeholder="例如：2000"
            addonAfter="Token / 人"
          />
        </Form.Item>
      </Form>
    </Modal>
  )
}
