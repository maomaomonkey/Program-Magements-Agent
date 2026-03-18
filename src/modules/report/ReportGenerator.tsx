import { useState, useEffect } from 'react';
import { Form, Input, Button, Card, Space, message, Radio, Select, DatePicker, Spin } from 'antd';
import { SendOutlined, CopyOutlined, DownloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';

const { TextArea } = Input;

interface Project {
  id: number;
  name: string;
  client: string;
}

export default function ReportGenerator() {
  const [loading, setLoading] = useState(false);
  const [reportContent, setReportContent] = useState('');
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [reportType, setReportType] = useState<'daily' | 'weekly'>('daily');
  const [dateRange, setDateRange] = useState<[string, string]>([
    dayjs().format('YYYY-MM-DD'),
    dayjs().format('YYYY-MM-DD')
  ]);

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    try {
      const data = await window.electronAPI.getProjects();
      setProjects(data);
      if (data.length > 0) {
        setSelectedProjectId(data[0].id);
      }
    } catch (error) {
      console.error('Failed to load projects:', error);
    }
  };

  const handleGenerateReport = async (type: 'daily' | 'weekly') => {
    try {
      setLoading(true);

      if (!selectedProjectId) {
        message.warning('请先选择项目');
        return;
      }

      // Get project details
      const project = projects.find(p => p.id === selectedProjectId);
      if (!project) {
        message.warning('项目不存在');
        return;
      }

      // Get tasks for this project
      const tasks = await window.electronAPI.getTasks(selectedProjectId);

      // Get members
      const members = await window.electronAPI.getMembers();

      // Prepare data for AI report generation
      const reportData = {
        type,
        projectName: project.name,
        projectClient: project.client,
        tasks: tasks.map(t => ({
          name: t.name,
          progress: t.progress,
          assignee: t.assignee
        })),
        members: members.map(m => ({
          name: m.name,
          role: m.role
        })),
        dateRange: `${dateRange[0]} 至 ${dateRange[1]}`
      };

      console.log('Generating report with data:', reportData);

      // Try AI generation first, fall back to template if it fails
      try {
        const aiReport = await window.electronAPI.generateAIReport(reportData);

        if (aiReport) {
          setReportContent(aiReport);
          message.success(`${type === 'daily' ? '日报' : '周报'} 生成成功（AI 生成）`);
          return;
        }
      } catch (aiError) {
        console.warn('AI report generation failed, using template:', aiError);
        // Fall through to template-based generation
      }

      // Fall back to template-based approach
      const report = generateReportTemplate(type, project, tasks, members, dateRange);
      setReportContent(report);
      message.success(`${type === 'daily' ? '日报' : '周报'} 生成成功`);

    } catch (error: any) {
      console.error('Failed to generate report:', error);
      message.error('报告生成失败：' + (error.message || '未知错误'));
    } finally {
      setLoading(false);
    }
  };

  const generateReportTemplate = (
    type: 'daily' | 'weekly',
    project: Project,
    tasks: any[],
    members: any[],
    dateRange: [string, string]
  ) => {
    const completedTasks = tasks.filter(t => t.progress === 100);
    const inProgressTasks = tasks.filter(t => t.progress > 0 && t.progress < 100);
    const notStartedTasks = tasks.filter(t => t.progress === 0);

    return `## ${project.name} - ${type === 'daily' ? '日报' : '周报'}

**报告期间：** ${dateRange[0]} 至 ${dateRange[1]}
**客户：** ${project.client}

### 一、本期完成情况

${completedTasks.length > 0 ? completedTasks.map(t => `✅ **${t.name}** - 已完成`).join('\n') : '本期暂无完成任务'}

### 二、进行中任务

${inProgressTasks.length > 0 ? inProgressTasks.map(t => `🔄 **${t.name}** - ${t.progress}%`).join('\n') : '暂无进行中任务'}

### 三、工时统计

| 成员 | 角色 | 计划工时 | 实际工时 | 偏差 |
|------|------|----------|----------|------|
${members.map(m => `| ${m.name} | ${m.role || '-'} | 40h | - | -`).join('\n')}

### 四、风险与问题

${inProgressTasks.length > 3 ? '⚠️ 进行中任务较多，需关注进度风险' : '暂无重大风险'}

### 五、下期计划

${notStartedTasks.length > 0 ? notStartedTasks.slice(0, 3).map(t => `1. 启动 ${t.name}`).join('\n') : '1. 继续推进进行中任务\n2. 准备验收材料'}
`;
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(reportContent);
    message.success('报告已复制到剪贴板');
  };

  const handleExport = () => {
    const blob = new Blob([reportContent], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `报告-${dayjs().format('YYYY-MM-DD')}.md`;
    a.click();
    URL.revokeObjectURL(url);
    message.success('报告已导出');
  };

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>报告生成</h2>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Form layout="inline">
          <Form.Item label="选择项目">
            <Select
              value={selectedProjectId}
              onChange={setSelectedProjectId}
              options={projects.map(p => ({ label: p.name, value: p.id }))}
              style={{ width: 250 }}
            />
          </Form.Item>
          <Form.Item label="报告类型">
            <Radio.Group value={reportType} onChange={(e) => setReportType(e.target.value)}>
              <Radio value="daily">日报</Radio>
              <Radio value="weekly">周报</Radio>
            </Radio.Group>
          </Form.Item>
          <Form.Item label="日期范围">
            <Space>
              <DatePicker
                value={dayjs(dateRange[0])}
                onChange={(date) => setDateRange([date?.format('YYYY-MM-DD') || '', dateRange[1]])}
              />
              <span>至</span>
              <DatePicker
                value={dayjs(dateRange[1])}
                onChange={(date) => setDateRange([dateRange[0], date?.format('YYYY-MM-DD') || ''])}
              />
            </Space>
          </Form.Item>
          <Form.Item>
            <Space>
              <Button
                type="primary"
                icon={<SendOutlined />}
                loading={loading}
                onClick={() => handleGenerateReport(reportType)}
              >
                生成{reportType === 'daily' ? '日报' : '周报'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>

      <Card
        title="报告预览"
        extra={
          <Space>
            <Button
              icon={<CopyOutlined />}
              onClick={handleCopy}
              disabled={!reportContent}
            >
              复制
            </Button>
            <Button
              icon={<DownloadOutlined />}
              onClick={handleExport}
              disabled={!reportContent}
            >
              导出
            </Button>
          </Space>
        }
      >
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin tip="正在生成报告..." size="large" />
          </div>
        ) : (
          <TextArea
            value={reportContent}
            onChange={(e) => setReportContent(e.target.value)}
            rows={20}
            style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}
            placeholder="报告内容将显示在这里..."
          />
        )}
      </Card>
    </div>
  );
}
