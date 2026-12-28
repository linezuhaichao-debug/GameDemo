@echo off
setlocal
chcp 65001 >nul
where node >nul 2>&1
if errorlevel 1 (
  echo 需要先安装 Node.js 20 或更新版本。仅在电脑离线玩可直接打开 dist\index.html。
  pause
  exit /b 1
)
echo 仅在可信 Wi-Fi 内使用。按 Ctrl+C 停止分享。
node "%~dp0tools\serve.mjs" --lan
if errorlevel 1 pause
