import { App, Button, Tag } from 'antd'
import { MessageSquare, Star } from 'lucide-react'
import { SUBMISSIONS } from '../data'
import { studentName, taskTitle } from '../helpers'

export default function Feedback() {
  const { message } = App.useApp()

  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">实验讲评</h1>
          <div className="ab-page-sub">班级作品展示与教师点评记录</div>
        </div>
      </div>

      <div className="ab-task-list">
        {SUBMISSIONS.map((item) => (
          <article key={item.id} className="ab-card ab-card-hover">
            <div className="ab-card-top">
              <div>
                <div className="ab-card-title">{taskTitle(item.taskId)}</div>
                <div className="ab-card-meta">
                  <span><b>学生</b>{studentName(item.studentId)}</span>
                  <span><b>提交时间</b>{item.submittedAt}</span>
                  <span><b>用时</b>{item.duration}</span>
                </div>
              </div>
              {item.score !== null && (
                <Tag color="blue" icon={<Star size={12} />}>{item.score} 分</Tag>
              )}
            </div>

            <div className="ab-feedback-comment">
              <MessageSquare size={16} />
              <span>{item.comment || '尚未撰写点评，待教师讲评。'}</span>
            </div>

            <div className="ab-card-actions">
              <Button onClick={() => message.info('演示数据：查看作品详情')}>查看详情</Button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
