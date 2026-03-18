import { useState, useEffect } from 'react';
import {
  Form, Input, Button, Card, message, Space, Switch, Divider, Tag
} from 'antd';
import { SaveOutlined } from '@ant-design/icons';
import { CheckCircleOutlined } from '@ant-design/icons';

interface DingTalkConfig {
  webhookUrl: string;
  appKey: string;
  appSecret: string;
  agentId: string;
  enabled: boolean;
  notifyTaskAssigned: boolean;
  notifyTaskDue: boolean;
  notifyProjectMilestone: boolean;
}

export default function DingTalkSettings() {
  const [form] = Form.useForm();
  const [testing, setTesting] = useState(false);
  const [config, setConfig] = useState<DingTalkConfig | null>(null);

  useEffect(() => {
    loadConfig();
  }, []);

  const loadConfig = async () => {
    try {
      const data = await window.electronAPI.getDingTalkConfig();
      setConfig(data);
      form.setFieldsValue(data);
    } catch (error) {
      console.error('Failed to load DingTalk config:', error);
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      await window.electronAPI.saveDingTalkConfig(values);
      message.success('钉钉配置已保存');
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
      const result = await window.electronAPI.testDingTalkNotification(values.webhookUrl);
      if (result.success) {
        message.success('钉钉消息发送成功！请检查钉钉消息。');
      } else {
        message.error(`测试失败：${result.error || '未知错误'}`);
      }
    } catch (error: any) {
      console.error('Failed to test:', error);
      message.error('测试失败：' + (error.message || '未知错误'));
    } finally {
      setTesting(false);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0 }}>钉钉集成</h2>
          <p style={{ margin: '8px 0 0', color: '#666' }}>
            配置钉钉机器人，实现任务分配、到期提醒等消息通知
          </p>
        </div>
      </div>

      {/* Status Card */}
      <Card style={{ marginBottom: 16, background: config?.enabled ? '#f6ffed' : '#fff' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <span style={{ fontSize: 16, fontWeight: 500 }}>钉钉集成状态：</span>
            <Tag color={config?.enabled ? 'green' : 'default'}>
              {config?.enabled ? '已启用' : '未启用'}
            </Tag>
          </div>
          <Tag color="blue">Webhook: {config?.webhookUrl ? '已配置' : '未配置'}</Tag>
        </div>
      </Card>

      {/* Configuration Form */}
      <Card title="钉钉机器人配置">
        <Form form={form} layout="vertical" initialValues={config || {}}>
          <Form.Item
            name="webhookUrl"
            label="钉钉机器人 Webhook URL"
            rules={[{ required: !config?.enabled, message: '请输入钉钉机器人 Webhook URL' }]}
            extra="在钉钉群聊中添加自定义机器人后可获取 Webhook URL"
          >
            <Input.Password placeholder="https://oapi.dingtalk.com/robot/send?access_token=xxx" />
          </Form.Item>

          <Divider />

          <div style={{ marginBottom: 16 }}>
            <h4 style={{ margin: '0 0 12px' }}>通知类型设置</h4>
            <Form.Item name="notifyTaskAssigned" label="任务分配通知" valuePropName="checked">
              <Switch checkedChildren="开启" unCheckedChildren="关闭" />
            </Form.Item>
            <Form.Item name="notifyTaskDue" label="任务到期提醒" valuePropName="checked">
              <Switch checkedChildren="开启" unCheckedChildren="关闭" />
            </Form.Item>
            <Form.Item name="notifyProjectMilestone" label="项目里程碑提醒" valuePropName="checked">
              <Switch checkedChildren="开启" unCheckedChildren="关闭" />
            </Form.Item>
          </div>

          <Divider />

          <Form.Item name="enabled" label="启用钉钉集成" valuePropName="checked">
            <Switch checkedChildren="启用" unCheckedChildren="禁用" />
          </Form.Item>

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
                disabled={!form.getFieldValue('webhookUrl')}
              >
                发送测试消息
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>

      {/* Help Card */}
      <Card title="配置指南" style={{ marginTop: 16, background: '#e6f7ff' }}>
        <ol style={{ margin: 0, paddingLeft: 20, color: '#0050b3' }}>
          <li>打开钉钉，进入需要接收通知的群聊</li>
          <li>点击群聊右上角的「设置」图标</li>
          <li>选择「智能群助手」→「添加机器人」</li>
          <li>选择「自定义」机器人</li>
          <li>设置机器人名称（如：项目通知助手）</li>
          <li>复制 Webhook 地址并粘贴到上方配置框</li>
          <li>点击「发送测试消息」验证配置</li>
        </ol>
      </Card>
    </div>
  );
}
