import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Form,
  Input,
  Modal,
  Segmented,
  Select,
  Tag,
  Upload,
} from 'antd'
import type { UploadFile } from 'antd'
import {
  BookOpen,
  Download,
  Eye,
  FileText,
  Globe,
  Puzzle,
  Sparkles,
  Upload as UploadIcon,
  Video,
} from 'lucide-react'
import { COURSES, LESSONS, RESOURCES } from '../data'
import type { ResourceItem, ResourceKind, ResourceSource } from '../types'
import { courseTitle, lessonLabel } from '../helpers'

type KindFilter = '全部' | ResourceKind
type EditorMode = 'import' | 'ai' | 'component' | null

const KIND_OPTIONS: KindFilter[] = ['全部', '课件', '视频', '文档', '互动网页', '交互组件']

const KIND_ICON: Record<ResourceKind, typeof BookOpen> = {
  课件: BookOpen,
  视频: Video,
  文档: FileText,
  互动网页: Globe,
  交互组件: Puzzle,
}

const SOURCE_META: Record<ResourceSource, { label: string; color: string }> = {
  import: { label: '本地上传', color: 'blue' },
  ai: { label: '备课智能体生成', color: 'purple' },
  market: { label: '课程市场', color: 'cyan' },
  builtin: { label: '内置资源', color: 'default' },
}

const COMPONENT_PRESETS = [
  {
    id: 'token-calc',
    title: 'Token 用量模拟计算器',
    config: '初始课堂额度 2,000 Token；示例问答输入 180 / 输出 140 Token，可调整单价与班级人数。',
  },
  {
    id: 'rag-flow',
    title: 'RAG 检索过程演示',
    config: '预设课程 FAQ 20 条，展示文档切分、向量召回 Top3、引用来源与生成答案的对应关系。',
  },
  {
    id: 'prompt-ab',
    title: '提示词对比实验台',
    config: '同一问题分别运行基础提示词与带角色、约束、示例的提示词，支持课堂同步对比。',
  },
]

function nowStamp() {
  const pad = (n: number) => String(n).padStart(2, '0')
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function formatSize(bytes?: number): string {
  if (!bytes) return '—'
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function kindFromFileName(name: string): ResourceKind {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  if (['mp4', 'mov', 'webm', 'm4v'].includes(ext)) return '视频'
  if (['html', 'htm'].includes(ext)) return '互动网页'
  if (['ppt', 'pptx', 'key'].includes(ext)) return '课件'
  return '文档'
}

interface CourseLessonValues {
  courseId: string
  lessonId: string | null
}

interface AiValues extends CourseLessonValues {
  prompt: string
  template: string
}

interface ComponentValues extends CourseLessonValues {
  componentId: string
  initialConfig: string
}

export default function Resources() {
  const { message, modal } = App.useApp()
  const [resources, setResources] = useState<ResourceItem[]>(RESOURCES)
  const [kind, setKind] = useState<KindFilter>('全部')
  const [lessonFilter, setLessonFilter] = useState<string>('all')
  const [keyword, setKeyword] = useState('')
  const [editor, setEditor] = useState<EditorMode>(null)
  const [fileList, setFileList] = useState<UploadFile[]>([])
  const [generating, setGenerating] = useState(false)

  const [importForm] = Form.useForm<CourseLessonValues>()
  const [aiForm] = Form.useForm<AiValues>()
  const [componentForm] = Form.useForm<ComponentValues>()

  const importCourse = Form.useWatch('courseId', importForm)
  const aiCourse = Form.useWatch('courseId', aiForm)
  const componentCourse = Form.useWatch('courseId', componentForm)

  const visible = useMemo(
    () =>
      resources.filter((item) => {
        const matchKind = kind === '全部' || item.kind === kind
        const matchLesson = lessonFilter === 'all' || item.lessonId === lessonFilter
        const matchKeyword = keyword.trim() === '' || item.title.includes(keyword.trim())
        return matchKind && matchLesson && matchKeyword
      }),
    [resources, kind, lessonFilter, keyword],
  )

  function lessonOptions(courseId?: string) {
    return LESSONS.filter((lesson) => !courseId || lesson.courseId === courseId).map((lesson) => ({
      value: lesson.id,
      label: `${courseTitle(lesson.courseId)} · 第 ${lesson.index} 课 ${lesson.title}`,
    }))
  }

  function closeEditor() {
    setEditor(null)
    setFileList([])
    setGenerating(false)
    importForm.resetFields()
    aiForm.resetFields()
    componentForm.resetFields()
  }

  function openImport() {
    importForm.setFieldsValue({ courseId: COURSES[0].id, lessonId: LESSONS[1]?.id ?? null })
    setEditor('import')
  }

  function openAi() {
    aiForm.setFieldsValue({
      courseId: COURSES[0].id,
      lessonId: LESSONS[1]?.id ?? null,
      template: '动态图示',
      prompt: '',
    })
    setEditor('ai')
  }

  function openComponent() {
    componentForm.setFieldsValue({
      courseId: COURSES[0].id,
      lessonId: LESSONS[2]?.id ?? null,
      componentId: COMPONENT_PRESETS[0].id,
      initialConfig: COMPONENT_PRESETS[0].config,
    })
    setEditor('component')
  }

  function handleImport() {
    importForm.validateFields().then((values) => {
      if (fileList.length === 0) {
        message.warning('请先选择 PPTX、PDF、视频或 HTML 文件')
        return
      }
      const added: ResourceItem[] = fileList.map((file, index) => ({
        id: `r-imp-${Date.now()}-${index}`,
        title: file.name,
        kind: kindFromFileName(file.name),
        courseId: values.courseId,
        lessonId: values.lessonId ?? null,
        updatedAt: nowStamp(),
        size: formatSize(file.size),
        source: 'import',
      }))
      setResources((prev) => [...added, ...prev])
      message.success(`已导入 ${added.length} 个资源并编入所选课节`)
      closeEditor()
    })
  }

  function handleGenerateAi() {
    aiForm.validateFields().then((values) => {
      setGenerating(true)
      window.setTimeout(() => {
        const prompt = values.prompt.trim()
        const title = prompt
          ? `${prompt.slice(0, 24)}${prompt.length > 24 ? '…' : ''}.html`
          : 'AI 互动课件.html'
        const item: ResourceItem = {
          id: `r-ai-${Date.now()}`,
          title,
          kind: '互动网页',
          courseId: values.courseId,
          lessonId: values.lessonId,
          updatedAt: nowStamp(),
          size: 'HTML 互动页',
          knowledgePoint: values.template,
          source: 'ai',
          initialConfig: `由课前备课智能体按「${values.template}」生成；教师可在课中课件视图直接演示，学生可改变参数并观察结果。`,
        }
        setResources((prev) => [item, ...prev])
        setGenerating(false)
        message.success('互动网页已生成并编入课程')
        closeEditor()
      }, 900)
    })
  }

  function handleAddComponent() {
    componentForm.validateFields().then((values) => {
      const preset = COMPONENT_PRESETS.find((item) => item.id === values.componentId)
      const item: ResourceItem = {
        id: `r-comp-${Date.now()}`,
        title: preset?.title ?? '交互组件',
        kind: '交互组件',
        courseId: values.courseId,
        lessonId: values.lessonId ?? null,
        updatedAt: nowStamp(),
        size: '组件 v1.0',
        source: 'market',
        initialConfig: values.initialConfig.trim(),
      }
      setResources((prev) => [item, ...prev])
      message.success('交互组件已添加，备课时设置的初始条件将同步到课中视图')
      closeEditor()
    })
  }

  function preview(item: ResourceItem) {
    if (item.kind === '互动网页' || item.kind === '交互组件') {
      modal.info({
        title: item.title,
        width: 520,
        content: (
          <div className="ab-component-preview">
            <p>{item.initialConfig ?? '该资源将在课中课件 / 实验视图中加载。'}</p>
            <p className="ab-quota-note">
              演示环境：实际运行、学生操作数据与 AI 助教联动由课中模块承接，课前仅完成编入与初始条件预设。
            </p>
          </div>
        ),
        okText: '知道了',
      })
      return
    }
    message.info(`演示数据：预览「${item.title}」`)
  }

  return (
    <section>
      <div className="ab-page-head">
        <div>
          <h1 className="ab-page-title">教学资源</h1>
          <div className="ab-page-sub">按知识点导入课件视频，或用备课智能体生成互动网页、配置交互组件</div>
        </div>
        <div className="ab-head-actions">
          <Button icon={<UploadIcon size={15} />} onClick={openImport}>导入课件</Button>
          <Button icon={<Sparkles size={15} />} onClick={openAi}>AI 生成互动页</Button>
          <Button type="primary" icon={<Puzzle size={15} />} onClick={openComponent}>添加交互组件</Button>
        </div>
      </div>

      <div className="ab-filters">
        <Segmented options={KIND_OPTIONS} value={kind} onChange={(value) => setKind(value as KindFilter)} />
        <Select
          style={{ width: 260 }}
          value={lessonFilter}
          onChange={setLessonFilter}
          options={[
            { value: 'all', label: '全部课节 / 知识点' },
            ...LESSONS.map((lesson) => ({
              value: lesson.id,
              label: `${courseTitle(lesson.courseId)} · 第 ${lesson.index} 课 ${lesson.title}`,
            })),
          ]}
        />
        <Input
          allowClear
          prefix={<FileText size={15} />}
          placeholder="搜索资源名称或知识点"
          style={{ width: 240 }}
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
        />
      </div>

      <div className="ab-task-list">
        {visible.map((item) => {
          const Icon = KIND_ICON[item.kind]
          const source = item.source ? SOURCE_META[item.source] : null
          return (
            <div key={item.id} className="ab-card ab-card-hover ab-resource-row">
              <span className="ab-resource-icon"><Icon size={20} /></span>
              <div className="ab-resource-main">
                <div className="ab-card-title">
                  {item.title}
                  {source && <Tag color={source.color} className="ab-resource-source">{source.label}</Tag>}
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
                <Button onClick={() => preview(item)}>
                  <Eye size={15} /> {item.kind === '交互组件' ? '初始条件' : '预览'}
                </Button>
                <Button onClick={() => message.info(`演示数据：下载 / 引用「${item.title}」`)}>
                  <Download size={15} /> 下载
                </Button>
              </div>
            </div>
          )
        })}
        {visible.length === 0 && <div className="ab-empty">当前筛选下暂无资源</div>}
      </div>

      <Modal
        title="导入已有课件"
        open={editor === 'import'}
        onCancel={closeEditor}
        width={560}
        okText="导入并编入课节"
        onOk={handleImport}
      >
        <Form form={importForm} layout="vertical">
          <Form.Item label="所属课程" name="courseId" rules={[{ required: true }]}>
            <Select options={COURSES.map((course) => ({ value: course.id, label: course.title }))} />
          </Form.Item>
          <Form.Item label="编入课节 / 知识点" name="lessonId">
            <Select allowClear placeholder="可先不绑定课节，稍后编排" options={lessonOptions(importCourse)} />
          </Form.Item>
          <Upload.Dragger
            multiple
            accept=".ppt,.pptx,.pdf,.doc,.docx,.mp4,.mov,.webm,.html"
            fileList={fileList}
            beforeUpload={() => false}
            onChange={({ fileList: next }) => setFileList(next)}
          >
            <p className="ant-upload-drag-icon"><UploadIcon size={28} /></p>
            <p className="ant-upload-text">点击或拖拽文件到此处</p>
            <p className="ant-upload-hint">支持 PPTX、PDF、教学视频与 HTML 互动网页；仅作前端演示，不会真正上传。</p>
          </Upload.Dragger>
        </Form>
      </Modal>

      <Modal
        title="课前备课智能体 · 生成 HTML 互动网页"
        open={editor === 'ai'}
        onCancel={closeEditor}
        width={560}
        confirmLoading={generating}
        okText={generating ? '生成中…' : '生成并编入课程'}
        onOk={handleGenerateAi}
      >
        <Form form={aiForm} layout="vertical">
          <Form.Item label="所属课程" name="courseId" rules={[{ required: true }]}>
            <Select options={COURSES.map((course) => ({ value: course.id, label: course.title }))} />
          </Form.Item>
          <Form.Item label="编入课节 / 知识点" name="lessonId">
            <Select allowClear options={lessonOptions(aiCourse)} />
          </Form.Item>
          <Form.Item label="互动形式" name="template" rules={[{ required: true }]}>
            <Select
              options={[
                { value: '动态图示', label: '动态图示 / 原理推演' },
                { value: '参数模拟器', label: '参数模拟器' },
                { value: '随堂互动题', label: '随堂互动题' },
              ]}
            />
          </Form.Item>
          <Form.Item
            label="备课需求"
            name="prompt"
            rules={[{ required: true, message: '请描述要演示的知识点与互动方式' }]}
          >
            <Input.TextArea
              rows={4}
              maxLength={300}
              showCount
              placeholder="例如：做一个可调整温度系数的注意力权重演示，用经管学生能理解的例句展示上下文变化。"
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="添加课程交互组件"
        open={editor === 'component'}
        onCancel={closeEditor}
        width={560}
        okText="添加组件"
        onOk={handleAddComponent}
      >
        <Form form={componentForm} layout="vertical">
          <Form.Item label="所属课程" name="courseId" rules={[{ required: true }]}>
            <Select options={COURSES.map((course) => ({ value: course.id, label: course.title }))} />
          </Form.Item>
          <Form.Item label="编入课节 / 知识点" name="lessonId">
            <Select allowClear options={lessonOptions(componentCourse)} />
          </Form.Item>
          <Form.Item label="选择组件" name="componentId" rules={[{ required: true }]}>
            <Select
              options={COMPONENT_PRESETS.map((item) => ({ value: item.id, label: item.title }))}
              onChange={(id) => {
                const preset = COMPONENT_PRESETS.find((item) => item.id === id)
                if (preset) componentForm.setFieldValue('initialConfig', preset.config)
              }}
            />
          </Form.Item>
          <Form.Item label="备课预设初始条件" name="initialConfig">
            <Input.TextArea rows={4} maxLength={300} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </section>
  )
}
