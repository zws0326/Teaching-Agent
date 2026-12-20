import { useEffect } from 'react'
import { Button, DatePicker, Form, Input, Modal, Radio, Select } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { CLASSES, COURSES, LESSONS, MATERIAL_POOL } from './data'
import type { AssignmentTask, TaskType } from './types'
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
}

const TYPE_OPTIONS = (Object.keys(TASK_TYPE_META) as TaskType[]).map((value) => ({
  value,
  label: TASK_TYPE_META[value].label,
}))

export default function TaskModal({ open, initial, onCancel, onSubmit }: TaskModalProps) {
  const [form] = Form.useForm<FormValues>()
  const type = Form.useWatch('type', form) ?? 'knowledge'
  const courseId = Form.useWatch('courseId', form)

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
      })
    }
  }, [open, initial, form])

  const bound = TASK_TYPE_META[type].lessonBound
  const lessonOptions = LESSONS.filter((lesson) => lesson.courseId === courseId)

  function handleFinish(values: FormValues) {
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
    })
  }

  return (
    <Modal
      title={initial ? '编辑任务' : '新建任务'}
      open={open}
      onCancel={onCancel}
      width={520}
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
      </Form>
    </Modal>
  )
}
