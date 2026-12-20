import { Tag } from 'antd'
import { Check } from 'lucide-react'
import type { ReportCard, ReportStep } from '../../console/types'

const REPORT_CARDS: ReportCard[] = [
  {
    id: 'rp1',
    title: 'RAG 知识库智能体',
    courseTitle: '数字经济与智能体实训',
    lesson: '第 3 课',
    version: 'V1',
    tag: '进行中',
    steps: [
      { key: 'publish', label: '发布课节', caption: '已发布 V1', state: 'done' },
      { key: 'progress', label: '学习进度', caption: '62%', state: 'done' },
      { key: 'submit', label: '作品提交', caption: '待提交', state: 'todo' },
      { key: 'feedback', label: '教师反馈', caption: '等待提交', state: 'todo' },
    ],
  },
  {
    id: 'rp2',
    title: '提示词与上下文',
    courseTitle: '数字经济与智能体实训',
    lesson: '第 2 课',
    version: 'V1',
    tag: '已完成',
    steps: [
      { key: 'publish', label: '发布课节', caption: '已发布 V1', state: 'done' },
      { key: 'progress', label: '学习进度', caption: '90%', state: 'done' },
      { key: 'submit', label: '作品提交', caption: '已提交 V1', state: 'done' },
      { key: 'feedback', label: '教师反馈', caption: '90 分', state: 'done' },
    ],
  },
  {
    id: 'rp3',
    title: '大语言模型的由来',
    courseTitle: '数字经济与智能体实训',
    lesson: '第 1 课',
    version: 'V1',
    tag: '已完成',
    steps: [
      { key: 'publish', label: '发布课节', caption: '已发布 V1', state: 'done' },
      { key: 'progress', label: '学习进度', caption: '86%', state: 'done' },
      { key: 'submit', label: '作品提交', caption: '已提交 V1', state: 'done' },
      { key: 'feedback', label: '教师反馈', caption: '86 分', state: 'done' },
    ],
  },
]

function Stepper({ steps }: { steps: ReportStep[] }) {
  return (
    <div className="ab-stepper">
      {steps.map((step, index) => (
        <div key={step.key} className="ab-step">
          <div className="ab-step-head">
            <span className={`ab-step-circle ${step.state === 'done' ? 'ab-step-done' : ''}`}>
              {step.state === 'done' ? <Check size={16} /> : index + 1}
            </span>
            {index < steps.length - 1 && (
              <span className={`ab-step-line ${step.state === 'done' ? 'ab-line-done' : ''}`} />
            )}
          </div>
          <div className="ab-step-label">{step.label}</div>
          <div className="ab-step-caption">{step.caption}</div>
        </div>
      ))}
    </div>
  )
}

export default function Report() {
  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">学情报告</h1>
          <div className="ab-page-sub">李明 · 按课节查看学习进度、提交情况与教师反馈</div>
        </div>
      </div>

      <div className="ab-task-list">
        {REPORT_CARDS.map((card) => (
          <article key={card.id} className="ab-card ab-report-card">
            <div className="ab-card-top">
              <span className="ab-card-title">{card.title}</span>
              <Tag color={card.tag === '进行中' ? 'blue' : 'geekblue'}>{card.tag}</Tag>
            </div>
            <div className="ab-card-meta">
              {card.courseTitle} · {card.lesson} · {card.version}
            </div>
            <Stepper steps={card.steps} />
          </article>
        ))}
      </div>
    </section>
  )
}
