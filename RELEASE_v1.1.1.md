# 项目交付管理工具 v1.1.1 发布说明

## 发布信息

- **版本号**: 1.1.1
- **发布日期**: 2026-03-18
- **构建类型**: Windows ZIP 包
- **文件大小**: 约 122 MB
- **文件名**: `项目交付管理工具 -1.1.1-win.zip`

## 文件位置

```
D:\05_Coding\Coding Program\Project Agent\dist-electron\项目交付管理工具 -1.1.1-win.zip
```

## 本次更新内容

### Bug 修复

#### 甘特图
- **修复列宽拖动调整功能** - 修复了甘特图列宽拖动无法正常工作的问题
  - 修复了自定义列宽调整处理器中使用了错误的 DHTMLX 类名
  - 将选择器从 `.gantt_grid_column_header` 更正为 `.gantt_grid_head_cell`
  - 列宽现在可以正常拖动调整，并自动保存到 localStorage
  - 刷新页面后列宽设置保持

### 技术细节
- 修复了 `GanttChart.tsx` 中 `initCustomColumnResize` 函数的选择器问题
- 统一了 `mousedown`、`mousemove`、`mouseup` 三个事件处理器中使用的选择器
- 修复了 TypeScript 类型检查错误

## 安装说明

1. 下载 `项目交付管理工具 -1.1.1-win.zip`
2. 解压到任意目录
3. 双击运行 `项目交付管理工具.exe`

## 升级建议

- **v1.0.x 用户**: 强烈建议升级到此版本
- **v1.1.0 用户**: 如果遇到列宽拖动无法工作的问题，建议升级

## 已知问题

无

## 完整变更日志

请参阅 [CHANGELOG.md](./CHANGELOG.md)
