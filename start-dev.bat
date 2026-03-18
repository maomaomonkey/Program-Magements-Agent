@echo off
echo ========================================
echo   项目交付管理工具 - 开发环境启动
echo ========================================
echo.

cd /d "%~dp0"

echo [1/3] 检查 Node.js 环境...
node --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] 未检测到 Node.js，请先安装 Node.js 20 LTS
    pause
    exit /b 1
)
echo [OK] Node.js 已安装

echo.
echo [2/3] 检查依赖...
if not exist "node_modules" (
    echo [INFO] 首次运行，正在安装依赖...
    call npm install
    if errorlevel 1 (
        echo [ERROR] 依赖安装失败
        pause
        exit /b 1
    )
)
echo [OK] 依赖已安装

echo.
echo [3/3] 启动开发环境...
echo [INFO] 按 Ctrl+C 可停止服务
echo.

call npm run electron:dev
