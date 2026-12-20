import { useMemo, useState } from 'react'
import { App, Button, Select, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { SUBMISSIONS } from '../data'
import type { Submission, SubmissionStatus } from '../types'
import { studentName, taskTitle } from '../helpers'

type StatusFilter = 'all' | SubmissionStatus

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: '全部状态' },
  { value: 'pending', label: '待批阅' },
  { value: 'reviewed', label: '已批阅' },
]

const STATUS_TAG: Record<SubmissionStatus, { label: string; color: string }> = {
  pending: { label: '待批阅', color: 'gold' },
  reviewed: { label: '已批阅', color: 'blue' },
}

export default function Review() {
  const { message } = App.useApp()
  const [status, setStatus] = useState<StatusFilter>('all')

  const visible = useMemo(
    () => SUBMISSIONS.filter((item) => status === 'all' || item.status === status),
    [status],
  )

  const columns: ColumnsType<Submission> = [
    {
      title: '学生',
      dataIndex: 'studentId',
      render: (id: string) => studentName(id),
    },
    {
      title: '任务',
      dataIndex: 'taskId',
      render: (id: string) => taskTitle(id),
    },
    {
      title: '提交时间',
      dataIndex: 'submittedAt',
    },
    {
      title: '用时',
      dataIndex: 'duration',
    },
    {
      title: '版本',
      dataIndex: 'versions',
      render: (versions: string[]) => (
        <div className="ab-version-list">
          {versions.map((version) => (
            <span key={version} className="ab-version-chip">{version}</span>
          ))}
        </div>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      render: (value: SubmissionStatus) => {
        const meta = STATUS_TAG[value]
        return <Tag color={meta.color}>{meta.label}</Tag>
      },
    },
    {
      title: '评分',
      dataIndex: 'score',
      render: (score: number | null) => (score === null ? '—' : score),
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <div className="ab-version-list">
          {record.status === 'pending' && (
            <Button type="primary" size="small" onClick={() => message.info('演示数据：进入批阅')}>批阅</Button>
          )}
          {record.status !== 'pending' && (
            <Button size="small" onClick={() => message.info('演示数据：查看提交')}>查看</Button>
          )}
          {record.versions.length > 1 && (
            <Button size="small" onClick={() => message.info('演示数据：对比前后版本')}>对比版本</Button>
          )}
        </div>
      ),
    },
  ]

  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">实验批阅</h1>
          <div className="ab-page-sub">待批改的学生提交，按任务查看与评分</div>
        </div>
      </div>

      <div className="ab-filters">
        <Select
          style={{ width: 140 }}
          options={STATUS_OPTIONS}
          value={status}
          onChange={(value) => setStatus(value as StatusFilter)}
        />
      </div>

      <div className="ab-card ab-table-card">
        <Table<Submission>
          rowKey="id"
          columns={columns}
          dataSource={visible}
          pagination={{ pageSize: 8, showTotal: (total) => `共 ${total} 份提交` }}
        />
      </div>
    </section>
  )
}
