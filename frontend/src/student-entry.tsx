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
        colorPrimary: '#234AAB',
        colorLink: '#2F56C2',
        colorText: '#152342',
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
