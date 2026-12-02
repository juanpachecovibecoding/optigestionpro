@echo off
chcp 65001 >nul
title OptiGestion Pro - Servidor Local SQLite (Mostrador y Taller)
cd /d "%~dp0"

echo ==============================================================
echo   OptiGestion Pro - Sistema de Gestion para Optica (SQLite)
echo ==============================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js v22.5+ o v24+ no esta instalado en esta PC.
    echo Descargalo gratis desde https://nodejs.org/ e intenta nuevamente.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [1/2] Instalando dependencias por primera vez...
    call npm install
    if %errorlevel% neq 0 (
        echo [ERROR] Fallo la instalacion de paquetes.
        pause
        exit /b 1
    )
)

if not exist "dist\index.html" (
    echo [2/2] Compilando interfaz optimizada de produccion...
    call npm run build
    if %errorlevel% neq 0 (
        echo [ERROR] Fallo la compilacion de produccion.
        pause
        exit /b 1
    )
)

echo Iniciando servidor SQLite y abriendo http://localhost:3000 ...
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"
call npm start
pause
