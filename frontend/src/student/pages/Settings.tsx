import { App, Button, Form, Input, Select, Switch } from 'antd'
import { ME } from '../student-data'

export default function Settings() {
  const { message } = App.useApp()

  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">个人设置</h1>
          <div className="ab-page-sub">账号信息、班级授权与通知偏好，演示数据无需保存</div>
        </div>
      </div>

      <div className="ab-card ab-profile-head">
        <span className="ab-avatar">李</span>
        <div>
          <div className="ab-profile-name">{ME.name}</div>
          <div className="ab-profile-sub">学号 {ME.studentNo} · 数字经济 1 班 · {ME.teacher}</div>
        </div>
      </div>

      <div className="ab-profile-grid">
        <div className="ab-card">
          <div className="ab-section-title">基本信息</div>
          <Form layout="vertical" initialValues={{ name: ME.name, studentNo: ME.studentNo, class: 'cl1', teacher: ME.teacher, term: ME.term }}>
            <Form.Item label="姓名" name="name">
              <Input />
            </Form.Item>
            <Form.Item label="学号" name="studentNo">
              <Input disabled />
            </Form.Item>
            <Form.Item label="所在班级" name="class">
              <Select options={[{ value: 'cl1', label: '数字经济 1 班' }]} />
            </Form.Item>
            <Form.Item label="任课教师" name="teacher">
              <Input disabled />
            </Form.Item>
            <Form.Item label="开课学期" name="term">
              <Select options={[{ value: ME.term, label: ME.term }]} />
            </Form.Item>
          </Form>
        </div>

        <div className="ab-card">
          <div className="ab-section-title">通知偏好</div>
          <div className="ab-switch-list">
            <div className="ab-switch-item">
              <div>
                <div className="ab-switch-title">新任务通知</div>
                <div className="ab-switch-desc">教师发布新任务或调整截止时间时提醒我</div>
              </div>
              <Switch defaultChecked />
            </div>
            <div className="ab-switch-item">
              <div>
                <div className="ab-switch-title">批阅反馈提醒</div>
                <div className="ab-switch-desc">作品被批阅或收到教师评语时通知我</div>
              </div>
              <Switch defaultChecked />
            </div>
            <div className="ab-switch-item">
              <div>
                <div className="ab-switch-title">AI 助教答疑</div>
                <div className="ab-switch-desc">学习与练习过程中可向 AI 助教提问</div>
              </div>
              <Switch defaultChecked />
            </div>
          </div>
        </div>
      </div>

      <div className="ab-card-actions">
        <Button type="primary" onClick={() => message.success('演示数据：设置已保存')}>保存设置</Button>
      </div>
    </section>
  )
}
