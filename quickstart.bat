@echo off
setlocal EnableExtensions

cd /d "%~dp0"

set "BACKEND_PORT=%~1"
if "%BACKEND_PORT%"=="" set "BACKEND_PORT=8000"

set "FRONTEND_PORT=%~2"
if "%FRONTEND_PORT%"=="" set "FRONTEND_PORT=3000"

echo ============================================================================
echo ElectroStock OS - Windows Quickstart
echo Backend Port: %BACKEND_PORT%   ^|   Frontend Port: %FRONTEND_PORT%
echo ============================================================================

where python >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python 3.12+ is not found in PATH. Install Python first.
    goto :fail
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js / npm is not found in PATH. Install Node.js 20+ first.
    goto :fail
)

if not exist ".venv\Scripts\python.exe" (
    echo [1/5] Creating Python virtual environment...
    python -m venv .venv
    if errorlevel 1 goto :fail
) else (
    echo [1/5] Python .venv already exists.
)

".venv\Scripts\python.exe" -c "import fastapi, uvicorn, httpx" >nul 2>&1
if errorlevel 1 (
    echo [2/5] Installing Python backend dependencies...
    ".venv\Scripts\python.exe" -m pip install -r requirements.txt
    if errorlevel 1 goto :fail
) else (
    echo [2/5] Python backend dependencies already installed.
)

echo [3/5] Initializing and verifying SQLite database...
".venv\Scripts\python.exe" scripts\verify_database.py
if errorlevel 1 goto :fail

if exist "1.xlsx" (
    ".venv\Scripts\python.exe" -c "import sqlite3; c=sqlite3.connect('data/inventory_manager.db'); n=c.execute('SELECT COUNT(*) FROM materials').fetchone()[0]; c.close(); raise SystemExit(0 if n > 0 else 1)"
    if errorlevel 1 (
        echo       Seeding initial materials from 1.xlsx...
        ".venv\Scripts\python.exe" scripts\seed_materials.py
        if errorlevel 1 goto :fail
    )
)

if not exist "frontend\node_modules" (
    echo [4/5] Installing Next.js frontend dependencies...
    call npm --prefix frontend install
    if errorlevel 1 goto :fail
) else (
    echo [4/5] Frontend node_modules already installed.
)

if not exist "frontend\.next" (
    echo [5/5] Building Next.js production UI...
    call npm --prefix frontend run build
    if errorlevel 1 goto :fail
) else (
    echo [5/5] Next.js production build already exists.
)

echo.
echo Starting FastAPI backend on http://127.0.0.1:%BACKEND_PORT% ...
set "CORS_ORIGINS=http://127.0.0.1:%FRONTEND_PORT%,http://localhost:%FRONTEND_PORT%"
set "BACKEND_ORIGIN=http://127.0.0.1:%BACKEND_PORT%"
start "ElectroStock Backend (:%BACKEND_PORT%)" cmd /k .\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --reload --host 0.0.0.0 --port %BACKEND_PORT%

echo Starting Next.js frontend on http://127.0.0.1:%FRONTEND_PORT% ...
start "ElectroStock Frontend (:%FRONTEND_PORT%)" cmd /k npm --prefix frontend run start -- --port %FRONTEND_PORT%

timeout /t 4 /nobreak >nul
start "" "http://127.0.0.1:%FRONTEND_PORT%"

echo.
echo Both servers launched cleanly.
echo   Web App    : http://127.0.0.1:%FRONTEND_PORT%
echo   Swagger UI : http://127.0.0.1:%BACKEND_PORT%/docs
echo   Default Admin Login: admin / admin123
echo.
exit /b 0

:fail
echo.
echo [FAILED] Quickstart stopped due to an error above.
pause
exit /b 1
