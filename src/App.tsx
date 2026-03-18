import { ConfigProvider, Layout, Menu, theme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { useState } from 'react';
import ProjectList from './modules/project/ProjectList';
import ProjectDashboard from './modules/project/ProjectDashboard';
import GanttChart from './modules/task/GanttChart';
import ResourceCalendar from './modules/resource/ResourceCalendar';
import MemberManagement from './modules/resource/MemberManagement';
import ReportGenerator from './modules/report/ReportGenerator';
import RiskManagement from './modules/risk/RiskManagement';
import TimesheetManagement from './modules/timesheet/TimesheetManagement';
import DeliverableManagement from './modules/deliverable/DeliverableManagement';
import BackupManagement from './modules/settings/BackupManagement';
import DingTalkSettings from './modules/settings/DingTalkSettings';
import AISettings from './modules/settings/AISettings';
import './App.css';

const { Header, Content, Sider } = Layout;

type MenuItem = {
  key: string;
  icon?: React.ReactNode;
  label: string;
};

const menuItems: MenuItem[] = [
  { key: 'projects', label: '项目管理' },
  { key: 'dashboard', label: '项目看板' },
  { key: 'gantt', label: '甘特图' },
  { key: 'members', label: '团队成员' },
  { key: 'resource', label: '资源日历' },
  { key: 'timesheet', label: '工时填报' },
  { key: 'report', label: '报告生成' },
  { key: 'risk', label: '风险管理' },
  { key: 'deliverable', label: '交付物管理' },
  { key: 'backup', label: '数据备份' },
  { key: 'dingtalk', label: '钉钉集成' },
  { key: 'ai', label: 'AI 服务' },
];

function App() {
  const [selectedKey, setSelectedKey] = useState('projects');

  const renderContent = () => {
    switch (selectedKey) {
      case 'projects':
        return <ProjectList />;
      case 'dashboard':
        return <ProjectDashboard />;
      case 'gantt':
        return <GanttChart />;
      case 'members':
        return <MemberManagement />;
      case 'resource':
        return <ResourceCalendar />;
      case 'timesheet':
        return <TimesheetManagement />;
      case 'report':
        return <ReportGenerator />;
      case 'risk':
        return <RiskManagement />;
      case 'deliverable':
        return <DeliverableManagement />;
      case 'backup':
        return <BackupManagement />;
      case 'dingtalk':
        return <DingTalkSettings />;
      case 'ai':
        return <AISettings />;
      default:
        return <ProjectList />;
    }
  };

  return (
    <ConfigProvider locale={zhCN} theme={{ algorithm: theme.defaultAlgorithm }}>
      <Layout style={{ minHeight: '100vh' }}>
        <Header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ color: 'white', fontSize: '18px', fontWeight: 'bold' }}>
            项目交付管理工具
          </div>
          <div style={{ color: 'white', fontSize: '14px' }}>
            v1.0.2
          </div>
        </Header>
        <Layout>
          <Sider width={200} style={{ background: '#fff' }}>
            <Menu
              mode="inline"
              selectedKeys={[selectedKey]}
              style={{ height: '100%', borderRight: 0 }}
              items={menuItems}
              onClick={({ key }) => setSelectedKey(key)}
            />
          </Sider>
          <Layout style={{ padding: '24px' }}>
            <Content
              style={{
                padding: 24,
                margin: 0,
                minHeight: 280,
                background: '#fff',
              }}
            >
              {renderContent()}
            </Content>
          </Layout>
        </Layout>
      </Layout>
    </ConfigProvider>
  );
}

export default App;
