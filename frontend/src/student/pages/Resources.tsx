import { useMemo, useState } from 'react'
import { App, Button, Input, Segmented, Tag } from 'antd'
import { BookOpen, Eye, FileStack, FileText, Globe, Puzzle, Video } from 'lucide-react'
import type { ResourceKind, ResourceSource } from '../../console/types'
import { courseTitle, lessonLabel } from '../../console/helpers'
import { MY_RESOURCES } from '../student-data'

type KindFilter = '全部' | ResourceKind

const KIND_OPTIONS: KindFilter[] = ['全部', '课件', '视频', '文档', '互动网页', '交互组件']

const KIND_ICON: Record<ResourceKind, typeof BookOpen> = {
  课件: BookOpen,
  视频: Video,
  文档: FileText,
  互动网页: Globe,
  交互组件: Puzzle,
}

const SOURCE_LABEL: Record<ResourceSource, string> = {
  import: '教师导入',
  ai: 'AI 互动课件',
  market: '课程组件',
  builtin: '内置资源',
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
          (keyword.trim() === '' ||
            item.title.includes(keyword.trim()) ||
            (item.knowledgePoint ?? '').includes(keyword.trim())),
      ),
    [kind, keyword],
  )

  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">学习资源</h1>
          <div className="ab-page-sub">课件、视频、互动网页与课程组件，按课节知识点编排</div>
        </div>
      </div>

      <div className="ab-filters">
        <Segmented options={KIND_OPTIONS} value={kind} onChange={(value) => setKind(value as KindFilter)} />
        <Input
          allowClear
          prefix={<FileStack size={15} />}
          placeholder="搜索资源或知识点"
          style={{ width: 240 }}
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
        />
      </div>

      <div className="ab-task-list">
        {visible.map((item) => {
          const Icon = KIND_ICON[item.kind]
          const interactive = item.kind === '互动网页' || item.kind === '交互组件'
          return (
            <div key={item.id} className="ab-card ab-card-hover ab-resource-row">
              <span className="ab-resource-icon"><Icon size={20} /></span>
              <div className="ab-resource-main">
                <div className="ab-card-title">
                  {item.title}
                  {item.source && <Tag color={interactive ? 'purple' : 'blue'}>{SOURCE_LABEL[item.source]}</Tag>}
                </div>
                <div className="ab-resource-meta">
                  <Tag>{item.kind}</Tag>
                  <span>{courseTitle(item.courseId)}</span>
                  <span>{lessonLabel(item.lessonId)}</span>
                  {item.knowledgePoint && <span>知识点：{item.knowledgePoint}</span>}
                  <span>更新于 {item.updatedAt}</span>
                  <span>{item.size}</span>
                </div>
                {item.initialConfig && <div className="ab-resource-config">{item.initialConfig}</div>}
              </div>
              <div className="ab-card-actions">
                <Button
                  type={interactive ? 'primary' : 'default'}
                  onClick={() =>
                    message.info(
                      interactive
                        ? '演示数据：互动内容将在课中学习视图打开，并可联动 AI 助教画布'
                        : `演示数据：打开「${item.title}」`,
                    )
                  }
                >
                  <Eye size={15} /> {interactive ? '进入互动' : '预览'}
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
