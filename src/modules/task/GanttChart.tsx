import { useEffect, useRef, useState, useLayoutEffect } from 'react';
import { Button, message, Spin, Modal, Form, Input, InputNumber, DatePicker, Space, Select, Switch, Divider } from 'antd';
import { PlusOutlined, RocketOutlined, ReloadOutlined, EditOutlined, ExportOutlined, ImportOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import type { Task, TaskData } from '../../vite-env';

// Add gantt type to window
declare global {
  interface Window {
    gantt: any;
  }
}

interface Project {
  id: number;
  name: string;
  client: string;
  start_date: string;
  end_date: string;
}

interface Member {
  id: number;
  name: string;
  role: string;
}

// Column visibility state
interface ColumnVisibility {
  start_date: boolean;
  end_date: boolean;
  duration: boolean;
  progress: boolean;
  assignee: boolean;
  planned_start_date: boolean;
  planned_end_date: boolean;
  actual_start_date: boolean;
  actual_end_date: boolean;
  actual_progress: boolean;
  planned_duration: boolean;
  actual_cost: boolean;
  input: boolean;
  output: boolean;
  importance: boolean;
  urgency: boolean;
  remarks: boolean;
  predecessor_ids: boolean;
}

// Column settings state
interface ColumnSettings {
  freezeCount: number;
  columnWidth: number;
}

export default function GanttChart() {
  const ganttContainer = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDecomposeModalOpen, setIsDecomposeModalOpen] = useState(false);
  const [isColumnSettingsOpen, setIsColumnSettingsOpen] = useState(false);
  const [form] = Form.useForm();
  const [decomposeForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [ganttInitialized, setGanttInitialized] = useState(false);
  const [ganttScriptLoaded, setGanttScriptLoaded] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibility>({
    start_date: true,
    end_date: true,
    duration: true,
    progress: true,
    assignee: true,
    planned_start_date: false,
    planned_end_date: false,
    actual_start_date: false,
    actual_end_date: false,
    actual_progress: false,
    planned_duration: false,
    actual_cost: false,
    input: false,
    output: false,
    importance: false,
    urgency: false,
    remarks: false,
    predecessor_ids: true, // 前置任务列默认显示
  });

  // Column settings state
  const [columnSettings, setColumnSettings] = useState<ColumnSettings>({
    freezeCount: 1, // Freeze first column (task name) by default
    columnWidth: 100, // Default column width
  });

  // Ref to store latest members for use in closures
  const membersRef = useRef<Member[]>([]);
  membersRef.current = members;

  // Load DHTMLX Gantt scripts on mount
  useEffect(() => {
    console.log('GanttChart: Loading DHTMLX Gantt scripts...');

    // Load CSS - Use edge version (latest)
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://cdn.dhtmlx.com/gantt/edge/dhtmlxgantt.css';
    document.head.appendChild(link);

    // Add custom CSS for column resize cursor
    const style = document.createElement('style');
    style.textContent = `
      /* Force resize cursor to appear on column headers */
      .gantt_grid_scale .gantt_grid_column_resize,
      .gantt_grid_scale div,
      .gantt_grid_scale {
        cursor: col-resize !important;
      }
      /* Ensure resize handle is visible */
      .gantt_grid_column_resize div {
        cursor: col-resize !important;
      }
      /* Gantt chart container */
      .gantt-chart-container {
        overflow: auto;
      }
      /* Grid header resize handle - CRITICAL: must have pointer-events enabled */
      .gantt_grid_scale .gantt_grid_column_resize_handle {
        cursor: col-resize !important;
        width: 5px !important;
        position: absolute !important;
        right: 0 !important;
        top: 0 !important;
        height: 100% !important;
        z-index: 100 !important;
        pointer-events: auto !important;
        background: rgba(0, 0, 0, 0.1);
      }
      .gantt_grid_scale .gantt_grid_column_resize_handle:hover {
        background: rgba(0, 0, 0, 0.3);
      }
      /* Active resize */
      .gantt_grid_scale.gantt_grid_column_resize_active {
        cursor: col-resize !important;
      }
      /* Ensure grid header is above other elements */
      .gantt_grid_scale {
        z-index: 5 !important;
        position: relative !important;
        pointer-events: auto !important;
      }
      /* Resize column separator */
      .gantt_grid_col_resize {
        cursor: col-resize !important;
        z-index: 10 !important;
      }
      /* Column header - ensure pointer events work */
      .gantt_grid_column_header {
        pointer-events: auto !important;
        position: relative !important;
      }
    `;
    document.head.appendChild(style);

    // Load JS - Use edge version (latest)
    const script = document.createElement('script');
    script.src = 'https://cdn.dhtmlx.com/gantt/edge/dhtmlxgantt.js';
    script.onload = () => {
      console.log('GanttChart: DHTMLX Gantt script loaded, window.gantt available:', !!window.gantt);
      setGanttScriptLoaded(true);
    };
    script.onerror = () => {
      console.error('GanttChart: Failed to load DHTMLX Gantt script');
    };
    document.head.appendChild(script);

    return () => {
      // Cleanup if needed
    };
  }, []);

  // Load projects on mount
  useEffect(() => {
    loadProjects();
    loadMembers();
  }, []);

  const loadMembers = async () => {
    try {
      const data = await window.electronAPI.getMembers();
      console.log('Members loaded:', data);
      setMembers(data);
    } catch (error) {
      console.error('Failed to load members:', error);
    }
  };

  // Update Gantt lightbox options when members are loaded
  useEffect(() => {
    if (members.length > 0 && window.gantt && ganttInitialized) {
      // Update lightbox options
      window.gantt.config.lightbox.sections[1].options = members.map(m => ({ key: String(m.id), label: m.name }));
      console.log('Updated Gantt lightbox options with', members.length, 'members');

      // Re-render Gantt to update column templates with member names
      if (selectedProjectId) {
        loadTasksFromDatabase();
      }
    }
  }, [members, ganttInitialized, selectedProjectId]);

  // Initialize Gantt using useLayoutEffect to ensure it runs after DOM is rendered
  useLayoutEffect(() => {
    if (!ganttScriptLoaded) {
      return;
    }

    if (ganttInitialized) {
      return;
    }

    if (ganttContainer.current && window.gantt) {
      console.log('GanttChart: useLayoutEffect - initializing Gantt...');
      initGantt();
      setGanttInitialized(true);
      setLoading(false);
    } else {
      console.log('GanttChart: useLayoutEffect - waiting for container...', {
        hasContainer: !!ganttContainer.current,
        hasWindowGantt: !!window.gantt
      });
    }
  }, [ganttScriptLoaded, ganttInitialized]);

  // Load tasks when project is selected and gantt is ready
  useEffect(() => {
    if (selectedProjectId && ganttInitialized) {
      console.log('GanttChart: Project selected, loading tasks:', selectedProjectId);
      loadTasksFromDatabase();
    }
  }, [selectedProjectId, ganttInitialized]);

  // Ref to store event handler IDs for cleanup
  const ganttEventHandlers = useRef<number[]>([]);

  const initGantt = () => {
    console.log('initGantt called:', {
      hasWindowGantt: !!window.gantt,
      hasContainer: !!ganttContainer.current,
      containerEl: ganttContainer.current,
      membersCount: members.length
    });

    if (!window.gantt || !ganttContainer.current) {
      console.error('initGantt: Missing window.gantt or container');
      return;
    }

    try {
      // Configure Gantt
      window.gantt.config.date_format = '%Y-%m-%d';
      window.gantt.config.start_on_monday = true;
      window.gantt.config.fit_tasks = true;
      window.gantt.config.readonly = false;

      // Scale configuration
      window.gantt.config.scales = [
        { unit: 'month', step: 1, format: '%Y 年 %m 月' },
        { unit: 'day', step: 1, format: '%d 日' }
      ];

      // Right-click context menu configuration
      window.gantt.config.context_menu = [
        { id: 'edit', label: '编辑任务' },
        { id: 'delete', label: '删除任务' },
        { id: 'add_subtask', label: '添加子任务' }
      ];

      // Column configuration with all new fields
      const columns: any[] = [
        { name: 'text', label: '任务名称', tree: true, width: 250, resize: true },
      ];

      // Use columnWidth from settings for default width
      const defaultColWidth = columnSettings.columnWidth || 100;
      console.log('[GanttChart] Using default column width:', defaultColWidth);

      // Helper function to get persisted column width or use default
      const getColumnWidth = (columnName: string): number => {
        const saved = localStorage.getItem(`gantt_column_width_${columnName}`);
        if (saved) {
          const width = parseInt(saved, 10);
          if (!isNaN(width) && width >= 50) {
            console.log('[GanttChart] Loaded persisted width for', columnName, ':', width);
            return width;
          }
        }
        return defaultColWidth;
      };

      if (columnVisibility.planned_start_date) {
        columns.push({ name: 'planned_start_date', label: '计划开始', width: getColumnWidth('planned_start_date'), align: 'center', resize: true });
      }
      if (columnVisibility.planned_end_date) {
        columns.push({ name: 'planned_end_date', label: '计划结束', width: getColumnWidth('planned_end_date'), align: 'center', resize: true });
      }
      if (columnVisibility.actual_start_date) {
        columns.push({ name: 'actual_start_date', label: '实际启动', width: getColumnWidth('actual_start_date'), align: 'center', resize: true });
      }
      if (columnVisibility.actual_end_date) {
        columns.push({ name: 'actual_end_date', label: '实际完成', width: getColumnWidth('actual_end_date'), align: 'center', resize: true });
      }
      if (columnVisibility.actual_progress) {
        columns.push({ name: 'actual_progress', label: '项目进度', width: getColumnWidth('actual_progress'), align: 'center', resize: true });
      }
      if (columnVisibility.planned_duration) {
        columns.push({ name: 'planned_duration', label: '计划工期', width: getColumnWidth('planned_duration'), align: 'center', resize: true });
      }
      if (columnVisibility.actual_cost) {
        columns.push({ name: 'actual_cost', label: '实际投入', width: getColumnWidth('actual_cost'), align: 'center', resize: true });
      }
      if (columnVisibility.input) {
        columns.push({ name: 'input', label: '输入', width: getColumnWidth('input'), align: 'center', resize: true });
      }
      if (columnVisibility.output) {
        columns.push({ name: 'output', label: '输出', width: getColumnWidth('output'), align: 'center', resize: true });
      }
      if (columnVisibility.importance) {
        columns.push({
          name: 'importance',
          label: '重要性',
          width: getColumnWidth('importance'),
          align: 'center',
          resize: true,
          template: (task: any) => {
            const importance = task.importance || 'normal';
            const colors: Record<string, string> = { urgent: '#ff4d4f', normal: '#1890ff', not_urgent: '#52c41a' };
            const labels: Record<string, string> = { urgent: '紧急', normal: '普通', not_urgent: '不紧急' };
            return `<span style="color: ${colors[importance]};">${labels[importance]}</span>`;
          }
        });
      }
      if (columnVisibility.urgency) {
        columns.push({
          name: 'urgency',
          label: '紧急性',
          width: getColumnWidth('urgency'),
          align: 'center',
          resize: true,
          template: (task: any) => {
            const urgency = task.urgency || 'normal';
            const colors: Record<string, string> = { important: '#faad14', normal: '#1890ff', not_important: '#8c8c8c' };
            const labels: Record<string, string> = { important: '重要', normal: '普通', not_important: '不重要' };
            return `<span style="color: ${colors[urgency]};">${labels[urgency]}</span>`;
          }
        });
      }
      if (columnVisibility.remarks) {
        columns.push({ name: 'remarks', label: '备注', width: getColumnWidth('remarks'), align: 'center', resize: true });
      }
      if (columnVisibility.assignee) {
        columns.push({
          name: 'assignee',
          label: '负责人',
          width: getColumnWidth('assignee') || 120,
          align: 'center',
          resize: true,
          template: (task: any) => {
            if (!task.assignee) return '<span style="color: #999;">未分配</span>';
            const memberId = String(task.assignee);
            const member = membersRef.current.find(m => String(m.id) === memberId);
            return member ? `<span style="color: #1890ff;">${member.name}</span>` : `<span style="color: #999;">${task.assignee}</span>`;
          }
        });
      }
      // Add predecessor column with arrow indicator
      if (columnVisibility.predecessor_ids) {
        columns.push({
          name: 'predecessor_ids',
          label: '前置任务',
          width: getColumnWidth('predecessor_ids') || 100,
          align: 'center',
          resize: true,
          template: (task: any) => {
            if (!task.predecessor_ids) return '<span style="color: #999;">-</span>';
            // Display predecessor IDs with arrow icon
            const ids = String(task.predecessor_ids).split(',').map(id => `#${id}`).join(', ');
            return `<span style="color: #1890ff;">➜ ${ids}</span>`;
          }
        });
      }

      window.gantt.config.columns = columns;

      // Enable column resize functionality
      // Note: resize must be set before freeze_columns
      window.gantt.config.resize = true;
      window.gantt.config.resize_last_col = true;
      window.gantt.config.resize_number = 10; // Minimum resize step in pixels

      // Enable column freezing (freeze first column by default)
      // Note: freeze_columns must be set after resize config
      window.gantt.config.freeze_columns = false;
      window.gantt.config.freeze_columns_count = 0;

      // Enable drag-and-drop for task reordering and dependencies
      window.gantt.config.drag_move = true; // Allow moving tasks
      window.gantt.config.drag_links = true; // Allow creating task dependencies
      window.gantt.config.drag_in_progress = true; // Allow dragging progress bar
      window.gantt.config.allow_dbl_click = true; // Allow double-click to edit
      window.gantt.config.touch_drag = true; // Enable touch drag support
      window.gantt.config.links = {
        '0': 'finish_to_start',
        '1': 'start_to_start',
        '2': 'finish_to_finish',
        '3': 'start_to_finish'
      };

      // Enable dependency arrows display in Gantt chart
      window.gantt.config.show_links = true;
      window.gantt.config.links_svg_path = {
        'finish_to_start': 'M 0 0 L -15 -5 L -15 5 Z M 0 0 L {from.x} {from.y} L {to.x} {to.y}',
        'start_to_start': 'M 0 0 L -15 -5 L -15 5 Z M 0 0 L {from.x} {from.y} L {to.x} {to.y}',
        'finish_to_finish': 'M 0 0 L -15 -5 L -15 5 Z M 0 0 L {from.x} {from.y} L {to.x} {to.y}',
        'start_to_finish': 'M 0 0 L -15 -5 L -15 5 Z M 0 0 L {from.x} {from.y} L {to.x} {to.y}'
      };

      // Extended lightbox configuration with all new fields
      window.gantt.config.lightbox = {
        sections: [
          {
            name: 'description',
            height: 50,
            map_to: 'text',
            type: 'textarea',
            focus: true,
            label: '任务名称'
          },
          {
            name: 'assignee',
            height: 50,
            map_to: 'assignee',
            type: 'select',
            options: membersRef.current.length > 0
              ? membersRef.current.map(m => ({ key: String(m.id), label: m.name }))
              : [{ key: '', label: '未分配' }],
            label: '负责人'
          },
          {
            name: 'time',
            height: 80,
            map_to: 'time',
            type: 'duration',
            label: '时间'
          },
          {
            name: 'planned_dates',
            height: 80,
            map_to: 'planned_dates',
            type: 'date',
            label: '计划时间',
            range: true
          },
          {
            name: 'actual_dates',
            height: 80,
            map_to: 'actual_dates',
            type: 'date',
            label: '实际时间',
            range: true
          },
          {
            name: 'actual_progress',
            height: 50,
            map_to: 'actual_progress',
            type: 'select',
            options: [
              { key: '未启动', label: '未启动' },
              { key: '进行中', label: '进行中' },
              { key: '已完成', label: '已完成' },
              { key: '暂停', label: '暂停' },
              { key: '取消', label: '取消' }
            ],
            label: '项目进度'
          },
          {
            name: 'planned_duration',
            height: 50,
            map_to: 'planned_duration',
            type: 'text',
            label: '计划工期'
          },
          {
            name: 'actual_cost',
            height: 50,
            map_to: 'actual_cost',
            type: 'text',
            label: '实际投入'
          },
          {
            name: 'input',
            height: 50,
            map_to: 'input',
            type: 'text',
            label: '输入'
          },
          {
            name: 'output',
            height: 50,
            map_to: 'output',
            type: 'text',
            label: '输出'
          },
          {
            name: 'importance',
            height: 50,
            map_to: 'importance',
            type: 'select',
            options: [
              { key: 'urgent', label: '紧急' },
              { key: 'normal', label: '普通' },
              { key: 'not_urgent', label: '不紧急' }
            ],
            label: '重要性'
          },
          {
            name: 'urgency',
            height: 50,
            map_to: 'urgency',
            type: 'select',
            options: [
              { key: 'important', label: '重要' },
              { key: 'normal', label: '普通' },
              { key: 'not_important', label: '不重要' }
            ],
            label: '紧急性'
          },
          {
            name: 'remarks',
            height: 50,
            map_to: 'remarks',
            type: 'textarea',
            label: '备注'
          }
        ]
      };

      // Initialize
      window.gantt.init(ganttContainer.current);

      // Log resize configuration for debugging
      console.log('[GanttChart] Resize config:', {
        resize: window.gantt.config.resize,
        resize_last_col: window.gantt.config.resize_last_col,
        resize_number: window.gantt.config.resize_number,
        freeze_columns: window.gantt.config.freeze_columns,
        freeze_columns_count: window.gantt.config.freeze_columns_count,
        columns: window.gantt.config.columns
      });

      // Clear event handlers array first
      ganttEventHandlers.current = [];

      // Attach resize event handlers for debugging
      const beforeColumnResizeHandler = window.gantt.attachEvent('onBeforeColumnResize', (id: number, width: number) => {
        console.log('[GanttChart] onBeforeColumnResize triggered:', { id, width });
        return true; // Allow resize
      });
      ganttEventHandlers.current.push(beforeColumnResizeHandler);

      const afterColumnResizeHandler = window.gantt.attachEvent('onAfterColumnResize', (id: number, width: number) => {
        console.log('[GanttChart] onAfterColumnResize triggered:', { id, width });
        // Persist column width to localStorage
        const columnId = window.gantt.config.columns[id]?.name;
        if (columnId) {
          localStorage.setItem(`gantt_column_width_${columnId}`, String(width));
          console.log('[GanttChart] Column width persisted:', columnId, width);
        }
        return true;
      });
      ganttEventHandlers.current.push(afterColumnResizeHandler);

      // Custom column resize handler - attach mouse events to grid header
      // This is a fallback for when DHTMLX's built-in resize doesn't work
      const initCustomColumnResize = () => {
        const gridScale = document.querySelector('.gantt_grid_scale');
        if (!gridScale) {
          console.log('[GanttChart] Grid scale not found, skipping custom resize handler');
          return;
        }

        let isResizing = false;
        let currentColumnIdx = -1;
        let startX = 0;
        let startWidth = 0;

        // Mouse down on grid header - detect click on column separator
        gridScale.addEventListener('mousedown', ((e: MouseEvent) => {
          const target = e.target as HTMLElement;
          const rect = gridScale.getBoundingClientRect();
          const x = e.clientX - rect.left; // Position relative to grid header

          console.log('[GanttChart] Grid header mousedown:', {
            target: target.className,
            clientX: e.clientX,
            x,
            gridWidth: rect.width
          });

          // Get all column headers - Use correct DHTMLX class name
          const columnHeaders = gridScale.querySelectorAll('.gantt_grid_head_cell');
          const columns = window.gantt.config.columns;

          // Debug: log all column header positions
          console.log('[GanttChart] Column headers found:', columnHeaders.length);
          console.log('[GanttChart] Column headers:', Array.from(columnHeaders).map((h, i) => {
            const r = h.getBoundingClientRect();
            return { index: i, name: columns[i]?.name, left: r.left, right: r.right, width: r.width };
          }));

          // Find which column separator was clicked
          for (let i = 0; i < columnHeaders.length; i++) {
            const header = columnHeaders[i] as HTMLElement;
            const headerRect = header.getBoundingClientRect();
            const headerRight = headerRect.right;
            const distanceFromRight = headerRight - e.clientX;

            console.log('[GanttChart] Checking column', i, ':', {
              name: columns[i]?.name,
              distanceFromRight,
              headerRight,
              clientX: e.clientX
            });

            // Check if clicked within 15px of right edge (resize handle area) - increased tolerance
            if (distanceFromRight >= -5 && distanceFromRight <= 15) {
              console.log('[GanttChart] Resize handle clicked:', {
                columnIndex: i,
                distanceFromRight,
                headerWidth: headerRect.width
              });

              isResizing = true;
              currentColumnIdx = i;
              startX = e.clientX;
              startWidth = headerRect.width;

              // Prevent default selection
              e.preventDefault();
              e.stopPropagation();
              break;
            }
          }

          if (isResizing) {
            document.body.style.cursor = 'col-resize';
            document.body.style.userSelect = 'none';
          }
        }) as EventListener);

        // Mouse move - handle dragging
        document.addEventListener('mousemove', (e: MouseEvent) => {
          if (!isResizing || currentColumnIdx < 0) return;

          const diff = e.clientX - startX;
          const newWidth = Math.max(50, startWidth + diff); // Min 50px width

          // Update column header width - Use correct DHTMLX class name
          const columnHeaders = gridScale.querySelectorAll('.gantt_grid_head_cell');
          if (currentColumnIdx < columnHeaders.length) {
            const header = columnHeaders[currentColumnIdx] as HTMLElement;
            header.style.width = `${newWidth}px`;
          }

          // Update DHTMLX column config
          if (window.gantt.config.columns[currentColumnIdx]) {
            window.gantt.config.columns[currentColumnIdx].width = newWidth;
          }

          e.preventDefault();
        });

        // Mouse up - end resize
        document.addEventListener('mouseup', (() => {
          if (!isResizing) return;

          console.log('[GanttChart] Resize ended:', {
            columnIndex: currentColumnIdx
          });

          // Get final width - Use correct DHTMLX class name
          const columnHeaders = gridScale.querySelectorAll('.gantt_grid_head_cell');
          if (currentColumnIdx < columnHeaders.length) {
            const header = columnHeaders[currentColumnIdx] as HTMLElement;
            const finalWidth = header.getBoundingClientRect().width;

            // Update DHTMLX column width
            if (window.gantt.config.columns[currentColumnIdx]) {
              window.gantt.config.columns[currentColumnIdx].width = finalWidth;
            }

            // Persist width to localStorage
            const columnId = window.gantt.config.columns[currentColumnIdx]?.name;
            if (columnId) {
              localStorage.setItem(`gantt_column_width_${columnId}`, String(finalWidth));
              console.log('[GanttChart] Column width saved:', columnId, finalWidth);
            }

            // Force DHTMLX to recalculate layout
            window.gantt.render();
          }

          isResizing = false;
          currentColumnIdx = -1;
          document.body.style.cursor = '';
          document.body.style.userSelect = '';
        }) as EventListener);

        console.log('[GanttChart] Custom column resize handler initialized');
      };

      // Initialize custom resize handler after a short delay to ensure DOM is ready
      setTimeout(initCustomColumnResize, 500);

      // Attach event handler for context menu
      window.gantt.config.on_context_menu = (id: number) => {
        console.log('Context menu opened for task:', id);
        // Store the task ID for menu actions
        window.gantt.contextMenuTaskId = id;
        return true;
      };

      // Handle context menu item clicks
      const contextMenuHandler = window.gantt.attachEvent('onContextMenu', (id: number, action: string) => {
        console.log('Context menu action:', action, 'for task:', id);

        switch (action) {
          case 'edit':
            openEditModal(id);
            break;
          case 'delete':
            deleteTask(id);
            break;
          case 'add_subtask':
            addSubtask(id);
            break;
        }
        return true;
      });
      ganttEventHandlers.current.push(contextMenuHandler);

      // Double-click to edit - return false to prevent default lightbox
      const dblClickHandler = window.gantt.attachEvent('onTaskDblClick', (id: number) => {
        console.log('Task double-clicked:', id);
        openEditModal(id);
        return false; // Return false to prevent default lightbox from opening
      });
      ganttEventHandlers.current.push(dblClickHandler);

      // Disable default lightbox - we use our own React modal for editing
      // Return false to prevent DHTMLX lightbox from opening
      const lightboxHandler = window.gantt.attachEvent('onLightbox', (_id: number) => {
        return false; // Prevent default lightbox
      });
      ganttEventHandlers.current.push(lightboxHandler);

      const afterUpdateHandler = window.gantt.attachEvent('onAfterTaskUpdate', (id: number, task: any) => {
        console.log('Task updated:', id, task);
        // Update task in database
        updateTaskInDatabase(id, task);

        // Dispatch custom event to notify other components (e.g., ResourceCalendar)
        window.dispatchEvent(new CustomEvent('member-tasks-changed'));

        return true;
      });
      ganttEventHandlers.current.push(afterUpdateHandler);

      // Handle task drag end - update task order and dates
      const afterDragHandler = window.gantt.attachEvent('onAfterTaskDrag', (id: number, task: any, mode: string) => {
        console.log('Task dragged:', id, 'mode:', mode);
        // Update task in database (dates may have changed)
        updateTaskInDatabase(id, task);
        window.dispatchEvent(new CustomEvent('member-tasks-changed'));
        return true;
      });
      ganttEventHandlers.current.push(afterDragHandler);

      // Handle link creation (dependency)
      const afterLinkAddHandler = window.gantt.attachEvent('onAfterLinkAdd', (link: any) => {
        console.log('Link added:', link);
        // Links are automatically saved by DHTMLX
        return true;
      });
      ganttEventHandlers.current.push(afterLinkAddHandler);

      // Handle link deletion
      const afterLinkDeleteHandler = window.gantt.attachEvent('onAfterLinkDelete', (link: any) => {
        console.log('Link deleted:', link);
        return true;
      });
      ganttEventHandlers.current.push(afterLinkDeleteHandler);

      console.log('initGantt: Gantt chart initialized successfully, handlers count:', ganttEventHandlers.current.length);
    } catch (error) {
      console.error('initGantt: Failed to initialize Gantt:', error);
    }
  };

  // Cleanup Gantt event handlers on unmount
  useEffect(() => {
    return () => {
      if (window.gantt && ganttEventHandlers.current.length > 0) {
        console.log('Cleaning up Gantt event handlers:', ganttEventHandlers.current.length);
        ganttEventHandlers.current.forEach(handlerId => {
          window.gantt.detachEvent(handlerId);
        });
        ganttEventHandlers.current = [];
      }
    };
  }, []);

  const loadProjects = async () => {
    try {
      console.log('Loading projects for Gantt...');
      if (!window.electronAPI) {
        console.error('window.electronAPI not available');
        return;
      }
      const data = await window.electronAPI.getProjects();
      console.log('Projects loaded for Gantt:', data);
      setProjects(data);
      if (data.length > 0) {
        console.log('Setting initial project to:', data[0].id);
        setSelectedProjectId(data[0].id);
      }
    } catch (error) {
      console.error('Failed to load projects:', error);
    }
  };

  const loadTasksFromDatabase = async () => {
    const logPrefix = '[loadTasksFromDatabase]';
    console.log(`${logPrefix} called:`, {
      selectedProjectId,
      ganttInitialized,
      hasWindowGantt: !!window.gantt,
      hasContainer: !!ganttContainer.current,
    });

    if (!selectedProjectId) {
      console.log(`${logPrefix} skipped - no project selected`);
      return;
    }
    if (!ganttInitialized) {
      console.log(`${logPrefix} skipped - gantt not initialized`);
      return;
    }
    if (!ganttContainer.current) {
      console.log(`${logPrefix} skipped - no container ref`);
      return;
    }
    if (!window.gantt) {
      console.log(`${logPrefix} skipped - window.gantt not available`);
      return;
    }

    console.log(`${logPrefix} conditions met, proceeding...`);

    try {
      console.log(`${logPrefix} Loading tasks for project ${selectedProjectId}...`);

      // Check electronAPI availability
      if (!window.electronAPI) {
        console.error(`${logPrefix} window.electronAPI is not available!`);
        message.error('电子 API 不可用，请重启应用');
        return;
      }

      const tasks = await window.electronAPI.getTasks(selectedProjectId);
      console.log(`${logPrefix} Tasks loaded: ${tasks.length} tasks`);

      if (tasks.length === 0) {
        console.log(`${logPrefix} No tasks found for project ${selectedProjectId}`);
        message.info('该项目暂无任务，点击"AI 拆解任务"或"添加任务"来创建');
        return;
      }

      // Log first task for debugging
      console.log(`${logPrefix} First task:`, tasks[0]);

      // Convert database tasks to Gantt format
      const ganttData = convertTasksToGanttFormat(tasks);

      // Clear existing data before parsing new data
      console.log(`${logPrefix} Clearing existing Gantt data...`);
      window.gantt.clearAll();

      console.log(`${logPrefix} Parsing Gantt data...`);
      window.gantt.parse(ganttData);

      console.log(`${logPrefix} Gantt chart updated successfully`);

      // Verify data was loaded (use correct DHTMLX API)
      const allTasks = window.gantt.tasks;
      const taskCount = Object.keys(allTasks || {}).length;
      console.log(`${logPrefix} Verification - Gantt now has ${taskCount} tasks`);

    } catch (error: any) {
      console.error(`${logPrefix} Failed to load tasks:`, error);
      message.error('加载任务失败：' + (error?.message || '未知错误'));
    }
  };

  const convertTasksToGanttFormat = (tasks: Task[]) => {
    console.log('convertTasksToGanttFormat: Converting', tasks.length, 'tasks');

    // Convert to DHTMLX Gantt format
    // DHTMLX expects parent to be "" (empty string) for root tasks, not null
    const data = tasks.map((task, index) => {
      const ganttTask = {
        id: task.id,
        text: task.name,
        start_date: task.start_date ? new Date(task.start_date) : new Date(),
        duration: task.duration || 1,
        parent: task.parent_id ? String(task.parent_id) : "",
        progress: task.progress || 0,
        // Store member ID (key) for the lightbox, but display needs custom rendering
        assignee: task.assignee || '',
        open: true,
        // New fields (2026-03-17)
        planned_start_date: task.planned_start_date ? new Date(task.planned_start_date) : null,
        planned_end_date: task.planned_end_date ? new Date(task.planned_end_date) : null,
        actual_start_date: task.actual_start_date ? new Date(task.actual_start_date) : null,
        actual_end_date: task.actual_end_date ? new Date(task.actual_end_date) : null,
        actual_progress: task.actual_progress || '',
        planned_duration: task.planned_duration || '',
        actual_cost: task.actual_cost || '',
        input: task.input || '',
        output: task.output || '',
        importance: task.importance || 'normal',
        urgency: task.urgency || 'normal',
        remarks: task.remarks || '',
        // Predecessor tasks (for dependency arrows)
        predecessor_ids: task.predecessor_ids || '',
      };
      console.log(`  Task ${index + 1}: id=${task.id}, parent=${ganttTask.parent}, assignee=${ganttTask.assignee}`);
      return ganttTask;
    });

    console.log('convertTasksToGanttFormat: Converted data structure:', { data: data.length });
    return { data };
  };

  // Update task in database when edited in Gantt
  const updateTaskInDatabase = async (id: number, task: any) => {
    try {
      // DHTMLX returns the key from the lightbox select options
      // If it returns a string number, use it directly; if it returns empty string, use null
      let assigneeId: string | null = null;

      if (task.assignee) {
        // If assignee is a number-like string (from lightbox key), use it
        // If it's a name, find the corresponding member ID
        const memberId = membersRef.current.find(m => String(m.id) === String(task.assignee));
        if (memberId) {
          assigneeId = String(task.assignee);
        } else {
          // Try to find by name
          const memberByName = membersRef.current.find(m => m.name === task.assignee);
          assigneeId = memberByName ? String(memberByName.id) : null;
        }
      }

      const updates: any = {
        name: task.text,
        start_date: window.gantt.templates.task_date(task.start_date),
        duration: task.duration,
        progress: task.progress,
        assignee: assigneeId
      };

      // Add new fields if they exist in the task object
      if (task.planned_start_date !== undefined) {
        updates.planned_start_date = task.planned_start_date ? window.gantt.templates.task_date(task.planned_start_date) : null;
      }
      if (task.planned_end_date !== undefined) {
        updates.planned_end_date = task.planned_end_date ? window.gantt.templates.task_date(task.planned_end_date) : null;
      }
      if (task.actual_start_date !== undefined) {
        updates.actual_start_date = task.actual_start_date ? window.gantt.templates.task_date(task.actual_start_date) : null;
      }
      if (task.actual_end_date !== undefined) {
        updates.actual_end_date = task.actual_end_date ? window.gantt.templates.task_date(task.actual_end_date) : null;
      }
      if (task.actual_progress !== undefined) {
        updates.actual_progress = task.actual_progress;
      }
      if (task.planned_duration !== undefined) {
        updates.planned_duration = task.planned_duration;
      }
      if (task.actual_cost !== undefined) {
        updates.actual_cost = task.actual_cost;
      }
      if (task.input !== undefined) {
        updates.input = task.input;
      }
      if (task.output !== undefined) {
        updates.output = task.output;
      }
      if (task.importance !== undefined) {
        updates.importance = task.importance;
      }
      if (task.urgency !== undefined) {
        updates.urgency = task.urgency;
      }
      if (task.remarks !== undefined) {
        updates.remarks = task.remarks;
      }

      console.log('Updating task in database:', id, updates);
      await window.electronAPI.updateTask(id, updates);
      message.success('任务已更新');
    } catch (error: any) {
      console.error('Failed to update task:', error);
    }
  };

  // Open edit modal for a task
  const openEditModal = async (taskId: number) => {
    console.log('[openEditModal] Called with taskId:', taskId, 'selectedProjectId:', selectedProjectId);

    try {
      // Check if project is selected
      if (!selectedProjectId) {
        message.error('请先选择项目');
        return;
      }

      // First, try to get task from Gantt's internal data
      let task: any = null;
      if (window.gantt && window.gantt.getTask(taskId)) {
        task = window.gantt.getTask(taskId);
        console.log('[openEditModal] Task found in Gantt internal data:', JSON.stringify(task, null, 2));
      }

      // If not found in Gantt, fetch from database
      if (!task) {
        console.log('[openEditModal] Task not found in Gantt, fetching from database...');
        const tasks = await window.electronAPI.getTasks(selectedProjectId);
        task = tasks.find(t => t.id === taskId || String(t.id) === String(taskId));
        console.log('[openEditModal] Task found in database:', JSON.stringify(task, null, 2));
      }

      if (!task) {
        console.error('[openEditModal] Task not found:', taskId, 'Project:', selectedProjectId);
        message.error('任务不存在或已被删除');
        return;
      }

      // Set editing task ID and open modal first
      setEditingTaskId(taskId);
      setIsEditModalOpen(true);

      // Then set form values after modal is opened (with slight delay to ensure form is rendered)
      setTimeout(() => {
        // Get current form values to debug
        const formValues = editForm.getFieldsValue();
        console.log('[openEditModal] Current form values before setFieldsValue:', formValues);

        // Prepare field values with proper data types
        const fieldValues: any = {
          name: task.text || task.name || '',
          description: task.description || '',
          planned_start_date: task.planned_start_date ? dayjs(task.planned_start_date) : null,
          planned_end_date: task.planned_end_date ? dayjs(task.planned_end_date) : null,
          actual_start_date: task.actual_start_date ? dayjs(task.actual_start_date) : null,
          actual_end_date: task.actual_end_date ? dayjs(task.actual_end_date) : null,
          actual_progress: task.actual_progress || '未启动',
          planned_duration: task.planned_duration || '',
          actual_cost: task.actual_cost || '',
          input: task.input || '',
          output: task.output || '',
          importance: task.importance || 'normal',
          urgency: task.urgency || 'normal',
          remarks: task.remarks || '',
        };

        console.log('[openEditModal] Setting form values to:', JSON.stringify(fieldValues, null, 2));
        editForm.setFieldsValue(fieldValues);
        console.log('[openEditModal] Form values set, current form values:', editForm.getFieldsValue());
      }, 200);

    } catch (error: any) {
      console.error('[openEditModal] Failed to open edit modal:', error);
      message.error('打开编辑窗口失败：' + error.message);
    }
  };

  // Delete a task
  const deleteTask = async (taskId: number) => {
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除这个任务吗？其子任务也将被删除。',
      onOk: async () => {
        try {
          const result = await window.electronAPI.deleteTask(taskId);
          if (result) {
            message.success('任务已删除');
            window.dispatchEvent(new CustomEvent('member-tasks-changed'));
            await loadTasksFromDatabase();
          } else {
            message.error('删除失败');
          }
        } catch (error: any) {
          console.error('Failed to delete task:', error);
          message.error('删除任务失败');
        }
      }
    });
  };

  // Add a subtask to a parent task
  const addSubtask = (parentTaskId: number) => {
    form.resetFields();
    form.setFieldsValue({ parent_id: parentTaskId });
    setIsModalOpen(true);
  };

  // Handle save edit task
  const handleSaveEditTask = async () => {
    try {
      const values = await editForm.validateFields();

      if (!editingTaskId) {
        message.warning('任务 ID 不存在');
        return;
      }

      const updates = {
        name: values.name,
        description: values.description,
        planned_start_date: values.planned_start_date?.format('YYYY-MM-DD') || null,
        planned_end_date: values.planned_end_date?.format('YYYY-MM-DD') || null,
        actual_start_date: values.actual_start_date?.format('YYYY-MM-DD') || null,
        actual_end_date: values.actual_end_date?.format('YYYY-MM-DD') || null,
        actual_progress: values.actual_progress,
        planned_duration: values.planned_duration,
        actual_cost: values.actual_cost,
        input: values.input,
        output: values.output,
        importance: values.importance,
        urgency: values.urgency,
        remarks: values.remarks,
      };

      await window.electronAPI.updateTask(editingTaskId, updates);
      message.success('任务已更新');
      setIsEditModalOpen(false);
      await loadTasksFromDatabase();
    } catch (error: any) {
      console.error('Failed to save edit:', error);
      message.error('保存失败');
    }
  };

  // Handle column settings
  const handleColumnSettings = () => {
    setIsColumnSettingsOpen(true);
  };

  const handleSaveColumnSettings = () => {
    // Re-initialize Gantt with new column visibility
    if (window.gantt && ganttInitialized) {
      window.gantt.clearAll();
      initGantt();
      loadTasksFromDatabase();
    }
    setIsColumnSettingsOpen(false);
  };

  const handleAddTask = () => {
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleSaveTask = async () => {
    try {
      const values = await form.validateFields();

      if (!selectedProjectId) {
        message.warning('请先选择项目');
        return;
      }

      const taskData: TaskData = {
        project_id: selectedProjectId,
        parent_id: values.parent_id || null,
        name: values.name,
        description: values.name,
        start_date: values.start_date?.format('YYYY-MM-DD') || dayjs().format('YYYY-MM-DD'),
        end_date: values.start_date?.format('YYYY-MM-DD') || dayjs().format('YYYY-MM-DD'),
        duration: values.duration || 1,
        progress: 0,
        predecessor_ids: undefined,
        assignee: undefined,
        is_milestone: false,
      };

      await window.electronAPI.createTask(taskData);
      message.success('任务添加成功');
      setIsModalOpen(false);

      // Dispatch custom event to notify other components (e.g., ResourceCalendar)
      window.dispatchEvent(new CustomEvent('member-tasks-changed'));

      // Reload tasks from database
      await loadTasksFromDatabase();
    } catch (error: any) {
      console.error('Failed to add task:', error);
      message.error('添加任务失败：' + error.message);
    }
  };

  const handleDecomposeTask = () => {
    decomposeForm.resetFields();
    setIsDecomposeModalOpen(true);
  };

  const handleExportExcel = async () => {
    if (!selectedProjectId) {
      message.warning('请先选择项目');
      return;
    }
    try {
      // Get all tasks from current project
      const tasks = await window.electronAPI.getTasks(selectedProjectId);
      if (!tasks || tasks.length === 0) {
        message.warning('当前项目没有任务可导出');
        return;
      }

      // Format data for Excel export
      const exportData = tasks.map((task: any) => ({
        '任务 ID': task.id,
        '任务名称': task.name,
        '计划开始日期': task.planned_start_date || task.start_date || '',
        '计划结束日期': task.planned_end_date || task.end_date || '',
        '实际开始日期': task.actual_start_date || '',
        '实际结束日期': task.actual_end_date || '',
        '工期 (天)': task.duration || '',
        '进度 (%)': task.progress || 0,
        '实际进度': task.actual_progress || '',
        '负责人': members.find(m => String(m.id) === String(task.assignee))?.name || task.assignee || '',
        '重要性': task.importance === 'urgent' ? '紧急' : task.importance === 'not_urgent' ? '不紧急' : '普通',
        '紧急性': task.urgency === 'important' ? '重要' : task.urgency === 'not_important' ? '不重要' : '普通',
        '前置任务': task.predecessor_ids || '',
        '输入': task.input || '',
        '输出': task.output || '',
        '实际投入': task.actual_cost || '',
        '备注': task.remarks || '',
        '是否里程碑': task.is_milestone ? '是' : '否',
      }));

      // Send to Electron main process for file save
      const result = await window.electronAPI.exportToExcel(exportData, `项目任务_${dayjs().format('YYYYMMDD_HHmmss')}`);

      if (result.success) {
        message.success(`文件已导出到：${result.path}`);
      } else {
        message.error(`导出失败：${result.error || '未知错误'}`);
      }
    } catch (error: any) {
      console.error('Failed to export Excel:', error);
      message.error('导出失败：' + (error.message || '未知错误'));
    }
  };

  const handleImportExcel = async () => {
    try {
      // Open file dialog via Electron IPC
      const result = await window.electronAPI.importFromExcel();

      if (result.canceled) {
        return;
      }

      if (!result.data || result.data.length === 0) {
        message.warning('导入的文件为空');
        return;
      }

      // Validate and convert data
      const tasksToCreate = result.data.map((row: any) => ({
        name: row['任务名称'] || row['任务名'] || '',
        start_date: row['计划开始日期'] || row['开始日期'] || '',
        end_date: row['计划结束日期'] || row['结束日期'] || '',
        duration: parseInt(row['工期 (天)']) || 1,
        progress: parseInt(row['进度 (%)']) || 0,
        predecessor_ids: row['前置任务'] ? String(row['前置任务']) : undefined,
        assignee: row['负责人'] || undefined,
        is_milestone: row['是否里程碑'] === '是',
        planned_start_date: row['计划开始日期'] || null,
        planned_end_date: row['计划结束日期'] || null,
        actual_start_date: row['实际开始日期'] || null,
        actual_end_date: row['实际结束日期'] || null,
        actual_progress: row['实际进度'] || null,
        actual_cost: row['实际投入'] || null,
        input: row['输入'] || null,
        output: row['输出'] || null,
        importance: (row['重要性'] === '紧急' ? 'urgent' : row['重要性'] === '不紧急' ? 'not_urgent' : 'normal') as 'normal' | 'urgent' | 'not_urgent',
        urgency: (row['紧急性'] === '重要' ? 'important' : row['紧急性'] === '不重要' ? 'not_important' : 'normal') as 'normal' | 'important' | 'not_important',
        remarks: row['备注'] || null,
      })).filter((task: any) => task.name);

      if (tasksToCreate.length === 0) {
        message.warning('没有找到有效的任务数据');
        return;
      }

      // Create tasks
      let createdCount = 0;
      for (const taskData of tasksToCreate) {
        try {
          await window.electronAPI.createTask({
            ...taskData,
            project_id: selectedProjectId!,
          });
          createdCount++;
        } catch (err: any) {
          console.error('Failed to create task:', err);
        }
      }

      message.success(`成功导入 ${createdCount} 条任务`);
      await loadTasksFromDatabase();
    } catch (error: any) {
      console.error('Failed to import Excel:', error);
      message.error('导入失败：' + (error.message || '未知错误'));
    }
  };

  const handleAIDecompose = async () => {
    const logPrefix = '[handleAIDecompose]';
    console.log(`${logPrefix} called`);

    try {
      const values = await decomposeForm.validateFields();
      console.log(`${logPrefix} Form validated:`, values);

      if (!selectedProjectId) {
        console.warn(`${logPrefix} No project selected`);
        message.warning('请先选择项目');
        return;
      }

      console.log(`${logPrefix} Starting AI decomposition for project ${selectedProjectId}`);
      message.loading('AI 正在拆解任务，请稍候...', 0);

      // Check electronAPI
      if (!window.electronAPI) {
        console.error(`${logPrefix} window.electronAPI not available!`);
        message.error('电子 API 不可用');
        return;
      }

      // Call AI service to decompose task with timeout
      console.log(`${logPrefix} Calling window.electronAPI.decomposeTask...`);

      // Wrap the IPC call in a try-catch to capture any errors
      let subtasks: any[] = [];
      try {
        const decomposePromise = window.electronAPI.decomposeTask({
          projectName: values.project_name,
          taskDescription: values.task_description,
          startDate: values.start_date?.format('YYYY-MM-DD') || dayjs().format('YYYY-MM-DD'),
          endDate: values.end_date?.format('YYYY-MM-DD') || dayjs().add(30, 'day').format('YYYY-MM-DD'),
        });

        // Add 60 second timeout
        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error('AI 响应超时，请稍后重试')), 60000);
        });

        console.log(`${logPrefix} Waiting for AI response (timeout: 60s)...`);
        subtasks = await Promise.race([decomposePromise, timeoutPromise]);
      } catch (ipcError: any) {
        console.error(`${logPrefix} IPC call error:`, ipcError);
        console.error(`${logPrefix} IPC error stack:`, ipcError.stack);
        message.destroy();
        throw new Error(`AI 服务调用失败：${ipcError.message || '未知错误'}`);
      }

      message.destroy();
      console.log(`${logPrefix} AI response received:`, subtasks?.length, 'subtasks');
      console.log(`${logPrefix} AI response type:`, typeof subtasks, Array.isArray(subtasks) ? '(array)' : '(not array)');
      console.log(`${logPrefix} First subtask:`, subtasks?.[0]);

      if (!subtasks || subtasks.length === 0) {
        console.warn(`${logPrefix} AI returned no subtasks`);
        message.warning('AI 未返回子任务');
        return;
      }

      // Create parent task in database
      const parentTaskData: TaskData = {
        project_id: selectedProjectId,
        parent_id: null,
        name: values.task_description,
        description: values.task_description,
        start_date: values.start_date?.format('YYYY-MM-DD') || dayjs().format('YYYY-MM-DD'),
        end_date: values.end_date?.format('YYYY-MM-DD') || dayjs().add(30, 'day').format('YYYY-MM-DD'),
        duration: 10,
        progress: 0,
        predecessor_ids: undefined,
        assignee: undefined,
        is_milestone: false,
      };

      console.log(`${logPrefix} Creating parent task...`);
      const parentTask = await window.electronAPI.createTask(parentTaskData);
      console.log(`${logPrefix} Parent task response:`, parentTask);

      if (!parentTask || !parentTask.id) {
        console.error(`${logPrefix} Failed to create parent task, response:`, parentTask);
        throw new Error('创建父任务失败：返回数据格式不正确');
      }
      console.log(`${logPrefix} Parent task created with ID:`, parentTask.id);

      // Create subtasks in database
      const taskIdMap = new Map<number, number>();
      taskIdMap.set(null as any, parentTask.id);

      console.log(`${logPrefix} Creating ${subtasks.length} subtasks...`);

      // Filter out any null/invalid subtasks
      const validSubtasks = subtasks.filter((s: any) => s && typeof s === 'object' && s.name);
      console.log(`${logPrefix} Valid subtasks: ${validSubtasks.length} out of ${subtasks.length}`);

      // First pass: create all tasks and build ID mapping
      for (const subtask of validSubtasks) {
        console.log(`${logPrefix} Creating subtask:`, subtask);
        const taskData: TaskData = {
          project_id: selectedProjectId,
          parent_id: subtask.parent ? taskIdMap.get(subtask.parent) || parentTask.id : parentTask.id,
          name: subtask.name,
          description: subtask.name,
          start_date: dayjs().add(subtask.id || 0, 'day').format('YYYY-MM-DD'),
          end_date: dayjs().add((subtask.id || 0) + (subtask.duration || 1), 'day').format('YYYY-MM-DD'),
          duration: subtask.duration || 1,
          progress: 0,
          predecessor_ids: subtask.predecessor ? String(taskIdMap.get(subtask.predecessor)) : undefined,
          assignee: undefined,
          is_milestone: false,
        };

        try {
          const createdTask = await window.electronAPI.createTask(taskData);
          console.log(`${logPrefix} Created task:`, createdTask);
          if (createdTask && createdTask.id) {
            taskIdMap.set(subtask.id, createdTask.id);
          }
        } catch (taskError) {
          console.error(`${logPrefix} Failed to create subtask:`, subtask, taskError);
        }
      }

      console.log(`${logPrefix} All subtasks created`);
      message.success(`成功拆解 ${subtasks.length} 个子任务并已保存到数据库`);
      setIsDecomposeModalOpen(false);

      // Dispatch custom event to notify other components (e.g., ResourceCalendar)
      window.dispatchEvent(new CustomEvent('member-tasks-changed'));

      // Reload tasks from database
      console.log(`${logPrefix} Reloading tasks from database...`);
      await loadTasksFromDatabase();
    } catch (error: any) {
      message.destroy();
      console.error(`${logPrefix} AI decomposition failed:`, error);
      if (error.message?.includes('API') || error.message?.includes('超时')) {
        message.error('AI 拆解失败：' + error.message);
      } else {
        message.error('保存任务失败：' + error.message);
      }
    }
  };

  return (
    <div style={{ height: 'calc(100vh - 200px)', position: 'relative' }}>
      {loading && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 999,
          background: 'rgba(255, 255, 255, 0.8)'
        }}>
          <Spin tip="加载甘特图中..." />
        </div>
      )}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space>
          <h2 style={{ margin: 0 }}>甘特图</h2>
          <Select
            value={selectedProjectId}
            onChange={setSelectedProjectId}
            options={projects.map(p => ({ label: p.name, value: p.id }))}
            style={{ width: 250 }}
          />
          <Button
            icon={<ReloadOutlined />}
            onClick={loadTasksFromDatabase}
          >
            刷新
          </Button>
          <Button
            icon={<EditOutlined />}
            onClick={handleColumnSettings}
          >
            字段设置
          </Button>
        </Space>
        <Space>
          <Button
            icon={<RocketOutlined />}
            onClick={handleDecomposeTask}
          >
            AI 拆解任务
          </Button>
          <Button
            icon={<ExportOutlined />}
            onClick={handleExportExcel}
          >
            导出 Excel
          </Button>
          <Button
            icon={<ImportOutlined />}
            onClick={handleImportExcel}
          >
            导入 Excel
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleAddTask}
          >
            添加任务
          </Button>
        </Space>
      </div>

      <div ref={ganttContainer} style={{ width: '100%', height: '100%' }} className="gantt-chart-container" />

      {/* Add Task Modal */}
      <Modal
        title="添加任务"
        open={isModalOpen}
        onOk={handleSaveTask}
        onCancel={() => setIsModalOpen(false)}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="任务名称" rules={[{ required: true }]}>
            <Input placeholder="输入任务名称" />
          </Form.Item>
          <Form.Item name="start_date" label="开始日期">
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="duration" label="工期 (天)">
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>

      {/* AI Decompose Modal */}
      <Modal
        title="AI 任务拆解"
        open={isDecomposeModalOpen}
        onOk={handleAIDecompose}
        onCancel={() => setIsDecomposeModalOpen(false)}
        width={600}
      >
        <Form form={decomposeForm} layout="vertical">
          <Form.Item name="project_name" label="项目名称" rules={[{ required: true }]}>
            <Input placeholder="例如：XXX 管理系统交付项目" />
          </Form.Item>
          <Form.Item
            name="task_description"
            label="主要任务"
            rules={[{ required: true }]}
          >
            <Input.TextArea
              rows={4}
              placeholder="例如：实现用户登录模块，包括前端页面、后端 API、数据库设计"
            />
          </Form.Item>
          <Form.Item name="start_date" label="计划开始日期">
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="end_date" label="计划结束日期">
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
        </Form>

        <div style={{ marginTop: 16, padding: 12, background: '#f5f5f5', borderRadius: 4 }}>
          <strong>提示：</strong>
          <p style={{ margin: '8px 0 0', fontSize: 13, color: '#666' }}>
            AI 将根据任务描述自动拆解为 3-4 层 WBS 结构，包含子任务名称、预计工期和依赖关系。
          </p>
        </div>
      </Modal>

      {/* Edit Task Modal */}
      <Modal
        title="编辑任务"
        open={isEditModalOpen}
        onOk={handleSaveEditTask}
        onCancel={() => setIsEditModalOpen(false)}
        width={700}
        okText="保存"
        cancelText="取消"
      >
        <Form form={editForm} layout="vertical" style={{ maxHeight: '60vh', overflow: 'auto' }}>
          <Form.Item name="name" label="任务名称" rules={[{ required: true }]}>
            <Input placeholder="输入任务名称" />
          </Form.Item>
          <Form.Item name="description" label="任务描述">
            <Input.TextArea rows={3} placeholder="任务描述" />
          </Form.Item>

          <Divider orientation="left">计划信息</Divider>

          <Space.Compact block>
            <Form.Item name="planned_start_date" label="计划开始日期" style={{ flex: 1 }}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="planned_end_date" label="计划结束日期" style={{ flex: 1 }}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </Space.Compact>

          <Form.Item name="planned_duration" label="计划工期">
            <Input placeholder="例如：5 天" />
          </Form.Item>

          <Divider orientation="left">实际信息</Divider>

          <Space.Compact block>
            <Form.Item name="actual_start_date" label="实际启动日期" style={{ flex: 1 }}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="actual_end_date" label="实际完成日期" style={{ flex: 1 }}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </Space.Compact>

          <Form.Item name="actual_progress" label="项目进度">
            <Select>
              <Select.Option value="未启动">未启动</Select.Option>
              <Select.Option value="进行中">进行中</Select.Option>
              <Select.Option value="已完成">已完成</Select.Option>
              <Select.Option value="暂停">暂停</Select.Option>
              <Select.Option value="取消">取消</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item name="actual_cost" label="实际投入">
            <Input placeholder="例如：40 小时" />
          </Form.Item>

          <Divider orientation="left">输入输出</Divider>

          <Form.Item name="input" label="输入">
            <Input placeholder="输入材料" />
          </Form.Item>
          <Form.Item name="output" label="输出">
            <Input placeholder="输出交付物" />
          </Form.Item>

          <Divider orientation="left">优先级</Divider>

          <Space.Compact block>
            <Form.Item name="importance" label="重要性" style={{ flex: 1 }}>
              <Select>
                <Select.Option value="urgent">紧急</Select.Option>
                <Select.Option value="normal">普通</Select.Option>
                <Select.Option value="not_urgent">不紧急</Select.Option>
              </Select>
            </Form.Item>
            <Form.Item name="urgency" label="紧急性" style={{ flex: 1 }}>
              <Select>
                <Select.Option value="important">重要</Select.Option>
                <Select.Option value="normal">普通</Select.Option>
                <Select.Option value="not_important">不重要</Select.Option>
              </Select>
            </Form.Item>
          </Space.Compact>

          <Divider orientation="left">备注</Divider>

          <Form.Item name="remarks" label="备注">
            <Input.TextArea rows={3} placeholder="备注信息" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Column Settings Modal */}
      <Modal
        title="字段设置"
        open={isColumnSettingsOpen}
        onOk={handleSaveColumnSettings}
        onCancel={() => setIsColumnSettingsOpen(false)}
        width={400}
      >
        <Form layout="vertical">
          <Divider orientation="left">基础字段</Divider>
          <Form.Item label="开始日期">
            <Switch checked={columnVisibility.start_date} onChange={(checked) => setColumnVisibility({ ...columnVisibility, start_date: checked })} />
          </Form.Item>
          <Form.Item label="结束日期">
            <Switch checked={columnVisibility.end_date} onChange={(checked) => setColumnVisibility({ ...columnVisibility, end_date: checked })} />
          </Form.Item>
          <Form.Item label="工期">
            <Switch checked={columnVisibility.duration} onChange={(checked) => setColumnVisibility({ ...columnVisibility, duration: checked })} />
          </Form.Item>
          <Form.Item label="进度">
            <Switch checked={columnVisibility.progress} onChange={(checked) => setColumnVisibility({ ...columnVisibility, progress: checked })} />
          </Form.Item>
          <Form.Item label="负责人">
            <Switch checked={columnVisibility.assignee} onChange={(checked) => setColumnVisibility({ ...columnVisibility, assignee: checked })} />
          </Form.Item>

          <Divider orientation="left">计划字段</Divider>
          <Form.Item label="计划开始时间">
            <Switch checked={columnVisibility.planned_start_date} onChange={(checked) => setColumnVisibility({ ...columnVisibility, planned_start_date: checked })} />
          </Form.Item>
          <Form.Item label="计划结束时间">
            <Switch checked={columnVisibility.planned_end_date} onChange={(checked) => setColumnVisibility({ ...columnVisibility, planned_end_date: checked })} />
          </Form.Item>
          <Form.Item label="计划工期">
            <Switch checked={columnVisibility.planned_duration} onChange={(checked) => setColumnVisibility({ ...columnVisibility, planned_duration: checked })} />
          </Form.Item>

          <Divider orientation="left">实际字段</Divider>
          <Form.Item label="实际启动时间">
            <Switch checked={columnVisibility.actual_start_date} onChange={(checked) => setColumnVisibility({ ...columnVisibility, actual_start_date: checked })} />
          </Form.Item>
          <Form.Item label="实际完成时间">
            <Switch checked={columnVisibility.actual_end_date} onChange={(checked) => setColumnVisibility({ ...columnVisibility, actual_end_date: checked })} />
          </Form.Item>
          <Form.Item label="项目实际进度">
            <Switch checked={columnVisibility.actual_progress} onChange={(checked) => setColumnVisibility({ ...columnVisibility, actual_progress: checked })} />
          </Form.Item>
          <Form.Item label="实际投入">
            <Switch checked={columnVisibility.actual_cost} onChange={(checked) => setColumnVisibility({ ...columnVisibility, actual_cost: checked })} />
          </Form.Item>

          <Divider orientation="left">输入输出</Divider>
          <Form.Item label="输入">
            <Switch checked={columnVisibility.input} onChange={(checked) => setColumnVisibility({ ...columnVisibility, input: checked })} />
          </Form.Item>
          <Form.Item label="输出">
            <Switch checked={columnVisibility.output} onChange={(checked) => setColumnVisibility({ ...columnVisibility, output: checked })} />
          </Form.Item>

          <Divider orientation="left">优先级</Divider>
          <Form.Item label="重要性">
            <Switch checked={columnVisibility.importance} onChange={(checked) => setColumnVisibility({ ...columnVisibility, importance: checked })} />
          </Form.Item>
          <Form.Item label="紧急性">
            <Switch checked={columnVisibility.urgency} onChange={(checked) => setColumnVisibility({ ...columnVisibility, urgency: checked })} />
          </Form.Item>

          <Divider orientation="left">其他</Divider>
          <Form.Item label="备注">
            <Switch checked={columnVisibility.remarks} onChange={(checked) => setColumnVisibility({ ...columnVisibility, remarks: checked })} />
          </Form.Item>
          <Form.Item label="负责人">
            <Switch checked={columnVisibility.assignee} onChange={(checked) => setColumnVisibility({ ...columnVisibility, assignee: checked })} />
          </Form.Item>
          <Form.Item label="前置任务">
            <Switch checked={columnVisibility.predecessor_ids} onChange={(checked) => setColumnVisibility({ ...columnVisibility, predecessor_ids: checked })} />
          </Form.Item>

          <Divider orientation="left">显示设置</Divider>
          <Form.Item label="冻结列数量">
            <InputNumber
              min={0}
              max={5}
              value={columnSettings.freezeCount}
              onChange={(value) => setColumnSettings({ ...columnSettings, freezeCount: value || 0 })}
              disabled={!window.gantt}
            />
            <div style={{ fontSize: '12px', color: '#999', marginTop: '4px' }}>
              设置后需刷新页面生效（0=不冻结，1=冻结任务名称列）
            </div>
          </Form.Item>
          <Form.Item label="默认列宽度 (像素)">
            <InputNumber
              min={80}
              max={300}
              step={10}
              value={columnSettings.columnWidth}
              onChange={(value) => setColumnSettings({ ...columnSettings, columnWidth: value || 100 })}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
