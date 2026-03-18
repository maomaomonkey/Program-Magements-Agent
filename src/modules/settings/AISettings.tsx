import { useState, useEffect } from 'react';
import {
  Form, Input, Button, Card, message, Space, Select, Divider, Tag, Alert
} from 'antd';
import { SaveOutlined, CheckCircleOutlined, AppstoreOutlined } from '@ant-design/icons';

const { Option } = Select;

interface AIConfig {
  provider: 'deepseek' | 'qwen' | 'bailian';
  apiKey: string;
  baseUrl: string;
  model: string;
}

export default function AISettings() {
  const [form] = Form.useForm();
  const [testing, setTesting] = useState(false);
  const [config, setConfig] = useState<AIConfig | null>(null);

  useEffect(() => {
    loadConfig();
  }, []);

  const loadConfig = async () => {
    try {
      const data = await window.electronAPI.getAIConfig();
      setConfig(data);
      form.setFieldsValue(data);
    } catch (error) {
      console.error('Failed to load AI config:', error);
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      await window.electronAPI.saveAIConfig(values);
      message.success('AI 配置已保存');
      setConfig(values);
    } catch (error: any) {
      console.error('Failed to save config:', error);
      message.error('保存失败：' + (error.message || '未知错误'));
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const values = await form.validateFields();
      if (!values.apiKey) {
        message.warning('请先输入 API Key');
        setTesting(false);
        return;
      }
      const result = await window.electronAPI.testAIConnection(values);
      if (result.success) {
        message.success('AI 连接测试成功！');
      } else {
        message.error(`测试失败：${result.error || '未知错误'}`);
      }
    } catch (error: any) {
      console.error('Failed to test AI connection:', error);
      message.error('测试失败：' + (error.message || '未知错误'));
    } finally {
      setTesting(false);
    }
  };

  const getProviderInfo = (provider: string) => {
    const info: Record<string, { name: string; defaultModel: string; baseUrl: string }> = {
      deepseek: {
        name: 'DeepSeek',
        defaultModel: 'deepseek-chat',
        baseUrl: 'https://api.deepseek.com',
      },
      qwen: {
        name: '通义千问',
        defaultModel: 'qwen-plus',
        baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      },
      bailian: {
        name: '百炼',
        defaultModel: 'qwen-plus',
        baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      },
    };
    return info[provider] || { name: provider, defaultModel: '', baseUrl: '' };
  };

  const handleProviderChange = (provider: string) => {
    const info = getProviderInfo(provider);
    form.setFieldsValue({
      provider,
      model: info.defaultModel,
      baseUrl: info.baseUrl,
    });
  };

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0 }}>AI 服务配置</h2>
          <p style={{ margin: '8px 0 0', color: '#666' }}>
            配置 AI 服务提供商和 API Key，用于任务智能拆解和报告自动生成
          </p>
        </div>
      </div>

      {/* Status Card */}
      <Card style={{ marginBottom: 16, background: config?.apiKey ? '#f6ffed' : '#fff' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <span style={{ fontSize: 16, fontWeight: 500 }}>AI 服务状态：</span>
            <Tag color={config?.apiKey ? 'green' : 'default'}>
              {config?.apiKey ? '已配置' : '未配置'}
            </Tag>
            {config?.provider && (
              <Tag color="blue" style={{ marginLeft: 8 }}>
                {getProviderInfo(config.provider).name}
              </Tag>
            )}
          </div>
        </div>
      </Card>

      {/* Configuration Form */}
      <Card title="AI 服务配置">
        <Form
          form={form}
          layout="vertical"
          initialValues={config || { provider: 'qwen', apiKey: '', baseUrl: '', model: '' }}
        >
          <Alert
            message="提示"
            description="DeepSeek API Key 可在 DeepSeek 开放平台获取：https://platform.deepseek.com/"
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
          />

          <Form.Item
            name="provider"
            label="AI 服务提供商"
            rules={[{ required: true, message: '请选择 AI 服务提供商' }]}
            extra="选择要使用的 AI 服务提供商"
          >
            <Select
              onChange={handleProviderChange}
              placeholder="请选择 AI 服务提供商"
            >
              <Option value="deepseek">DeepSeek</Option>
              <Option value="qwen">通义千问 (Qwen)</Option>
              <Option value="bailian">百炼</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="apiKey"
            label="API Key"
            rules={[{ required: true, message: '请输入 API Key' }]}
            extra="AI 服务的 API 密钥"
          >
            <Input.Password
              placeholder="请输入 API Key"
              size="large"
            />
          </Form.Item>

          <Form.Item
            name="baseUrl"
            label="API 基础 URL"
            rules={[{ required: true, message: '请输入 API 基础 URL' }]}
            extra="AI 服务的 API 地址"
          >
            <Input placeholder="https://api.deepseek.com" />
          </Form.Item>

          <Form.Item
            name="model"
            label="模型名称"
            rules={[{ required: true, message: '请输入模型名称' }]}
            extra="要使用的 AI 模型名称"
          >
            <Input placeholder="deepseek-chat" />
          </Form.Item>

          <Divider />

          <Form.Item>
            <Space>
              <Button
                type="primary"
                icon={<SaveOutlined />}
                onClick={handleSave}
              >
                保存配置
              </Button>
              <Button
                icon={<CheckCircleOutlined />}
                onClick={handleTest}
                loading={testing}
                disabled={!form.getFieldValue('apiKey')}
              >
                测试连接
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>

      {/* Help Card */}
      <Card title="配置指南" style={{ marginTop: 16, background: '#e6f7ff' }}>
        <ol style={{ margin: 0, paddingLeft: 20, color: '#0050b3' }}>
          <li>选择 AI 服务提供商（DeepSeek、通义千问或百炼）</li>
          <li>前往对应平台申请 API Key</li>
          <li>
            DeepSeek：访问{' '}
            <a href="https://platform.deepseek.com/" target="_blank" rel="noopener noreferrer">
              https://platform.deepseek.com/
            </a>
          </li>
          <li>
            通义千问：访问{' '}
            <a href="https://dashscope.console.aliyun.com/" target="_blank" rel="noopener noreferrer">
              https://dashscope.console.aliyun.com/
            </a>
          </li>
          <li>将获取的 API Key 填入配置表单</li>
          <li>点击"测试连接"验证配置是否有效</li>
          <li>保存后即可在任务拆解和报告生成中使用 AI 功能</li>
        </ol>
      </Card>

      {/* Usage Tips */}
      <Card title="AI 功能用途" style={{ marginTop: 16, background: '#f9f0ff' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <AppstoreOutlined style={{ fontSize: 24, color: '#722ed1', marginTop: 4 }} />
          <div>
            <h4 style={{ margin: '0 0 8px', color: '#722ed1' }}>AI 功能说明</h4>
            <ul style={{ margin: 0, paddingLeft: 20, color: '#722ed1' }}>
              <li><strong>任务智能拆解：</strong>输入任务描述后，AI 自动拆解为详细的 WBS（工作分解结构）</li>
              <li><strong>报告自动生成：</strong>根据项目进度数据，AI 自动生成日报或周报</li>
              <li><strong>支持多种模型：</strong>可切换 DeepSeek、通义千问等不同 AI 服务</li>
            </ul>
          </div>
        </div>
      </Card>
    </div>
  );
}
