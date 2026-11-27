# disable-update.ps1
# 通过 hosts 屏蔽 TDM Fast 的授权/更新服务器，防止自动更新覆盖破解。
# 需要管理员权限（脚本会尝试自提权）。

# --- 自提权 ---
$isAdmin = (New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if(-not $isAdmin){
    Write-Host "需要管理员权限，正在提权重启..."
    Start-Process pwsh -ArgumentList "-NoProfile","-ExecutionPolicy","Bypass","-File","`"$PSCommandPath`"" -Verb RunAs
    exit
}

$hosts = "$env:SystemRoot\System32\drivers\etc\hosts"
$marker = "TDM Fast: 禁用自动更新/授权联网"

$add = @"

# === $marker ===
0.0.0.0 activate.tdmfast.com
0.0.0.0 activate1.lingdu80.com
# === TDM Fast end ===
"@

$content = Get-Content $hosts -Raw
if($content -match 'activate\.tdmfast\.com'){
    Write-Host "[i] hosts 已存在 TDM 屏蔽条目，跳过。"
} else {
    Add-Content -Path $hosts -Value $add -Encoding Default
    Write-Host "[+] 已写入 hosts 屏蔽条目："
    Write-Host "    0.0.0.0 activate.tdmfast.com"
    Write-Host "    0.0.0.0 activate1.lingdu80.com"
}

ipconfig /flushdns | Out-Null
Write-Host "[+] DNS 缓存已刷新。"
Write-Host "验证: Resolve-DnsName activate.tdmfast.com 应返回 0.0.0.0"
Write-Host ""
Write-Host "恢复方法：编辑 hosts 删除注释为 '$marker' 的区块，再 ipconfig /flushdns。"
Read-Host "按回车退出"
