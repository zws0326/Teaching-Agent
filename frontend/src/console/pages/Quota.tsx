import { App, Button, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { Coins, Wallet, Droplets, PiggyBank } from 'lucide-react'
import { QUOTA_RECORDS } from '../data'
import type { QuotaRecord, QuotaKind } from '../types'
import { studentName } from '../helpers'

const KIND_TAG: Record<QuotaKind, { color: string }> = {
  备课: { color: 'purple' },
  课堂: { color: 'blue' },
  自由探索: { color: 'green' },
}

function StatCard({ icon: Icon, label, value, suffix }: { icon: typeof Coins; label: string; value: string; suffix?: string }) {
  return (
    <div className="ab-stat-card">
      <span className="ab-stat-icon"><Icon size={20} /></span>
      <div>
        <div className="ab-stat-value">{value} <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--ab-text-muted)' }}>{suffix}</span></div>
        <div className="ab-stat-label">{label}</div>
      </div>
    </div>
  )
}

export default function Quota() {
  const { message } = App.useApp()

  const columns: ColumnsType<QuotaRecord> = [
    {
      title: '学生',
      dataIndex: 'studentId',
      render: (id: string | null) => (id ? studentName(id) : '教师备课'),
    },
    { title: '任务 / 用途', dataIndex: 'taskTitle' },
    {
      title: '额度来源',
      dataIndex: 'kind',
      render: (kind: QuotaKind) => <Tag color={KIND_TAG[kind].color}>{kind}</Tag>,
    },
    { title: '本次消耗 (Token)', dataIndex: 'usedToken', render: (n: number) => n.toLocaleString() },
    { title: '剩余余额 (Token)', dataIndex: 'balanceToken', render: (n: number) => n.toLocaleString() },
    { title: '时间', dataIndex: 'time' },
  ]

  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">额度用量</h1>
          <div className="ab-page-sub">备课额度与课堂额度分配、按次扣减与余额明细</div>
        </div>
        <Button onClick={() => message.info('演示数据：申请追加额度')}>申请追加额度</Button>
      </div>

      <div className="ab-quota-grid">
        <StatCard icon={Wallet} label="备课额度余额" value="3,740" suffix="Token" />
        <StatCard icon={PiggyBank} label="课堂额度余额" value="14,700" suffix="Token" />
        <StatCard icon={Droplets} label="本月已用 Token" value="3,286" suffix="Token" />
        <StatCard icon={Coins} label="未用额度退回" value="结课退回" suffix="学院" />
      </div>

      <div className="ab-section-title">额度明细</div>
      <div className="ab-card ab-table-card">
        <Table<QuotaRecord>
          rowKey="id"
          columns={columns}
          dataSource={QUOTA_RECORDS}
          pagination={{ pageSize: 8, showTotal: (total) => `共 ${total} 条记录` }}
        />
      </div>

      <div className="ab-quota-note">
        额度按本次调用实际消耗的 Token 数量扣减，重试请求按编号核对、不重复扣减；备课额度、课堂必做额度与学院资助的自由探索额度分账核算，自由探索不占用课堂额度。授权到期时未用额度退回学院；课堂额度不足时由学生向教师申请追加，教师报学院调配。用量复盘与异常核对由课后 AI 用量分析模块承接，模型用量不作为成绩依据。
      </div>
    </section>
  )
}
