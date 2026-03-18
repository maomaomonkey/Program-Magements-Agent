#!/usr/bin/env node

/**
 * Database Migration Script
 * Usage: node scripts/db-migrate.js
 */

const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

// Get user data directory
const getUserDataPath = () => {
  const appData = process.env.APPDATA || path.join(process.env.HOME || '', '.local', 'share');
  return path.join(appData, 'project-delivery-tool');
};

const dbPath = path.join(getUserDataPath(), 'delivery.db');

// Ensure directory exists
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

console.log('Database path:', dbPath);

async function runMigration() {
  try {
    const SQL = await initSqlJs();

    // Load existing database or create new one
    let db;
    if (fs.existsSync(dbPath)) {
      const fileBuffer = fs.readFileSync(dbPath);
      db = new SQL.Database(fileBuffer);
      console.log('Database loaded from:', dbPath);
    } else {
      db = new SQL.Database();
      console.log('Creating new database at:', dbPath);
    }

    console.log('Running migrations...');

    db.run(`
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

      -- 创建索引
      CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
      CREATE INDEX IF NOT EXISTS idx_tasks_parent ON tasks(parent_id);
      CREATE INDEX IF NOT EXISTS idx_resource_calendar_member ON resource_calendar(member_id);
      CREATE INDEX IF NOT EXISTS idx_resource_calendar_date ON resource_calendar(date);
      CREATE INDEX IF NOT EXISTS idx_reports_project ON reports(project_id);
    `);

    // Save database
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);

    console.log('Migration completed successfully!');
    console.log('Database created at:', dbPath);

    db.close();
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

runMigration();
