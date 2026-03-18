import { useState, useEffect } from 'react';
import { Calendar, Select, Space, Button, Modal, Form, Input, InputNumber, message, Tag } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';

interface Member {
  id: number;
  name: string;
  role: string;
}

interface ResourceCalendarEntry {
  member_id: number;
  date: string;
  available_hours: number;
  assigned_hours: number;
  type: 'work' | 'overtime' | 'leave' | 'training';
}

interface TaskEntry {
  date: string;
  hours: number;
  task_name: string;
}

const typeConfig = {
  work: { color: 'blue', text: '工作' },
  overtime: { color: 'red', text: '加班' },
  leave: { color: 'orange', text: '请假' },
  training: { color: 'purple', text: '培训' },
};

export default function ResourceCalendar() {
  const [selectedMember, setSelectedMember] = useState<number | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [calendarEntries, setCalendarEntries] = useState<ResourceCalendarEntry[]>([]);
  const [taskEntries, setTaskEntries] = useState<TaskEntry[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    loadMembers();

    // Listen for task changes from GanttChart
    const handleTaskChange = () => {
      if (selectedMember) {
        const startDate = new Date();
        const endDate = new Date();
        endDate.setMonth(endDate.getMonth() + 1);
        loadMemberTasks(
          selectedMember,
          startDate.toISOString().split('T')[0],
          endDate.toISOString().split('T')[0]
        );
      }
    };

    window.addEventListener('member-tasks-changed', handleTaskChange);

    return () => {
      window.removeEventListener('member-tasks-changed', handleTaskChange);
    };
  }, []);

  useEffect(() => {
    if (selectedMember) {
      // Load calendar entries when member is selected
      const startDate = new Date();
      const endDate = new Date();
      endDate.setMonth(endDate.getMonth() + 1);
      loadCalendarEntries(
        selectedMember,
        startDate.toISOString().split('T')[0],
        endDate.toISOString().split('T')[0]
      );
      // Load task assignments for this member
      loadMemberTasks(
        selectedMember,
        startDate.toISOString().split('T')[0],
        endDate.toISOString().split('T')[0]
      );
    }
  }, [selectedMember]);

  const loadMembers = async () => {
    try {
      const data = await window.electronAPI.getMembers();
      console.log('ResourceCalendar: Members loaded:', data);
      setMembers(data);
      if (data.length > 0) {
        setSelectedMember(data[0].id);
      }
    } catch (error) {
      console.error('Failed to load members:', error);
      message.error('加载成员列表失败');
    }
  };

  const loadCalendarEntries = async (memberId: number, startDate: string, endDate: string) => {
    try {
      console.log('ResourceCalendar: Loading entries for member', memberId, 'from', startDate, 'to', endDate);
      const data = await window.electronAPI.getMemberCalendar(memberId, startDate, endDate);
      console.log('ResourceCalendar: Calendar entries loaded:', data);
      setCalendarEntries(data);
    } catch (error) {
      console.error('Failed to load calendar entries:', error);
    }
  };

  const loadMemberTasks = async (memberId: number, startDate: string, endDate: string) => {
    try {
      console.log('ResourceCalendar: Loading tasks for member', memberId);
      const data = await window.electronAPI.getMemberTasks(memberId, startDate, endDate);
      console.log('ResourceCalendar: Member tasks loaded:', data);

      // Convert tasks to daily entries
      const taskDailyEntries: TaskEntry[] = [];
      data.forEach((task: any) => {
        if (!task.start_date || !task.duration) return;

        const start = dayjs(task.start_date);
        const duration = task.duration || 1;
        const hoursPerDay = 8; // Assuming 8 hours per day

        for (let i = 0; i < duration; i++) {
          const date = start.add(i, 'day').format('YYYY-MM-DD');
          // Skip weekends
          const dayOfWeek = start.add(i, 'day').day();
          if (dayOfWeek === 0 || dayOfWeek === 6) continue;

          const existingEntry = taskDailyEntries.find(e => e.date === date);
          if (existingEntry) {
            existingEntry.hours += hoursPerDay;
          } else {
            taskDailyEntries.push({
              date,
              hours: hoursPerDay,
              task_name: task.name
            });
          }
        }
      });

      setTaskEntries(taskDailyEntries);
    } catch (error) {
      console.error('Failed to load member tasks:', error);
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();

      const entry = {
        member_id: selectedMember!,
        date: values.date,
        available_hours: values.available_hours,
        assigned_hours: values.assigned_hours,
        type: values.type,
      };

      console.log('ResourceCalendar: Saving entry:', entry);
      await window.electronAPI.updateResourceCalendar(entry);
      message.success('保存成功');
      setIsModalOpen(false);

      // Reload calendar entries and tasks
      if (selectedMember) {
        const startDate = new Date();
        const endDate = new Date();
        endDate.setMonth(endDate.getMonth() + 1);
        loadCalendarEntries(selectedMember, startDate.toISOString().split('T')[0], endDate.toISOString().split('T')[0]);
        loadMemberTasks(selectedMember, startDate.toISOString().split('T')[0], endDate.toISOString().split('T')[0]);
      }
    } catch (error: any) {
      console.error('Failed to save:', error);
      message.error('保存失败：' + error.message);
    }
  };

  const handleDateClick = (date: Dayjs) => {
    form.resetFields();
    form.setFieldsValue({
      date: date.format('YYYY-MM-DD'),
      available_hours: 8,
      assigned_hours: 0,
      type: 'work'
    });
    setIsModalOpen(true);
  };

  const dateCellRender = (value: Dayjs) => {
    if (!selectedMember) return null;

    const dateStr = value.format('YYYY-MM-DD');
    const entries = calendarEntries.filter(e => e.member_id === selectedMember && e.date === dateStr);
    const taskAssignments = taskEntries.filter(t => t.date === dateStr);

    const hasEvents = entries.length > 0;
    const hasTasks = taskAssignments.length > 0;

    // Calculate total assigned hours from tasks
    const totalTaskHours = taskAssignments.reduce((sum, t) => sum + t.hours, 0);

    return (
      <div
        onClick={() => handleDateClick(value)}
        style={{ cursor: 'pointer', minHeight: '60px' }}
      >
        {/* Show task assignments - always display if tasks exist */}
        {hasTasks && (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, marginBottom: hasEvents ? '4px' : 0 }}>
            {taskAssignments.map((task, index) => (
              <li key={index} style={{ fontSize: '12px', marginBottom: '2px' }}>
                <Tag color="blue">任务</Tag>
                <span style={{ color: '#1890ff' }}>{task.task_name}</span>
                <span style={{ color: '#666', marginLeft: '8px' }}>{task.hours}h</span>
              </li>
            ))}
            <li>
              <Tag color="green">任务总计：{totalTaskHours}h</Tag>
            </li>
          </ul>
        )}

        {/* Show manual calendar entries */}
        {hasEvents ? (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {entries.map((entry, index) => {
              const config = typeConfig[entry.type];
              const isOvertime = entry.assigned_hours > entry.available_hours;
              return (
                <li key={index}>
                  <Tag color={config.color}>{config.text}</Tag>
                  {isOvertime && (
                    <Tag color="red">加班 {entry.assigned_hours - entry.available_hours}h</Tag>
                  )}
                  <span style={{ fontSize: '12px', marginLeft: '4px' }}>
                    可用：{entry.available_hours}h / 已分配：{entry.assigned_hours}h
                  </span>
                </li>
              );
            })}
          </ul>
        ) : !hasTasks ? (
          <span style={{ color: '#d9d9d9', fontSize: '12px' }}>+ 添加</span>
        ) : null}
      </div>
    );
  };

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>资源日历</h2>
        <Space>
          <Select
            style={{ width: 200 }}
            value={selectedMember}
            onChange={setSelectedMember}
            options={members.map(m => ({ label: `${m.name} (${m.role})`, value: m.id }))}
            placeholder="选择成员"
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => handleDateClick(dayjs())}
            disabled={!selectedMember}
          >
            添加日程
          </Button>
        </Space>
      </div>

      {!selectedMember ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#999' }}>
          请先选择一个团队成员
        </div>
      ) : (
        <Calendar
          cellRender={dateCellRender}
          onPanelChange={(value) => {
            if (selectedMember) {
              const startDate = value.startOf('month').format('YYYY-MM-DD');
              const endDate = value.endOf('month').format('YYYY-MM-DD');
              loadCalendarEntries(selectedMember, startDate, endDate);
              loadMemberTasks(selectedMember, startDate, endDate);
            }
          }}
        />
      )}

      <Modal
        title="添加日程"
        open={isModalOpen}
        onOk={handleSave}
        onCancel={() => setIsModalOpen(false)}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="date" label="日期" rules={[{ required: true }]}>
            <Input disabled placeholder="点击日历日期选择" />
          </Form.Item>
          <Form.Item
            name="type"
            label="类型"
            rules={[{ required: true }]}
            initialValue="work"
          >
            <Select>
              <Select.Option value="work">工作</Select.Option>
              <Select.Option value="overtime">加班</Select.Option>
              <Select.Option value="leave">请假</Select.Option>
              <Select.Option value="training">培训</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item name="available_hours" label="可用工时" rules={[{ required: true }]} initialValue={8}>
            <InputNumber min={0} max={24} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="assigned_hours" label="已分配工时" initialValue={0}>
            <InputNumber min={0} max={24} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
