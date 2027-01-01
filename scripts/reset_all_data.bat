@echo off
title AI Face Attendance - Clean Reset All Data
color 0C
set "ROOT_DIR=%~dp0.."
echo ============================================================
echo   WARNING: YOU ARE ABOUT TO PURGE ALL SYSTEM DATA
echo ============================================================
echo   This will:
echo   1. Delete all student facial biometric embeddings.
echo   2. Delete all captured face photos and registry records.
echo   3. Delete all past attendance records and audit logs.
echo   4. Re-create clean ADMIN and TEACHER accounts using
echo      SEED_* values in .env or interactive prompts.
echo ============================================================
echo.
set /p confirm=Type YES to confirm reset:
if /i not "%confirm%"=="YES" (
    echo Reset cancelled.
    pause
    exit /b
)

echo.
echo Performing complete system purge...
if exist "%ROOT_DIR%\.venv_new\Scripts\python.exe" (
    "%ROOT_DIR%\.venv_new\Scripts\python.exe" "%ROOT_DIR%\scripts\reset_database_and_biometrics.py"
) else (
    "%ROOT_DIR%\.venv\Scripts\python.exe" "%ROOT_DIR%\scripts\reset_database_and_biometrics.py"
)
echo.
pause
