@echo off
title YOLO Face Scanner - System Launcher
color 0E
echo ========================================================
echo   Launching Full Face Attendance System
echo   1. Starting Backend API at http://127.0.0.1:8000
echo   2. Starting Frontend at https://localhost:5173
echo ========================================================

start "Backend API" /D "%~dp0" cmd /k call run_backend.bat

timeout /t 3 /nobreak >nul

start "Frontend App" /D "%~dp0frontend" cmd /k call run_frontend.bat

echo Both services launched in separate windows!
echo Backend Docs: http://localhost:8000/docs
echo Frontend App: https://localhost:5173
echo Note: For Wi-Fi access, use https://^<your-laptop-ip^>:5173
pause
