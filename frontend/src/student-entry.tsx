import { createRoot } from 'react-dom/client'
import { App, ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import StudentConsole from './student/StudentConsole'
import './console/console.css'
import './student/student.css'

createRoot(document.getElementById('root')!).render(
  <ConfigProvider
    locale={zhCN}
    theme={{
      token: {
        colorPrimary: '#143956',
        colorLink: '#245980',
        colorText: '#182F40',
        borderRadius: 10,
        fontFamily: '"Noto Sans SC", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif',
      },
    }}
  >
    <App>
      <StudentConsole />
    </App>
  </ConfigProvider>,
)
