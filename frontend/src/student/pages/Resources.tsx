import { useMemo, useState } from 'react'
import { App, Button, Input, Segmented, Tag } from 'antd'
import { BookOpen, Download, Eye, FileStack, FileText, Video } from 'lucide-react'
import type { ResourceKind } from '../../console/types'
import { courseTitle, lessonLabel } from '../../console/helpers'
import { MY_RESOURCES } from '../student-data'

type KindFilter = '全部' | ResourceKind

const KIND_OPTIONS: KindFilter[] = ['全部', '课件', '视频', '文档']

const KIND_ICON: Record<ResourceKind, typeof BookOpen> = {
  课件: BookOpen,
  视频: Video,
  文档: FileText,
}

export default function Resources() {
  const { message } = App.useApp()
  const [kind, setKind] = useState<KindFilter>('全部')
  const [keyword, setKeyword] = useState('')

  const visible = useMemo(
    () =>
      MY_RESOURCES.filter(
        (item) =>
          (kind === '全部' || item.kind === kind) &&
          (keyword.trim() === '' || item.title.includes(keyword.trim())),
      ),
    [kind, keyword],
  )

  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">学习资源</h1>
          <div className="ab-page-sub">教师下发的课件、讲解视频与阅读文档</div>
        </div>
      </div>

      <div className="ab-filters">
        <Segmented options={KIND_OPTIONS} value={kind} onChange={(value) => setKind(value as KindFilter)} />
        <Input
          allowClear
          prefix={<FileStack size={15} />}
          placeholder="搜索资源名称"
          style={{ width: 240 }}
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
        />
      </div>

      <div className="ab-task-list">
        {visible.map((item) => {
          const Icon = KIND_ICON[item.kind]
          return (
            <div key={item.id} className="ab-card ab-card-hover ab-resource-row">
              <span className="ab-resource-icon"><Icon size={20} /></span>
              <div className="ab-resource-main">
                <div className="ab-card-title">{item.title}</div>
                <div className="ab-resource-meta">
                  <Tag>{item.kind}</Tag>
                  <span>{courseTitle(item.courseId)}</span>
                  <span>{lessonLabel(item.lessonId)}</span>
                  <span>更新于 {item.updatedAt}</span>
                  <span>{item.size}</span>
                </div>
              </div>
              <div className="ab-card-actions">
                <Button onClick={() => message.info('演示数据：预览资源')}>
                  <Eye size={15} /> 预览
                </Button>
                <Button onClick={() => message.info('演示数据：下载资源')}>
                  <Download size={15} /> 下载
                </Button>
              </div>
            </div>
          )
        })}
        {visible.length === 0 && <div className="ab-empty">当前筛选下暂无资源</div>}
      </div>
    </section>
  )
}
