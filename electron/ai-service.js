/**
 * AI Service for task decomposition
 * Supports DeepSeek, Qwen (通义千问), and 百炼 APIs
 */

const fs = require('fs');
const path = require('path');

// Global config cache (will be populated from database)
let globalAIConfig = null;

/**
 * Set AI config from database (called by main process)
 */
function setAIConfig(config) {
  globalAIConfig = config;
  console.log('[AIService] Config updated from database:', config?.provider || 'not set');
}

/**
 * Get current AI config
 */
function getAIConfig() {
  return globalAIConfig;
}

// Simple dotenv-like environment loader
function loadEnv() {
  try {
    const envPath = path.join(__dirname, '..', '.env');
    const envContent = fs.readFileSync(envPath, 'utf-8');
    const lines = envContent.split('\n');
    for (const line of lines) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (match) {
        const key = match[1];
        let value = match[2];
        // Remove quotes if present
        if ((value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1);
        }
        if (!process.env[key]) {
          process.env[key] = value;
        }
      }
    }
  } catch (error) {
    // .env file not found or error reading, continue with process.env
  }
}

loadEnv();

class AIService {
  constructor(config = null) {
    // Priority: passed config > database config > environment variables
    const effectiveConfig = config || globalAIConfig;

    if (effectiveConfig && effectiveConfig.provider) {
      // Use config from database
      this.provider = effectiveConfig.provider;
      this.apiKey = effectiveConfig.apiKey;
      this.baseUrl = effectiveConfig.baseUrl;
      this.model = effectiveConfig.model;
      console.log('[AIService] Using database config:', this.provider);
    } else {
      // Fallback to environment variables
      this.provider = process.env.AI_PROVIDER || 'qwen';
      this.apiKey = process.env.AI_API_KEY;

      // Set base URL based on provider
      if (this.provider === 'deepseek') {
        this.baseUrl = 'https://api.deepseek.com';
        this.model = 'deepseek-chat';
      } else if (this.provider === 'qwen' || this.provider === 'bailian') {
        // 百炼 API 使用 dashscope 兼容接口
        this.baseUrl = 'https://dashscope.aliyuncs.com';
        this.model = 'qwen-plus';
      }
      console.log('[AIService] Using environment config:', this.provider);
    }
  }

  /**
   * Decompose a task into subtasks using AI
   * @param {Object} taskData - Task information
   * @returns {Promise<Array>} - Array of subtasks
   */
  async decomposeTask(taskData) {
    console.log('AIService.decomposeTask called with:', taskData);
    console.log('Provider:', this.provider, 'API Key configured:', !!this.apiKey);

    const prompt = this.buildDecompositionPrompt(taskData);
    console.log('Prompt built, length:', prompt.length);

    try {
      console.log('Calling LLM...');
      const response = await this.callLLM(prompt);
      console.log('LLM response received, length:', response?.length);
      const result = this.parseResponse(response);
      console.log('Parsed result:', result?.length, 'tasks');
      return result;
    } catch (error) {
      console.error('AI decomposition failed:', error);
      throw error;
    }
  }

  /**
   * Build the prompt for task decomposition
   */
  buildDecompositionPrompt(taskData) {
    return `请将以下项目任务拆解为详细的工作分解结构 (WBS)：

项目名称：${taskData.projectName}
主要任务：${taskData.taskDescription}
计划开始日期：${taskData.startDate}
计划结束日期：${taskData.endDate}

要求：
1. 拆解为 3-4 层 WBS 结构
2. 每个子任务包含：任务名称、预计工期 (天)、前置任务
3. 输出 JSON 格式，包含任务层级关系

示例输出格式：
{
  "tasks": [
    {"id": 1, "name": "需求分析", "duration": 3, "parent": null, "predecessor": null},
    {"id": 2, "name": "数据库设计", "duration": 2, "parent": 1, "predecessor": 1},
    {"id": 3, "name": "API 设计", "duration": 2, "parent": 1, "predecessor": 1}
  ]
}

注意：
- 工期以天为单位
- parent 为父任务 ID，顶层任务为 null
- predecessor 为前置任务 ID，无依赖为 null
- 只返回 JSON，不要其他说明`;
  }

  /**
   * Call LLM API
   */
  async callLLM(prompt) {
    if (this.provider === 'deepseek') {
      return this.callDeepSeek(prompt);
    } else if (this.provider === 'qwen' || this.provider === 'bailian') {
      return this.callBailian(prompt);
    } else {
      throw new Error(`Unknown AI provider: ${this.provider}`);
    }
  }

  /**
   * Call DeepSeek API
   */
  async callDeepSeek(prompt) {
    console.log('Calling DeepSeek API...');
    console.log('URL:', `${this.baseUrl}/v1/chat/completions`);
    console.log('Model:', this.model);
    console.log('API Key:', this.apiKey ? `${this.apiKey.substring(0, 10)}...` : 'undefined');

    try {
      const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: 'system', content: '你是一个专业的项目管理助手，擅长任务拆解和工作分解结构 (WBS)。' },
            { role: 'user', content: prompt }
          ],
          temperature: 0.7,
          max_tokens: 4000,
        }),
      });

      console.log('DeepSeek API response status:', response.status);

      if (!response.ok) {
        const error = await response.text();
        console.error('DeepSeek API error:', error);

        // Handle different error types
        if (response.status === 401) {
          throw new Error('API Key 无效或已过期，请检查配置');
        } else if (response.status === 429) {
          throw new Error('请求频率超限，请稍后重试');
        } else if (response.status === 500 || response.status === 503) {
          throw new Error('AI 服务暂时不可用，请稍后重试');
        } else if (response.status === 400) {
          throw new Error(`请求参数错误：${error}`);
        } else {
          throw new Error(`DeepSeek API 错误 (${response.status}): ${error}`);
        }
      }

      const data = await response.json();
      console.log('DeepSeek API response:', JSON.stringify(data, null, 2));

      if (!data.choices || !data.choices[0] || !data.choices[0].message) {
        throw new Error('AI 返回格式异常');
      }

      return data.choices[0].message.content;
    } catch (error) {
      console.error('DeepSeek API call failed:', error);

      // Network error handling
      if (error.code === 'ENOTFOUND' || error.code === 'ECONNRESET') {
        throw new Error('网络连接失败，请检查网络设置');
      }
      if (error.name === 'AbortError') {
        throw new Error('请求超时，请重试');
      }

      // Re-throw if already an Error with our message
      if (error instanceof Error) {
        throw error;
      }
      throw new Error(`DeepSeek API 调用失败：${error.message || error}`);
    }
  }

  /**
   * Call 百炼 API (DashScope compatible)
   * 百炼 API 文档：https://help.aliyun.com/zh/model-studio/
   */
  async callBailian(prompt) {
    try {
      const response = await fetch('https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: 'system', content: '你是一个专业的项目管理助手，擅长任务拆解和工作分解结构 (WBS)。' },
            { role: 'user', content: prompt }
          ],
          temperature: 0.7,
          max_tokens: 4000,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('API Response:', response.status, errorText);

        // Handle different error types
        if (response.status === 401) {
          throw new Error('API Key 无效或已过期，请检查配置');
        } else if (response.status === 429) {
          throw new Error('请求频率超限，请稍后重试');
        } else if (response.status === 500 || response.status === 503) {
          throw new Error('AI 服务暂时不可用，请稍后重试');
        } else if (response.status === 400) {
          throw new Error(`请求参数错误：${errorText}`);
        } else {
          throw new Error(`百炼 API 错误 (${response.status}): ${errorText}`);
        }
      }

      const data = await response.json();

      if (!data.choices || !data.choices[0] || !data.choices[0].message) {
        throw new Error('AI 返回格式异常');
      }

      return data.choices[0].message.content;
    } catch (error) {
      console.error('Bailian API call failed:', error);

      // Network error handling
      if (error.code === 'ENOTFOUND' || error.code === 'ECONNRESET') {
        throw new Error('网络连接失败，请检查网络设置');
      }
      if (error.name === 'AbortError') {
        throw new Error('请求超时，请重试');
      }

      // Re-throw if already an Error with our message
      if (error instanceof Error) {
        throw error;
      }
      throw new Error(`百炼 API 调用失败：${error.message || error}`);
    }
  }

  /**
   * Parse AI response and extract tasks
   */
  parseResponse(response) {
    try {
      // Try to extract JSON from response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return parsed.tasks || [];
      }
      return [];
    } catch (error) {
      console.error('Failed to parse AI response:', error);
      throw new Error('Failed to parse AI response');
    }
  }

  /**
   * Generate daily/weekly report
   */
  async generateReport(reportData) {
    console.log('AIService.generateReport called with:', reportData);
    const prompt = this.buildReportPrompt(reportData);
    console.log('Report generation prompt built, length:', prompt.length);

    try {
      const response = await this.callLLM(prompt);
      console.log('LLM response for report received, length:', response?.length);
      return response;
    } catch (error) {
      console.error('AI report generation failed:', error);
      throw error;
    }
  }

  /**
   * Build prompt for report generation
   */
  buildReportPrompt(reportData) {
    const { type, projectName, projectClient, tasks, members, dateRange } = reportData;

    const completedTasks = tasks.filter(t => t.progress === 100);
    const inProgressTasks = tasks.filter(t => t.progress > 0 && t.progress < 100);

    return `请为以下项目生成一份${type === 'daily' ? '日报' : '周报'}：

项目名称：${projectName}
客户：${projectClient}
报告期：${dateRange}

任务完成情况：
${completedTasks.length > 0 ? completedTasks.map(t => `✅ ${t.name} - 已完成`).join('\n') : '本期暂无完成任务'}

进行中任务：
${inProgressTasks.length > 0 ? inProgressTasks.map(t => `🔄 ${t.name} - ${t.progress}% 完成`).join('\n') : '暂无进行中任务'}

团队成员：
${members.map(m => `- ${m.name} (${m.role || '-'})`).join('\n')}

要求：
1. 总结本期完成情况
2. 列出已完成的任务和进行中任务
3. 说明潜在风险和问题
4. 提出下期计划
5. 使用专业的中文项目管理语言
6. 输出 Markdown 格式，包含标题和列表`;
  }
}

module.exports = { AIService, setAIConfig, getAIConfig };
