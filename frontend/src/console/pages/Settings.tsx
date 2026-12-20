import { App, Button, Form, Input, InputNumber, Select, Switch, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { LESSONS } from '../data'
import type { Lesson } from '../types'

const TERMS = ['2026 春季学期', '2026 秋季学期', '2027 春季学期']

const columns: ColumnsType<Lesson> = [
  { title: '课节', dataIndex: 'index', render: (index: number) => `第 ${index} 课` },
  { title: '标题', dataIndex: 'title' },
  {
    title: '状态',
    dataIndex: 'id',
    render: () => <Tag color="green">已启用</Tag>,
  },
  {
    title: '操作',
    key: 'action',
    render: () => <Button size="small" type="text">编辑</Button>,
  },
]

export default function Settings() {
  const { message } = App.useApp()

  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">课程设置</h1>
          <div className="ab-page-sub">班级、课程与课节配置，演示数据无需保存</div>
        </div>
      </div>

      <div className="ab-settings-grid">
        <div className="ab-card">
          <div className="ab-section-title">基本信息</div>
          <Form layout="vertical" initialValues={{ course: '数字经济与智能体实训', class: 'cl1', students: 42, term: TERMS[0] }}>
            <Form.Item label="课程名称" name="course">
              <Input />
            </Form.Item>
            <Form.Item label="发放班级" name="class">
              <Select options={[{ value: 'cl1', label: '数字经济 1 班' }]} />
            </Form.Item>
            <Form.Item label="选课人数" name="students">
              <InputNumber min={0} max={200} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label="开课学期" name="term">
              <Select options={TERMS.map((term) => ({ value: term, label: term }))} />
            </Form.Item>
          </Form>
        </div>

        <div className="ab-card">
          <div className="ab-section-title">教学开关</div>
          <div className="ab-switch-list">
            <div className="ab-switch-item">
              <div>
                <div className="ab-switch-title">允许学生提交草稿</div>
                <div className="ab-switch-desc">学生可先保存草稿，再正式提交任务</div>
              </div>
              <Switch defaultChecked />
            </div>
            <div className="ab-switch-item">
              <div>
                <div className="ab-switch-title">展示成绩排名</div>
                <div className="ab-switch-desc">在成绩管理中向学生展示班级排名</div>
              </div>
              <Switch />
            </div>
            <div className="ab-switch-item">
              <div>
                <div className="ab-switch-title">开启 AI 助教答疑</div>
                <div className="ab-switch-desc">课中右侧画布区提供 AI 助教答疑</div>
              </div>
              <Switch defaultChecked />
            </div>
          </div>
        </div>
      </div>

      <div className="ab-section-title">课节列表</div>
      <div className="ab-card ab-table-card">
        <Table<Lesson>
          rowKey="id"
          columns={columns}
          dataSource={LESSONS}
          pagination={false}
        />
      </div>

      <div className="ab-card-actions">
        <Button type="primary" onClick={() => message.success('演示数据：设置已保存')}>保存设置</Button>
      </div>
    </section>
  )
}
