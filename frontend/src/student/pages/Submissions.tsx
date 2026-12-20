import { App, Button, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { INITIAL_TASKS } from '../../console/data'
import type { MySubmission } from '../student-data'
import { MY_SUBMISSIONS } from '../student-data'
import { lessonLabel, taskTitle } from '../../console/helpers'

const STATUS_TAG: Record<MySubmission['status'], { label: string; color: string }> = {
  pending: { label: '待批阅', color: 'gold' },
  reviewed: { label: '已批阅', color: 'blue' },
}

export default function Submissions() {
  const { message } = App.useApp()

  const columns: ColumnsType<MySubmission> = [
    {
      title: '任务',
      dataIndex: 'taskId',
      render: (id: string, record) => record.title ?? taskTitle(id),
    },
    {
      title: '课节',
      dataIndex: 'taskId',
      render: (_: string, record) => {
        if (record.lessonId) return lessonLabel(record.lessonId)
        const task = INITIAL_TASKS.find((t) => t.id === record.taskId)
        return task ? lessonLabel(task.lessonId) : '—'
      },
    },
    { title: '提交时间', dataIndex: 'submittedAt' },
    { title: '用时', dataIndex: 'duration' },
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
      render: (value: MySubmission['status']) => {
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
          <Button size="small" onClick={() => message.info('演示数据：查看提交作品')}>查看</Button>
          {record.status === 'reviewed' && (
            <Button size="small" onClick={() => message.info('演示数据：根据反馈修改后重新提交')}>
              重新提交
            </Button>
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
          <h1 className="ab-page-title">我的提交</h1>
          <div className="ab-page-sub">本人历次提交作品、版本记录与批阅状态</div>
        </div>
      </div>

      <div className="ab-card ab-table-card">
        <Table<MySubmission>
          rowKey="id"
          columns={columns}
          dataSource={MY_SUBMISSIONS}
          pagination={{ pageSize: 8, showTotal: (total) => `共 ${total} 份提交` }}
        />
      </div>
    </section>
  )
}
