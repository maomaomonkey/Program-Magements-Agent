import { useState, useEffect } from 'react';
import {
  Table, Button, Space, Card, message, Modal, Popconfirm
} from 'antd';
import {
  CheckCircleOutlined,
  DownloadOutlined,
  DeleteOutlined,
  FolderOpenOutlined,
  ReloadOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import type { ColumnsType } from 'antd/es/table';

interface Backup {
  name: string;
  path: string;
  createdAt: string | Date;
  size: number;
}

export default function BackupManagement() {
  const [backups, setBackups] = useState<Backup[]>([]);
  const [loading, setLoading] = useState(false);
  const [backupRunning, setBackupRunning] = useState(false);
  const [restoreRunning, setRestoreRunning] = useState(false);

  useEffect(() => {
    loadBackups();
  }, []);

  const loadBackups = async () => {
    setLoading(true);
    try {
      const data = await window.electronAPI.getBackupList();
      setBackups(data);
    } catch (error) {
      console.error('Failed to load backups:', error);
      message.error('加载备份列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleBackup = async () => {
    setBackupRunning(true);
    try {
      const result = await window.electronAPI.backupDatabase();
      if (result.success) {
        message.success(`备份成功！文件已保存到：${result.path}`);
        await loadBackups();
      } else {
        message.error(`备份失败：${result.error || '未知错误'}`);
      }
    } catch (error: any) {
      console.error('Failed to backup:', error);
      message.error('备份失败：' + (error.message || '未知错误'));
    } finally {
      setBackupRunning(false);
    }
  };

  const handleRestore = async (backup: Backup) => {
    Modal.confirm({
      title: '确认恢复',
      content: `确定要从备份 "${backup.name}" 恢复数据吗？这将覆盖当前的所有数据！`,
      okText: '确认恢复',
      cancelText: '取消',
      okButtonProps: { danger: true },
      onOk: async () => {
        setRestoreRunning(true);
        try {
          const result = await window.electronAPI.restoreDatabase(backup.path);
          if (result.success) {
            message.success('数据恢复成功！');
            await loadBackups();
          } else {
            message.error(`恢复失败：${result.error || '未知错误'}`);
          }
        } catch (error: any) {
          console.error('Failed to restore:', error);
          message.error('恢复失败：' + (error.message || '未知错误'));
        } finally {
          setRestoreRunning(false);
        }
      },
    });
  };

  const handleDelete = async (backup: Backup) => {
    try {
      const result = await window.electronAPI.deleteBackup(backup.path);
      if (result.success) {
        message.success('备份已删除');
        await loadBackups();
      } else {
        message.error(`删除失败：${result.error || '未知错误'}`);
      }
    } catch (error: any) {
      console.error('Failed to delete:', error);
      message.error('删除失败：' + (error.message || '未知错误'));
    }
  };

  const handleOpenFolder = async () => {
    try {
      const result = await window.electronAPI.openBackupFolder();
      if (!result.success) {
        message.error(`打开备份文件夹失败：${result.error || '未知错误'}`);
      }
    } catch (error: any) {
      console.error('Failed to open folder:', error);
      message.error('打开备份文件夹失败');
    }
  };

  const columns: ColumnsType<Backup> = [
    {
      title: '备份文件',
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
      render: (name: string) => (
        <span style={{ fontFamily: 'monospace' }}>{name}</span>
      ),
    },
    {
      title: '备份时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm:ss'),
    },
    {
      title: '文件大小',
      dataIndex: 'size',
      key: 'size',
      width: 120,
      render: (size: number) => {
        const mb = size / 1024 / 1024;
        return `${mb.toFixed(2)} MB`;
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            icon={<DownloadOutlined />}
            onClick={() => handleRestore(record)}
            disabled={restoreRunning}
          >
            恢复
          </Button>
          <Popconfirm
            title="确定要删除这个备份吗？"
            onConfirm={() => handleDelete(record)}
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
          <h2 style={{ margin: 0 }}>数据备份</h2>
          <p style={{ margin: '8px 0 0', color: '#666' }}>
            备份和恢复项目数据，建议定期备份以防数据丢失
          </p>
        </div>
        <Space>
          <Button
            icon={<FolderOpenOutlined />}
            onClick={handleOpenFolder}
          >
            打开备份文件夹
          </Button>
          <Button
            icon={<ReloadOutlined />}
            onClick={loadBackups}
            loading={loading}
          >
            刷新列表
          </Button>
          <Button
            type="primary"
            icon={<CheckCircleOutlined />}
            onClick={handleBackup}
            loading={backupRunning}
          >
            立即备份
          </Button>
        </Space>
      </div>

      {/* Quick Tips Card */}
      <Card style={{ marginBottom: 16, background: '#e6f7ff' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <CheckCircleOutlined style={{ fontSize: 24, color: '#1890ff', marginTop: 4 }} />
          <div>
            <h4 style={{ margin: '0 0 8px', color: '#0050b3' }}>备份说明</h4>
            <ul style={{ margin: 0, paddingLeft: 20, color: '#0050b3' }}>
              <li>备份文件存储在应用数据目录的 backups 文件夹中</li>
              <li>建议在进行大量数据修改前进行备份</li>
              <li>恢复操作会覆盖当前所有数据，请谨慎操作</li>
              <li>可手动删除过期备份以释放磁盘空间</li>
            </ul>
          </div>
        </div>
      </Card>

      {/* Backup List */}
      <Card title="备份列表">
        <Table
          columns={columns}
          dataSource={backups}
          rowKey="path"
          loading={loading}
          pagination={{ pageSize: 10 }}
          scroll={{ x: 800 }}
          locale={{ emptyText: '暂无备份记录' }}
        />
      </Card>
    </div>
  );
}
