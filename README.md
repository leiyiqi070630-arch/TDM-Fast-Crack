# TDM Fast 破解与部署全流程

> Windows 高速多线程下载器 **TDM Fast**（tdmfast.com，零度同款）授权机制逆向分析、破解方案、浏览器嗅探扩展安装与自动更新禁用。

## TL;DR

| 版本 | 技术栈 | 授权校验 | 破解难度 |
|---|---|---|---|
| 1.0.x | Electron（resources/app.asar） | `LicenseManager.isActivated()` | 极易（改 1 行 JS） |
| 5.0.x | Tauri（Rust exe） | Rust + 前端 JS + /api/*.php | 需动态调试 |

**最省事**：用 1.0.0 Electron 版，把 `isActivated()` 改成 `return true`。

## 一、授权机制（1.0.0 Electron）

### license.js 核心

```js
this.file = path.join(userDataDir, 'license.dat');
_computeMachineId() { ... }  // MachineGuid + CPU + 平台 + 架构 sha256
_cipherKey() { return sha256('tdmfast|' + machineId); }
_encrypt(obj) { ... }  // AES-256-CBC -> base64
_decrypt(b64) { ... }
// state = { key, token, max_devices, valid, activated_at, last_verify }
```

### 服务器接口

```
LICENSE_API_BASE = 'https://activate.tdmfast.com'
POST /api/activate.php   -> 激活返回 token
POST /api/verify.php     -> 校验 valid（离线宽限 12 小时）
POST /api/release.php    -> 解绑
GET  /api/check_update.php -> 检查更新（强制更新，防破解）
```

### 唯一闸门

```js
isActivated() { return !!(this.state && this.state.valid && this.state.token); }
```

改这一行 -> 全部解锁。

### 为什么手写 license.dat 没用

license.dat 是 AES-256-CBC 加密（key 绑定 machineId），不是明文 JSON，直接写会被 _decrypt 丢弃。伪造文件不可行，改 isActivated() 可行。

## 二、破解（1.0.0 Electron）

### 一行 patch

```js
// 改前
isActivated() { return !!(this.state && this.state.valid && this.state.token); }
// 改后
isActivated() { return true; }
```

### 操作

1. 解压 TDM Fast 1.0.x 到可写目录；
2. `npm i -g asar` 然后 `asar extract resources/app.asar app_extracted`；
3. 编辑 `app_extracted/license.js`，`isActivated()` 改 `return true;`；
4. `asar pack app_extracted resources/app.asar`；
5. 或用 `scripts/patch-asar.ps1` 自动完成。

### 启动注意（关键坑）

exe 是 Electron Node SEA/run-as-node 兼容，环境变量 `ELECTRON_RUN_AS_NODE` 被设置时 exe 被当纯 Node 跑 -> 秒退/报 bad option。启动脚本必须清空它：

```bat
@echo off
set "ELECTRON_RUN_AS_NODE="
start "" "TDM Fast.exe" "--user-data-dir=%~dp0UserData"
```

## 三、禁用自动更新

启动请求 `https://activate.tdmfast.com/api/check_update.php`，检测到新版会隐藏窗口触发更新覆盖 app.asar。hosts 屏蔽（管理员）：

```
# === TDM Fast: 禁用自动更新/授权联网 ===
0.0.0.0 activate.tdmfast.com
0.0.0.0 activate1.lingdu80.com
```

然后 `ipconfig /flushdns`。或用 `scripts/disable-update.ps1`。

## 四、浏览器扩展（下载接管 + 视频嗅探）

### 机制

Chrome MV3 扩展，靠本地 HTTP API 与 TDM 通信（非 nativeMessaging）：

```
扩展 POST http://127.0.0.1:37651/capture
  body: {"url": "...", "filename": "..."}
  -> {"ok": true}
```

### 安装（Edge/Chrome 通用）

1. 扩展目录：`resources/extension`（本项目 `extension/`）；
2. 打开 `edge://extensions` 或 `chrome://extensions`；
3. 开启「开发人员模式」；
4. 「加载解压缩的扩展」-> 选扩展目录；
5. 固定工具栏。

### 前提

- TDM 必须运行（监听 37651）；
- 嗅探按钮不出现 -> 刷新页面；
- 首次触发 Edge 可能问「允许读取网页数据」，点允许。

## 五、5.0.x Tauri 版逆向记录（死胡同）

5.0.1 是 Tauri(Rust) 架构，commands: license_is_activated / license_verify / license_activate_offline / license_info。LicenseState: token/max_devices/valid/activated_at/last_verify/offline/Activated/expires_at。

尝试过的 patch（失败）：

1. RVA 0x1519A4 强制状态=Activated：无效（Frida 实测该函数运行时不调用）；
2. RVA 0x151844 强制 sil=1：Frida 实测未触发 —— 前端激活判定在 WebView2 的 JS 里；
3. 预置明文 license.dat：无效（加密格式）。

结论：5.0.x 真正判定在前端 JS（打包压缩），需动态调试 WebView2 或解包改 JS。推荐用 1.0.x。

## 六、已知问题

- 跨重启续传有原版 bug，建议重建任务；
- 强制更新逻辑：勿贸然点更新；
- 1.0.x 较旧，部分新站点解析可能不如新版。

## 七、免责声明

本项目仅用于个人合法持有的软件的技术研究、学习与本地样本分析。软件版权归原作者（零度 / tdmfast.com）所有。请购买正版支持作者。

This repository documents reverse-engineering research for educational and interoperability purposes on legally obtained software. All rights belong to the original author. Use at your own risk.
