import { useMemo, useState } from 'react'
import { App, Button, Form, Input, Modal, Segmented, Select, Tag } from 'antd'
import { Download, PackageOpen, Puzzle, Star, Store, UploadCloud } from 'lucide-react'

type MarketTab = 'courses' | 'components' | 'mine'

interface MarketItem {
  id: string
  title: string
  desc: string
  provider: string
  tags: string[]
  installs: number
  version: string
}

const COURSE_ITEMS: MarketItem[] = [
  {
    id: 'mc1',
    title: '人工智能通识基础（公共课程包）',
    desc: '覆盖 AI 与计算思维、提示词、RAG 与智能体入门，含课件、随堂练习与创作任务模板。',
    provider: '公司课程中心',
    tags: ['通识必修', 'LAB 学练创', '可重新编排'],
    installs: 128,
    version: 'v2.1',
  },
  {
    id: 'mc2',
    title: '数字经济与智能体实训',
    desc: '面向经管专业的智能体应用实训包，提供数据集、Jupyter 练习与综合创作任务书。',
    provider: '校本共享 · 江城大学',
    tags: ['数字经济', 'RAG', '创作任务'],
    installs: 46,
    version: 'v1.4',
  },
  {
    id: 'mc3',
    title: 'Python 数据分析微案例集',
    desc: '可插入现有课节的 12 个数据分析小练习，适配课前预习与课中练习尝试。',
    provider: '兄弟院校共享',
    tags: ['Python', '数据分析', '练习题库'],
    installs: 89,
    version: 'v1.0',
  },
]

const COMPONENT_ITEMS: MarketItem[] = [
  {
    id: 'mp1',
    title: 'Token 用量模拟计算器',
    desc: '按输入/输出 Token 与班级人数模拟课堂额度消耗，支持预设初始额度。',
    provider: '公司组件中心',
    tags: ['额度计量', '课堂演示'],
    installs: 203,
    version: 'v1.2',
  },
  {
    id: 'mp2',
    title: 'RAG 检索过程可视化',
    desc: '展示文档切分、向量召回、引用来源与生成答案的对应关系，可作为交互课件。',
    provider: '课程组件',
    tags: ['RAG', '检索演示'],
    installs: 157,
    version: 'v2.0',
  },
  {
    id: 'mp3',
    title: '提示词对比实验台',
    desc: '同一问题并行运行多版提示词，便于课堂对比角色、约束与示例的作用。',
    provider: '教师共享',
    tags: ['提示词工程', '对比实验'],
    installs: 112,
    version: 'v1.1',
  },
]

interface PublishedCourse {
  id: string
  title: string
  scope: string
  version: string
  status: '审核中' | '已共享'
}

const MINE_INITIAL: PublishedCourse[] = [
  { id: 'my1', title: '提示词与上下文 · 校本互动课件', scope: '本校教师', version: 'V1', status: '已共享' },
]

function formatInstalls(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n)
}

export default function Market() {
  const { message } = App.useApp()
  const [tab, setTab] = useState<MarketTab>('courses')
  const [keyword, setKeyword] = useState('')
  const [installed, setInstalled] = useState<Set<string>>(new Set(['mc1']))
  const [publishOpen, setPublishOpen] = useState(false)
  const [mine, setMine] = useState<PublishedCourse[]>(MINE_INITIAL)
  const [form] = Form.useForm<{ title: string; scope: string; summary: string }>()

  const source = tab === 'components' ? COMPONENT_ITEMS : COURSE_ITEMS
  const visible = useMemo(
    () => source.filter((item) => keyword.trim() === '' || `${item.title}${item.desc}${item.tags.join('')}`.includes(keyword.trim())),
    [source, keyword],
  )

  function install(item: MarketItem) {
    setInstalled((prev) => new Set(prev).add(item.id))
    message.success(`已安装「${item.title}」，可在教学资源与教学设计中重新编排`)
  }

  function submitPublish() {
    form.validateFields().then((values) => {
      setMine((prev) => [
        {
          id: `pub-${Date.now()}`,
          title: values.title.trim(),
          scope: values.scope,
          version: 'V1',
          status: '审核中',
        },
        ...prev,
      ])
      setPublishOpen(false)
      form.resetFields()
      message.success('已提交共享发布；备课原稿、学生作品与学习记录不会随课程发布')
    })
  }

  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">课程市场</h1>
          <div className="ab-page-sub">安装公共课程与交互组件，或将自建课程共享给其他教师重新编排</div>
        </div>
        {tab === 'mine' && (
          <Button type="primary" icon={<UploadCloud size={15} />} onClick={() => setPublishOpen(true)}>
            发布自建课程
          </Button>
        )}
      </div>

      <div className="ab-filters">
        <Segmented
          value={tab}
          onChange={(value) => setTab(value as MarketTab)}
          options={[
            { value: 'courses', label: '公共课程' },
            { value: 'components', label: '交互组件' },
            { value: 'mine', label: '我的发布' },
          ]}
        />
        {tab !== 'mine' && (
          <Input
            allowClear
            prefix={<Store size={15} />}
            placeholder="搜索课程、组件或标签"
            style={{ width: 260 }}
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
        )}
      </div>

      <div className="ab-quota-note ab-market-boundary">
        公共课程、模型服务与组件上架由公司平台统一审核发布；此处为校内教师安装、选用与校本共享的前端演示。
        共享内容仅包含课程资源与交互组件，校内备课原稿、学生作品和学习记录不随课程发布。
      </div>

      {tab !== 'mine' ? (
        <div className="ab-market-grid">
          {visible.map((item) => {
            const isInstalled = installed.has(item.id)
            const Icon = tab === 'components' ? Puzzle : PackageOpen
            return (
              <article key={item.id} className="ab-card ab-market-card">
                <div className="ab-market-top">
                  <span className="ab-market-icon"><Icon size={20} /></span>
                  <Tag>{item.version}</Tag>
                </div>
                <div className="ab-market-title">{item.title}</div>
                <p className="ab-market-desc">{item.desc}</p>
                <div className="ab-materials">
                  {item.tags.map((tag) => (
                    <span key={tag} className="ab-material">{tag}</span>
                  ))}
                </div>
                <div className="ab-market-meta">
                  <span>{item.provider}</span>
                  <span><Download size={13} /> {formatInstalls(item.installs)} 次安装</span>
                </div>
                <Button
                  type={isInstalled ? 'default' : 'primary'}
                  block
                  disabled={isInstalled}
                  onClick={() => install(item)}
                >
                  {isInstalled ? '已安装 · 可重新编排' : '安装到我的课程'}
                </Button>
              </article>
            )
          })}
          {visible.length === 0 && <div className="ab-empty">没有匹配的资源</div>}
        </div>
      ) : (
        <div className="ab-card ab-table-card">
          <table className="ab-market-table">
            <thead>
              <tr>
                <th>课程 / 组件</th>
                <th>共享范围</th>
                <th>版本</th>
                <th>审核状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {mine.map((item) => (
                <tr key={item.id}>
                  <td className="ab-market-name-cell">{item.title}</td>
                  <td>{item.scope}</td>
                  <td>{item.version}</td>
                  <td>
                    <Tag color={item.status === '已共享' ? 'green' : 'gold'}>{item.status}</Tag>
                  </td>
                  <td>
                    <Button type="link" onClick={() => message.info('演示数据：查看共享详情与使用教师')}>
                      共享详情
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="ab-quota-note">
            <Star size={12} /> 发布后其他教师可安装并按本校班级重新编排；原教师保留原件与编辑权。
          </div>
        </div>
      )}

      <Modal
        title="发布到课程市场"
        open={publishOpen}
        onCancel={() => setPublishOpen(false)}
        onOk={submitPublish}
        okText="提交发布"
      >
        <Form form={form} layout="vertical" initialValues={{ scope: '本校教师' }}>
          <Form.Item label="课程名称" name="title" rules={[{ required: true, message: '请填写课程名称' }]}>
            <Input maxLength={60} placeholder="例如：提示词工程校本互动课" />
          </Form.Item>
          <Form.Item label="共享范围" name="scope" rules={[{ required: true }]}>
            <Select
              options={[
                { value: '不公开', label: '仅自己使用' },
                { value: '本校教师', label: '本校教师可安装' },
                { value: '兄弟院校', label: '经审核后面向兄弟院校共享' },
              ]}
            />
          </Form.Item>
          <Form.Item label="课程简介" name="summary">
            <Input.TextArea rows={3} maxLength={300} placeholder="说明适用专业、课节安排与配套任务" />
          </Form.Item>
          <div className="ab-quota-note">
            发布内容仅包含课件、任务模板与交互组件；不会包含校内备课原稿中的班级信息、学生作品、成绩与学习记录。
          </div>
        </Form>
      </Modal>
    </section>
  )
}
