const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Projects
  getProjects: () => ipcRenderer.invoke('get-projects'),
  createProject: (projectData) => ipcRenderer.invoke('create-project', projectData),
  updateProject: (projectId, projectData) => ipcRenderer.invoke('update-project', projectId, projectData),
  deleteProject: (projectId) => ipcRenderer.invoke('delete-project', projectId),

  // Tasks
  getTasks: (projectId) => ipcRenderer.invoke('get-tasks', projectId),
  createTask: (taskData) => ipcRenderer.invoke('create-task', taskData),
  updateTask: (taskId, updates) => ipcRenderer.invoke('update-task', taskId, updates),
  deleteTask: (taskId) => ipcRenderer.invoke('delete-task', taskId),

  // Members
  getMembers: () => ipcRenderer.invoke('get-members'),
  createMember: (memberData) => ipcRenderer.invoke('create-member', memberData),
  updateMember: (memberId, memberData) => ipcRenderer.invoke('update-member', memberId, memberData),
  deleteMember: (memberId) => ipcRenderer.invoke('delete-member', memberId),

  // Resource Calendar
  getMemberCalendar: (memberId, startDate, endDate) => ipcRenderer.invoke('get-member-calendar', memberId, startDate, endDate),
  getMemberTasks: (memberId, startDate, endDate) => ipcRenderer.invoke('get-member-tasks', memberId, startDate, endDate),
  updateResourceCalendar: (data) => ipcRenderer.invoke('update-resource-calendar', data),

  // Reports
  createReport: (reportData) => ipcRenderer.invoke('create-report', reportData),
  getReports: (projectId, type) => ipcRenderer.invoke('get-reports', projectId, type),

  // Risks
  getRisks: () => ipcRenderer.invoke('get-risks'),
  createRisk: (riskData) => ipcRenderer.invoke('create-risk', riskData),
  updateRisk: (riskId, riskData) => ipcRenderer.invoke('update-risk', riskId, riskData),
  deleteRisk: (riskId) => ipcRenderer.invoke('delete-risk', riskId),

  // Deliverables
  getDeliverables: () => ipcRenderer.invoke('get-deliverables'),
  createDeliverable: (deliverableData) => ipcRenderer.invoke('create-deliverable', deliverableData),
  updateDeliverable: (deliverableId, deliverableData) => ipcRenderer.invoke('update-deliverable', deliverableId, deliverableData),
  deleteDeliverable: (deliverableId) => ipcRenderer.invoke('delete-deliverable', deliverableId),
  downloadFile: (filePath) => ipcRenderer.invoke('download-file', filePath),

  // Excel Import/Export
  exportToExcel: (data, fileName) => ipcRenderer.invoke('export-to-excel', data, fileName),
  importFromExcel: () => ipcRenderer.invoke('import-from-excel'),

  // Data Backup
  backupDatabase: () => ipcRenderer.invoke('backup-database'),
  restoreDatabase: (backupPath) => ipcRenderer.invoke('restore-database', backupPath),
  getBackupList: () => ipcRenderer.invoke('get-backup-list'),
  deleteBackup: (backupPath) => ipcRenderer.invoke('delete-backup', backupPath),
  openBackupFolder: () => ipcRenderer.invoke('open-backup-folder'),

  // Timesheets
  getTimesheets: (month) => ipcRenderer.invoke('get-timesheets', month),
  createTimesheet: (timesheetData) => ipcRenderer.invoke('create-timesheet', timesheetData),
  updateTimesheet: (timesheetId, timesheetData) => ipcRenderer.invoke('update-timesheet', timesheetId, timesheetData),
  deleteTimesheet: (timesheetId) => ipcRenderer.invoke('delete-timesheet', timesheetId),

  // AI Services
  decomposeTask: (taskData) => ipcRenderer.invoke('decompose-task', taskData),
  generateAIReport: (reportData) => ipcRenderer.invoke('generate-ai-report', reportData),

  // DingTalk
  getDingTalkConfig: () => ipcRenderer.invoke('get-dingtalk-config'),
  saveDingTalkConfig: (config) => ipcRenderer.invoke('save-dingtalk-config', config),
  testDingTalkNotification: (webhookUrl) => ipcRenderer.invoke('test-dingtalk-notification', webhookUrl),

  // AI Config
  getAIConfig: () => ipcRenderer.invoke('get-ai-config'),
  saveAIConfig: (config) => ipcRenderer.invoke('save-ai-config', config),
  testAIConnection: (config) => ipcRenderer.invoke('test-ai-connection', config),
});
