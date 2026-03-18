const https = require('https');
const crypto = require('crypto');

class DingTalkService {
  constructor() {
    this.webhookUrl = null;
    this.appKey = null;
    this.appSecret = null;
    this.agentId = null;
  }

  setConfig(config) {
    this.webhookUrl = config.webhookUrl;
    this.appKey = config.appKey;
    this.appSecret = config.appSecret;
    this.agentId = config.agentId;
  }

  /**
   * Send message via webhook
   */
  async sendWebhookMessage(message) {
    if (!this.webhookUrl) {
      throw new Error('Webhook URL 未配置');
    }

    const payload = {
      msgtype: 'markdown',
      markdown: {
        title: '项目通知',
        text: this.formatMarkdown(message)
      },
      at: {
        isAtAll: true
      }
    };

    return new Promise((resolve, reject) => {
      const url = new URL(this.webhookUrl);
      const options = {
        hostname: url.hostname,
        port: 443,
        path: url.pathname + url.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      };

      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          try {
            const result = JSON.parse(data);
            resolve(result);
          } catch (e) {
            reject(new Error('响应解析失败'));
          }
        });
      });

      req.on('error', (e) => {
        reject(e);
      });

      req.write(JSON.stringify(payload));
      req.end();
    });
  }

  /**
   * Send task assignment notification
   */
  async sendTaskAssigned(task, assignee) {
    const message = {
      title: '新任务分配',
      content: `
## 新任务分配通知

**任务名称：** ${task.name}
**负责人：** ${assignee}
**计划开始：** ${task.planned_start_date || task.start_date || '未定'}
**计划结束：** ${task.planned_end_date || task.end_date || '未定'}
**优先级：** ${this.getPriorityLabel(task.importance, task.urgency)}

请及时查看并安排工作！
      `.trim()
    };
    return this.sendWebhookMessage(message);
  }

  /**
   * Send task due reminder
   */
  async sendTaskDueReminder(task, daysUntilDue) {
    const urgency = daysUntilDue <= 1 ? '🔴' : daysUntilDue <= 3 ? '🟡' : '🟢';
    const message = {
      title: '任务到期提醒',
      content: `
## ${urgency} 任务到期提醒

**任务名称：** ${task.name}
**负责人：** ${task.assignee || '未分配'}
**截止时间：** ${task.planned_end_date || task.end_date}
**剩余天数：** ${daysUntilDue} 天

请尽快完成并更新进度！
      `.trim()
    };
    return this.sendWebhookMessage(message);
  }

  /**
   * Send milestone notification
   */
  async sendMilestoneReached(milestone, projectName) {
    const message = {
      title: '里程碑达成',
      content: `
## 🎉 里程碑达成

**项目名称：** ${projectName}
**里程碑：** ${milestone.name}
**完成时间：** ${milestone.actual_end_date || milestone.planned_end_date}

恭喜团队达成重要里程碑！
      `.trim()
    };
    return this.sendWebhookMessage(message);
  }

  /**
   * Test notification
   */
  async testNotification() {
    const message = {
      title: '测试消息',
      content: `
## 🎯 钉钉集成测试

这是一条测试消息，用于验证钉钉集成配置是否正确。

**发送时间：** ${new Date().toLocaleString('zh-CN')}
**系统：** 项目交付管理工具
      `.trim()
    };
    return this.sendWebhookMessage(message);
  }

  /**
   * Format markdown message
   */
  formatMarkdown(message) {
    return `## ${message.title}

${message.content}

---
*来自项目交付管理工具*`;
  }

  /**
   * Get priority label
   */
  getPriorityLabel(importance, urgency) {
    const importanceLabel = importance === 'urgent' ? '紧急' : importance === 'not_urgent' ? '不紧急' : '普通';
    const urgencyLabel = urgency === 'important' ? '重要' : urgency === 'not_important' ? '不重要' : '普通';
    return `${importanceLabel} / ${urgencyLabel}`;
  }

  /**
   * Get access token (for internal app)
   */
  async getAccessToken() {
    if (!this.appKey || !this.appSecret) {
      throw new Error('AppKey 或 AppSecret 未配置');
    }

    return new Promise((resolve, reject) => {
      const options = {
        hostname: 'oapi.dingtalk.com',
        port: 443,
        path: `/gettoken?appkey=${encodeURIComponent(this.appKey)}&appsecret=${encodeURIComponent(this.appSecret)}`,
        method: 'GET'
      };

      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          try {
            const result = JSON.parse(data);
            if (result.errcode === 0) {
              resolve(result.access_token);
            } else {
              reject(new Error(result.errmsg));
            }
          } catch (e) {
            reject(e);
          }
        });
      });

      req.on('error', (e) => {
        reject(e);
      });

      req.end();
    });
  }

  /**
   * Send work notification (for internal app)
   */
  async sendWorkNotification(userId, message) {
    const accessToken = await this.getAccessToken();

    const payload = {
      agent_id: this.agentId,
      userid_list: [userId],
      msg: {
        msgtype: 'text',
        text: {
          content: message
        }
      }
    };

    return new Promise((resolve, reject) => {
      const req = https.request({
        hostname: 'oapi.dingtalk.com',
        port: 443,
        path: '/topapi/message/send?access_token=' + accessToken,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      }, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          try {
            const result = JSON.parse(data);
            resolve(result);
          } catch (e) {
            reject(e);
          }
        });
      });

      req.on('error', (e) => {
        reject(e);
      });

      req.write(JSON.stringify(payload));
      req.end();
    });
  }
}

module.exports = DingTalkService;
