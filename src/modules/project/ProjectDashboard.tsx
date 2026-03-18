import { useState, useEffect } from 'react';
import { Card, Row, Col, Statistic, Progress, Table, Tag, Space } from 'antd';
import {
  ProjectOutlined,
  CheckCircleOutlined,
  SyncOutlined,
  ExclamationCircleOutlined,
  ClockCircleOutlined,
  TrophyOutlined,
} from '@ant-design/icons';

interface Project {
  id: number;
  name: string;
  client: string;
  start_date: string;
  end_date: string;
  status: string;
  budget_hours: number;
  actual_hours: number;
}

interface Task {
  id: number;
  project_id: number;
  name: string;
  progress: number;
  is_milestone: boolean;
  start_date: string;
  end_date: string;
}

interface Risk {
  id: number;
  project_id: number;
  project_name: string;
  description: string;
  severity: 'high' | 'medium' | 'low';
  probability: 'high' | 'medium' | 'low';
  status: 'open' | 'monitoring' | 'closed';
}

interface DashboardStats {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  delayedProjects: number;
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  notStartedTasks: number;
  highRisks: number;
  totalBudgetHours: number;
  totalActualHours: number;
}

export default function ProjectDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalProjects: 0,
    activeProjects: 0,
    completedProjects: 0,
    delayedProjects: 0,
    totalTasks: 0,
    completedTasks: 0,
    inProgressTasks: 0,
    notStartedTasks: 0,
    highRisks: 0,
    totalBudgetHours: 0,
    totalActualHours: 0,
  });
  const [milestones, setMilestones] = useState<Task[]>([]);
  const [risks, setRisks] = useState<Risk[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      // Load projects
      const projectsData = await window.electronAPI.getProjects();

      // Load all tasks
      let allTasks: any[] = [];
      for (const project of projectsData) {
        const tasks = await window.electronAPI.getTasks(project.id);
        allTasks = [...allTasks, ...tasks];
      }

      // Load risks
      const risksData = await window.electronAPI.getRisks();
      setRisks(risksData);

      // Calculate statistics
      const statsData = calculateStats(projectsData, allTasks, risksData);
      setStats(statsData);

      // Get milestones (tasks marked as milestone)
      const milestoneTasks = allTasks.filter((t: any) => t.is_milestone);
      setMilestones(milestoneTasks);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = (projects: Project[], tasks: Task[], risks: Risk[]): DashboardStats => {
    const statusCount = {
      planning: 0,
      active: 0,
      completed: 0,
      delayed: 0,
    };

    projects.forEach(p => {
      statusCount[p.status as keyof typeof statusCount]++;
    });

    const taskStats = {
      total: tasks.length,
      completed: tasks.filter(t => t.progress === 100).length,
      inProgress: tasks.filter(t => t.progress > 0 && t.progress < 100).length,
      notStarted: tasks.filter(t => t.progress === 0).length,
    };

    const highRisks = risks.filter(r => r.severity === 'high' && r.status !== 'closed').length;

    const totalBudget = projects.reduce((sum, p) => sum + (p.budget_hours || 0), 0);
    const totalActual = projects.reduce((sum, p) => sum + (p.actual_hours || 0), 0);

    return {
      totalProjects: projects.length,
      activeProjects: statusCount.active,
      completedProjects: statusCount.completed,
      delayedProjects: statusCount.delayed,
      totalTasks: taskStats.total,
      completedTasks: taskStats.completed,
      inProgressTasks: taskStats.inProgress,
      notStartedTasks: taskStats.notStarted,
      highRisks: highRisks,
      totalBudgetHours: totalBudget,
      totalActualHours: totalActual,
    };
  };

  // Milestone table columns
  const milestoneColumns = [
    {
      title: '里程碑',
      dataIndex: 'name',
      key: 'name',
      render: (name: string) => (
        <Space>
          <TrophyOutlined style={{ color: '#faad14' }} />
          <span style={{ fontWeight: 500 }}>{name}</span>
        </Space>
      ),
    },
    {
      title: '开始日期',
      dataIndex: 'start_date',
      key: 'start_date',
      render: (date: string) => new Date(date).toLocaleDateString('zh-CN'),
    },
    {
      title: '结束日期',
      dataIndex: 'end_date',
      key: 'end_date',
      render: (date: string) => new Date(date).toLocaleDateString('zh-CN'),
    },
    {
      title: '进度',
      dataIndex: 'progress',
      key: 'progress',
      render: (progress: number) => (
        <Progress
          percent={progress}
          strokeColor={progress === 100 ? '#52c41a' : '#1890ff'}
          style={{ marginBottom: 0, width: 100 }}
        />
      ),
    },
    {
      title: '状态',
      dataIndex: 'progress',
      key: 'status',
      render: (progress: number) => {
        if (progress === 100) {
          return <Tag color="green"><CheckCircleOutlined /> 已完成</Tag>;
        } else if (progress > 0) {
          return <Tag color="blue"><SyncOutlined spin /> 进行中</Tag>;
        }
        return <Tag color="default"><ClockCircleOutlined /> 未开始</Tag>;
      },
    },
  ];

  // Risk table columns
  const riskColumns = [
    {
      title: '风险描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: '项目',
      dataIndex: 'project_name',
      key: 'project_name',
      width: 150,
    },
    {
      title: '严重程度',
      dataIndex: 'severity',
      key: 'severity',
      width: 100,
      render: (severity: string) => (
        <Tag color={severity === 'high' ? 'red' : severity === 'medium' ? 'orange' : 'green'}>
          {severity === 'high' ? '高' : severity === 'medium' ? '中' : '低'}
        </Tag>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => (
        <Tag color={status === 'open' ? 'red' : status === 'monitoring' ? 'orange' : 'green'}>
          {status === 'open' ? '打开' : status === 'monitoring' ? '监控中' : '已关闭'}
        </Tag>
      ),
    },
  ];

  const progressColor = (value: number) => {
    if (value >= 80) return '#52c41a';
    if (value >= 50) return '#1890ff';
    if (value >= 20) return '#faad14';
    return '#ff4d4f';
  };

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>项目进度看板</h2>
      </div>

      {/* Overview Statistics */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="总项目数"
              value={stats.totalProjects}
              suffix={`/ ${stats.activeProjects} 进行中`}
              prefix={<ProjectOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="任务完成率"
              value={stats.totalTasks > 0 ? Math.round((stats.completedTasks / stats.totalTasks) * 100) : 0}
              suffix="%"
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: progressColor(stats.totalTasks > 0 ? (stats.completedTasks / stats.totalTasks) * 100 : 0) }}
            />
            <Progress
              percent={stats.totalTasks > 0 ? Math.round((stats.completedTasks / stats.totalTasks) * 100) : 0}
              strokeColor={progressColor(stats.totalTasks > 0 ? (stats.completedTasks / stats.totalTasks) * 100 : 0)}
              style={{ marginTop: 8 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="高风险"
              value={stats.highRisks}
              prefix={<ExclamationCircleOutlined />}
              valueStyle={{ color: stats.highRisks > 0 ? '#ff4d4f' : '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="工时使用"
              value={stats.totalActualHours}
              suffix={`/ ${stats.totalBudgetHours}h`}
              prefix={<ClockCircleOutlined />}
              valueStyle={{
                color: stats.totalBudgetHours > 0 && stats.totalActualHours > stats.totalBudgetHours
                  ? '#ff4d4f'
                  : '#1890ff'
              }}
            />
            <Progress
              percent={stats.totalBudgetHours > 0 ? Math.round((stats.totalActualHours / stats.totalBudgetHours) * 100) : 0}
              strokeColor={
                stats.totalBudgetHours > 0 && stats.totalActualHours > stats.totalBudgetHours
                  ? '#ff4d4f'
                  : '#1890ff'
              }
              style={{ marginTop: 8 }}
            />
          </Card>
        </Col>
      </Row>

      {/* Task Status */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="已完成任务"
              value={stats.completedTasks}
              prefix={<CheckCircleOutlined style={{ color: '#52c41a' }} />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="进行中任务"
              value={stats.inProgressTasks}
              prefix={<SyncOutlined spin style={{ color: '#1890ff' }} />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="未开始任务"
              value={stats.notStartedTasks}
              prefix={<ClockCircleOutlined style={{ color: '#8c8c8c' }} />}
              valueStyle={{ color: '#8c8c8c' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Milestones Table */}
      <Card title="里程碑追踪" style={{ marginBottom: 16 }}>
        <Table
          columns={milestoneColumns}
          dataSource={milestones}
          rowKey="id"
          pagination={{ pageSize: 5 }}
          loading={loading}
        />
      </Card>

      {/* High Risks Table */}
      <Card title="高风险列表">
        <Table
          columns={riskColumns}
          dataSource={risks.filter(r => r.severity === 'high' && r.status !== 'closed')}
          rowKey="id"
          pagination={{ pageSize: 5 }}
          loading={loading}
          locale={{ emptyText: '暂无高风险' }}
        />
      </Card>
    </div>
  );
}
