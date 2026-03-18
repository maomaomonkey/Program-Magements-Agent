const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');

class DB {
  constructor() {
    this.db = null;
    this.SQL = null;
  }

  async initialize() {
    // Initialize sql.js
    this.SQL = await initSqlJs();

    // Get database path
    const dbPath = path.join(app.getPath('userData'), 'delivery.db');

    // Ensure directory exists
    const dbDir = path.dirname(dbPath);
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }

    // Load existing database or create new one
    try {
      if (fs.existsSync(dbPath)) {
        const fileBuffer = fs.readFileSync(dbPath);
        this.db = new this.SQL.Database(fileBuffer);
        console.log('Database loaded from:', dbPath);
      } else {
        this.db = new this.SQL.Database();
        console.log('New database created at:', dbPath);
      }
    } catch (error) {
      console.error('Failed to load database, creating new one:', error);
      this.db = new this.SQL.Database();
    }

    // Create tables
    this.createTables();

    // Save database to file
    this.save(dbPath);
  }

  save(dbPath) {
    try {
      const data = this.db.export();
      const buffer = Buffer.from(data);
      fs.writeFileSync(dbPath, buffer);
    } catch (error) {
      console.error('Failed to save database:', error);
    }
  }

  createTables() {
    this.db.run(`
      -- 项目表
      CREATE TABLE IF NOT EXISTS projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        client TEXT,
        start_date DATE,
        end_date DATE,
        status TEXT DEFAULT 'planning',
        budget_hours INTEGER,
        actual_hours INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      -- 任务表 (支持层级)
      CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL,
        parent_id INTEGER,
        name TEXT NOT NULL,
        description TEXT,
        start_date DATE,
        end_date DATE,
        duration INTEGER,
        progress INTEGER DEFAULT 0,
        predecessor_ids TEXT,
        assignee TEXT,
        is_milestone BOOLEAN DEFAULT 0,
        -- 新增字段 (2026-03-17)
        planned_start_date DATE,
        planned_end_date DATE,
        actual_start_date DATE,
        actual_end_date DATE,
        actual_progress TEXT,
        planned_duration TEXT,
        actual_cost TEXT,
        input TEXT,
        output TEXT,
        importance TEXT DEFAULT 'normal',
        urgency TEXT DEFAULT 'normal',
        remarks TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (project_id) REFERENCES projects(id),
        FOREIGN KEY (parent_id) REFERENCES tasks(id)
      );

      -- 成员表
      CREATE TABLE IF NOT EXISTS members (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        role TEXT,
        skills TEXT,
        available_hours_per_day INTEGER DEFAULT 8,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      -- 资源日历表
      CREATE TABLE IF NOT EXISTS resource_calendar (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        member_id INTEGER NOT NULL,
        date DATE NOT NULL,
        available_hours INTEGER DEFAULT 8,
        assigned_hours INTEGER DEFAULT 0,
        type TEXT DEFAULT 'work',
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (member_id) REFERENCES members(id),
        UNIQUE(member_id, date)
      );

      -- 报告表
      CREATE TABLE IF NOT EXISTS reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL,
        type TEXT NOT NULL,
        date_range TEXT,
        content TEXT,
        metrics TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (project_id) REFERENCES projects(id)
      );

      -- 风险表
      CREATE TABLE IF NOT EXISTS risks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL,
        description TEXT,
        severity TEXT,
        probability TEXT,
        mitigation_plan TEXT,
        owner TEXT,
        status TEXT DEFAULT 'open',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (project_id) REFERENCES projects(id)
      );

      -- 交付物表
      CREATE TABLE IF NOT EXISTS deliverables (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        type TEXT DEFAULT 'document',
        version TEXT,
        file_path TEXT,
        file_size INTEGER,
        status TEXT DEFAULT 'draft',
        acceptance_date DATE,
        client_feedback TEXT,
        deliver_date DATE,
        owner TEXT,
        remarks TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (project_id) REFERENCES projects(id)
      );

      -- 工时表
      CREATE TABLE IF NOT EXISTS timesheets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        member_id INTEGER NOT NULL,
        project_id INTEGER NOT NULL,
        task_id INTEGER NOT NULL,
        work_date DATE NOT NULL,
        hours INTEGER DEFAULT 8,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (member_id) REFERENCES members(id),
        FOREIGN KEY (project_id) REFERENCES projects(id),
        FOREIGN KEY (task_id) REFERENCES tasks(id)
      );

      -- 创建索引
      CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
      CREATE INDEX IF NOT EXISTS idx_tasks_parent ON tasks(parent_id);
      CREATE INDEX IF NOT EXISTS idx_resource_calendar_member ON resource_calendar(member_id);
      CREATE INDEX IF NOT EXISTS idx_resource_calendar_date ON resource_calendar(date);
      CREATE INDEX IF NOT EXISTS idx_reports_project ON reports(project_id);
      CREATE INDEX IF NOT EXISTS idx_deliverables_project ON deliverables(project_id);
      CREATE INDEX IF NOT EXISTS idx_timesheets_member ON timesheets(member_id);
      CREATE INDEX IF NOT EXISTS idx_timesheets_project ON timesheets(project_id);
      CREATE INDEX IF NOT EXISTS idx_timesheets_date ON timesheets(work_date);

      -- DingTalk Config
      CREATE TABLE IF NOT EXISTS dingtalk_config (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        webhook_url TEXT,
        app_key TEXT,
        app_secret TEXT,
        agent_id TEXT,
        enabled INTEGER DEFAULT 0,
        notify_task_assigned INTEGER DEFAULT 1,
        notify_task_due INTEGER DEFAULT 1,
        notify_project_milestone INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Add new columns for existing databases (migration)
    this.migrateDatabase();
  }

  migrateDatabase() {
    // Check if new columns exist, if not add them
    const columns = this.fetchAll("PRAGMA table_info(tasks)");
    const columnNames = columns.map(c => c.name);

    const newColumns = [
      'planned_start_date', 'planned_end_date', 'actual_start_date', 'actual_end_date',
      'actual_progress', 'planned_duration', 'actual_cost', 'input', 'output',
      'importance', 'urgency', 'remarks'
    ];

    for (const col of newColumns) {
      if (!columnNames.includes(col)) {
        console.log(`Adding column: ${col}`);
        this.db.run(`ALTER TABLE tasks ADD COLUMN ${col} TEXT`);
      }
    }

    // Check if dingtalk_config table exists
    const tables = this.fetchAll("SELECT name FROM sqlite_master WHERE type='table' AND name='dingtalk_config'");
    if (tables.length === 0) {
      console.log('Creating dingtalk_config table');
      this.db.run(`
        CREATE TABLE dingtalk_config (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          webhook_url TEXT,
          app_key TEXT,
          app_secret TEXT,
          agent_id TEXT,
          enabled INTEGER DEFAULT 0,
          notify_task_assigned INTEGER DEFAULT 1,
          notify_task_due INTEGER DEFAULT 1,
          notify_project_milestone INTEGER DEFAULT 1,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);
    }

    // Check if ai_config table exists
    const aiTables = this.fetchAll("SELECT name FROM sqlite_master WHERE type='table' AND name='ai_config'");
    if (aiTables.length === 0) {
      console.log('Creating ai_config table');
      this.db.run(`
        CREATE TABLE ai_config (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          provider TEXT DEFAULT 'qwen',
          api_key TEXT,
          base_url TEXT,
          model TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);
    }
  }

  // Helper to run query and return results as objects
  runQuery(sql, params = []) {
    try {
      // Use prepare and run for proper parameter binding
      const stmt = this.db.prepare(sql);
      if (params.length > 0) {
        stmt.run(params);
      } else {
        stmt.run();
      }
      // Auto-save after write operations
      if (sql.trim().toUpperCase().startsWith('INSERT') ||
          sql.trim().toUpperCase().startsWith('UPDATE') ||
          sql.trim().toUpperCase().startsWith('DELETE')) {
        const dbPath = path.join(app.getPath('userData'), 'delivery.db');
        this.save(dbPath);
      }
      stmt.free();
      return { success: true };
    } catch (error) {
      console.error('SQL error:', error);
      return { success: false, error: error.message };
    }
  }

  // Helper to run INSERT and return the last inserted ID
  runInsert(sql, params = []) {
    try {
      const stmt = this.db.prepare(sql);
      if (params.length > 0) {
        stmt.run(params);
      } else {
        stmt.run();
      }
      // Get last insert row ID immediately after insert, before freeing
      const idStmt = this.db.prepare('SELECT last_insert_rowid() as id');
      idStmt.step();
      const id = idStmt.getAsObject().id;
      idStmt.free();

      stmt.free();

      // Auto-save after insert
      const dbPath = path.join(app.getPath('userData'), 'delivery.db');
      this.save(dbPath);

      return { success: true, id };
    } catch (error) {
      console.error('SQL error:', error);
      return { success: false, error: error.message, id: null };
    }
  }

  // Helper to fetch all results as objects
  fetchAll(sql, params = []) {
    try {
      const stmt = this.db.prepare(sql);
      if (params.length > 0) {
        stmt.bind(params);
      }
      const results = [];
      while (stmt.step()) {
        results.push(stmt.getAsObject());
      }
      stmt.free();
      return results;
    } catch (error) {
      console.error('SQL fetch error:', error);
      return [];
    }
  }

  // Projects
  getAllProjects() {
    return this.fetchAll('SELECT * FROM projects ORDER BY created_at DESC');
  }

  createProject(data) {
    const result = this.runInsert(`
      INSERT INTO projects (name, client, start_date, end_date, status, budget_hours)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [data.name, data.client, data.start_date, data.end_date, data.status || 'planning', data.budget_hours || 0]);

    if (result.success && result.id) {
      return { id: result.id, ...data };
    }
    console.error('createProject: Failed to get inserted ID');
    return null;
  }

  updateProject(id, data) {
    const fields = Object.keys(data).filter(k => data[k] !== undefined).map(k => `${k} = ?`).join(', ');
    const values = Object.values(data).filter(v => v !== undefined);

    console.log('updateProject:', id, fields, values);
    const result = this.runQuery(`
      UPDATE projects SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `, [...values, id]);

    console.log('updateProject result:', result);
    return result.success ? { id, ...data } : null;
  }

  // Tasks
  getTasksByProject(projectId) {
    if (projectId === null || projectId === undefined) {
      return this.fetchAll('SELECT * FROM tasks ORDER BY id');
    }
    return this.fetchAll('SELECT * FROM tasks WHERE project_id = ? ORDER BY id', [projectId]);
  }

  getAllTasks() {
    return this.fetchAll('SELECT * FROM tasks ORDER BY id');
  }

  createTask(data) {
    const result = this.runInsert(`
      INSERT INTO tasks (project_id, parent_id, name, description, start_date, end_date, duration, progress, predecessor_ids, assignee, is_milestone, planned_start_date, planned_end_date, actual_start_date, actual_end_date, actual_progress, planned_duration, actual_cost, input, output, importance, urgency, remarks)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      data.project_id,
      data.parent_id || null,
      data.name,
      data.description || null,
      data.start_date || null,
      data.end_date || null,
      data.duration || 1,
      data.progress || 0,
      data.predecessor_ids || null,
      data.assignee || null,
      data.is_milestone ? 1 : 0,
      data.planned_start_date || null,
      data.planned_end_date || null,
      data.actual_start_date || null,
      data.actual_end_date || null,
      data.actual_progress || null,
      data.planned_duration || null,
      data.actual_cost || null,
      data.input || null,
      data.output || null,
      data.importance || 'normal',
      data.urgency || 'normal',
      data.remarks || null
    ]);

    if (result.success && result.id) {
      return { id: result.id, ...data };
    }
    console.error('createTask: Failed to get inserted ID');
    return null;
  }

  updateTask(taskId, updates) {
    const fields = Object.keys(updates).map(k => `${k} = ?`).join(', ');
    const values = Object.values(updates);

    const result = this.runQuery(`
      UPDATE tasks SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `, [...values, taskId]);

    return result.success ? { id: taskId, ...updates } : null;
  }

  // Members
  getAllMembers() {
    return this.fetchAll('SELECT * FROM members ORDER BY name');
  }

  createMember(data) {
    const skillsJson = JSON.stringify(data.skills || []);
    const result = this.runInsert(`
      INSERT INTO members (name, role, skills, available_hours_per_day)
      VALUES (?, ?, ?, ?)
    `, [data.name, data.role || '', skillsJson, data.available_hours_per_day || 8]);

    if (result.success && result.id) {
      return { id: result.id, ...data };
    }
    return null;
  }

  // Resource Calendar
  getMemberCalendar(memberId, startDate, endDate) {
    return this.fetchAll(`
      SELECT * FROM resource_calendar
      WHERE member_id = ? AND date BETWEEN ? AND ?
      ORDER BY date
    `, [memberId, startDate, endDate]);
  }

  // Get tasks assigned to a member within a date range
  getMemberTasks(memberId, startDate, endDate) {
    const results = this.fetchAll(`
      SELECT * FROM tasks
      WHERE assignee = ? AND start_date IS NOT NULL AND duration > 0
      ORDER BY start_date
    `, [String(memberId)]);

    // Filter tasks by date range in JavaScript
    return results.filter(task => {
      if (!task.start_date || !task.duration) return false;

      const taskStart = new Date(task.start_date);
      const taskEnd = new Date(task.start_date);
      taskEnd.setDate(taskEnd.getDate() + task.duration - 1);

      const rangeStart = new Date(startDate);
      const rangeEnd = new Date(endDate);

      // Check if task overlaps with date range
      return taskStart <= rangeEnd && taskEnd >= rangeStart;
    });
  }

  updateResourceCalendar(data) {
    // Delete existing entry for this member/date
    this.runQuery('DELETE FROM resource_calendar WHERE member_id = ? AND date = ?', [data.member_id, data.date]);

    // Insert new entry
    const result = this.runQuery(`
      INSERT INTO resource_calendar (member_id, date, available_hours, assigned_hours, type, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [data.member_id, data.date, data.available_hours, data.assigned_hours, data.type || 'work', data.notes || '']);

    return result.success ? data : null;
  }

  // Reports
  createReport(data) {
    const metricsJson = JSON.stringify(data.metrics || {});
    const result = this.runInsert(`
      INSERT INTO reports (project_id, type, date_range, content, metrics)
      VALUES (?, ?, ?, ?, ?)
    `, [data.project_id, data.type, data.date_range, data.content, metricsJson]);

    if (result.success && result.id) {
      return { id: result.id, ...data };
    }
    return null;
  }

  getReportsByProject(projectId, type) {
    return this.fetchAll(
      'SELECT * FROM reports WHERE project_id = ? AND type = ? ORDER BY created_at DESC',
      [projectId, type]
    );
  }

  // Risks
  createRisk(data) {
    const result = this.runInsert(`
      INSERT INTO risks (project_id, description, severity, probability, mitigation_plan, owner, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [
      data.project_id,
      data.description,
      data.severity,
      data.probability,
      data.mitigation_plan,
      data.owner,
      data.status || 'open'
    ]);

    if (result.success && result.id) {
      return { id: result.id, ...data };
    }
    return null;
  }

  getAllRisks() {
    return this.fetchAll(`
      SELECT r.*, p.name as project_name
      FROM risks r
      LEFT JOIN projects p ON r.project_id = p.id
      ORDER BY r.created_at DESC
    `);
  }

  getRisksByProject(projectId) {
    return this.fetchAll('SELECT * FROM risks WHERE project_id = ? ORDER BY created_at DESC', [projectId]);
  }

  updateRisk(id, data) {
    const fields = Object.keys(data).map(k => `${k} = ?`).join(', ');
    const values = Object.values(data);

    const result = this.runQuery(`
      UPDATE risks SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `, [...values, id]);

    return result.success ? { id, ...data } : null;
  }

  deleteRisk(id) {
    const result = this.runQuery('DELETE FROM risks WHERE id = ?', [id]);
    return result.success;
  }

  // Deliverables
  createDeliverable(data) {
    const result = this.runInsert(`
      INSERT INTO deliverables (project_id, name, type, version, file_path, file_size, status, acceptance_date, client_feedback, deliver_date, owner, remarks)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      data.project_id,
      data.name,
      data.type || 'document',
      data.version || 'v1.0.0',
      data.file_path || '',
      data.file_size || null,
      data.status || 'draft',
      data.acceptance_date || null,
      data.client_feedback || null,
      data.deliver_date || null,
      data.owner,
      data.remarks || null
    ]);

    if (result.success && result.id) {
      return { id: result.id, ...data };
    }
    return null;
  }

  getAllDeliverables() {
    return this.fetchAll(`
      SELECT d.*, p.name as project_name
      FROM deliverables d
      LEFT JOIN projects p ON d.project_id = p.id
      ORDER BY d.created_at DESC
    `);
  }

  getDeliverablesByProject(projectId) {
    return this.fetchAll('SELECT * FROM deliverables WHERE project_id = ? ORDER BY created_at DESC', [projectId]);
  }

  updateDeliverable(id, data) {
    const fields = Object.keys(data).map(k => `${k} = ?`).join(', ');
    const values = Object.values(data);

    const result = this.runQuery(`
      UPDATE deliverables SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `, [...values, id]);

    return result.success ? { id, ...data } : null;
  }

  deleteDeliverable(id) {
    const result = this.runQuery('DELETE FROM deliverables WHERE id = ?', [id]);
    return result.success;
  }

  // Timesheets
  createTimesheet(data) {
    const result = this.runInsert(`
      INSERT INTO timesheets (member_id, project_id, task_id, work_date, hours, description)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [
      data.member_id,
      data.project_id,
      data.task_id,
      data.work_date,
      data.hours || 8,
      data.description || ''
    ]);

    if (result.success && result.id) {
      return { id: result.id, ...data };
    }
    return null;
  }

  getTimesheetsByMonth(month) {
    const startDate = `${month}-01`;
    const endDate = `${month}-31`;
    return this.fetchAll(`
      SELECT t.*, m.name as member_name, p.name as project_name, task.name as task_name
      FROM timesheets t
      LEFT JOIN members m ON t.member_id = m.id
      LEFT JOIN projects p ON t.project_id = p.id
      LEFT JOIN tasks task ON t.task_id = task.id
      WHERE t.work_date BETWEEN ? AND ?
      ORDER BY t.work_date DESC
    `, [startDate, endDate]);
  }

  getTimesheetsByMember(memberId, startDate, endDate) {
    return this.fetchAll(`
      SELECT t.*, p.name as project_name, task.name as task_name
      FROM timesheets t
      LEFT JOIN projects p ON t.project_id = p.id
      LEFT JOIN tasks task ON t.task_id = task.id
      WHERE t.member_id = ? AND t.work_date BETWEEN ? AND ?
      ORDER BY t.work_date DESC
    `, [memberId, startDate, endDate]);
  }

  updateTimesheet(id, data) {
    const fields = Object.keys(data).map(k => `${k} = ?`).join(', ');
    const values = Object.values(data);

    const result = this.runQuery(`
      UPDATE timesheets SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `, [...values, id]);

    return result.success ? { id, ...data } : null;
  }

  deleteTimesheet(id) {
    const result = this.runQuery('DELETE FROM timesheets WHERE id = ?', [id]);
    return result.success;
  }

  deleteProject(id) {
    // First delete all tasks associated with this project
    this.runQuery('DELETE FROM tasks WHERE project_id = ?', [id]);

    // Then delete the project
    const result = this.runQuery('DELETE FROM projects WHERE id = ?', [id]);
    return result.success;
  }

  deleteTask(taskId) {
    // First delete all child tasks
    this.runQuery('DELETE FROM tasks WHERE parent_id = ?', [taskId]);

    // Then delete the task
    const result = this.runQuery('DELETE FROM tasks WHERE id = ?', [taskId]);
    return result.success;
  }

  updateMember(id, data) {
    const skillsJson = JSON.stringify(data.skills || []);
    const result = this.runQuery(`
      UPDATE members SET name = ?, role = ?, skills = ?, available_hours_per_day = ?
      WHERE id = ?
    `, [data.name, data.role, skillsJson, data.available_hours_per_day, id]);
    return result.success ? { id, ...data } : null;
  }

  deleteMember(id) {
    const result = this.runQuery('DELETE FROM members WHERE id = ?', [id]);
    return result.success;
  }

  // Backup database
  backupDatabase(backupDir) {
    try {
      const dbPath = path.join(app.getPath('userData'), 'delivery.db');

      // Create backup directory if not exists
      if (!fs.existsSync(backupDir)) {
        fs.mkdirSync(backupDir, { recursive: true });
      }

      // Generate backup filename with timestamp
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').replace(/T/, '_').slice(0, -5);
      const backupPath = path.join(backupDir, `delivery_backup_${timestamp}.db`);

      // Save current database state
      this.save(dbPath);

      // Copy to backup location
      fs.copyFileSync(dbPath, backupPath);

      console.log('Database backed up to:', backupPath);
      return { success: true, path: backupPath };
    } catch (error) {
      console.error('Failed to backup database:', error);
      return { success: false, error: error.message };
    }
  }

  // Restore database from backup
  restoreDatabase(backupPath) {
    try {
      if (!fs.existsSync(backupPath)) {
        return { success: false, error: '备份文件不存在' };
      }

      const dbPath = path.join(app.getPath('userData'), 'delivery.db');

      // Copy backup to database location
      fs.copyFileSync(backupPath, dbPath);

      // Reload database
      const fileBuffer = fs.readFileSync(dbPath);
      this.db = new this.SQL.Database(fileBuffer);

      console.log('Database restored from:', backupPath);
      return { success: true };
    } catch (error) {
      console.error('Failed to restore database:', error);
      return { success: false, error: error.message };
    }
  }

  // Get backup list
  getBackupList(backupDir) {
    try {
      if (!fs.existsSync(backupDir)) {
        return [];
      }

      const files = fs.readdirSync(backupDir)
        .filter(f => f.startsWith('delivery_backup_') && f.endsWith('.db'))
        .map(f => ({
          name: f,
          path: path.join(backupDir, f),
          createdAt: fs.statSync(path.join(backupDir, f)).birthtime,
          size: fs.statSync(path.join(backupDir, f)).size
        }))
        .sort((a, b) => b.createdAt - a.createdAt);

      return files;
    } catch (error) {
      console.error('Failed to get backup list:', error);
      return [];
    }
  }

  // Delete backup
  deleteBackup(backupPath) {
    try {
      if (fs.existsSync(backupPath)) {
        fs.unlinkSync(backupPath);
        return { success: true };
      }
      return { success: false, error: '备份文件不存在' };
    } catch (error) {
      console.error('Failed to delete backup:', error);
      return { success: false, error: error.message };
    }
  }

  // DingTalk Config
  getDingTalkConfig() {
    const result = this.fetchAll('SELECT * FROM dingtalk_config LIMIT 1');
    if (result.length > 0) {
      const config = result[0];
      return {
        webhookUrl: config.webhook_url,
        appKey: config.app_key,
        appSecret: config.app_secret,
        agentId: config.agent_id,
        enabled: config.enabled === 1,
        notifyTaskAssigned: config.notify_task_assigned === 1,
        notifyTaskDue: config.notify_task_due === 1,
        notifyProjectMilestone: config.notify_project_milestone === 1,
      };
    }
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

  saveDingTalkConfig(config) {
    const existing = this.fetchAll('SELECT * FROM dingtalk_config LIMIT 1');
    if (existing.length > 0) {
      const result = this.runQuery(`
        UPDATE dingtalk_config SET
          webhook_url = ?,
          app_key = ?,
          app_secret = ?,
          agent_id = ?,
          enabled = ?,
          notify_task_assigned = ?,
          notify_task_due = ?,
          notify_project_milestone = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [
        config.webhookUrl,
        config.appKey,
        config.appSecret,
        config.agentId,
        config.enabled ? 1 : 0,
        config.notifyTaskAssigned ? 1 : 0,
        config.notifyTaskDue ? 1 : 0,
        config.notifyProjectMilestone ? 1 : 0,
        existing[0].id
      ]);
      return result.success;
    } else {
      const result = this.runInsert(`
        INSERT INTO dingtalk_config (webhook_url, app_key, app_secret, agent_id, enabled, notify_task_assigned, notify_task_due, notify_project_milestone)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        config.webhookUrl,
        config.appKey,
        config.appSecret,
        config.agentId,
        config.enabled ? 1 : 0,
        config.notifyTaskAssigned ? 1 : 0,
        config.notifyTaskDue ? 1 : 0,
        config.notifyProjectMilestone ? 1 : 0
      ]);
      return result.success;
    }
  }

  // Save and close
  close() {
    const dbPath = path.join(app.getPath('userData'), 'delivery.db');
    this.save(dbPath);
    this.db.close();
  }

  // AI Config
  getAIConfig() {
    const result = this.fetchAll('SELECT * FROM ai_config LIMIT 1');
    if (result.length > 0) {
      const config = result[0];
      return {
        provider: config.provider || 'qwen',
        apiKey: config.api_key || '',
        baseUrl: config.base_url || '',
        model: config.model || '',
      };
    }
    // Default values
    return {
      provider: 'qwen',
      apiKey: '',
      baseUrl: '',
      model: '',
    };
  }

  saveAIConfig(config) {
    const existing = this.fetchAll('SELECT * FROM ai_config LIMIT 1');
    if (existing.length > 0) {
      const result = this.runQuery(`
        UPDATE ai_config SET
          provider = ?,
          api_key = ?,
          base_url = ?,
          model = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [
        config.provider,
        config.apiKey,
        config.baseUrl,
        config.model,
        existing[0].id
      ]);
      return result.success;
    } else {
      const result = this.runInsert(`
        INSERT INTO ai_config (provider, api_key, base_url, model)
        VALUES (?, ?, ?, ?)
      `, [
        config.provider,
        config.apiKey,
        config.baseUrl,
        config.model
      ]);
      return result.success;
    }
  }
}

module.exports = DB;
