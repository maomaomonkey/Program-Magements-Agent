// Type declarations for Electron APIs
interface ElectronAPI {
  // Projects
  getProjects: () => Promise<Project[]>;
  createProject: (data: ProjectData) => Promise<Project>;
  updateProject: (id: number, data: ProjectData) => Promise<Project>;
  deleteProject: (id: number) => Promise<boolean>;

  // Tasks
  getTasks: (projectId: number) => Promise<Task[]>;
  createTask: (data: TaskData) => Promise<Task>;
  updateTask: (taskId: number, updates: TaskUpdates) => Promise<Task>;
  deleteTask: (taskId: number) => Promise<boolean>;
  decomposeTask: (data: TaskDecompositionData) => Promise<Subtask[]>;

  // Members
  getMembers: () => Promise<Member[]>;
  createMember: (data: MemberData) => Promise<Member>;
  updateMember: (id: number, data: MemberData) => Promise<Member>;
  deleteMember: (id: number) => Promise<boolean>;

  // Resource Calendar
  getMemberCalendar: (memberId: number, startDate: string, endDate: string) => Promise<ResourceCalendarEntry[]>;
  getMemberTasks: (memberId: number, startDate: string, endDate: string) => Promise<Task[]>;
  updateResourceCalendar: (data: ResourceCalendarData) => Promise<ResourceCalendarEntry>;

  // Reports
  createReport: (data: ReportData) => Promise<Report>;
  getReports: (projectId: number, type: 'daily' | 'weekly') => Promise<Report[]>;

  // Risks
  getRisks: () => Promise<Risk[]>;
  createRisk: (data: RiskData) => Promise<Risk>;
  updateRisk: (id: number, data: RiskData) => Promise<Risk>;
  deleteRisk: (id: number) => Promise<boolean>;

  // Deliverables
  getDeliverables: () => Promise<Deliverable[]>;
  createDeliverable: (data: DeliverableData) => Promise<Deliverable>;
  updateDeliverable: (id: number, data: DeliverableData) => Promise<Deliverable>;
  deleteDeliverable: (id: number) => Promise<boolean>;
  downloadFile: (filePath: string) => Promise<{ success: boolean; canceled?: boolean; path?: string; error?: string }>;

  // Excel Import/Export
  exportToExcel: (data: any[], fileName: string) => Promise<{ success: boolean; canceled?: boolean; path?: string; error?: string }>;
  importFromExcel: () => Promise<{ canceled: boolean; data?: any[]; error?: string }>;

  // Data Backup
  backupDatabase: () => Promise<{ success: boolean; path?: string; error?: string }>;
  restoreDatabase: (backupPath: string) => Promise<{ success: boolean; error?: string }>;
  getBackupList: () => Promise<Array<{ name: string; path: string; createdAt: Date; size: number }>>;
  deleteBackup: (backupPath: string) => Promise<{ success: boolean; error?: string }>;
  openBackupFolder: () => Promise<{ success: boolean; error?: string }>;

  // AI Services
  decomposeTask: (data: TaskDecompositionData) => Promise<Subtask[]>;
  generateAIReport: (data: ReportGenerationData) => Promise<string>;

  // DingTalk
  getDingTalkConfig: () => Promise<DingTalkConfig>;
  saveDingTalkConfig: (config: DingTalkConfig) => Promise<{ success: boolean }>;
  testDingTalkNotification: (webhookUrl: string) => Promise<{ success: boolean; error?: string }>;

  // AI Config
  getAIConfig: () => Promise<AIConfig>;
  saveAIConfig: (config: AIConfig) => Promise<{ success: boolean }>;
  testAIConnection: (config: AIConfig) => Promise<{ success: boolean; error?: string; message?: string }>;

  // Timesheets
  getTimesheets: (month: string) => Promise<Timesheet[]>;
  createTimesheet: (data: TimesheetData) => Promise<Timesheet>;
  updateTimesheet: (id: number, data: TimesheetData) => Promise<Timesheet>;
  deleteTimesheet: (id: number) => Promise<boolean>;
}

interface Project {
  id: number;
  name: string;
  client: string;
  start_date: string;
  end_date: string;
  status: string;
  budget_hours: number;
  actual_hours: number;
  created_at: string;
  updated_at: string;
}

interface ProjectData {
  name: string;
  client: string;
  start_date: string;
  end_date: string;
  status?: string;
  budget_hours?: number;
}

export interface Task {
  id: number;
  project_id: number;
  parent_id: number | null;
  name: string;
  description: string | null;
  start_date: string;
  end_date: string;
  duration: number;
  progress: number;
  predecessor_ids: string | null;
  assignee: string | null;
  is_milestone: boolean;
  created_at: string;
  updated_at: string;
  // 新增字段 (2026-03-17)
  planned_start_date: string | null;
  planned_end_date: string | null;
  actual_start_date: string | null;
  actual_end_date: string | null;
  actual_progress: string | null;
  planned_duration: string | null;
  actual_cost: string | null;
  input: string | null;
  output: string | null;
  importance: 'urgent' | 'normal' | 'not_urgent';
  urgency: 'important' | 'normal' | 'not_important';
  remarks: string | null;
}

export interface TaskData {
  project_id: number;
  parent_id?: number | null;
  name: string;
  description?: string;
  start_date?: string;
  end_date?: string;
  duration?: number;
  progress?: number;
  predecessor_ids?: string;
  assignee?: string;
  is_milestone?: boolean;
  // 新增字段 (2026-03-17)
  planned_start_date?: string | null;
  planned_end_date?: string | null;
  actual_start_date?: string | null;
  actual_end_date?: string | null;
  actual_progress?: string | null;
  planned_duration?: string | null;
  actual_cost?: string | null;
  input?: string | null;
  output?: string | null;
  importance?: 'urgent' | 'normal' | 'not_urgent';
  urgency?: 'important' | 'normal' | 'not_important';
  remarks?: string | null;
}

interface TaskUpdates {
  name?: string;
  description?: string;
  start_date?: string;
  end_date?: string;
  duration?: number;
  progress?: number;
  predecessor_ids?: string;
  assignee?: string;
  is_milestone?: boolean;
  // 新增字段 (2026-03-17)
  planned_start_date?: string | null;
  planned_end_date?: string | null;
  actual_start_date?: string | null;
  actual_end_date?: string | null;
  actual_progress?: string | null;
  planned_duration?: string | null;
  actual_cost?: string | null;
  input?: string | null;
  output?: string | null;
  importance?: 'urgent' | 'normal' | 'not_urgent';
  urgency?: 'important' | 'normal' | 'not_important';
  remarks?: string | null;
}

interface Subtask {
  id: number;
  name: string;
  duration: number;
  parent: number | null;
  predecessor: number | null;
}

interface TaskDecompositionData {
  projectName: string;
  taskDescription: string;
  startDate: string;
  endDate: string;
}

interface ReportGenerationData {
  type: 'daily' | 'weekly';
  projectName: string;
  projectClient: string;
  tasks: Array<{
    name: string;
    progress: number;
    assignee: string | null;
  }>;
  members: Array<{
    name: string;
    role: string;
  }>;
  dateRange: string;
}

interface Member {
  id: number;
  name: string;
  role: string;
  skills: string[];
  available_hours_per_day: number;
  created_at: string;
}

interface MemberData {
  name: string;
  role?: string;
  skills?: string[];
  available_hours_per_day?: number;
}

interface ResourceCalendarEntry {
  id: number;
  member_id: number;
  date: string;
  available_hours: number;
  assigned_hours: number;
  type: 'work' | 'overtime' | 'leave' | 'training';
  notes: string | null;
  created_at: string;
}

interface ResourceCalendarData {
  member_id: number;
  date: string;
  available_hours: number;
  assigned_hours: number;
  type?: 'work' | 'overtime' | 'leave' | 'training';
  notes?: string;
}

interface Report {
  id: number;
  project_id: number;
  type: 'daily' | 'weekly';
  date_range: string;
  content: string;
  metrics: Record<string, unknown>;
  created_at: string;
}

interface ReportData {
  project_id: number;
  type: 'daily' | 'weekly';
  date_range: string;
  tasks?: Task[];
  members?: Member[];
}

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

interface RiskData {
  project_id: number;
  description: string;
  severity: 'high' | 'medium' | 'low';
  probability: 'high' | 'medium' | 'low';
  mitigation_plan: string;
  owner: string;
  status?: 'open' | 'monitoring' | 'closed';
}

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

interface DeliverableData {
  project_id: number;
  name: string;
  type: 'document' | 'package' | 'report' | 'other';
  version: string;
  file_path: string;
  file_size?: number;
  status?: 'draft' | 'review' | 'approved' | 'delivered';
  acceptance_date?: string;
  client_feedback?: string;
  deliver_date?: string;
  owner: string;
  remarks?: string;
}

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

interface TimesheetData {
  member_id: number;
  project_id: number;
  task_id: number;
  work_date: string;
  hours?: number;
  description?: string;
}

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

interface AIConfig {
  provider: 'deepseek' | 'qwen' | 'bailian';
  apiKey: string;
  baseUrl: string;
  model: string;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export {};
