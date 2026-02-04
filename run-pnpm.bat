@echo off
setlocal

REM Add Node.js and pnpm to PATH
set PATH=%LOCALAPPDATA%\nodejs\node-v20.11.0-win-x64;%LOCALAPPDATA%\pnpm\.tools\pnpm-exe\10.28.2;%PATH%

REM Run the development server
pnpm run dev