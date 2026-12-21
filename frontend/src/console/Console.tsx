import { useState, type ComponentType } from 'react'
import { Input, Segmented } from 'antd'
import {
  Bell,
  BookOpen,
  Building2,
  ChartColumn,
  ChartLine,
  ChevronRight,
  ClipboardCheck,
  LayoutGrid,
  Medal,
  PencilLine,
  Presentation,
  Search,
  Settings,
  Sparkle,
  Store,
  Users,
  Wallet,
} from 'lucide-react'
import Overview from './pages/Overview'
import Resources from './pages/Resources'
import Market from './pages/Market'
import Design from './pages/Design'
import Review from './pages/Review'
import Feedback from './pages/Feedback'
import Grades from './pages/Grades'
import Report from './pages/Report'
import SettingsPage from './pages/Settings'
import Quota from './pages/Quota'
import Members from './pages/Members'
import './console.css'

type MenuKey =
  | 'overview'
  | 'resources'
  | 'market'
  | 'design'
  | 'members'
  | 'review'
  | 'feedback'
  | 'grades'
  | 'quota'
  | 'report'
  | 'settings'

interface MenuItem {
  key: MenuKey
  label: string
  icon: typeof LayoutGrid
}

interface MenuGroup {
  label: string
  items: MenuItem[]
}

const MENU_GROUPS: MenuGroup[] = [
  {
    label: '教学管理',
    items: [
      { key: 'overview', label: '课堂概览', icon: LayoutGrid },
      { key: 'resources', label: '教学资源', icon: ChartColumn },
      { key: 'market', label: '课程市场', icon: Store },
      { key: 'design', label: '教学设计', icon: PencilLine },
      { key: 'members', label: '班级成员', icon: Users },
    ],
  },
  {
    label: '教学反馈',
    items: [
      { key: 'review', label: '实验批阅', icon: ClipboardCheck },
      { key: 'feedback', label: '实验讲评', icon: Presentation },
      { key: 'grades', label: '成绩管理', icon: Medal },
      { key: 'quota', label: '额度用量', icon: Wallet },
      { key: 'report', label: '学情报告', icon: ChartLine },
    ],
  },
]

const PAGES: Record<MenuKey, ComponentType> = {
  overview: Overview,
  resources: Resources,
  market: Market,
  design: Design,
  members: Members,
  review: Review,
  feedback: Feedback,
  grades: Grades,
  quota: Quota,
  report: Report,
  settings: SettingsPage,
}

export default function Console() {
  const [active, setActive] = useState<MenuKey>('overview')
  const ActivePage = PAGES[active]

  return (
    <div className="ai-box">
      <aside className="ab-sidebar">
        <div className="ab-brand">
          <span className="ab-brand-mark">
            <BookOpen size={21} />
            <Sparkle size={11} className="ab-brand-sparkle" />
          </span>
          <span className="ab-brand-name">AIBox</span>
          <span className="ab-brand-divider" />
          <span className="ab-brand-role">教师端</span>
        </div>

        {MENU_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="ab-group-label">{group.label}</div>
            {group.items.map((menu) => (
              <button
                key={menu.key}
                className="ab-menu-item"
                data-active={active === menu.key}
                onClick={() => setActive(menu.key)}
              >
                <menu.icon size={18} />
                {menu.label}
              </button>
            ))}
          </div>
        ))}

        <div className="ab-menu-divider" />

        <button
          className="ab-menu-item"
          data-active={active === 'settings'}
          onClick={() => setActive('settings')}
        >
          <Settings size={18} />
          课程设置
        </button>
      </aside>

      <div className="ab-body">
        <header className="ab-topbar">
          <div className="ab-crumb">
            <Building2 size={16} className="ab-crumb-icon" />
            江城大学经济管理学院
            <ChevronRight size={16} />
            <span className="ab-crumb-current">数字经济 1 班</span>
          </div>
          <div className="ab-topbar-right">
            <Input
              className="ab-topbar-search"
              allowClear
              prefix={<Search size={15} />}
              placeholder="搜索任务、学生或资源"
            />
            <span className="ab-topbar-action" title="通知">
              <Bell size={18} />
              <span className="ab-topbar-action-dot" />
            </span>
            <span className="ab-sample"><span className="ab-sample-dot" />示例数据</span>
            <Segmented
              options={['教师', '学生']}
              value="教师"
              onChange={(value) => {
                if (value === '学生') window.location.href = './student.html'
              }}
            />
            <div className="ab-avatar-wrap">
              <span className="ab-avatar">陈</span>
              <div>
                <div className="ab-avatar-name">陈老师</div>
                <div className="ab-avatar-role">任课教师</div>
              </div>
            </div>
          </div>
        </header>

        <main className="ab-main">
          <ActivePage />
        </main>
      </div>
    </div>
  )
}
