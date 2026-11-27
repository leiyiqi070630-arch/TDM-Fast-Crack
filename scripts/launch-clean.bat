@echo off
REM launch-clean.bat —— 启动 TDM Fast (Electron 1.0.x)
REM 关键: 清空 ELECTRON_RUN_AS_NODE, 否则 exe 被当纯 Node 解释器跑, 秒退/报 bad option
REM 放在 TDM Fast.exe 同目录, 双击运行

setlocal
set "ELECTRON_RUN_AS_NODE="

if not exist "%~dp0UserData" mkdir "%~dp0UserData"
start "" "%~dp0TDM Fast.exe" "--user-data-dir=%~dp0UserData"
exit /b 0
