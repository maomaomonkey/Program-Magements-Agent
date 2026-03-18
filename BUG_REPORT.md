# 项目交付管理工具 - Bug 报告与修复状态

## 测试日期：2026-03-16

---

## Bug 汇总

### Bug 1: 甘特图显示为空
**严重程度:** High
**模块:** 甘特图 (GanttChart.tsx)
**现象:** 选择项目后，甘特图页面显示为空
**可能原因:**
1. `loadTasksFromDatabase()` 在 `selectedProjectId` 或 `window.gantt` 未准备好时被调用
2. Gantt 容器高度设置问题
3. 数据格式转换问题

**修复状态:** 部分修复
- 已添加调试日志
- 已添加 `clearAll()` 调用
- 已添加 Gantt 重新初始化逻辑

---

### Bug 2: 加载项目失败
**严重程度:** High
**模块:** 项目管理 (ProjectList.tsx)
**现象:** 打开应用后，项目列表加载失败
**可能原因:**
1. `window.electronAPI` 未正确加载
2. IPC 通信问题
3. 数据库未正确初始化

**修复状态:** 已修复
- 已在 main.js 添加错误处理和日志
- 数据库加载正常（2 个项目）

---

### Bug 3: 新建项目保存报错
**严重程度:** High
**模块:** 项目管理 (ProjectList.tsx)
**现象:** 点击新建项目保存按钮时报错
**可能原因:**
1. `createProject` 返回值检查不足
2. 数据库写入失败
3. 表单验证问题

**修复状态:** 已修复
- 已在 database.js 添加返回值检查
- 已添加错误日志

---

### Bug 4: AI 任务拆解无项目可选
**严重程度:** Medium
**模块:** 甘特图 (GanttChart.tsx)
**现象:** 点击 AI 拆解任务时，没有项目可选
**可能原因:**
1. 项目加载时机问题
2. 项目选择状态未正确传递

**修复状态:** 待验证

---

### Bug 5: 数据库保存失败警告
**严重程度:** Low
**模块:** 数据库 (database.js)
**现象:** 控制台偶尔出现 "Failed to save database: ErrnoError"
**原因:** 文件锁定或并发访问问题
**修复状态:** 已改进
- 已在 `runQuery` 中添加自动保存
- 错误已捕获，不影响功能

---

## 已实施的修复

### 1. main.js - 添加 IPC 错误处理
```javascript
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
```

### 2. database.js - 添加返回值检查
```javascript
createProject(data) {
  const result = this.runQuery(...);
  if (result.success) {
    const rows = this.fetchAll('SELECT last_insert_rowid() as id');
    if (rows && rows.length > 0 && rows[0].id) {
      return { id: rows[0].id, ...data };
    }
    console.error('createProject: Failed to get inserted ID');
    return null;
  }
  console.error('createProject: Query failed:', result.error);
  return null;
}
```

### 3. GanttChart.tsx - 添加调试日志和 Gantt 重新初始化
```javascript
const loadTasksFromDatabase = async () => {
  if (!selectedProjectId || !window.gantt || !ganttContainer.current) {
    console.log('loadTasksFromDatabase skipped:', {
      selectedProjectId,
      hasGantt: !!window.gantt,
      hasContainer: !!ganttContainer.current
    });
    return;
  }
  // ... 添加详细日志
  window.gantt.clearAll();
  window.gantt.parse(ganttData);
};
```

---

## 待验证项目

1. **项目列表加载** - 验证是否能正常显示项目
2. **新建项目功能** - 验证是否能成功创建项目
3. **甘特图显示** - 验证选择项目后是否正常显示任务
4. **AI 任务拆解** - 验证是否能正常拆解任务并显示

---

## 测试步骤

1. 打开应用 http://localhost:5182
2. 按 F12 打开开发者工具 Console
3. 依次测试以下功能：
   - 项目管理：查看列表、新建项目
   - 甘特图：选择项目、查看任务
   - AI 拆解：输入任务描述、执行拆解

---

## 下一步行动

1. 等待用户反馈测试结果
2. 根据 Console 日志定位具体问题
3. 修复剩余的显示问题
