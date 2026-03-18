import { useState, useEffect } from 'react';
import {
  Table, Button, Modal, Form, Input, Select, Space, message, Tag, Popconfirm, Card
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, EyeOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';

const { TextArea } = Input;
const { Option } = Select;

interface Risk {
  id: number;
  project_id: number;
  project_name: string;
  description: string;
  severity: 'high' | 'medium' | 'low';
  probability: 'high' | 'medium' | 'low';
  mitigation_plan: string;
  owner: string;
  status: 'open' | 'monitoring' | 'closed';
  created_at: string;
  updated_at: string;
}

interface Project {
  id: number;
  name: string;
}

export default function RiskManagement() {
  const [risks, setRisks] = useState<Risk[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [editingRisk, setEditingRisk] = useState<Risk | null>(null);
  const [viewingRisk, setViewingRisk] = useState<Risk | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    loadRisks();
    loadProjects();
  }, []);

  const loadProjects = async () => {
    try {
      const data = await window.electronAPI.getProjects();
      setProjects(data);
    } catch (error) {
      console.error('Failed to load projects:', error);
    }
  };

  const loadRisks = async () => {
    setLoading(true);
    try {
      const data = await window.electronAPI.getRisks();
      setRisks(data);
    } catch (error) {
      console.error('Failed to load risks:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingRisk(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleEdit = (risk: Risk) => {
    setEditingRisk(risk);
    form.setFieldsValue({
      project_id: risk.project_id,
      description: risk.description,
      severity: risk.severity,
      probability: risk.probability,
      mitigation_plan: risk.mitigation_plan,
      owner: risk.owner,
      status: risk.status,
    });
    setIsModalOpen(true);
  };

  const handleView = (risk: Risk) => {
    setViewingRisk(risk);
    setIsViewModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();

      const riskData = {
        project_id: values.project_id,
        description: values.description,
        severity: values.severity,
        probability: values.probability,
        mitigation_plan: values.mitigation_plan,
        owner: values.owner,
        status: values.status || 'open',
      };

      if (editingRisk) {
        await window.electronAPI.updateRisk(editingRisk.id, riskData);
      } else {
        await window.electronAPI.createRisk(riskData);
      }

      message.success(editingRisk ? '风险已更新' : '风险已添加');
      setIsModalOpen(false);
      loadRisks();
    } catch (error: any) {
      console.error('Failed to save risk:', error);
      message.error('保存失败：' + (error.message || '未知错误'));
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await window.electronAPI.deleteRisk(id);
      message.success('风险已删除');
      loadRisks();
    } catch (error) {
      console.error('Failed to delete risk:', error);
      message.error('删除失败');
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high': return 'red';
      case 'medium': return 'orange';
      case 'low': return 'green';
      default: return 'default';
    }
  };

  const getProbabilityColor = (probability: string) => {
    switch (probability) {
      case 'high': return 'red';
      case 'medium': return 'orange';
      case 'low': return 'green';
      default: return 'default';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open': return 'red';
      case 'monitoring': return 'orange';
      case 'closed': return 'green';
      default: return 'default';
    }
  };

  const columns: ColumnsType<Risk> = [
    {
      title: 'ID',
      dataIndex: 'id',
      key: 'id',
      width: 60,
    },
    {
      title: '项目',
      dataIndex: 'project_name',
      key: 'project_name',
      width: 150,
    },
    {
      title: '风险描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: '严重程度',
      dataIndex: 'severity',
      key: 'severity',
      width: 100,
      render: (severity: string) => (
        <Tag color={getSeverityColor(severity)}>
          {severity === 'high' ? '高' : severity === 'medium' ? '中' : '低'}
        </Tag>
      ),
    },
    {
      title: '发生概率',
      dataIndex: 'probability',
      key: 'probability',
      width: 100,
      render: (probability: string) => (
        <Tag color={getProbabilityColor(probability)}>
          {probability === 'high' ? '高' : probability === 'medium' ? '中' : '低'}
        </Tag>
      ),
    },
    {
      title: '风险指数',
      key: 'risk_score',
      width: 100,
      render: (_, record) => {
        const scoreMap = { high: 3, medium: 2, low: 1 };
        const severityScore = scoreMap[record.severity as keyof typeof scoreMap];
        const probabilityScore = scoreMap[record.probability as keyof typeof scoreMap];
        const score = severityScore * probabilityScore;

        let color = 'green';
        if (score >= 6) color = 'red';
        else if (score >= 3) color = 'orange';

        return <Tag color={color}>{score}/9</Tag>;
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => (
        <Tag color={getStatusColor(status)}>
          {status === 'open' ? '打开' : status === 'monitoring' ? '监控中' : '已关闭'}
        </Tag>
      ),
    },
    {
      title: '负责人',
      dataIndex: 'owner',
      key: 'owner',
      width: 100,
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
          <Popconfirm
            title="确定要删除这个风险吗？"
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
        <h2 style={{ margin: 0 }}>风险管理</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
          添加风险
        </Button>
      </div>

      <Card>
        <Table
          columns={columns}
          dataSource={risks}
          loading={loading}
          rowKey="id"
          pagination={{ pageSize: 10 }}
        />
      </Card>

      {/* Add/Edit Modal */}
      <Modal
        title={editingRisk ? '编辑风险' : '添加风险'}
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
            name="description"
            label="风险描述"
            rules={[{ required: true, message: '请输入风险描述' }]}
          >
            <TextArea rows={3} placeholder="描述风险的具体内容、可能的影响" />
          </Form.Item>

          <Form.Item
            name="severity"
            label="严重程度"
            rules={[{ required: true, message: '请选择严重程度' }]}
          >
            <Select placeholder="选择严重程度">
              <Option value="high">高 - 严重影响项目进度或质量</Option>
              <Option value="medium">中 - 中等影响，需要关注</Option>
              <Option value="low">低 - 轻微影响，可控</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="probability"
            label="发生概率"
            rules={[{ required: true, message: '请选择发生概率' }]}
          >
            <Select placeholder="选择发生概率">
              <Option value="high">高 - 很可能发生</Option>
              <Option value="medium">中 - 有可能发生</Option>
              <Option value="low">低 - 不太可能发生</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="mitigation_plan"
            label="缓解措施"
            rules={[{ required: true, message: '请输入缓解措施' }]}
          >
            <TextArea rows={3} placeholder="描述如何应对和缓解此风险" />
          </Form.Item>

          <Form.Item
            name="owner"
            label="负责人"
            rules={[{ required: true, message: '请输入负责人' }]}
          >
            <Input placeholder="负责跟踪此风险的人员" />
          </Form.Item>

          <Form.Item
            name="status"
            label="状态"
            initialValue="open"
          >
            <Select>
              <Option value="open">打开</Option>
              <Option value="monitoring">监控中</Option>
              <Option value="closed">已关闭</Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>

      {/* View Modal */}
      <Modal
        title="风险详情"
        open={isViewModalOpen}
        onCancel={() => setIsViewModalOpen(false)}
        footer={[
          <Button key="close" onClick={() => setIsViewModalOpen(false)}>
            关闭
          </Button>
        ]}
        width={600}
      >
        {viewingRisk && (
          <div style={{ lineHeight: 2 }}>
            <p><strong>项目：</strong>{viewingRisk.project_name}</p>
            <p><strong>风险描述：</strong>{viewingRisk.description}</p>
            <p>
              <strong>严重程度：</strong>
              <Tag color={getSeverityColor(viewingRisk.severity)}>
                {viewingRisk.severity === 'high' ? '高' : viewingRisk.severity === 'medium' ? '中' : '低'}
              </Tag>
            </p>
            <p>
              <strong>发生概率：</strong>
              <Tag color={getProbabilityColor(viewingRisk.probability)}>
                {viewingRisk.probability === 'high' ? '高' : viewingRisk.probability === 'medium' ? '中' : '低'}
              </Tag>
            </p>
            <p>
              <strong>风险指数：</strong>
              <Tag color={
                viewingRisk.severity === 'high' && viewingRisk.probability === 'high' ? 'red' :
                viewingRisk.severity === 'medium' || viewingRisk.probability === 'medium' ? 'orange' : 'green'
              }>
                {(viewingRisk.severity === 'high' ? 3 : viewingRisk.severity === 'medium' ? 2 : 1) *
                 (viewingRisk.probability === 'high' ? 3 : viewingRisk.probability === 'medium' ? 2 : 1)}/9
              </Tag>
            </p>
            <p><strong>缓解措施：</strong></p>
            <p style={{ whiteSpace: 'pre-wrap' }}>{viewingRisk.mitigation_plan}</p>
            <p><strong>负责人：</strong>{viewingRisk.owner}</p>
            <p>
              <strong>状态：</strong>
              <Tag color={getStatusColor(viewingRisk.status)}>
                {viewingRisk.status === 'open' ? '打开' : viewingRisk.status === 'monitoring' ? '监控中' : '已关闭'}
              </Tag>
            </p>
            <p><strong>创建时间：</strong>{new Date(viewingRisk.created_at).toLocaleString('zh-CN')}</p>
            <p><strong>更新时间：</strong>{new Date(viewingRisk.updated_at).toLocaleString('zh-CN')}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
