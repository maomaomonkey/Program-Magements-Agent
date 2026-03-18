const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const http = require('http');
const fs = require('fs');

// Set development environment
process.env.NODE_ENV = 'development';

// Vite dev server port (auto-detect if needed)
const VITE_PORT = process.env.VITE_PORT || 5173;

let mainWindow;
let db = null;
let dingTalkCheckInterval = null;

// Check and send DingTalk task due reminders daily
async function checkTaskDueReminders() {
  try {
    const dingTalkConfig = db.getDingTalkConfig();
    if (!dingTalkConfig.enabled || !dingTalkConfig.notifyTaskDue || !dingTalkConfig.webhookUrl) {
      return;
    }

    const DingTalkService = require('./dingtalk-service');
    const service = new DingTalkService();
    service.setConfig(dingTalkConfig);

    // Get all active projects
    const projects = db.getAllProjects();
    const today = new Date();

    for (const project of projects) {
      const tasks = db.getTasksByProject(project.id);
      for (const task of tasks) {
        const endDate = task.planned_end_date || task.end_date;
        if (!endDate) continue;

        const endDateTime = new Date(endDate);
        const daysUntilDue = Math.ceil((endDateTime - today) / (1000 * 60 * 60 * 24));

        // Send reminder if due within 3 days and not completed
        if (daysUntilDue >= 0 && daysUntilDue <= 3 && task.progress < 100) {
          try {
            service.sendTaskDueReminder(task, daysUntilDue)
              .then(() => console.log(`DingTalk due reminder sent for task: ${task.name}`))
              .catch(err => console.error('Failed to send due reminder:', err));
          } catch (error) {
            console.error('Error sending due reminder:', error);
          }
        }
      }
    }
  } catch (error) {
    console.error('Task due reminder check error:', error);
  }
}

// Start DingTalk reminder checker (runs every day at 9 AM)
function startDingTalkReminderScheduler() {
  if (dingTalkCheckInterval) {
    clearInterval(dingTalkCheckInterval);
  }

  // Check immediately on startup
  setTimeout(() => {
    checkTaskDueReminders();
    // Then check every hour
    dingTalkCheckInterval = setInterval(checkTaskDueReminders, 60 * 60 * 1000);
  }, 5000);

  console.log('DingTalk reminder scheduler started (checks every hour)');
}

// Helper function to check if a port is in use
function checkPort(port) {
  return new Promise((resolve) => {
    const server = http.createServer();
    server.once('error', () => {
      resolve(false); // Port is in use
    });
    server.once('listening', () => {
      server.close();
      resolve(true); // Port is available
    });
    server.listen(port);
  });
}

// Find available Vite port by scanning for active HTTP servers
// Scans from high to low to find the NEWEST Vite instance
async function findVitePort() {
  const ports = [5220, 5219, 5218, 5217, 5216, 5215, 5214, 5213, 5212, 5211, 5210, 5209, 5208, 5207, 5206, 5205, 5204, 5203, 5202, 5201, 5200, 5199, 5198, 5197, 5196, 5195, 5194, 5193, 5192, 5191, 5190, 5189, 5188, 5187, 5186, 5185, 5184, 5183, 5182, 5181, 5180, 5179, 5178, 5177, 5176, 5175, 5174, 5173];

  for (const port of ports) {
    // Check if Vite is actually running there
    try {
      const hasVite = await new Promise((resolve) => {
        const req = http.get(`http://localhost:${port}`, (res) => {
          resolve(res.statusCode === 200);
        });
        req.on('error', () => resolve(false));
        req.setTimeout(500, () => {
          req.destroy();
          resolve(false);
        });
      });
      if (hasVite) {
        return port;
      }
    } catch (e) {
      continue;
    }
  }
  return VITE_PORT; // Fallback
}

async function initializeDatabase() {
  const Database = require('./database');
  db = new Database();
  await db.initialize();
  return db;
}

// Create desktop shortcut function
function createDesktopShortcut() {
  if (process.platform === 'win32') {
    try {
      const desktopPath = app.getPath('desktop');
      const batPath = path.join(desktopPath, '启动项目交付工具.bat');
      const projectPath = process.cwd();

      console.log('Creating desktop shortcut...');
      console.log('Desktop path:', desktopPath);
      console.log('Project path:', projectPath);

      // Create batch file shortcut
      const batContent = `@echo off\r\nREM 项目交付管理工具启动脚本\r\ncd /d "${projectPath}"\r\nnpm run electron:dev\r\npause\r\n`;
      fs.writeFileSync(batPath, batContent);
      console.log('Desktop shortcut created:', batPath);
    } catch (error) {
      console.error('Failed to create desktop shortcut:', error);
    }
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    icon: path.join(__dirname, '../assets/icon.png'),
  });

  // Load the app
  if (process.env.NODE_ENV === 'development') {
    const devPort = global.vitePort || process.env.VITE_PORT || VITE_PORT;
    console.log('Loading app from Vite dev server on port:', devPort);
    mainWindow.loadURL(`http://localhost:${devPort}`);
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../build/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  // Initialize database
  await initializeDatabase();

  console.log('Database initialized, setting up IPC handlers...');

  // Create desktop shortcut on first launch
  createDesktopShortcut();

  // Find Vite dev server port
  const vitePort = await findVitePort();
  if (vitePort) {
    console.log('Vite dev server detected on port:', vitePort);
    global.vitePort = vitePort;
  } else {
    console.log('Vite dev server not detected, using default port:', VITE_PORT);
    global.vitePort = VITE_PORT;
  }

  // IPC handlers for renderer process
  ipcMain.handle('get-projects', async () => {
    try {
      const result = db.getAllProjects();
      console.log('get-projects:', result.length, 'projects');
      return result;
    } catch (error) {
      console.error('get-projects error:', error);
      return [];
    }
  });

  ipcMain.handle('create-project', async (event, projectData) => {
    try {
      console.log('create-project:', projectData);
      const result = db.createProject(projectData);
      console.log('create-project result:', result);
      return result;
    } catch (error) {
      console.error('create-project error:', error);
      throw error;
    }
  });

  ipcMain.handle('update-project', async (event, projectId, projectData) => {
    try {
      const result = db.updateProject(projectId, projectData);
      return result;
    } catch (error) {
      console.error('update-project error:', error);
      throw error;
    }
  });

  ipcMain.handle('delete-project', async (event, projectId) => {
    try {
      const result = db.deleteProject(projectId);
      return result;
    } catch (error) {
      console.error('delete-project error:', error);
      throw error;
    }
  });

  ipcMain.handle('delete-task', async (event, taskId) => {
    return db.deleteTask(taskId);
  });

  ipcMain.handle('get-tasks', async (event, projectId) => {
    try {
      const result = db.getTasksByProject(projectId);
      console.log('get-tasks for project', projectId, ':', result.length, 'tasks');
      return result;
    } catch (error) {
      console.error('get-tasks error:', error);
      return [];
    }
  });

  ipcMain.handle('create-task', async (event, taskData) => {
    try {
      console.log('create-task:', taskData);
      const result = db.createTask(taskData);
      console.log('create-task result:', result);

      // Send DingTalk notification if task is assigned and notification is enabled
      if (taskData.assignee) {
        try {
          const dingTalkConfig = db.getDingTalkConfig();
          if (dingTalkConfig.enabled && dingTalkConfig.notifyTaskAssigned && dingTalkConfig.webhookUrl) {
            const DingTalkService = require('./dingtalk-service');
            const service = new DingTalkService();
            service.setConfig(dingTalkConfig);

            // Get project name for notification
            const project = db.getProjectById(taskData.project_id);
            const taskWithProject = { ...taskData, projectName: project?.name || '' };

            // Send async (don't wait for response)
            service.sendTaskAssigned(taskWithProject, taskData.assignee)
              .then(() => console.log('DingTalk task assigned notification sent'))
              .catch(err => console.error('Failed to send DingTalk notification:', err));
          }
        } catch (dingTalkError) {
          console.error('DingTalk notification error:', dingTalkError);
          // Don't fail task creation if DingTalk fails
        }
      }

      return result;
    } catch (error) {
      console.error('create-task error:', error);
      throw error;
    }
  });

  ipcMain.handle('update-task', async (event, taskId, updates) => {
    try {
      // Get current task data to check if milestone is newly completed
      const task = db.getAllTasks().find(t => t.id === taskId);

      const result = db.updateTask(taskId, updates);

      // Check if this is a milestone task that was just completed
      if (task && task.is_milestone && updates.progress === 100 && task.progress < 100) {
        try {
          const dingTalkConfig = db.getDingTalkConfig();
          if (dingTalkConfig.enabled && dingTalkConfig.notifyProjectMilestone && dingTalkConfig.webhookUrl) {
            const DingTalkService = require('./dingtalk-service');
            const service = new DingTalkService();
            service.setConfig(dingTalkConfig);

            // Get project name
            const project = db.getProjectById(task.project_id);
            const projectName = project?.name || '未知项目';

            // Send async (don't wait for response)
            service.sendMilestoneReached(task, projectName)
              .then(() => console.log(`DingTalk milestone notification sent for: ${task.name}`))
              .catch(err => console.error('Failed to send milestone notification:', err));
          }
        } catch (dingTalkError) {
          console.error('DingTalk milestone notification error:', dingTalkError);
          // Don't fail task update if DingTalk fails
        }
      }

      return result;
    } catch (error) {
      console.error('update-task error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-members', async () => {
    return db.getAllMembers();
  });

  ipcMain.handle('create-member', async (event, memberData) => {
    return db.createMember(memberData);
  });

  ipcMain.handle('update-member', async (event, memberId, memberData) => {
    return db.updateMember(memberId, memberData);
  });

  ipcMain.handle('delete-member', async (event, memberId) => {
    return db.deleteMember(memberId);
  });

  ipcMain.handle('get-member-calendar', async (event, memberId, startDate, endDate) => {
    return db.getMemberCalendar(memberId, startDate, endDate);
  });

  ipcMain.handle('get-member-tasks', async (event, memberId, startDate, endDate) => {
    return db.getMemberTasks(memberId, startDate, endDate);
  });

  ipcMain.handle('update-resource-calendar', async (event, data) => {
    return db.updateResourceCalendar(data);
  });

  ipcMain.handle('create-report', async (event, reportData) => {
    return db.createReport(reportData);
  });

  ipcMain.handle('get-reports', async (event, projectId, type) => {
    return db.getReportsByProject(projectId, type);
  });

  // Risks IPC handlers
  ipcMain.handle('get-risks', async () => {
    return db.getAllRisks();
  });

  ipcMain.handle('create-risk', async (event, riskData) => {
    return db.createRisk(riskData);
  });

  ipcMain.handle('update-risk', async (event, riskId, riskData) => {
    return db.updateRisk(riskId, riskData);
  });

  ipcMain.handle('delete-risk', async (event, riskId) => {
    return db.deleteRisk(riskId);
  });

  // Deliverables IPC handlers
  ipcMain.handle('get-deliverables', async () => {
    return db.getAllDeliverables();
  });

  ipcMain.handle('create-deliverable', async (event, deliverableData) => {
    return db.createDeliverable(deliverableData);
  });

  ipcMain.handle('update-deliverable', async (event, deliverableId, deliverableData) => {
    return db.updateDeliverable(deliverableId, deliverableData);
  });

  ipcMain.handle('delete-deliverable', async (event, deliverableId) => {
    return db.deleteDeliverable(deliverableId);
  });

  // Deliverable file download handler
  ipcMain.handle('download-file', async (event, filePath) => {
    const { dialog, shell } = require('electron');
    const fs = require('fs').promises;

    try {
      // Check if file exists
      await fs.access(filePath);

      // Show save dialog
      const result = await dialog.showSaveDialog({
        defaultPath: filePath.split(/[\\/]/).pop() || 'download',
      });

      if (result.canceled || !result.filePath) {
        return { success: false, canceled: true };
      }

      // Copy file to destination
      await fs.copyFile(filePath, result.filePath);

      // Open file location in explorer
      shell.showItemInFolder(result.filePath);

      return { success: true, path: result.filePath };
    } catch (error) {
      console.error('Failed to download file:', error);
      return {
        success: false,
        error: error.message || '文件不存在或无法访问'
      };
    }
  });

  // Excel export handler
  ipcMain.handle('export-to-excel', async (event, data, fileName) => {
    const { dialog } = require('electron');
    const fs = require('fs').promises;
    const XLSX = require('xlsx');

    try {
      // Show save dialog
      const result = await dialog.showSaveDialog({
        title: '保存 Excel 文件',
        defaultPath: `${fileName}.xlsx`,
        filters: [{ name: 'Excel 文件', extensions: ['xlsx'] }],
      });

      if (result.canceled || !result.filePath) {
        return { success: false, canceled: true };
      }

      // Create workbook and worksheet
      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.json_to_sheet(data);

      // Set column widths
      const colWidths = [
        { wch: 12 }, // 任务 ID
        { wch: 30 }, // 任务名称
        { wch: 15 }, // 计划开始日期
        { wch: 15 }, // 计划结束日期
        { wch: 15 }, // 实际开始日期
        { wch: 15 }, // 实际结束日期
        { wch: 12 }, // 工期
        { wch: 10 }, // 进度
        { wch: 15 }, // 实际进度
        { wch: 12 }, // 负责人
        { wch: 10 }, // 重要性
        { wch: 10 }, // 紧急性
        { wch: 12 }, // 前置任务
        { wch: 20 }, // 输入
        { wch: 20 }, // 输出
        { wch: 12 }, // 实际投入
        { wch: 20 }, // 备注
        { wch: 12 }, // 是否里程碑
      ];
      worksheet['!cols'] = colWidths;

      // Write to file
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Tasks');
      await fs.writeFile(result.filePath, XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }));

      return { success: true, path: result.filePath };
    } catch (error) {
      console.error('Failed to export Excel:', error);
      return {
        success: false,
        error: error.message || '导出失败'
      };
    }
  });

  // Excel import handler
  ipcMain.handle('import-from-excel', async (event) => {
    const { dialog } = require('electron');
    const fs = require('fs').promises;
    const XLSX = require('xlsx');

    try {
      // Show open dialog
      const result = await dialog.showOpenDialog({
        title: '选择 Excel 文件',
        filters: [{ name: 'Excel 文件', extensions: ['xlsx', 'xls'] }],
        properties: ['openFile'],
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { canceled: true };
      }

      const filePath = result.filePaths[0];

      // Read file
      const fileBuffer = await fs.readFile(filePath);

      // Parse Excel
      const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];

      // Convert to JSON
      const data = XLSX.utils.sheet_to_json(worksheet);

      return { canceled: false, data };
    } catch (error) {
      console.error('Failed to import Excel:', error);
      return {
        canceled: false,
        data: [],
        error: error.message || '导入失败'
      };
    }
  });

  // Timesheets IPC handlers
  ipcMain.handle('get-timesheets', async (event, month) => {
    return db.getTimesheetsByMonth(month);
  });

  ipcMain.handle('create-timesheet', async (event, timesheetData) => {
    return db.createTimesheet(timesheetData);
  });

  ipcMain.handle('update-timesheet', async (event, timesheetId, timesheetData) => {
    return db.updateTimesheet(timesheetId, timesheetData);
  });

  ipcMain.handle('delete-timesheet', async (event, timesheetId) => {
    return db.deleteTimesheet(timesheetId);
  });

  ipcMain.handle('decompose-task', async (event, taskData) => {
    console.log('[decompose-task] IPC handler called with:', JSON.stringify(taskData, null, 2));
    // This will call AI service to decompose task
    try {
      const { AIService, setAIConfig } = require('./ai-service');

      // Load AI config from database and set it
      const aiConfig = db.getAIConfig();
      setAIConfig(aiConfig);

      console.log('[decompose-task] AIService class loaded, config:', aiConfig?.provider || 'not set');
      const aiService = new AIService();
      console.log('[decompose-task] AIService instance created, provider:', aiService.provider, 'apiKey:', aiService.apiKey ? `${aiService.apiKey.substring(0, 10)}...` : 'undefined');

      // Call decomposeTask and catch any errors
      let result;
      try {
        result = await aiService.decomposeTask(taskData);
      } catch (aiError) {
        console.error('[decompose-task] AI service error:', aiError);
        console.error('[decompose-task] AI error stack:', aiError.stack);
        throw aiError;
      }

      console.log('[decompose-task] AI decomposition completed, result:', result?.length, 'subtasks');
      if (result && result.length > 0) {
        console.log('[decompose-task] First subtask:', result[0]);
      }
      return result;
    } catch (error) {
      console.error('[decompose-task] IPC handler error:', error);
      console.error('[decompose-task] Error stack:', error.stack);
      throw error;
    }
  });

  // AI Report Generation IPC handler
  ipcMain.handle('generate-ai-report', async (event, reportData) => {
    console.log('[generate-ai-report] IPC handler called with:', JSON.stringify(reportData, null, 2));
    try {
      const { AIService, setAIConfig } = require('./ai-service');

      // Load AI config from database and set it
      const aiConfig = db.getAIConfig();
      setAIConfig(aiConfig);

      const aiService = new AIService();
      const result = await aiService.generateReport(reportData);
      console.log('[generate-ai-report] AI report generation completed, result length:', result?.length);
      return result;
    } catch (error) {
      console.error('[generate-ai-report] IPC handler error:', error);
      console.error('[generate-ai-report] Error stack:', error.stack);
      throw error;
    }
  });

  // Data Backup IPC handlers
  const BACKUP_DIR = path.join(app.getPath('userData'), 'backups');

  ipcMain.handle('backup-database', async () => {
    try {
      const result = db.backupDatabase(BACKUP_DIR);
      return result;
    } catch (error) {
      console.error('Failed to backup database:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('restore-database', async (event, backupPath) => {
    try {
      const result = db.restoreDatabase(backupPath);
      return result;
    } catch (error) {
      console.error('Failed to restore database:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('get-backup-list', async () => {
    try {
      const backups = db.getBackupList(BACKUP_DIR);
      return backups;
    } catch (error) {
      console.error('Failed to get backup list:', error);
      return [];
    }
  });

  ipcMain.handle('delete-backup', async (event, backupPath) => {
    try {
      const result = db.deleteBackup(backupPath);
      return result;
    } catch (error) {
      console.error('Failed to delete backup:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('open-backup-folder', async () => {
    const { shell } = require('electron');
    try {
      shell.openPath(BACKUP_DIR);
      return { success: true };
    } catch (error) {
      console.error('Failed to open backup folder:', error);
      return { success: false, error: error.message };
    }
  });

  // DingTalk IPC handlers
  ipcMain.handle('get-dingtalk-config', async () => {
    try {
      const config = db.getDingTalkConfig();
      return config;
    } catch (error) {
      console.error('Failed to get DingTalk config:', error);
      return {
        webhookUrl: '',
        appKey: '',
        appSecret: '',
        agentId: '',
        enabled: false,
        notifyTaskAssigned: true,
        notifyTaskDue: true,
        notifyProjectMilestone: true,
      };
    }
  });

  ipcMain.handle('save-dingtalk-config', async (event, config) => {
    try {
      const result = db.saveDingTalkConfig(config);
      return { success: true };
    } catch (error) {
      console.error('Failed to save DingTalk config:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('test-dingtalk-notification', async (event, webhookUrl) => {
    try {
      const DingTalkService = require('./dingtalk-service');
      const service = new DingTalkService();
      service.setConfig({ webhookUrl });
      await service.testNotification();
      return { success: true };
    } catch (error) {
      console.error('Failed to test DingTalk notification:', error);
      return { success: false, error: error.message };
    }
  });

  // AI Config IPC handlers
  ipcMain.handle('get-ai-config', async () => {
    try {
      const config = db.getAIConfig();
      return config;
    } catch (error) {
      console.error('Failed to get AI config:', error);
      return {
        provider: 'qwen',
        apiKey: '',
        baseUrl: '',
        model: '',
      };
    }
  });

  ipcMain.handle('save-ai-config', async (event, config) => {
    try {
      const result = db.saveAIConfig(config);
      return { success: result };
    } catch (error) {
      console.error('Failed to save AI config:', error);
      return { success: false, error: error.message };
    }
  });

  // Test AI connection
  ipcMain.handle('test-ai-connection', async (event, config) => {
    try {
      const { AIService, setAIConfig } = require('./ai-service');

      // Set config from database or passed config
      const aiConfig = config || db.getAIConfig();
      setAIConfig(aiConfig);

      const service = new AIService();

      if (!service.apiKey) {
        return { success: false, error: 'API Key 未配置' };
      }

      // Simple test prompt
      const testPrompt = '请回答 OK，仅返回两个字母。';

      try {
        const response = await service.callLLM(testPrompt);
        if (response && response.length > 0) {
          return { success: true, message: '连接成功' };
        } else {
          return { success: false, error: '返回为空' };
        }
      } catch (aiError) {
        console.error('AI connection test failed:', aiError);
        return { success: false, error: aiError.message || '连接失败' };
      }
    } catch (error) {
      console.error('Failed to test AI connection:', error);
      return { success: false, error: error.message };
    }
  });

  console.log('IPC handlers setup complete');

  // Start DingTalk reminder scheduler
  startDingTalkReminderScheduler();

  // Auto backup on app startup
  try {
    const BACKUP_DIR = path.join(app.getPath('userData'), 'backups');
    const fs = require('fs').promises;

    // Check if backups folder exists and has backups
    try {
      await fs.access(BACKUP_DIR);
      const files = await fs.readdir(BACKUP_DIR);
      const dbBackups = files.filter(f => f.endsWith('.db'));

      // Only auto backup if there are existing backups (not first launch)
      if (dbBackups.length > 0) {
        console.log('Auto backup on startup...');
        const backupResult = db.backupDatabase(BACKUP_DIR);
        if (backupResult.success) {
          console.log('Auto backup completed:', backupResult.path);
        } else {
          console.error('Auto backup failed:', backupResult.error);
        }
      } else {
        console.log('Skip auto backup: no existing backups (first launch)');
      }
    } catch (e) {
      // Backups folder doesn't exist, skip auto backup
      console.log('Skip auto backup: backups folder not found (first launch)');
    }
  } catch (error) {
    console.error('Auto backup error:', error);
  }

  // Create window after IPC handlers are set up
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    // Save database before quitting
    if (db) {
      db.close();
    }
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Save database on quit
app.on('before-quit', () => {
  if (db) {
    db.close();
  }
});
