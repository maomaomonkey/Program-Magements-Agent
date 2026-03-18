# 百炼 API 配置指南

## 获取 API Key

1. 访问阿里云百炼控制台：https://bailian.console.aliyun.com/
2. 进入「API-KEY 管理」页面
3. 点击「创建新的 API-KEY」
4. 复制 API Key 并保存到 `.env` 文件

## 开通模型

1. 在百炼控制台进入「模型广场」
2. 搜索并开通以下模型之一：
   - Qwen-Plus（推荐）
   - Qwen-Max
   - Qwen-Turbo

## 配置环境变量

编辑项目根目录的 `.env` 文件：

```env
AI_PROVIDER=qwen
AI_API_KEY=your_api_key_here
```

## 测试 API

运行以下命令测试 API 连接：

```bash
node test-ai.js
```

## 常见问题

### Incorrect API key provided

- 确认 API Key 已从百炼控制台正确复制
- 确认 API Key 未过期或被禁用
- 等待几分钟后重试（新创建的 API Key 可能需要时间激活）

### Model not found

- 在百炼控制台开通相应模型
- 检查模型名称是否正确

### 费用说明

百炼 API 按使用量计费：
- Qwen-Plus: 约 ¥0.004/1K tokens
- Qwen-Turbo: 约 ¥0.002/1K tokens

详细价格请参考：https://help.aliyun.com/zh/model-studio/pricing

## 参考链接

- 百炼控制台：https://bailian.console.aliyun.com/
- API 文档：https://help.aliyun.com/zh/model-studio/
- 错误码说明：https://help.aliyun.com/zh/model-studio/error-code
