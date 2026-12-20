import { useState } from 'react'
import { Segmented } from 'antd'
import {
  BookOpen,
  BookCopy,
  Building2,
  ChartLine,
  ChevronRight,
  ClipboardCheck,
  LayoutDashboard,
  Medal,
  PencilLine,
  Presentation,
  Settings,
} from 'lucide-react'
import TaskBoard from './TaskBoard'
import './console.css'

const MENUS_TOP = [
  { key: 'overview', label: '课堂概览', icon: LayoutDashboard },
  { key: 'resources', label: '教学资源', icon: BookCopy },
  { key: 'design', label: '教学设计', icon: PencilLine },
]

const MENUS_MID = [
  { key: 'review', label: '实验批阅', icon: ClipboardCheck },
  { key: 'feedback', label: '实验讲评', icon: Presentation },
  { key: 'grades', label: '成绩管理', icon: Medal },
  { key: 'report', label: '学情报告', icon: ChartLine },
]

export default function Console() {
  const [active, setActive] = useState('design')

  return (
    <div className="ai-box">
      <aside className="ab-sidebar">
        <div className="ab-brand">
          <span className="ab-brand-mark"><BookOpen size={21} /></span>
          <span className="ab-brand-name">AIBox</span>
          <span className="ab-brand-divider" />
          <span className="ab-brand-role">教师端</span>
        </div>

        {MENUS_TOP.map((menu) => (
          <button
            key={menu.key}
            className="ab-menu-item"
            data-active={active === menu.key}
            onClick={() => setActive(menu.key)}
          >
            <menu.icon size={19} />
            {menu.label}
          </button>
        ))}

        <div className="ab-menu-divider" />

        {MENUS_MID.map((menu) => (
          <button
            key={menu.key}
            className="ab-menu-item"
            data-active={active === menu.key}
            onClick={() => setActive(menu.key)}
          >
            <menu.icon size={19} />
            {menu.label}
          </button>
        ))}

        <div className="ab-menu-divider" />

        <button
          className="ab-menu-item"
          data-active={active === 'settings'}
          onClick={() => setActive('settings')}
        >
          <Settings size={19} />
          课程设置
        </button>
      </aside>

      <div className="ab-body">
        <header className="ab-topbar">
          <div className="ab-crumb">
            <Building2 size={16} />
            江城大学经济管理学院
            <ChevronRight size={16} />
            <span className="ab-crumb-current">数字经济 1 班</span>
          </div>
          <div className="ab-topbar-right">
            <span className="ab-sample"><span className="ab-sample-dot" />示例数据</span>
            <Segmented options={['教师', '学生']} value="教师" />
            <span className="ab-avatar">陈</span>
          </div>
        </header>

        <main className="ab-main">
          <TaskBoard />
        </main>
      </div>
    </div>
  )
}
