import { useState, useEffect } from 'react';
import { Button, Table, Space, Modal, Form, Input, InputNumber, message, Tag } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';

interface Member {
  id: number;
  name: string;
  role: string;
  skills: string[];
  available_hours_per_day: number;
}

export default function MemberManagement() {
  const [members, setMembers] = useState<Member[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    loadMembers();
  }, []);

  const loadMembers = async () => {
    try {
      const data = await window.electronAPI.getMembers();
      // Parse skills from JSON string to array
      const parsedMembers = data.map((m: any) => ({
        ...m,
        skills: typeof m.skills === 'string' ? JSON.parse(m.skills) : m.skills || [],
      }));
      setMembers(parsedMembers);
    } catch (error) {
      console.error('Failed to load members:', error);
      message.error('加载成员列表失败');
    }
  };

  const handleCreate = () => {
    setEditingMember(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleEdit = (member: Member) => {
    setEditingMember(member);
    form.setFieldsValue({
      name: member.name,
      role: member.role,
      skills: member.skills?.join(', '),
      available_hours_per_day: member.available_hours_per_day,
    });
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const memberData = {
        name: values.name,
        role: values.role,
        skills: values.skills ? values.skills.split(',').map((s: string) => s.trim()) : [],
        available_hours_per_day: values.available_hours_per_day,
      };

      if (editingMember) {
        // Update existing member
        await window.electronAPI.updateMember(editingMember.id, memberData);
        message.success('成员更新成功');
      } else {
        // Create new member
        await window.electronAPI.createMember(memberData);
        message.success('成员创建成功');
      }

      setIsModalOpen(false);
      loadMembers();
    } catch (error) {
      console.error('Failed to save member:', error);
      message.error('保存成员失败');
    }
  };

  const handleDelete = (member: Member) => {
    Modal.confirm({
      title: '确认删除',
      content: `确定要删除成员 "${member.name}" 吗？`,
      okText: '删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          await window.electronAPI.deleteMember(member.id);
          message.success('成员已删除');
          loadMembers();
        } catch (error) {
          console.error('Failed to delete member:', error);
          message.error('删除成员失败');
        }
      },
    });
  };

  const columns = [
    {
      title: '姓名',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '角色',
      dataIndex: 'role',
      key: 'role',
    },
    {
      title: '技能',
      dataIndex: 'skills',
      key: 'skills',
      render: (skills: string[]) => (
        <Space wrap>
          {skills?.slice(0, 3).map((skill, index) => (
            <Tag key={index} color="blue">{skill}</Tag>
          ))}
          {skills?.length > 3 && <Tag color="gray">+{skills.length - 3}</Tag>}
        </Space>
      ),
    },
    {
      title: '每日可用工时',
      dataIndex: 'available_hours_per_day',
      key: 'available_hours_per_day',
      render: (hours: number) => `${hours}h`,
    },
    {
      title: '操作',
      key: 'action',
      render: (_: unknown, record: Member) => (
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
        <h2 style={{ margin: 0 }}>团队成员</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
          添加成员
        </Button>
      </div>

      <Table columns={columns} dataSource={members} rowKey="id" />

      <Modal
        title={editingMember ? '编辑成员' : '添加成员'}
        open={isModalOpen}
        onOk={handleSave}
        onCancel={() => setIsModalOpen(false)}
        width={600}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="姓名"
            rules={[{ required: true, message: '请输入姓名' }]}
          >
            <Input placeholder="例如：张三" />
          </Form.Item>
          <Form.Item
            name="role"
            label="角色"
            rules={[{ required: true, message: '请输入角色' }]}
          >
            <Input placeholder="例如：后端开发、前端开发、产品经理等" />
          </Form.Item>
          <Form.Item name="skills" label="技能">
            <Input.TextArea
              rows={3}
              placeholder="请输入技能，用逗号分隔，例如：Java, Spring Boot, MySQL"
            />
          </Form.Item>
          <Form.Item
            name="available_hours_per_day"
            label="每日可用工时"
            rules={[{ required: true, message: '请输入每日可用工时' }]}
          >
            <InputNumber min={1} max={24} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
