# Package Manager Migration: Bun to PNPM

## Overview
This project has been migrated from using Bun as the package manager to using PNPM by default.

## Changes Made

### 1. Package Manager Installation
- Installed Node.js v20.11.0 (portable version)
- Installed PNPM v10.28.2 globally
- Configured PATH to include both Node.js and PNPM executables
- Created convenience scripts for running with PNPM

### 2. Configuration Files
- Created `.npmrc` with engine-strict setting
- Created `pnpm-workspace.yaml` for workspace configuration
- Updated README to reflect PNPM usage

### 3. Convenience Scripts
- `run-pnpm.bat` - Windows batch file to run development server
- `run-pnpm.ps1` - PowerShell script to run development server

## How to Use

### Running the Development Server
```bash
# Using pnpm directly (if PATH is configured)
pnpm run dev

# Using the convenience scripts
./run-pnpm.ps1  # PowerShell
run-pnpm.bat    # Windows Batch
```

### Installing Dependencies
```bash
pnpm install
```

### Adding New Packages
```bash
pnpm add <package-name>
pnpm add -D <dev-package-name>  # For development dependencies
```

## Benefits of PNPM

1. **Fast**: Uses hard links and symlinks to save disk space
2. **Efficient**: Installs packages in a global store and links them
3. **Deterministic**: Ensures consistent installs across environments
4. **Workspace Support**: Built-in support for monorepos
5. **Security**: Built-in security checks and audit capabilities

## Migration Notes

- All existing dependencies remain the same
- No code changes were required
- Bun can still be used if needed (though not recommended)
- PNPM is now the officially supported package manager

## Troubleshooting

### If pnpm or node is not found
Make sure both Node.js and PNPM executables are in your PATH:
```
$env:PATH = "$env:LOCALAPPDATA\nodejs\node-v20.11.0-win-x64;$env:LOCALAPPDATA\pnpm\.tools\pnpm-exe\10.28.2;" + $env:PATH
```

### If you need to reinstall dependencies
```bash
pnpm install --force
```