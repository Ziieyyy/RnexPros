# Add Node.js and pnpm to PATH
$env:PATH = "$env:LOCALAPPDATA\nodejs\node-v20.11.0-win-x64;$env:LOCALAPPDATA\pnpm\.tools\pnpm-exe\10.28.2;" + $env:PATH

# Run the development server
pnpm run dev