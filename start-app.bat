@echo off
echo Starting Classroom Task Management System...
echo.

echo Installing server dependencies...
cd server
call npm install
if %errorlevel% neq 0 (
    echo Error installing server dependencies
    pause
    exit /b 1
)

echo.
echo Installing client dependencies...
cd ..\client
call npm install
if %errorlevel% neq 0 (
    echo Error installing client dependencies
    pause
    exit /b 1
)

echo.
echo Starting the application...
echo.
echo Server will start on http://localhost:4000
echo Client will start on http://localhost:5173
echo.

start "Server" cmd /k "cd ..\server && npm run dev"
timeout /t 3 /nobreak >nul
start "Client" cmd /k "cd client && npm run dev"

echo.
echo Application started successfully!
echo.
echo Open your browser and go to: http://localhost:5173
echo.
echo Press any key to exit...
pause >nul
