$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

$services = @(
    @{ Name = "CodeAssess Backend (5000)";          Dir = "backend";          Cmd = "npm run dev" },
    @{ Name = "CodeAssess Student Frontend (5173)"; Dir = "student-frontend"; Cmd = "npm run dev" },
    @{ Name = "CodeAssess Admin Frontend (5174)";   Dir = "admin-frontend";   Cmd = "npm run dev" },
    @{ Name = "CodeAssess Faculty Frontend (5175)"; Dir = "faculty-frontend"; Cmd = "npm run dev" }
)

Write-Host "Starting CodeAssess services..." -ForegroundColor Cyan

foreach ($svc in $services) {
    $fullPath = Join-Path $root $svc.Dir
    if (-not (Test-Path $fullPath)) {
        Write-Host "  [SKIP] Folder not found: $($svc.Dir)" -ForegroundColor Yellow
        continue
    }

    $title = $svc.Name
    $cmdLine = "`$Host.UI.RawUI.WindowTitle = '$title'; Set-Location -LiteralPath '$fullPath'; $($svc.Cmd)"
    Start-Process powershell.exe -ArgumentList "-NoExit", "-Command", $cmdLine
    Write-Host "  [STARTED] $title" -ForegroundColor Green
}

Write-Host ""
Write-Host "All services launched:" -ForegroundColor Cyan
Write-Host "  Backend API      : http://localhost:5000"
Write-Host "  Student Portal   : http://localhost:5173"
Write-Host "  Admin Portal     : http://localhost:5174"
Write-Host "  Faculty Portal   : http://localhost:5175"
