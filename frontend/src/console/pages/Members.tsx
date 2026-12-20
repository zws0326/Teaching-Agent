import { App, Button, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { Plus } from 'lucide-react'
import { CLASS_MEMBERS } from '../data'
import type { ClassMember } from '../types'
import { studentName, studentNo } from '../helpers'

export default function Members() {
  const { message } = App.useApp()

  const columns: ColumnsType<ClassMember> = [
    { title: '学号', dataIndex: 'studentId', render: (id: string) => studentNo(id) },
    { title: '姓名', dataIndex: 'studentId', render: (id: string) => studentName(id) },
    { title: '角色', dataIndex: 'role' },
    { title: '加入时间', dataIndex: 'joinedAt' },
    {
      title: '状态',
      dataIndex: 'active',
      render: (active: boolean) =>
        active ? <Tag color="blue">在读</Tag> : <Tag color="default">已退班</Tag>,
    },
    {
      title: '操作',
      key: 'action',
      render: () => <Button size="small" type="text" onClick={() => message.info('演示数据：成员管理')}>查看</Button>,
    },
  ]

  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">班级成员</h1>
          <div className="ab-page-sub">数字经济 1 班学生名册与任课授权关系</div>
        </div>
        <Button type="primary" icon={<Plus size={16} />} onClick={() => message.info('演示数据：添加成员')}>
          添加成员
        </Button>
      </div>

      <div className="ab-card ab-table-card">
        <Table<ClassMember>
          rowKey="id"
          columns={columns}
          dataSource={CLASS_MEMBERS}
          pagination={{ pageSize: 8, showTotal: (total) => `共 ${total} 名成员` }}
        />
      </div>

      <div className="ab-quota-note">
        调课或学生退班时，平台同步调整课程与班级授权，并记录操作者和变更时间。教师仅可管理所授班级的成员与学习记录。
      </div>
    </section>
  )
}
