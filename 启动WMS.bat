@echo off
chcp 65001 >nul
set ROOT=%~dp0
cd /d "%ROOT%"

echo [1/4] 启动 PostgreSQL ...
docker compose up -d
if errorlevel 1 (
  echo Docker 启动失败，请确认 Docker Desktop 已运行。
  pause
  exit /b 1
)

echo [2/4] 等待数据库就绪 ...
timeout /t 5 /nobreak >nul

echo [3/4] 启动后端 http://localhost:3000/api ...
start "WMS Backend" cmd /k "cd /d %ROOT%backend && if not exist .env copy .env.example .env && npm run start:dev"

timeout /t 8 /nobreak >nul

echo [4/4] 启动前端 http://localhost:5173 ...
start "WMS Frontend" cmd /k "cd /d %ROOT%frontend && npm run dev"

echo.
echo 完成。浏览器打开 http://localhost:5173
echo 默认账号 admin / admin123
echo 若首次安装，请另开终端执行：
echo   cd backend
echo   npm install
echo   npx prisma migrate deploy
echo   npm run prisma:seed
pause
