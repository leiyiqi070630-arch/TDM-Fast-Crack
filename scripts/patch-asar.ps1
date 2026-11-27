# patch-asar.ps1
# 自动解开 TDM Fast (Electron 1.0.x) 的 app.asar，把 isActivated() 改为 return true，再打包回去。
# 前置: 安装 Node.js + `npm i -g asar`
#
# 用法:
#   .\patch-asar.ps1 -ResourcesDir "C:\path\to\resources"
#
# 效果:
#   resources\app.asar 就地替换（会先备份为 app.asar.bak）

param(
    [Parameter(Mandatory=$true)]
    [string]$ResourcesDir
)

$ErrorActionPreference = "Stop"
$asar = Join-Path $ResourcesDir "app.asar"

if(-not (Test-Path $asar)){
    throw "找不到 $asar"
}

# 检查 asar CLI
$asarCli = Get-Command asar -ErrorAction SilentlyContinue
if(-not $asarCli){
    Write-Host "[!] 未找到 asar CLI，正在安装 (npm i -g asar)..."
    npm i -g asar
}

$work = Join-Path $ResourcesDir "_asar_work"
if(Test-Path $work){ Remove-Item $work -Recurse -Force }
New-Item -ItemType Directory -Path $work | Out-Null

Write-Host "[1/5] 备份原始 app.asar -> app.asar.bak"
Copy-Item $asar "$asar.bak" -Force

Write-Host "[2/5] 解包 app.asar"
& asar extract $asar $work

# 定位 license.js
$lic = Get-ChildItem $work -Recurse -Filter "license.js" | Select-Object -First 1
if(-not $lic){ throw "app.asar 内未找到 license.js" }
Write-Host "    找到: $($lic.FullName)"

Write-Host "[3/5] 修改 isActivated()"
$text = Get-Content $lic.FullName -Raw
$orig = 'isActivated() { return !!(this.state && this.state.valid && this.state.token); }'
$patched = 'isActivated() { return true; }'
if($text.Contains($orig)){
    $text = $text.Replace($orig, $patched)
    [System.IO.File]::WriteAllText($lic.FullName, $text, [System.Text.Encoding]::UTF8)
    Write-Host "    OK: isActivated() -> return true"
} elseif($text -match 'isActivated\s*\(\s*\)\s*\{\s*return\s+true\s*;?\s*\}'){
    Write-Host "    已经是 return true，无需修改"
} else {
    # 正则兜底：把 isActivated() { ... } 整个方法体替换
    $text2 = [regex]::Replace($text, 'isActivated\s*\(\s*\)\s*\{[^}]*\}', 'isActivated() { return true; }')
    if($text2 -ne $text){
        [System.IO.File]::WriteAllText($lic.FullName, $text2, [System.Text.Encoding]::UTF8)
        Write-Host "    正则兜底替换成功"
    } else {
        throw "无法定位 isActivated() 方法，请手动检查 $($lic.FullName)"
    }
}

Write-Host "[4/5] 重新打包 app.asar"
& asar pack $work $asar

Write-Host "[5/5] 清理工作目录"
Remove-Item $work -Recurse -Force

Write-Host "完成。已备份原版为 app.asar.bak，可用它恢复。"
Write-Host "启动时务必用 launch-clean.bat（清空 ELECTRON_RUN_AS_NODE 环境变量）。"
