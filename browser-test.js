/**
 * 浏览器端测试脚本
 * 在浏览器控制台中运行此脚本以测试所有功能
 */

(async function runBrowserTests() {
  console.log('='.repeat(60));
  console.log('  浏览器端功能测试');
  console.log('='.repeat(60));
  console.log();

  const results = { pass: 0, fail: 0, errors: [] };

  // Test 1: getProjects
  console.log('[测试 1] 获取项目列表...');
  try {
    const projects = await window.electronAPI.getProjects();
    console.log(`  ✓ 获取项目成功，共 ${projects.length} 个`);
    projects.forEach(p => console.log(`    - [${p.id}] ${p.name}`));
    results.pass++;
  } catch (error) {
    console.log(`  ✗ 获取项目失败：${error.message}`);
    results.fail++;
    results.errors.push({ test: 'getProjects', error: error.message });
  }
  console.log();

  // Test 2: createProject
  console.log('[测试 2] 创建测试项目...');
  try {
    const testProject = {
      name: `测试项目_${Date.now()}`,
      client: '测试客户',
      start_date: '2026-03-20',
      end_date: '2026-04-20',
      status: 'planning',
      budget_hours: 100
    };
    const result = await window.electronAPI.createProject(testProject);
    if (result && result.id) {
      console.log(`  ✓ 创建项目成功，ID: ${result.id}`);
      results.pass++;

      // Cleanup: delete the test project
      try {
        await window.electronAPI.deleteProject(result.id);
        console.log(`  ✓ 已删除测试项目`);
      } catch (e) {
        console.log(`  ⚠ 删除测试项目失败：${e.message}`);
      }
    } else {
      console.log(`  ✗ 创建项目失败：返回值为 ${JSON.stringify(result)}`);
      results.fail++;
      results.errors.push({ test: 'createProject', error: '返回值为空' });
    }
  } catch (error) {
    console.log(`  ✗ 创建项目失败：${error.message}`);
    results.fail++;
    results.errors.push({ test: 'createProject', error: error.message });
  }
  console.log();

  // Test 3: getMembers
  console.log('[测试 3] 获取成员列表...');
  try {
    const members = await window.electronAPI.getMembers();
    console.log(`  ✓ 获取成员成功，共 ${members.length} 个`);
    results.pass++;
  } catch (error) {
    console.log(`  ✗ 获取成员失败：${error.message}`);
    results.fail++;
    results.errors.push({ test: 'getMembers', error: error.message });
  }
  console.log();

  // Test 4: getTasks
  console.log('[测试 4] 获取任务列表（项目 ID=3）...');
  try {
    const tasks = await window.electronAPI.getTasks(3);
    console.log(`  ✓ 获取任务成功，共 ${tasks.length} 个`);
    results.pass++;
  } catch (error) {
    console.log(`  ✗ 获取任务失败：${error.message}`);
    results.fail++;
    results.errors.push({ test: 'getTasks', error: error.message });
  }
  console.log();

  // Test 5: decomposeTask (AI)
  console.log('[测试 5] AI 任务拆解测试...');
  try {
    const result = await window.electronAPI.decomposeTask({
      projectName: '测试项目',
      taskDescription: '开发登录功能',
      startDate: '2026-03-20',
      endDate: '2026-03-30'
    });
    if (result && result.length > 0) {
      console.log(`  ✓ AI 拆解成功，返回 ${result.length} 个子任务`);
      console.log(`    前 3 个任务:`);
      result.slice(0, 3).forEach((t, i) => console.log(`      ${i+1}. ${t.name} (${t.duration}天)`));
      results.pass++;
    } else {
      console.log(`  ✗ AI 拆解失败：返回空结果`);
      results.fail++;
      results.errors.push({ test: 'decomposeTask', error: '返回空结果' });
    }
  } catch (error) {
    console.log(`  ✗ AI 拆解失败：${error.message}`);
    results.fail++;
    results.errors.push({ test: 'decomposeTask', error: error.message });
  }
  console.log();

  // Summary
  console.log('='.repeat(60));
  console.log('  测试总结');
  console.log('='.repeat(60));
  console.log(`通过：${results.pass}`);
  console.log(`失败：${results.fail}`);

  if (results.errors.length > 0) {
    console.log();
    console.log('错误详情:');
    results.errors.forEach((e, i) => {
      console.log(`  ${i+1}. ${e.test}: ${e.error}`);
    });
  }
  console.log('='.repeat(60));
})();
