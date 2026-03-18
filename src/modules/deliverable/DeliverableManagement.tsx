import { useState, useEffect } from 'react';
import {
  Table, Button, Modal, Form, Input, Select, Tag, Space, Card, message, Popconfirm, DatePicker
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, DownloadOutlined, EyeOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import type { ColumnsType } from 'antd/es/table';

const { Option } = Select;

interface Deliverable {
  id: number;
  project_id: number;
  project_name: string;
  name: string;
  type: 'document' | 'package' | 'report' | 'other';
  version: string;
  file_path: string;
  file_size?: number;
  status: 'draft' | 'review' | 'approved' | 'delivered';
  acceptance_date?: string;
  client_feedback?: string;
  deliver_date?: string;
  owner: string;
  remarks?: string;
  created_at: string;
  updated_at: string;
}

interface Project {
  id: number;
  name: string;
}

interface Member {
  id: number;
  name: string;
}

export default function DeliverableManagement() {
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDeliverable, setEditingDeliverable] = useState<Deliverable | null>(null);
  const [viewingDeliverable, setViewingDeliverable] = useState<Deliverable | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    loadProjects();
    loadMembers();
    loadDeliverables();
  }, []);

  const loadProjects = async () => {
    try {
      const data = await window.electronAPI.getProjects();
      setProjects(data);
    } catch (error) {
      console.error('Failed to load projects:', error);
    }
  };

  const loadMembers = async () => {
    try {
      const data = await window.electronAPI.getMembers();
      setMembers(data);
    } catch (error) {
      console.error('Failed to load members:', error);
    }
  };

  const loadDeliverables = async () => {
    setLoading(true);
    try {
      const data = await window.electronAPI.getDeliverables();
      setDeliverables(data);
    } catch (error) {
      console.error('Failed to load deliverables:', error);
      message.error('加载交付物数据失败');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingDeliverable(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleEdit = (deliverable: Deliverable) => {
    setEditingDeliverable(deliverable);
    form.setFieldsValue({
      project_id: deliverable.project_id,
      name: deliverable.name,
      type: deliverable.type,
      version: deliverable.version,
      file_path: deliverable.file_path,
      status: deliverable.status,
      owner: deliverable.owner,
      acceptance_date: deliverable.acceptance_date ? dayjs(deliverable.acceptance_date) : null,
      deliver_date: deliverable.deliver_date ? dayjs(deliverable.deliver_date) : null,
      remarks: deliverable.remarks,
    });
    setIsModalOpen(true);
  };

  const handleView = (deliverable: Deliverable) => {
    setViewingDeliverable(deliverable);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();

      const deliverableData = {
        project_id: values.project_id,
        name: values.name,
        type: values.type,
        version: values.version,
        file_path: values.file_path || '',
        status: values.status,
        owner: values.owner,
        acceptance_date: values.acceptance_date ? values.acceptance_date.format('YYYY-MM-DD') : null,
        deliver_date: values.deliver_date ? values.deliver_date.format('YYYY-MM-DD') : null,
        remarks: values.remarks,
      };

      if (editingDeliverable) {
        await window.electronAPI.updateDeliverable(editingDeliverable.id, deliverableData);
      } else {
        await window.electronAPI.createDeliverable(deliverableData);
      }

      message.success(editingDeliverable ? '交付物已更新' : '交付物已创建');
      setIsModalOpen(false);
      loadDeliverables();
    } catch (error: any) {
      console.error('Failed to save deliverable:', error);
      message.error('保存失败：' + (error.message || '未知错误'));
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await window.electronAPI.deleteDeliverable(id);
      message.success('交付物已删除');
      loadDeliverables();
    } catch (error: any) {
      console.error('Failed to delete deliverable:', error);
      message.error('删除失败：' + (error.message || '未知错误'));
    }
  };

  const handleDownload = (deliverable: Deliverable) => {
    if (!deliverable.file_path) {
      message.warning('该交付物没有文件路径');
      return;
    }
    try {
      window.electronAPI.downloadFile(deliverable.file_path).then((result) => {
        if (result.canceled) {
          message.info('已取消下载');
          return;
        }
        if (result.success) {
          message.success(`文件已下载到：${result.path}`);
        } else {
          message.error(`下载失败：${result.error || '未知错误'}`);
        }
      });
    } catch (error: any) {
      console.error('Failed to download deliverable:', error);
      message.error('下载失败：' + (error.message || '未知错误'));
    }
  };

  const getTypeLabel = (type: string) => {
    const typeMap: Record<string, string> = {
      document: '文档',
      package: '版本包',
      report: '报告',
      other: '其他',
    };
    return typeMap[type] || type;
  };

  const getTypeColor = (type: string) => {
    const colorMap: Record<string, string> = {
      document: 'blue',
      package: 'purple',
      report: 'green',
      other: 'gray',
    };
    return colorMap[type] || 'default';
  };

  const getStatusColor = (status: string) => {
    const colorMap: Record<string, string> = {
      draft: 'default',
      review: 'orange',
      approved: 'blue',
      delivered: 'green',
    };
    return colorMap[status] || 'default';
  };

  const getStatusLabel = (status: string) => {
    const labelMap: Record<string, string> = {
      draft: '草稿',
      review: '审核中',
      approved: '已批准',
      delivered: '已交付',
    };
    return labelMap[status] || status;
  };

  const columns: ColumnsType<Deliverable> = [
    {
      title: '交付物名称',
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
      render: (name: string, record: Deliverable) => (
        <Space>
          <span style={{ fontWeight: 500 }}>{name}</span>
          <Tag color={getTypeColor(record.type)}>{getTypeLabel(record.type)}</Tag>
        </Space>
      ),
    },
    {
      title: '项目',
      dataIndex: 'project_name',
      key: 'project_name',
      width: 150,
      ellipsis: true,
    },
    {
      title: '版本',
      dataIndex: 'version',
      key: 'version',
      width: 100,
      render: (version: string) => <Tag>{version}</Tag>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => (
        <Tag color={getStatusColor(status)}>{getStatusLabel(status)}</Tag>
      ),
    },
    {
      title: '负责人',
      dataIndex: 'owner',
      key: 'owner',
      width: 100,
    },
    {
      title: '验收日期',
      dataIndex: 'acceptance_date',
      key: 'acceptance_date',
      width: 120,
      render: (date?: string) => date ? dayjs(date).format('YYYY-MM-DD') : '-',
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            icon={<EyeOutlined />}
            onClick={() => handleView(record)}
          >
            查看
          </Button>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Button
            type="link"
            icon={<DownloadOutlined />}
            onClick={() => handleDownload(record)}
          >
            下载
          </Button>
          <Popconfirm
            title="确定要删除这个交付物吗？"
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
          <h2 style={{ margin: 0 }}>交付物管理</h2>
          <p style={{ margin: '8px 0 0', color: '#666' }}>
            管理项目交付文档、版本包、验收材料
          </p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
          新增交付物
        </Button>
      </div>

      {/* Statistics Cards */}
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-around', textAlign: 'center' }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 'bold', color: '#1890ff' }}>
              {deliverables.length}
            </div>
            <div style={{ color: '#666', marginTop: 4 }}>总交付物</div>
          </div>
          <div>
            <div style={{ fontSize: 24, fontWeight: 'bold', color: '#52c41a' }}>
              {deliverables.filter(d => d.status === 'delivered').length}
            </div>
            <div style={{ color: '#666', marginTop: 4 }}>已交付</div>
          </div>
          <div>
            <div style={{ fontSize: 24, fontWeight: 'bold', color: '#faad14' }}>
              {deliverables.filter(d => d.status === 'review').length}
            </div>
            <div style={{ color: '#666', marginTop: 4 }}>审核中</div>
          </div>
          <div>
            <div style={{ fontSize: 24, fontWeight: 'bold', color: '#8c8c8c' }}>
              {deliverables.filter(d => d.status === 'draft').length}
            </div>
            <div style={{ color: '#666', marginTop: 4 }}>草稿</div>
          </div>
        </div>
      </Card>

      {/* Deliverables List */}
      <Card>
        <Table
          columns={columns}
          dataSource={deliverables}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1000 }}
        />
      </Card>

      {/* Add/Edit Modal */}
      <Modal
        title={editingDeliverable ? '编辑交付物' : '新增交付物'}
        open={isModalOpen}
        onOk={handleSave}
        onCancel={() => setIsModalOpen(false)}
        width={600}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="project_id"
            label="所属项目"
            rules={[{ required: true, message: '请选择项目' }]}
          >
            <Select placeholder="选择项目">
              {projects.map(p => (
                <Option key={p.id} value={p.id}>{p.name}</Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="name"
            label="交付物名称"
            rules={[{ required: true, message: '请输入交付物名称' }]}
          >
            <Input placeholder="例如：需求规格说明书" />
          </Form.Item>

          <Form.Item
            name="type"
            label="交付物类型"
            rules={[{ required: true, message: '请选择类型' }]}
            initialValue="document"
          >
            <Select placeholder="选择类型">
              <Option value="document">📄 文档</Option>
              <Option value="package">📦 版本包</Option>
              <Option value="report">📊 报告</Option>
              <Option value="other">📁 其他</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="version"
            label="版本号"
            rules={[{ required: true, message: '请输入版本号' }]}
            initialValue="v1.0.0"
          >
            <Input placeholder="例如：v1.0.0" />
          </Form.Item>

          <Form.Item
            name="owner"
            label="负责人"
            rules={[{ required: true, message: '请选择负责人' }]}
          >
            <Select placeholder="选择负责人">
              {members.map(m => (
                <Option key={m.id} value={m.name}>{m.name}</Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="status"
            label="状态"
            rules={[{ required: true, message: '请选择状态' }]}
            initialValue="draft"
          >
            <Select placeholder="选择状态">
              <Option value="draft">草稿</Option>
              <Option value="review">审核中</Option>
              <Option value="approved">已批准</Option>
              <Option value="delivered">已交付</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="acceptance_date"
            label="验收日期"
          >
            <DatePicker style={{ width: '100%' }} placeholder="选择验收日期" />
          </Form.Item>

          <Form.Item
            name="deliver_date"
            label="交付日期"
          >
            <DatePicker style={{ width: '100%' }} placeholder="选择交付日期" />
          </Form.Item>

          <Form.Item
            name="file_path"
            label="文件路径"
            rules={[{ required: true, message: '请输入文件路径' }]}
          >
            <Input placeholder="例如：/docs/需求规格说明书 v1.0.pdf" />
          </Form.Item>

          <Form.Item
            name="remarks"
            label="备注"
          >
            <Input.TextArea
              rows={3}
              placeholder="交付物说明、变更内容等"
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* View Modal */}
      <Modal
        title="交付物详情"
        open={!!viewingDeliverable}
        onCancel={() => setViewingDeliverable(null)}
        width={600}
        footer={[
          <Button key="close" onClick={() => setViewingDeliverable(null)}>
            关闭
          </Button>,
          <Button
            key="download"
            icon={<DownloadOutlined />}
            onClick={() => viewingDeliverable && handleDownload(viewingDeliverable)}
          >
            下载文件
          </Button>,
        ]}
      >
        {viewingDeliverable && (
          <div style={{ lineHeight: '2.5' }}>
            <p><strong>交付物名称：</strong>{viewingDeliverable.name}</p>
            <p><strong>类型：</strong>
              <Tag color={getTypeColor(viewingDeliverable.type)}>
                {getTypeLabel(viewingDeliverable.type)}
              </Tag>
            </p>
            <p><strong>版本号：</strong><Tag>{viewingDeliverable.version}</Tag></p>
            <p><strong>所属项目：</strong>{viewingDeliverable.project_name}</p>
            <p><strong>状态：</strong>
              <Tag color={getStatusColor(viewingDeliverable.status)}>
                {getStatusLabel(viewingDeliverable.status)}
              </Tag>
            </p>
            <p><strong>负责人：</strong>{viewingDeliverable.owner}</p>
            <p><strong>文件路径：</strong>{viewingDeliverable.file_path}</p>
            {viewingDeliverable.file_size && (
              <p><strong>文件大小：</strong>{Math.round(viewingDeliverable.file_size / 1024)} KB</p>
            )}
            {viewingDeliverable.acceptance_date && (
              <p><strong>验收日期：</strong>{dayjs(viewingDeliverable.acceptance_date).format('YYYY-MM-DD')}</p>
            )}
            {viewingDeliverable.deliver_date && (
              <p><strong>交付日期：</strong>{dayjs(viewingDeliverable.deliver_date).format('YYYY-MM-DD')}</p>
            )}
            {viewingDeliverable.client_feedback && (
              <div>
                <strong>客户反馈：</strong>
                <p style={{
                  background: '#f5f5f5',
                  padding: 12,
                  borderRadius: 4,
                  marginTop: 8
                }}>
                  {viewingDeliverable.client_feedback}
                </p>
              </div>
            )}
            {viewingDeliverable.remarks && (
              <div>
                <strong>备注：</strong>
                <p style={{
                  background: '#f5f5f5',
                  padding: 12,
                  borderRadius: 4,
                  marginTop: 8
                }}>
                  {viewingDeliverable.remarks}
                </p>
              </div>
            )}
            <p><strong>创建时间：</strong>{dayjs(viewingDeliverable.created_at).format('YYYY-MM-DD HH:mm')}</p>
            <p><strong>更新时间：</strong>{dayjs(viewingDeliverable.updated_at).format('YYYY-MM-DD HH:mm')}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
