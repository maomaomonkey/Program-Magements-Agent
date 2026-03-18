import { useState, useEffect } from 'react';
import { Button, Table, Space, Modal, Form, Input, DatePicker, message, Tag } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';

interface Project {
  id: number;
  name: string;
  client: string;
  start_date: string;
  end_date: string;
  status: string;
  budget_hours: number;
}

const statusMap: Record<string, { color: string; text: string }> = {
  planning: { color: 'blue', text: '规划中' },
  active: { color: 'green', text: '进行中' },
  delayed: { color: 'orange', text: '已延期' },
  completed: { color: 'gray', text: '已完成' },
};

export default function ProjectList() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    try {
      console.log('Loading projects...');
      if (!window.electronAPI) {
        console.error('window.electronAPI not available');
        message.error('Electron API 未加载');
        return;
      }
      const data = await window.electronAPI.getProjects();
      console.log('Projects loaded:', data);
      setProjects(data);
    } catch (error) {
      console.error('Failed to load projects:', error);
      message.error('加载项目列表失败');
    }
  };

  const handleCreate = () => {
    setEditingProject(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleEdit = (project: Project) => {
    setEditingProject(project);
    form.setFieldsValue({
      name: project.name,
      client: project.client,
      start_date: project.start_date ? dayjs(project.start_date) : null,
      end_date: project.end_date ? dayjs(project.end_date) : null,
      status: project.status,
      budget_hours: project.budget_hours,
    });
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const projectData = {
        ...values,
        start_date: values.start_date?.format('YYYY-MM-DD'),
        end_date: values.end_date?.format('YYYY-MM-DD'),
      };

      console.log('Saving project:', projectData);

      if (editingProject) {
        // Update existing project
        console.log('Updating project ID:', editingProject.id);
        const result = await window.electronAPI.updateProject(editingProject.id, projectData);
        console.log('Update result:', result);
        message.success('项目更新成功');
      } else {
        // Create new project
        console.log('Creating new project...');
        const result = await window.electronAPI.createProject(projectData);
        console.log('Create result:', result);
        if (!result) {
          message.error('创建项目失败：返回值为空');
          return;
        }
        message.success('项目创建成功');
      }

      setIsModalOpen(false);
      await loadProjects();
    } catch (error: any) {
      console.error('Failed to save project:', error);
      message.error('保存项目失败：' + error.message);
    }
  };

  const handleDelete = (project: Project) => {
    Modal.confirm({
      title: '确认删除',
      content: `确定要删除项目 "${project.name}" 吗？删除后无法恢复。`,
      okText: '删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          await window.electronAPI.deleteProject(project.id);
          message.success('项目已删除');
          loadProjects();
        } catch (error) {
          console.error('Failed to delete project:', error);
          message.error('删除项目失败');
        }
      },
    });
  };

  const columns = [
    {
      title: '项目名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '客户',
      dataIndex: 'client',
      key: 'client',
    },
    {
      title: '开始日期',
      dataIndex: 'start_date',
      key: 'start_date',
    },
    {
      title: '结束日期',
      dataIndex: 'end_date',
      key: 'end_date',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const { color, text } = statusMap[status] || { color: 'default', text: status };
        return <Tag color={color}>{text}</Tag>;
      },
    },
    {
      title: '预算工时',
      dataIndex: 'budget_hours',
      key: 'budget_hours',
      render: (hours: number) => `${hours}h`,
    },
    {
      title: '操作',
      key: 'action',
      render: (_: unknown, record: Project) => (
        <Space size="middle">
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Button
            type="link"
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleDelete(record)}
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>项目列表</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
          新建项目
        </Button>
      </div>

      <Table columns={columns} dataSource={projects} rowKey="id" />

      <Modal
        title={editingProject ? '编辑项目' : '新建项目'}
        open={isModalOpen}
        onOk={handleSave}
        onCancel={() => setIsModalOpen(false)}
        width={600}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="项目名称"
            rules={[{ required: true, message: '请输入项目名称' }]}
          >
            <Input placeholder="例如：XXX 管理系统交付项目" />
          </Form.Item>
          <Form.Item
            name="client"
            label="客户"
            rules={[{ required: true, message: '请输入客户名称' }]}
          >
            <Input placeholder="客户公司名称" />
          </Form.Item>
          <Form.Item name="start_date" label="开始日期">
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="end_date" label="结束日期">
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="status" label="状态">
            <Form.Item noStyle>
              <select style={{ width: '100%' }}>
                <option value="planning">规划中</option>
                <option value="active">进行中</option>
                <option value="delayed">已延期</option>
                <option value="completed">已完成</option>
              </select>
            </Form.Item>
          </Form.Item>
          <Form.Item name="budget_hours" label="预算工时">
            <Input type="number" placeholder="例如：480" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
