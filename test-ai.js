/**
 * Test AI Service
 */

const { AIService } = require('./electron/ai-service');

async function testAI() {
  const service = new AIService();

  console.log('AI Provider:', service.provider);
  console.log('API Key configured:', service.apiKey ? 'Yes' : 'No');

  try {
    const result = await service.decomposeTask({
      projectName: '测试项目',
      taskDescription: '实现用户登录功能',
      startDate: '2026-03-17',
      endDate: '2026-03-25'
    });

    console.log('AI 拆解结果:', result);
  } catch (error) {
    console.error('AI 测试失败:', error.message);
  }
}

testAI();
