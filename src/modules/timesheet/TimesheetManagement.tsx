import { useState, useEffect } from 'react';
import {
  Table, Button, Modal, Form, Input, InputNumber, Select, DatePicker,
  Space, message, Card, Tag, Popconfirm
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import type { ColumnsType } from 'antd/es/table';

const { TextArea } = Input;
const { Option } = Select;

interface Timesheet {
  id: number;
  member_id: number;
  member_name: string;
  project_id: number;
  project_name: string;
  task_id: number;
  task_name: string;
  work_date: string;
  hours: number;
  description: string;
  created_at: string;
}

interface Member {
  id: number;
  name: string;
  role: string;
}

interface Project {
  id: number;
  name: string;
}

interface Task {
  id: number;
  project_id: number;
  name: string;
}

interface TimesheetSummary {
  member_id: number;
  member_name: string;
  plannedHours: number;
  actualHours: number;
  variance: number;
}

export default function TimesheetManagement() {
  const [timesheets, setTimesheets] = useState<Timesheet[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTimesheet, setEditingTimesheet] = useState<Timesheet | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(dayjs());
  const [form] = Form.useForm();

  useEffect(() => {
    loadMembers();
    loadProjects();
    loadTimesheets();
  }, [selectedMonth]);

  const loadMembers = async () => {
    try {
      const data = await window.electronAPI.getMembers();
      setMembers(data);
    } catch (error) {
      console.error('Failed to load members:', error);
    }
  };

  const loadProjects = async () => {
    try {
      const data = await window.electronAPI.getProjects();
      setProjects(data);
    } catch (error) {
      console.error('Failed to load projects:', error);
    }
  };

  const loadTasks = async (projectId: number) => {
    if (!projectId) {
      setTasks([]);
      return;
    }
    try {
      const data = await window.electronAPI.getTasks(projectId);
      setTasks(data);
    } catch (error) {
      console.error('Failed to load tasks:', error);
    }
  };

  const loadTimesheets = async () => {
    setLoading(true);
    try {
      const month = selectedMonth.format('YYYY-MM');
      const data = await window.electronAPI.getTimesheets(month);
      setTimesheets(data);
    } catch (error) {
      console.error('Failed to load timesheets:', error);
      message.error('加载工时数据失败');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingTimesheet(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleEdit = (timesheet: Timesheet) => {
    setEditingTimesheet(timesheet);
    form.setFieldsValue({
      member_id: timesheet.member_id,
      project_id: timesheet.project_id,
      task_id: timesheet.task_id,
      work_date: dayjs(timesheet.work_date),
      hours: timesheet.hours,
      description: timesheet.description,
    });
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();

      const timesheetData = {
        member_id: values.member_id,
        project_id: values.project_id,
        task_id: values.task_id,
        work_date: values.work_date.format('YYYY-MM-DD'),
        hours: values.hours,
        description: values.description,
      };

      if (editingTimesheet) {
        await window.electronAPI.updateTimesheet(editingTimesheet.id, timesheetData);
      } else {
        await window.electronAPI.createTimesheet(timesheetData);
      }

      message.success(editingTimesheet ? '工时已更新' : '工时报成功');
      setIsModalOpen(false);
      loadTimesheets();
    } catch (error: any) {
      console.error('Failed to save timesheet:', error);
      message.error('保存失败：' + (error.message || '未知错误'));
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await window.electronAPI.deleteTimesheet(id);
      message.success('工时记录已删除');
      loadTimesheets();
    } catch (error: any) {
      console.error('Failed to delete timesheet:', error);
      message.error('删除失败：' + (error.message || '未知错误'));
    }
  };

  const handleProjectChange = async (projectId: number) => {
    await loadTasks(projectId);
    // Reset task selection when project changes
    form.setFieldsValue({ task_id: undefined });
  };

  const calculateSummary = (): TimesheetSummary[] => {
    const summary = new Map<number, TimesheetSummary>();

    members.forEach(member => {
      const memberTimesheets = timesheets.filter(t => t.member_id === member.id);
      const actualHours = memberTimesheets.reduce((sum, t) => sum + t.hours, 0);
      const plannedHours = 40 * selectedMonth.daysInMonth() / 7; // Approximate

      summary.set(member.id, {
        member_id: member.id,
        member_name: member.name,
        plannedHours: Math.round(plannedHours),
        actualHours: actualHours,
        variance: actualHours - plannedHours,
      });
    });

    return Array.from(summary.values());
  };

  const summaryColumns: ColumnsType<TimesheetSummary> = [
    {
      title: '成员',
      dataIndex: 'member_name',
      key: 'member_name',
      width: 150,
    },
    {
      title: '计划工时',
      dataIndex: 'plannedHours',
      key: 'plannedHours',
      width: 100,
      render: (hours: number) => `${hours}h`,
    },
    {
      title: '实际工时',
      dataIndex: 'actualHours',
      key: 'actualHours',
      width: 100,
      render: (hours: number) => (
        <span style={{ fontWeight: 500 }}>{hours}h</span>
      ),
    },
    {
      title: '偏差',
      dataIndex: 'variance',
      key: 'variance',
      width: 100,
      render: (variance: number) => (
        <Tag color={variance > 0 ? 'red' : variance < 0 ? 'green' : 'default'}>
          {variance > 0 ? '+' : ''}{variance}h
        </Tag>
      ),
    },
  ];

  const columns: ColumnsType<Timesheet> = [
    {
      title: '日期',
      dataIndex: 'work_date',
      key: 'work_date',
      width: 120,
      render: (date: string) => dayjs(date).format('YYYY-MM-DD'),
    },
    {
      title: '成员',
      dataIndex: 'member_name',
      key: 'member_name',
      width: 120,
    },
    {
      title: '项目',
      dataIndex: 'project_name',
      key: 'project_name',
      width: 150,
    },
    {
      title: '任务',
      dataIndex: 'task_name',
      key: 'task_name',
      ellipsis: true,
    },
    {
      title: '工时',
      dataIndex: 'hours',
      key: 'hours',
      width: 80,
      render: (hours: number) => `${hours}h`,
    },
    {
      title: '说明',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这条工时记录吗？"
            onConfirm={() => handleDelete(record.id)}
          >
            <Button type="link" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ margin: 0 }}>工时填报</h2>
          <p style={{ margin: '8px 0 0', color: '#666' }}>
            记录项目工时，跟踪实际投入与预算对比
          </p>
        </div>
        <Space>
          <DatePicker
            picker="month"
            value={selectedMonth}
            onChange={(date) => date && setSelectedMonth(date)}
            style={{ width: 150 }}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            填报工时
          </Button>
        </Space>
      </div>

      {/* Summary Card */}
      <Card title="工时汇总" style={{ marginBottom: 16 }}>
        <Table
          columns={summaryColumns}
          dataSource={calculateSummary()}
          rowKey="member_id"
          pagination={false}
          size="small"
          scroll={{ x: 400 }}
        />
      </Card>

      {/* Timesheet List */}
      <Card>
        <Table
          columns={columns}
          dataSource={timesheets}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
          scroll={{ x: 800 }}
        />
      </Card>

      {/* Add/Edit Modal */}
      <Modal
        title={editingTimesheet ? '编辑工时' : '填报工时'}
        open={isModalOpen}
        onOk={handleSave}
        onCancel={() => setIsModalOpen(false)}
        width={500}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="member_id"
            label="成员"
            rules={[{ required: true, message: '请选择成员' }]}
            initialValue={members[0]?.id}
          >
            <Select placeholder="选择成员" disabled={!!editingTimesheet}>
              {members.map(m => (
                <Option key={m.id} value={m.id}>{m.name}</Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="work_date"
            label="工作日期"
            rules={[{ required: true, message: '请选择日期' }]}
            initialValue={dayjs()}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            name="project_id"
            label="项目"
            rules={[{ required: true, message: '请选择项目' }]}
          >
            <Select
              placeholder="选择项目"
              onChange={handleProjectChange}
            >
              {projects.map(p => (
                <Option key={p.id} value={p.id}>{p.name}</Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="task_id"
            label="任务"
            rules={[{ required: true, message: '请选择任务' }]}
          >
            <Select placeholder="选择任务" showSearch>
              {tasks.map(t => (
                <Option key={t.id} value={t.id}>{t.name}</Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="hours"
            label="工时 (小时)"
            rules={[{ required: true, message: '请输入工时' }]}
            initialValue={8}
          >
            <InputNumber min={0.5} max={24} step={0.5} style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            name="description"
            label="工作说明"
            rules={[{ required: true, message: '请输入工作说明' }]}
          >
            <TextArea
              rows={3}
              placeholder="描述具体完成的工作内容"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
