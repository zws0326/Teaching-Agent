import { App, Button, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { Download } from 'lucide-react'
import { GRADES } from '../data'
import type { GradeRow } from '../types'
import { studentName } from '../helpers'

function gradeLevel(average: number | null): { label: string; color: string } {
  if (average === null) return { label: '暂无成绩', color: 'default' }
  if (average >= 88) return { label: '优秀', color: 'geekblue' }
  if (average >= 80) return { label: '良好', color: 'blue' }
  return { label: '待提高', color: 'gold' }
}

function cell(value: number | null): string {
  return value === null ? '—' : String(value)
}

export default function Grades() {
  const { message } = App.useApp()

  const columns: ColumnsType<GradeRow> = [
    { title: '学生', dataIndex: 'studentId', render: (id: string) => studentName(id) },
    { title: '知识学习', dataIndex: 'knowledge', render: cell },
    { title: '练习尝试', dataIndex: 'practice', render: cell },
    { title: '应用创作', dataIndex: 'creation', render: cell },
    {
      title: '平均分',
      dataIndex: 'average',
      render: (average: number | null) => (average === null ? '—' : average),
    },
    {
      title: '评定',
      dataIndex: 'average',
      render: (average: number | null) => {
        const level = gradeLevel(average)
        return <Tag color={level.color}>{level.label}</Tag>
      },
    },
  ]

  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">成绩管理</h1>
          <div className="ab-page-sub">学生各任务成绩与平均分汇总</div>
        </div>
        <Button icon={<Download size={16} />} onClick={() => message.info('演示数据：导出成绩表')}>
          导出成绩
        </Button>
      </div>

      <div className="ab-quota-note ab-grade-boundary">
        综合成绩按知识学习 20%、练习尝试 30%、应用创作 50% 汇总，由课后成绩反馈模块结合作品版本与教师复核发布；本页为课前任务得分的演示汇总。
      </div>

      <div className="ab-card ab-table-card">
        <Table<GradeRow>
          rowKey="studentId"
          columns={columns}
          dataSource={GRADES}
          pagination={{ pageSize: 8, showTotal: (total) => `共 ${total} 名学生` }}
        />
      </div>
    </section>
  )
}
