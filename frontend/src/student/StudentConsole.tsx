import { useState, type ComponentType } from 'react'
import { Input, Segmented } from 'antd'
import {
  Bell,
  BookMarked,
  Building2,
  ChartLine,
  ChevronRight,
  ClipboardList,
  FileStack,
  FolderUp,
  Medal,
  Search,
  Settings,
  Sparkle,
  Wallet,
} from 'lucide-react'
import Courses from './pages/Courses'
import Tasks from './pages/Tasks'
import Submissions from './pages/Submissions'
import Resources from './pages/Resources'
import Grades from './pages/Grades'
import Report from './pages/Report'
import Quota from './pages/Quota'
import SettingsPage from './pages/Settings'
import './student.css'

type MenuKey = 'courses' | 'tasks' | 'submissions' | 'resources' | 'grades' | 'report' | 'quota' | 'settings'

interface MenuItem {
  key: MenuKey
  label: string
  icon: typeof BookMarked
}

interface MenuGroup {
  label: string
  items: MenuItem[]
}

const MENU_GROUPS: MenuGroup[] = [
  {
    label: '课程学习',
    items: [
      { key: 'courses', label: '我的课程', icon: BookMarked },
      { key: 'tasks', label: '学习任务', icon: ClipboardList },
      { key: 'submissions', label: '我的提交', icon: FolderUp },
      { key: 'resources', label: '学习资源', icon: FileStack },
    ],
  },
  {
    label: '学习反馈',
    items: [
      { key: 'grades', label: '成绩查询', icon: Medal },
      { key: 'report', label: '学情报告', icon: ChartLine },
      { key: 'quota', label: '我的额度', icon: Wallet },
    ],
  },
]

const PAGES: Record<MenuKey, ComponentType> = {
  courses: Courses,
  tasks: Tasks,
  submissions: Submissions,
  resources: Resources,
  grades: Grades,
  report: Report,
  quota: Quota,
  settings: SettingsPage,
}

export default function StudentConsole() {
  const [active, setActive] = useState<MenuKey>('courses')
  const ActivePage = PAGES[active]

  return (
    <div className="ai-box">
      <aside className="ab-sidebar">
        <div className="ab-brand">
          <span className="ab-brand-mark">
            <BookMarked size={21} />
            <Sparkle size={11} className="ab-brand-sparkle" />
          </span>
          <span className="ab-brand-name">AIBox</span>
          <span className="ab-brand-divider" />
          <span className="ab-brand-role">学生端</span>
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
          个人设置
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
              placeholder="搜索课程、任务或资源"
            />
            <span className="ab-topbar-action" title="通知">
              <Bell size={18} />
              <span className="ab-topbar-action-dot" />
            </span>
            <span className="ab-sample"><span className="ab-sample-dot" />示例数据</span>
            <Segmented
              options={['教师', '学生']}
              value="学生"
              onChange={(value) => {
                if (value === '教师') window.location.href = './console.html'
              }}
            />
            <div className="ab-avatar-wrap">
              <span className="ab-avatar">李</span>
              <div>
                <div className="ab-avatar-name">李明</div>
                <div className="ab-avatar-role">学生</div>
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
