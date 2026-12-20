import { App, Button, Tag } from 'antd'
import { Check, History } from 'lucide-react'
import { REPORT_CARDS } from '../data'
import type { ReportStep } from '../types'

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
  const { message } = App.useApp()

  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">学情报告</h1>
          <div className="ab-page-sub">数字经济 1 班 / 李明 · 按当前发布版本查看学习进度</div>
        </div>
        <Button icon={<History size={16} />} onClick={() => message.info('演示数据：查看发布记录')}>
          发布记录
        </Button>
      </div>

      <div className="ab-task-list">
        {REPORT_CARDS.map((card) => (
          <article key={card.id} className="ab-card ab-report-card">
            <div className="ab-card-top">
              <span className="ab-card-title">{card.title}</span>
              <Tag color="green">{card.tag}</Tag>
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
