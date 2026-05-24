# Phase 0：環境建置與基礎架構

> **所屬專案：** 中小企業差勤管理系統  
> **階段目標：** 完成所有開發環境、雲端服務、第三方平台的申請與設定，建立 CI/CD 流程與專案骨架  
> **預估時程：** 1 週  
> **開發環境：** Windows + WSL 2（Ubuntu）+ VS Code + Android Studio ／ MacBook Pro + Xcode ／ Claude Code / AI Agent  
> **前置條件：** 無（從零開始）；Apple Developer / Google Play Console 帳號已有  
> **交付物：** 可運行的前後端專案骨架、雲端環境就緒、CI/CD 自動部署流程就緒  
> **備註：** 本階段不建立資料庫表格（Schema），資料庫結構待需求確認後於 Phase 1 執行

---

## 目錄

1. [總覽與檢核清單](#1-總覽與檢核清單)
2. [開發環境建置](#2-開發環境建置)
3. [版本控制與 Repository 建立](#3-版本控制與-repository-建立)
4. [後端專案初始化（NestJS）](#4-後端專案初始化nestjs)
5. [前端專案初始化 — 管理後台（React）](#5-前端專案初始化--管理後台react)
6. [前端專案初始化 — 行動 APP（Flutter）](#6-前端專案初始化--行動-appflutter)
7. [雲端平台設定 — Render](#7-雲端平台設定--render)
8. [資料庫服務設定 — Supabase](#8-資料庫服務設定--supabase)
9. [LINE Developer Console 設定](#9-line-developer-console-設定)
10. [Firebase 專案設定（FCM 推播）](#10-firebase-專案設定fcm-推播)
11. [CI/CD 自動化部署](#11-cicd-自動化部署)
12. [環境變數與機敏資訊管理](#12-環境變數與機敏資訊管理)
13. [網域規劃（Phase 0 暫不執行）](#13-網域規劃phase-0-暫不執行)
14. [開發規範與團隊約定](#14-開發規範與團隊約定)
15. [Phase 0 完成檢核](#15-phase-0-完成檢核)

---

## 1. 總覽與檢核清單

Phase 0 的核心任務是「把所有地基打好」，確保從 Phase 1 開始可以專注於功能開發，不再被環境問題卡住。

### 1.1 需申請的帳號與服務

| 服務                          | 用途                        | 費用                    | 申請網址                            |
| ----------------------------- | --------------------------- | ----------------------- | ----------------------------------- |
| GitHub                        | 程式碼版本控制、CI/CD       | 免費（Private Repo）    | https://github.com                  |
| Render                        | 後端 API 部署、背景排程     | 免費方案起步            | https://render.com                  |
| Supabase                      | PostgreSQL 資料庫 + Storage | 免費方案起步            | https://supabase.com                |
| LINE Developers               | LINE Login + Messaging API  | 免費                    | https://developers.line.biz         |
| LINE Official Account Manager | LINE OA 管理                | 免費方案（500 則/月）   | https://manager.line.biz            |
| Firebase Console              | FCM 推播通知                | 免費                    | https://console.firebase.google.com |
| Apple Developer Program       | iOS APP 上架                | US$99/年（約 NT$3,000） | ✅ 已有帳號                         |
| Google Play Console           | Android APP 上架            | US$25（一次性）         | ✅ 已有帳號                         |
| Figma                         | UI/UX 設計稿（可選）        | 免費方案                | https://figma.com                   |

> **網域說明：** 開發與測試階段直接使用 Render 提供的免費子網域（如 `attendance-api.onrender.com`、`attendance-admin.onrender.com`），待 UAT 使用者驗收測試通過後，再正式申請網域並切換上線。網域申請與 DNS 設定將在 Phase 6（測試與上線）階段執行。

### 1.2 Phase 0 每日工作排程建議

| 天數   | 主要任務                                                                                         |
| ------ | ------------------------------------------------------------------------------------------------ |
| Day 1  | 申請帳號（GitHub、Render、Supabase、LINE、Firebase）；確認既有 Apple/Google 開發者帳號可正常使用 |
| Day 2  | 建立 GitHub Repos、初始化後端 NestJS 專案、設定 ESLint/Prettier                                  |
| Day 3  | 初始化管理後台 React 專案、初始化 Flutter APP 專案                                               |
| Day 4  | 設定 Render 部署、Supabase 專案建立（僅建連線，不建 Schema）                                     |
| Day 5  | LINE Developer Console 設定、Firebase 設定、CI/CD 流程串接、環境變數統整                         |
| Day 5+ | 全流程驗證：push → 自動部署 → Render 子網域可存取、撰寫 Phase 0 完成報告                         |

---

## 2. 開發環境建置

### 2.1 開發環境概述

本專案的開發環境橫跨兩台機器，以 **Claude Code / AI Agent** 為主要開發工具：

- **Windows 主機 + WSL 2**：後端 API 與管理後台 Web 開發
- **Windows 原生（非 WSL）**：Flutter APP 開發（Android Studio + Flutter SDK）
- **MacBook Pro**：iOS 編譯、模擬器測試、App Store 上架

```
┌─────────────────────────────────────────┐
│  Windows 主機                            │
│  ├── WSL 2（Ubuntu）                     │
│  │   ├── Node.js / npm                  │
│  │   ├── Git                            │
│  │   ├── Claude Code / AI Agent         │
│  │   └── api/ + admin/ 程式碼            │
│  ├── Flutter SDK（C:\Users\myann\flutter)│
│  ├── Android Studio（模擬器 + SDK）       │
│  ├── VS Code（GUI 輔助編輯）             │
│  └── Chrome（測試管理後台）               │
├─────────────────────────────────────────┤
│  MacBook Pro                             │
│  ├── Xcode（iOS 模擬器 + 編譯）          │
│  ├── Flutter SDK（Mac）                  │
│  ├── Git（同步程式碼）                    │
│  └── iOS 真機測試 / App Store 上架        │
└─────────────────────────────────────────┘
```

**日常開發分工：**

- WSL：後端 API（NestJS）、管理後台 Web（React）以及文件維護
- Windows 原生：Flutter APP（Android 模擬器 + Android Studio）
- iOS 組建時：在 MacBook Pro 上 `git pull` 後用 Xcode 編譯與測試

### 2.2 WSL 環境準備

若尚未安裝 WSL，在 Windows PowerShell（系統管理員）中執行：

```powershell
# 安裝 WSL 2 + Ubuntu（預設）
wsl --install

# 或指定 Ubuntu 24.04
wsl --install -d Ubuntu-24.04

# 安裝後重開機，設定 Linux 使用者名稱與密碼
```

進入 WSL 後先更新系統：

```bash
sudo apt update && sudo apt upgrade -y

# 安裝常用工具
sudo apt install -y curl wget unzip build-essential pkg-config \
  libssl-dev libgtk-3-dev libblkid-dev liblzma-dev cmake ninja-build \
  clang jq
```

### 2.3 專案目錄建置

WSL 環境就緒後，先建立統一的專案工作目錄。所有專案程式碼集中在 `~/projects/` 下，方便管理與 Claude Code 操作：

```bash
# 建立專案根目錄
mkdir -p ~/projects
cd ~/projects
```

**目錄結構規劃：**

```
~/projects/
└── attendance/
    ├── api/                   # 後端 API（NestJS）
    │   ├── src/               #   程式碼主體
    │   ├── test/              #   測試檔案
    │   ├── .env.development   #   本地開發環境變數（不提交 Git）
    │   ├── .env.example       #   環境變數範本（提交 Git）
    │   ├── Dockerfile         #   Docker 容器設定
    │   ├── render.yaml        #   Render 部署設定
    │   ├── CLAUDE.md          #   Claude Code 專案上下文
    │   └── ...
    │
    ├── admin/                 # 管理後台（React + Vite）
    │   ├── src/               #   程式碼主體
    │   ├── .env.development   #   本地開發環境變數
    │   ├── .env.example       #   環境變數範本
    │   ├── CLAUDE.md          #   Claude Code 專案上下文
    │   └── ...
    │
    ├── app/                   # Flutter APP 參考目錄（APP 專案獨立在 Windows）
    │   ├── CLAUDE.md          #   AI Agent 建置用完整上下文
    │   └── Flutter_APP_Development.md  # 完整開發指南（Phase 2-3）
    │
    └── docs/                  # 專案文件（可選）
        ├── specs/             #   需求規格、API 規格
        ├── meeting-notes/     #   會議記錄
        ├── phase-plans/       #   各階段規劃文件
        └── README.md
```

**各目錄說明：**

| 目錄                | 內容                                                                                       | 對應 GitHub Repo         | 部署目標                                  |
| ------------------- | ------------------------------------------------------------------------------------------ | ------------------------ | ----------------------------------------- |
| `attendance/api/`   | NestJS 後端 API，含排程服務、異常偵測引擎、LINE/FCM 通知模組                               | `attendance-api`         | Render Web Service（Native Node Runtime） |
| `attendance/admin/` | React 管理後台 SPA，含 Ant Design UI、報表、異常儀表板                                     | `attendance-admin`       | Render Static Site                        |
| `attendance/app/`   | Flutter APP 參考目錄：AI Agent 上下文（CLAUDE.md）+ 開發指南（Flutter_APP_Development.md） | `attendance-app`（獨立） | App Store / Play Store                    |
| `attendance/docs/`  | 專案文件集中管理（規格書、會議記錄等），非必要但建議                                       | `attendance-docs`        | GitHub Pages（可選）                      |

**建立目錄並初始化 Git（Phase 0 Day 2 會從 GitHub clone，此處先建結構）：**

```bash
cd ~/projects

# 建立文件目錄（其餘三個 Repo 將在第 3 章從 GitHub clone）
mkdir -p attendance-docs/{specs,meeting-notes,phase-plans}

# 將本規劃書等文件放入
# cp /path/to/中小企業差勤管理系統_建置規劃書_v2.md attendance-docs/specs/
# cp /path/to/Phase0_環境建置與基礎架構.md attendance-docs/phase-plans/
```

**MacBook Pro 端同步：** 在 Mac 上也建立相同的目錄結構，透過 Git 同步程式碼：

```bash
# MacBook Pro
mkdir -p ~/projects
cd ~/projects

# Phase 0 完成 GitHub Repo 建立後，clone 各專案
git clone git@github.com:[org]/attendance-api.git
git clone git@github.com:[org]/attendance-admin.git
git clone git@github.com:[org]/attendance-app.git
git clone git@github.com:[org]/attendance-docs.git
```

> **Claude Code 使用提醒：** 啟動 Claude Code 時，請先 `cd` 到對應的專案目錄再執行 `claude`，這樣 Claude Code 會自動以該目錄作為工作上下文，並讀取該專案的 `CLAUDE.md`。同時操作多個專案時，建議開多個終端機分頁，各自進入不同專案目錄。

### 2.4 必要軟體安裝（WSL Linux 環境內）

以下所有安裝皆在 WSL 終端機中執行：

| 軟體              | 建議版本           | 用途                     | 安裝位置與方式                                                    |
| ----------------- | ------------------ | ------------------------ | ----------------------------------------------------------------- |
| Node.js           | v20 LTS（≥ 20.11） | 後端 + 前端開發          | WSL：nvm（見下方）                                                |
| npm               | v10+（隨 Node.js） | 套件管理                 | WSL：隨 Node.js                                                   |
| pnpm              | v8+（建議）        | 更快的套件管理           | WSL：`npm install -g pnpm`                                        |
| Flutter SDK       | v3.22+（Stable）   | 行動 APP 開發            | Windows 原生：`C:\Users\myann\flutter\bin`（已安裝）；Mac：見下方 |
| Dart SDK          | 隨 Flutter 安裝    | Flutter 程式語言         | 隨 Flutter SDK 安裝                                               |
| Git               | v2.40+             | 版本控制                 | WSL：`sudo apt install git`、Mac：內建                            |
| PostgreSQL Client | v16+               | 資料庫連線測試           | WSL：`sudo apt install postgresql-client`                         |
| Docker Engine     | 最新版（可選）     | 本地容器化測試           | WSL：直裝 Docker CE（不使用 Docker Desktop）                      |
| Claude Code       | 最新版             | 主要 AI 開發工具         | WSL：`npm install -g @anthropic-ai/claude-code`                   |
| Android Studio    | 最新穩定版         | Android 模擬器 + SDK     | Windows：已安裝                                                   |
| VS Code           | 最新版             | GUI 輔助編輯器           | Windows：已安裝（可搭配 WSL Remote 擴充套件）                     |
| Xcode             | 最新穩定版         | iOS 模擬器 + 編譯 + 上架 | Mac：已安裝                                                       |

#### Node.js 安裝（透過 nvm）

```bash
# 安裝 nvm
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
source ~/.bashrc

# 安裝 Node.js 20 LTS
nvm install 20
nvm use 20
nvm alias default 20

# 驗證
node -v   # v20.x.x
npm -v    # 10.x.x
```

#### Flutter APP 開發環境（Windows 原生）

Flutter APP **在 Windows 原生環境**開發，不透過 WSL。Flutter SDK 已安裝於：

```
C:\Users\myann\flutter\bin   （已加入系統環境變數 PATH）
```

Flutter APP 專案獨立於此 monorepo 之外。在 Windows 上開啟編輯器處理 APP 程式碼，AI Agent 上下文在 `app/CLAUDE.md`。

> **詳細 Flutter APP 開發指南（環境設定、pubspec.yaml、全部程式碼）請見 `app/Flutter_APP_Development.md`。**

#### MacBook Pro 環境設定（iOS 開發用）

MacBook Pro 需安裝 Flutter SDK 與相關工具，用於 iOS 編譯與測試：

```bash
# 安裝 Homebrew（若尚未安裝）
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# 安裝 Flutter（透過 Homebrew 或手動）
brew install --cask flutter
# 或手動：git clone https://github.com/flutter/flutter.git -b stable ~/flutter

# 安裝 CocoaPods（iOS 依賴管理）
brew install cocoapods

# 確認 Xcode command line tools
sudo xcode-select --install

# 接受 Xcode 授權
sudo xcodebuild -license accept

# 驗證
flutter doctor
# 預期：Flutter、Android toolchain（可忽略）、Xcode、VS Code 皆打勾
```

**MacBook Pro 日常使用流程：**

```bash
# 同步最新程式碼
cd ~/projects/attendance/app
git pull origin dev

# 安裝依賴（如有變動）
flutter pub get

# 啟動 iOS 模擬器測試
open -a Simulator
flutter run

# 或連接 iPhone 真機測試
flutter run -d [device_id]

# 正式打包（App Store 上架）
flutter build ipa
```

#### Docker 安裝（WSL 2 內直裝 Docker Engine）

Docker 只用於本地容器化測試，以及驗證 Dockerfile 在必要時能正確運作。Render 的正式部署建議改用 Native Node Runtime，不再以 Docker Runtime 作為預設。

> **不使用 Docker Desktop。** 直接在 WSL 2 的 Linux 環境中安裝 Docker Engine（社群版），運作更穩定，不依賴 Windows 側的 Docker Desktop，也不會有 image 莫名消失的問題。

**步驟一：安裝 Docker Engine（WSL Ubuntu 內執行）**

```bash
# 移除舊版（如有）
sudo apt remove -y docker docker-engine docker.io containerd runc 2>/dev/null

# 安裝必要工具
sudo apt update
sudo apt install -y ca-certificates curl gnupg

# 加入 Docker 官方 GPG Key
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

# 加入 Docker APT 來源
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

# 安裝 Docker Engine + Compose
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

**步驟二：設定免 sudo 執行**

```bash
# 將目前使用者加入 docker 群組
sudo usermod -aG docker $USER

# 重新登入 WSL（或執行 newgrp docker）使群組生效
newgrp docker
```

**步驟三：啟動 Docker 服務**

WSL 2 預設沒有 systemd（較舊版本），需手動啟動 Docker daemon。可加入 `~/.bashrc` 讓每次開啟 WSL 自動啟動：

```bash
# 手動啟動
sudo service docker start

# 自動啟動：加入 ~/.bashrc 底部
echo '# Auto-start Docker daemon
if service docker status 2>&1 | grep -q "is not running"; then
  sudo service docker start > /dev/null 2>&1
fi' >> ~/.bashrc

# 設定 sudo 免密碼啟動 docker（可選，避免每次開 WSL 要輸密碼）
echo "$USER ALL=(ALL) NOPASSWD: /usr/sbin/service docker *" | sudo tee /etc/sudoers.d/docker-service
```

> **WSL 2 + systemd 說明：** 若你的 WSL 版本已啟用 systemd（Windows 11 22H2+），Docker 會自動隨系統啟動，不需要上面的 `~/.bashrc` 設定。可用 `systemctl is-active docker` 確認。

**步驟四：驗證**

```bash
docker --version            # 預期：Docker version 27.x+
docker compose version      # 預期：Docker Compose version v2.x+
docker run hello-world      # 預期：顯示 "Hello from Docker!" 成功訊息
```

**本專案中 Docker 的用途：**

```bash
# 本地測試後端 Docker 映像（確認 Dockerfile 正確再推 Render）
cd ~/projects/attendance/api
docker build -t attendance-api .
docker run -p 3000:3000 --env-file .env.development attendance-api

# 瀏覽器開啟 http://localhost:3000/api/v1/health 確認運作正常

# 測試完畢清理
docker stop $(docker ps -q)
docker rmi attendance-api
```

#### Claude Code 安裝

```bash
# 安裝 Claude Code
npm install -g @anthropic-ai/claude-code

# 驗證
claude --version

# 啟動（在專案目錄中）
cd ~/projects/attendance/api
claude
```

### 2.5 開發工具與工作流程

本專案以 **Claude Code / AI Agent** 作為主要開發工具，搭配 CLI 為主的工作流程：

**主要開發工具：**

| 工具                   | 用途                                                                | 平台          |
| ---------------------- | ------------------------------------------------------------------- | ------------- |
| Claude Code / AI Agent | 主要的程式碼撰寫、重構、Debug、文件撰寫                             | WSL           |
| 終端機（WSL Terminal） | Git 操作、npm/flutter 指令、環境管理                                | WSL           |
| VS Code + WSL Remote   | GUI 輔助檢視專案結構、Diff、除錯；從 WSL 中 `code .` 啟動即自動連接 | Windows       |
| Android Studio         | Android 模擬器啟動、Android 專案設定                                | Windows       |
| Xcode                  | iOS 模擬器、真機測試、App Store 上架                                | Mac           |
| Chrome                 | 測試管理後台 Web、Swagger API 文件                                  | Windows / Mac |

**VS Code 建議擴充套件（Windows 側安裝）：**

```
# 必裝
ms-vscode-remote.remote-wsl      # WSL Remote（讓 VS Code 直接操作 WSL 檔案系統）
dbaeumer.vscode-eslint            # ESLint 整合
esbenp.prettier-vscode            # Prettier 格式化
dart-code.dart-code               # Dart 語言支援
dart-code.flutter                 # Flutter 開發工具

# 建議
eamodio.gitlens                   # Git 進階功能
dotenv.dotenv-vscode              # .env 語法高亮
christian-kohler.path-intellisense # 路徑自動完成
```

> **提醒：** 在 WSL 終端機中執行 `code .` 會自動以 WSL Remote 模式開啟 VS Code，所有擴充套件的 Server 端會安裝在 WSL 內，不需要額外設定。

**Claude Code 工作流程建議：**

```bash
# 典型的開發流程
cd ~/projects/attendance/api
git checkout -b feature/auth-line-login   # 建立功能分支

claude                                     # 啟動 Claude Code
# → 在 Claude Code 中描述需求，由 AI 撰寫程式碼
# → Claude Code 可直接讀寫專案檔案、執行指令、跑測試

npm run lint                               # 確認程式碼品質
npm run test                               # 跑測試
git add . && git commit -m "feat(auth): 新增 LINE OAuth 2.0 登入"
git push origin feature/auth-line-login    # 推送並建立 PR
```

**Claude Code 與專案的整合提示：**

- 在專案根目錄放置 `CLAUDE.md` 檔案，記錄專案架構、技術選型、開發規範等上下文，讓 Claude Code 每次啟動都能快速理解專案
- 善用 Claude Code 的檔案讀寫能力，直接讓 AI 建立新模組、寫測試、修改設定檔
- 複雜的資料庫 Migration、API 規格等，可先用自然語言描述需求，再由 Claude Code 產出程式碼

**建議的 `CLAUDE.md` 範本（放在各 Repo 根目錄）：**

```markdown
# Attendance API - 專案上下文

## 專案概述

中小企業差勤管理系統的後端 API，使用 NestJS + TypeScript。

## 技術棧

- Runtime: Node.js 20 + NestJS
- Database: PostgreSQL (Supabase)
- Auth: JWT + LINE OAuth 2.0
- Notification: LINE Messaging API + FCM

## 目錄結構

- src/modules/ — 業務模組（auth, employees, attendance, anomaly 等）
- src/common/ — 共用模組（guards, filters, decorators）
- src/config/ — 設定檔
- src/jobs/ — 排程任務

## 開發規範

- 使用 Conventional Commits
- ESLint + Prettier 強制執行
- 所有 API 需撰寫 Swagger 文件
- Entity 使用 TypeORM decorator
```

### 2.6 環境驗證指令

所有軟體安裝完成後，分別在各環境中執行以下指令確認：

**WSL 終端機：**

```bash
# 作業系統
cat /etc/os-release   # 預期：Ubuntu 24.04 或類似
uname -r              # 預期：包含 WSL2 或 microsoft

# Node.js 與套件管理
node -v               # 預期：v20.x.x
npm -v                # 預期：10.x.x

# Flutter
flutter doctor        # 預期：核心項目打勾
flutter --version     # 預期：3.22.x 以上

# Git
git --version         # 預期：2.40+

# Claude Code
claude --version      # 預期：最新版本號

# 資料庫 Client
psql --version        # 預期：16.x

# VS Code 從 WSL 啟動
code --version        # 預期：可正常回傳版本號

# 選用
docker --version      # 預期：24.x+（若已安裝）
```

**Windows 側：**

```powershell
# Android Studio
# 開啟 Android Studio > SDK Manager 確認 SDK 34 已安裝
# 開啟 AVD Manager 確認至少有一台模擬器可啟動
```

**MacBook Pro：**

```bash
flutter doctor        # 預期：Flutter、Xcode、CocoaPods 皆打勾
xcodebuild -version   # 預期：Xcode 16.x+
pod --version         # 預期：CocoaPods 已安裝
```

---

## 3. 版本控制與 Repository 建立

### 3.1 Repository 架構策略

本專案採 **Multi-Repo**（多倉庫）架構，前後端各自獨立 Repository。對小團隊而言，Multi-Repo 的優點是部署獨立、權限好管理、CI/CD 設定單純。

| Repository 名稱    | 內容                                 | 部署目標               |
| ------------------ | ------------------------------------ | ---------------------- |
| `attendance-api`   | NestJS 後端 API + 排程服務           | Render Web Service     |
| `attendance-admin` | React 管理後台                       | Render Static Site     |
| `attendance-app`   | Flutter 行動 APP                     | App Store / Play Store |
| `attendance-docs`  | 專案文件、API 規格、會議記錄（可選） | GitHub Pages（可選）   |

### 3.2 WSL 中設定 Git 與 GitHub 認證

在建立 Repository 之前，需要先在 WSL 中完成 Git 身分設定與 GitHub 認證。

#### 步驟一：設定 Git 全域身分

```bash
# 設定你的 Git 身分（用於 commit 記錄）
git config --global user.name "你的名字"
git config --global user.email "your-email@example.com"

# 建議設定：預設分支名稱為 main
git config --global init.defaultBranch main

# 建議設定：pull 時使用 rebase 避免多餘的 merge commit
git config --global pull.rebase true

# 確認設定
git config --global --list
```

#### 步驟二：產生 SSH Key 並加入 GitHub

WSL 透過 **SSH Key** 與 GitHub 通訊（推薦），比 HTTPS + Token 方式更安全且免反覆輸入密碼：

```bash
# 產生 SSH Key（使用 ed25519 演算法，比 RSA 更安全更短）
ssh-keygen -t ed25519 -C "your-email@example.com"
# → 按 Enter 使用預設路徑 (~/.ssh/id_ed25519)
# → 設定密碼短語（passphrase）或直接 Enter 跳過

# 啟動 ssh-agent 並加入金鑰
eval "$(ssh-agent -s)"
ssh-add ~/.ssh/id_ed25519

# 複製公鑰內容（等等要貼到 GitHub）
cat ~/.ssh/id_ed25519.pub
```

將公鑰加入 GitHub：

1. 複製上面 `cat` 輸出的整段文字（以 `ssh-ed25519` 開頭）
2. 開啟瀏覽器進入 GitHub > **Settings** > **SSH and GPG keys** > **New SSH key**
   - Title：`WSL-Ubuntu`（自訂名稱，方便識別）
   - Key type：Authentication Key
   - Key：貼上公鑰
   - 點擊 **Add SSH key**

驗證 SSH 連線：

```bash
ssh -T git@github.com
# 預期回應：Hi [username]! You've been authenticated, but GitHub does not provide shell access.
```

> **SSH Key 自動載入（可選）：** 每次開啟 WSL 時 ssh-agent 不會自動啟動，可加入 `~/.bashrc`：
>
> ```bash
> echo '# Auto-start ssh-agent
> if [ -z "$SSH_AUTH_SOCK" ]; then
>   eval "$(ssh-agent -s)" > /dev/null 2>&1
>   ssh-add ~/.ssh/id_ed25519 2>/dev/null
> fi' >> ~/.bashrc
> ```

#### 步驟三：安裝 GitHub CLI（可選但推薦）

GitHub CLI（`gh`）可直接在 WSL 終端機中建立 Repo、管理 PR、查看 Issues，不需要開瀏覽器：

```bash
# 安裝 GitHub CLI
curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg | \
  sudo dd of=/usr/share/keyrings/githubcli-archive-keyring.gpg
sudo chmod go+r /usr/share/keyrings/githubcli-archive-keyring.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" | \
  sudo tee /etc/apt/sources.list.d/github-cli.list > /dev/null
sudo apt update
sudo apt install gh -y

# 登入認證（會開啟瀏覽器完成 OAuth）
gh auth login
# → 選擇 GitHub.com
# → 選擇 SSH
# → 選擇你剛才產生的 SSH Key
# → 選擇 Login with a web browser（會產生一組 code，在瀏覽器中輸入）

# 驗證
gh auth status
# 預期：Logged in to github.com as [username]
```

### 3.3 建立 Repository 並 Clone 至本地

建立 Repo 有兩種方式，擇一即可：

#### 方式 A：使用 GitHub CLI 在 WSL 中直接建立（推薦）

不需開瀏覽器，全程在終端機內完成：

```bash
cd ~/projects

# ── 建立後端 API Repo ──
gh repo create attendance-api --private --clone \
  --description "差勤管理系統 - 後端 API (NestJS)" \
  --gitignore Node --license MIT
cd attendance-api
git checkout -b dev    # 建立 dev 分支
git push -u origin dev
cd ..

# ── 建立管理後台 Repo ──
gh repo create attendance-admin --private --clone \
  --description "差勤管理系統 - 管理後台 (React)" \
  --gitignore Node --license MIT
cd attendance-admin
git checkout -b dev
git push -u origin dev
cd ..

# ── 建立行動 APP Repo ──
gh repo create attendance-app --private --clone \
  --description "差勤管理系統 - 行動 APP (Flutter)" \
  --gitignore Dart --license MIT
cd attendance-app
git checkout -b dev
git push -u origin dev
cd ..

# ── 建立文件 Repo（可選）──
gh repo create attendance-docs --private --clone \
  --description "差勤管理系統 - 專案文件"
cd attendance-docs
mkdir -p specs meeting-notes phase-plans
git checkout -b dev
git push -u origin dev
cd ..
```

完成後確認目錄結構：

```bash
ls -la ~/projects/attendance/
# 預期看到：api/  admin/  app/  docs/

# 確認每個 Repo 的 remote 設定
cd ~/projects/attendance/api && git remote -v
# 預期：origin  git@github.com:[username]/attendance-api.git (fetch/push)
```

#### 方式 B：在瀏覽器中建立，再 Clone 到 WSL

如果偏好用網頁操作：

1. 開啟瀏覽器進入 https://github.com/new
2. 依序建立四個 Repo：

| Repository name    | Visibility | .gitignore | License |
| ------------------ | ---------- | ---------- | ------- |
| `attendance-api`   | Private    | Node       | MIT     |
| `attendance-admin` | Private    | Node       | MIT     |
| `attendance-app`   | Private    | Dart       | MIT     |
| `attendance-docs`  | Private    | 無         | 無      |

3. 回到 WSL 終端機 Clone 到本地：

```bash
cd ~/projects

git clone git@github.com:[username]/attendance-api.git
git clone git@github.com:[username]/attendance-admin.git
git clone git@github.com:[username]/attendance-app.git
git clone git@github.com:[username]/attendance-docs.git

# 每個 Repo 都建立 dev 分支
for repo in attendance-api attendance-admin attendance-app attendance-docs; do
  cd ~/projects/$repo
  git checkout -b dev
  git push -u origin dev
done
```

> **MacBook Pro 端同步：** Mac 上也需要設定 SSH Key（步驟與 WSL 相同），然後 Clone 各 Repo：
>
> ```bash
> # MacBook Pro
> cd ~/projects
> git clone git@github.com:[username]/attendance-api.git
> git clone git@github.com:[username]/attendance-admin.git
> git clone git@github.com:[username]/attendance-app.git
> ```

### 3.4 分支策略

採用簡化版 Git Flow，適合小團隊：

```
main          ← 正式環境（Production），僅透過 PR 合併
  └── dev     ← 開發主線（Development），日常開發都在此
       ├── feature/xxx   ← 功能分支，完成後 PR 回 dev
       └── hotfix/xxx    ← 緊急修復，完成後 PR 回 main + dev
```

**分支規則設定（GitHub Settings > Branches > Branch protection rules）：**

```
Branch: main
  ☑ Require a pull request before merging
  ☑ Require approvals: 1（若多人開發）
  ☑ Require status checks to pass before merging
  ☑ Require branches to be up to date before merging
```

### 3.5 Commit 訊息規範

採用 Conventional Commits 格式，便於日後自動產生 Changelog：

```
<type>(<scope>): <subject>

type 類型：
  feat     新功能
  fix      Bug 修復
  docs     文件異動
  style    程式碼格式調整（不影響邏輯）
  refactor 重構
  test     測試
  chore    雜項（建置工具、CI 設定等）

範例：
  feat(auth): 新增 LINE OAuth 2.0 登入流程
  fix(attendance): 修正 GPS 圍欄判定距離計算錯誤
  chore(ci): 新增 Render 自動部署 workflow
```

---

## 4. 後端專案初始化（NestJS）

### 4.1 建立 NestJS 專案

```bash
# 安裝 NestJS CLI
npm install -g @nestjs/cli

# 建立專案（選擇 npm 或 pnpm 作為套件管理器）
nest new attendance-api --strict
cd attendance-api

# 安裝核心依賴
npm install @nestjs/config @nestjs/typeorm typeorm pg
npm install @nestjs/passport passport passport-jwt passport-local
npm install @nestjs/swagger swagger-ui-express
npm install class-validator class-transformer
npm install bcryptjs jsonwebtoken
npm install @nestjs/schedule      # 排程服務（Cron Jobs）
npm install @nestjs/bull bull     # 佇列系統（可選，用於異步任務）
npm install helmet                # 安全性 headers
npm install compression           # 回應壓縮
npm install @nestjs/throttler     # Rate Limiting

# 安裝開發依賴
npm install -D @types/bcryptjs @types/passport-jwt
npm install -D @types/compression
```

### 4.2 專案目錄結構

```
attendance-api/
├── src/
│   ├── common/                    # 共用模組
│   │   ├── decorators/            # 自訂裝飾器（如 @CurrentUser）
│   │   ├── filters/               # 例外過濾器（全域錯誤處理）
│   │   ├── guards/                # 守衛（JWT Guard、Role Guard）
│   │   ├── interceptors/          # 攔截器（日誌、回應格式化）
│   │   ├── pipes/                 # 管道（驗證、轉換）
│   │   ├── dto/                   # 共用 DTO
│   │   └── interfaces/            # 共用介面定義
│   ├── config/                    # 設定模組
│   │   ├── app.config.ts          # 應用程式設定
│   │   ├── database.config.ts     # 資料庫連線設定
│   │   ├── jwt.config.ts          # JWT 設定
│   │   ├── line.config.ts         # LINE API 設定
│   │   └── firebase.config.ts     # Firebase 設定
│   ├── modules/                   # 業務模組（每個模組獨立資料夾）
│   │   ├── auth/                  # 身分認證模組
│   │   │   ├── auth.module.ts
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── strategies/        # Passport 策略
│   │   │   │   ├── jwt.strategy.ts
│   │   │   │   ├── local.strategy.ts
│   │   │   │   └── line.strategy.ts    # LINE OAuth 策略
│   │   │   └── dto/
│   │   │       ├── login.dto.ts
│   │   │       ├── line-login.dto.ts
│   │   │       └── bind-line.dto.ts
│   │   ├── employees/             # 員工管理模組
│   │   │   ├── employees.module.ts
│   │   │   ├── employees.controller.ts
│   │   │   ├── employees.service.ts
│   │   │   ├── entities/
│   │   │   │   └── employee.entity.ts
│   │   │   └── dto/
│   │   ├── departments/           # 部門管理模組
│   │   ├── attendance/            # 出勤打卡模組
│   │   ├── leaves/                # 請假模組
│   │   ├── overtime/              # 加班模組
│   │   ├── anomaly/               # 異常偵測模組
│   │   │   ├── anomaly.module.ts
│   │   │   ├── anomaly.service.ts     # 異常偵測引擎
│   │   │   ├── anomaly.controller.ts
│   │   │   ├── rules/                 # 異常規則定義
│   │   │   │   ├── late.rule.ts
│   │   │   │   ├── early-leave.rule.ts
│   │   │   │   ├── missing-clock.rule.ts
│   │   │   │   ├── absent.rule.ts
│   │   │   │   └── gps-anomaly.rule.ts
│   │   │   └── dto/
│   │   ├── notifications/         # 通知模組
│   │   │   ├── notifications.module.ts
│   │   │   ├── notifications.service.ts
│   │   │   ├── channels/
│   │   │   │   ├── line.channel.ts     # LINE Messaging API
│   │   │   │   └── fcm.channel.ts      # Firebase Cloud Messaging
│   │   │   └── templates/              # 通知訊息範本
│   │   ├── reports/               # 報表模組
│   │   ├── holidays/              # 行事曆模組
│   │   └── settings/              # 系統設定模組
│   ├── database/                  # 資料庫相關
│   │   ├── migrations/            # Migration 檔案（Phase 1 開始建立）
│   │   └── seeds/                 # 種子資料（初始假別、國定假日等）
│   ├── jobs/                      # 排程任務
│   │   ├── daily-settlement.job.ts     # 每日出勤結算
│   │   ├── anomaly-detection.job.ts    # 異常偵測排程
│   │   └── reminder.job.ts             # 提醒通知排程
│   ├── app.module.ts              # 根模組
│   └── main.ts                    # 進入點
├── test/                          # 測試檔案
│   ├── unit/
│   └── e2e/
├── .env.example                   # 環境變數範本
├── .eslintrc.js                   # ESLint 設定
├── .prettierrc                    # Prettier 設定
├── .gitignore
├── nest-cli.json
├── tsconfig.json
├── tsconfig.build.json
├── package.json
├── Dockerfile                     # Docker 容器設定（Render 部署用）
├── render.yaml                    # Render Blueprint（IaC）
└── README.md
```

### 4.3 基礎設定檔

#### `.env.example`

```env
# ===== Application =====
NODE_ENV=development
PORT=3000
API_PREFIX=api/v1

# ===== Database (Supabase PostgreSQL) =====
DB_HOST=db.xxxxxxxxxxxx.supabase.co
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=your_supabase_db_password
DB_NAME=postgres
DB_SSL=true

# ===== JWT =====
JWT_SECRET=your_jwt_secret_key_min_32_chars
JWT_EXPIRES_IN=24h
JWT_REFRESH_SECRET=your_refresh_secret_key_min_32_chars
JWT_REFRESH_EXPIRES_IN=7d

# ===== LINE Login (OAuth 2.0) =====
LINE_CHANNEL_ID=your_line_login_channel_id
LINE_CHANNEL_SECRET=your_line_login_channel_secret
LINE_CALLBACK_URL=https://attendance-api.onrender.com/api/v1/auth/line/callback

# ===== LINE Messaging API =====
LINE_MESSAGING_CHANNEL_ACCESS_TOKEN=your_line_messaging_channel_access_token
LINE_MESSAGING_CHANNEL_SECRET=your_line_messaging_channel_secret

# ===== Firebase (FCM) =====
FIREBASE_PROJECT_ID=your_firebase_project_id
FIREBASE_PRIVATE_KEY=your_firebase_private_key
FIREBASE_CLIENT_EMAIL=your_firebase_client_email

# ===== CORS =====
CORS_ORIGINS=http://localhost:5173,https://attendance-admin-y4eu.onrender.com

# ===== Encryption (for sensitive data in DB) =====
ENCRYPTION_KEY=your_aes_256_encryption_key_32_chars

# ===== Supabase Storage（外勤打卡照片上傳）=====
# 取得方式：Supabase Dashboard → Project Settings → API
# 使用既有 bucket: profile-photos（Public），外勤照片存放於 remote-clocks/ 子目錄
SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

#### `tsconfig.json`（關鍵調整）

```json
{
  "compilerOptions": {
    "module": "commonjs",
    "declaration": true,
    "removeComments": true,
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true,
    "allowSyntheticDefaultImports": true,
    "target": "ES2021",
    "sourceMap": true,
    "outDir": "./dist",
    "baseUrl": "./",
    "incremental": true,
    "skipLibCheck": true,
    "strict": true,
    "strictNullChecks": true,
    "noImplicitAny": true,
    "forceConsistentCasingInFileNames": true,
    "noFallthroughCasesInSwitch": true,
    "paths": {
      "@common/*": ["src/common/*"],
      "@config/*": ["src/config/*"],
      "@modules/*": ["src/modules/*"],
      "@database/*": ["src/database/*"],
      "@jobs/*": ["src/jobs/*"]
    }
  }
}
```

#### `.eslintrc.js`

```javascript
module.exports = {
  parser: "@typescript-eslint/parser",
  parserOptions: {
    project: "tsconfig.json",
    tsconfigRootDir: __dirname,
    sourceType: "module",
  },
  plugins: ["@typescript-eslint/eslint-plugin"],
  extends: [
    "plugin:@typescript-eslint/recommended",
    "plugin:prettier/recommended",
  ],
  root: true,
  env: {
    node: true,
    jest: true,
  },
  ignorePatterns: [".eslintrc.js"],
  rules: {
    "@typescript-eslint/interface-name-prefix": "off",
    "@typescript-eslint/explicit-function-return-type": "warn",
    "@typescript-eslint/explicit-module-boundary-types": "warn",
    "@typescript-eslint/no-explicit-any": "warn",
    "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
  },
};
```

#### `.prettierrc`

```json
{
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 100,
  "tabWidth": 2,
  "semi": true,
  "bracketSpacing": true,
  "arrowParens": "always",
  "endOfLine": "lf"
}
```

### 4.4 基礎程式碼骨架

#### `src/main.ts`

```typescript
import { NestFactory } from "@nestjs/core";
import { ValidationPipe, Logger } from "@nestjs/common";
import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import * as compression from "compression";
import helmet from "helmet";
import { AppModule } from "./app.module";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const logger = new Logger("Bootstrap");

  // 安全性
  app.use(helmet());
  app.use(compression());

  // CORS
  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(",") || ["http://localhost:5173"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    credentials: true,
  });

  // 全域路由前綴
  const apiPrefix = process.env.API_PREFIX || "api/v1";
  app.setGlobalPrefix(apiPrefix);

  // 全域驗證管道
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // 自動移除未定義的屬性
      forbidNonWhitelisted: true, // 有未定義屬性時拋錯
      transform: true, // 自動型別轉換
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Swagger API 文件（僅在非 Production 啟用）
  if (process.env.NODE_ENV !== "production") {
    const config = new DocumentBuilder()
      .setTitle("差勤管理系統 API")
      .setDescription("中小企業差勤管理系統 RESTful API 文件")
      .setVersion("1.0")
      .addBearerAuth()
      .addTag("auth", "身分認證（含 LINE OAuth）")
      .addTag("employees", "員工管理")
      .addTag("departments", "部門管理")
      .addTag("attendance", "出勤打卡")
      .addTag("leaves", "請假管理")
      .addTag("overtime", "加班管理")
      .addTag("anomalies", "異常偵測與管理")
      .addTag("reports", "報表")
      .addTag("notifications", "通知")
      .addTag("settings", "系統設定")
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup("api-docs", app, document);
    logger.log(
      `Swagger 文件已啟用：http://localhost:${process.env.PORT || 3000}/api-docs`,
    );
  }

  const port = process.env.PORT || 3000;
  await app.listen(port);
  logger.log(`應用程式已啟動：http://localhost:${port}/${apiPrefix}`);
}

bootstrap();
```

#### `src/app.module.ts`（Phase 0 精簡版，僅含基礎模組）

```typescript
import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ThrottlerModule } from "@nestjs/throttler";
import { ScheduleModule } from "@nestjs/schedule";

@Module({
  imports: [
    // 環境變數
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: `.env.${process.env.NODE_ENV || "development"}`,
    }),

    // Rate Limiting
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 60 秒
        limit: 100, // 每 60 秒最多 100 次請求
      },
    ]),

    // 排程模組
    ScheduleModule.forRoot(),

    // 資料庫連線（僅建立連線，不建立 Schema）
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: "postgres",
        host: config.get<string>("DB_HOST"),
        port: config.get<number>("DB_PORT", 5432),
        username: config.get<string>("DB_USERNAME"),
        password: config.get<string>("DB_PASSWORD"),
        database: config.get<string>("DB_NAME"),
        ssl:
          config.get<string>("DB_SSL") === "true"
            ? { rejectUnauthorized: false }
            : false,
        autoLoadEntities: true,
        synchronize: false, // 永遠不要在 Production 開啟
        logging: config.get<string>("NODE_ENV") === "development",
      }),
    }),

    // Phase 1 起逐步加入業務模組：
    // AuthModule,
    // EmployeesModule,
    // DepartmentsModule,
    // AttendanceModule,
    // LeavesModule,
    // OvertimeModule,
    // AnomalyModule,
    // NotificationsModule,
    // ReportsModule,
    // SettingsModule,
  ],
})
export class AppModule {}
```

### 4.5 Dockerfile

```dockerfile
# ===== Build Stage =====
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# ===== Production Stage =====
FROM node:20-alpine AS production
WORKDIR /app

# 安全性：以非 root 使用者執行
RUN addgroup -g 1001 -S appgroup && \
    adduser -S appuser -u 1001 -G appgroup

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package*.json ./

USER appuser
EXPOSE 3000

CMD ["node", "dist/main"]
```

### 4.6 健康檢查端點

在 Phase 0 階段建立一個基礎的健康檢查端點，用於 Render 的 Health Check 以及日常監控：

建立 `src/health/health.controller.ts`：

```typescript
import { Controller, Get } from "@nestjs/common";

@Controller("health")
export class HealthController {
  @Get()
  check() {
    return {
      status: "ok",
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || "development",
      version: process.env.npm_package_version || "0.0.1",
    };
  }
}
```

部署後可透過 `GET /api/v1/health` 確認服務運作正常。

---

## 5. 前端專案初始化 — 管理後台（React）

### 5.1 建立 React 專案

```bash
# 使用 Vite 建立 React + TypeScript 專案
npm create vite@latest attendance-admin -- --template react-ts
cd attendance-admin

# 安裝核心依賴
npm install antd @ant-design/icons          # UI 框架
npm install react-router-dom                # 路由
npm install axios                           # HTTP Client
npm install dayjs                           # 日期處理（Ant Design 5 內建使用）
npm install zustand                         # 輕量狀態管理
npm install @tanstack/react-query           # 伺服器狀態管理 / API 快取

# 安裝開發依賴
npm install -D @types/node
npm install -D eslint @typescript-eslint/parser @typescript-eslint/eslint-plugin
npm install -D prettier eslint-plugin-prettier eslint-config-prettier
```

### 5.2 專案目錄結構

```
attendance-admin/
├── public/
│   └── favicon.ico
├── src/
│   ├── api/                       # API 呼叫層
│   │   ├── client.ts              # Axios 實例（含 JWT 攔截器）
│   │   ├── auth.api.ts
│   │   ├── employees.api.ts
│   │   ├── attendance.api.ts
│   │   ├── leaves.api.ts
│   │   ├── overtime.api.ts
│   │   ├── anomaly.api.ts
│   │   └── reports.api.ts
│   ├── components/                # 共用元件
│   │   ├── Layout/                # 後台框架 Layout
│   │   │   ├── MainLayout.tsx     # 含 Sider + Header + Content
│   │   │   └── AuthLayout.tsx     # 登入頁 Layout
│   │   ├── AnomalyBadge/          # 異常標示元件
│   │   ├── StatusTag/             # 狀態標籤元件
│   │   └── ExportButton/          # 匯出按鈕元件
│   ├── pages/                     # 頁面
│   │   ├── Login/
│   │   ├── Dashboard/             # 儀表板首頁
│   │   ├── Employees/             # 員工管理
│   │   ├── Departments/           # 部門管理
│   │   ├── Attendance/            # 出勤總覽
│   │   ├── Anomalies/             # 異常管理儀表板
│   │   ├── Leaves/                # 請假管理 / 簽核
│   │   ├── Overtime/              # 加班管理 / 簽核
│   │   ├── Reports/               # 報表中心
│   │   ├── Holidays/              # 行事曆管理
│   │   └── Settings/              # 系統設定
│   ├── hooks/                     # 自訂 Hooks
│   │   ├── useAuth.ts
│   │   └── useAnomalyStats.ts
│   ├── stores/                    # Zustand 狀態
│   │   ├── authStore.ts
│   │   └── settingsStore.ts
│   ├── utils/                     # 工具函式
│   │   ├── constants.ts           # 常數定義（異常類型、狀態碼等）
│   │   ├── formatters.ts          # 格式化函式（日期、時間、金額）
│   │   └── anomalyColors.ts       # 異常類型色彩對應
│   ├── types/                     # TypeScript 型別定義
│   │   ├── employee.ts
│   │   ├── attendance.ts
│   │   ├── anomaly.ts
│   │   └── common.ts
│   ├── router/                    # 路由設定
│   │   └── index.tsx
│   ├── App.tsx
│   ├── main.tsx
│   └── vite-env.d.ts
├── .env.example
├── .eslintrc.cjs
├── .prettierrc
├── .gitignore
├── index.html
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
└── package.json
```

### 5.3 Axios 攔截器範本（`src/api/client.ts`）

```typescript
import axios from "axios";

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api/v1",
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

// Request 攔截器：自動帶入 JWT Token
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response 攔截器：處理 401 自動刷新 Token
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshToken = localStorage.getItem("refresh_token");
        const { data } = await axios.post(
          `${import.meta.env.VITE_API_BASE_URL}/auth/refresh`,
          { refreshToken },
        );
        localStorage.setItem("access_token", data.accessToken);
        originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;
        return apiClient(originalRequest);
      } catch {
        localStorage.clear();
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  },
);

export default apiClient;
```

### 5.4 管理後台 `.env.example`

```env
# ===== API =====
VITE_API_BASE_URL=http://localhost:3000/api/v1

# ===== LINE Login（管理後台通常不需要 LINE 登入，但預留）=====
# VITE_LINE_LOGIN_URL=https://access.line.me/oauth2/v2.1/authorize

# ===== App Info =====
VITE_APP_TITLE=差勤管理系統
VITE_APP_VERSION=1.0.0
```

---

## 6. 前端專案初始化 — 行動 APP（Flutter）

### 6.1 建立 Flutter 專案

```bash
# 建立 Flutter 專案
flutter create --org com.yourcompany attendance_app
cd attendance_app

# 確認環境
flutter doctor
flutter run   # 在模擬器上測試空白 APP 可啟動
```

### 6.2 核心依賴套件（`pubspec.yaml`）

```yaml
dependencies:
  flutter:
    sdk: flutter
  cupertino_icons: ^1.0.8

  # 狀態管理
  flutter_riverpod: ^2.5.1
  riverpod_annotation: ^2.3.5

  # 網路請求
  dio: ^5.4.3+1
  retrofit: ^4.1.0

  # 本地儲存
  shared_preferences: ^2.2.3 # 輕量 Key-Value
  flutter_secure_storage: ^9.0.0 # 安全儲存（Token）

  # 路由
  go_router: ^14.2.0

  # UI 元件
  flutter_screenutil: ^5.9.0 # 螢幕適配
  cached_network_image: ^3.3.1 # 圖片快取
  shimmer: ^3.0.0 # 載入骨架效果

  # 日期時間
  intl: ^0.19.0

  # 定位與地圖
  geolocator: ^12.0.0 # GPS 定位
  geocoding: ^3.0.0

  # LINE SDK
  flutter_line_sdk: ^2.3.6 # LINE Login

  # Firebase
  firebase_core: ^2.31.0
  firebase_messaging: ^14.9.1 # FCM 推播

  # 其他
  permission_handler: ^11.3.1 # 權限請求
  connectivity_plus: ^6.0.3 # 網路狀態偵測
  url_launcher: ^6.2.6
  json_annotation: ^4.9.0

dev_dependencies:
  flutter_test:
    sdk: flutter
  flutter_lints: ^4.0.0
  build_runner: ^2.4.9
  json_serializable: ^6.8.0
  retrofit_generator: ^8.1.0
  riverpod_generator: ^2.4.0
```

### 6.3 專案目錄結構

```
attendance_app/
├── android/                       # Android 原生設定
├── ios/                           # iOS 原生設定
├── lib/
│   ├── core/                      # 核心層
│   │   ├── config/
│   │   │   ├── app_config.dart        # 環境設定
│   │   │   ├── api_config.dart        # API 端點
│   │   │   └── theme_config.dart      # 主題色彩
│   │   ├── network/
│   │   │   ├── dio_client.dart        # Dio HTTP Client（含 JWT 攔截器）
│   │   │   └── api_exception.dart     # API 錯誤處理
│   │   ├── storage/
│   │   │   ├── secure_storage.dart    # Token 安全儲存
│   │   │   └── local_storage.dart     # 一般偏好設定
│   │   ├── services/
│   │   │   ├── location_service.dart  # GPS 定位服務
│   │   │   ├── line_auth_service.dart # LINE Login 服務
│   │   │   ├── fcm_service.dart       # FCM 推播服務
│   │   │   └── notification_service.dart
│   │   └── utils/
│   │       ├── date_utils.dart
│   │       ├── validators.dart
│   │       └── anomaly_helpers.dart   # 異常類型色彩/圖標對應
│   ├── features/                  # 功能模組（Feature-First 架構）
│   │   ├── auth/
│   │   │   ├── data/              # 資料層（Repository、API）
│   │   │   ├── domain/            # 領域層（Entity、Use Case）
│   │   │   └── presentation/      # 展示層（頁面、Widget）
│   │   │       ├── login_page.dart
│   │   │       ├── line_binding_page.dart
│   │   │       └── widgets/
│   │   ├── clock_in/              # 打卡
│   │   │   ├── data/
│   │   │   ├── domain/
│   │   │   └── presentation/
│   │   │       ├── clock_in_page.dart
│   │   │       └── widgets/
│   │   │           └── clock_button.dart
│   │   ├── attendance/            # 個人出勤查詢
│   │   │   └── presentation/
│   │   │       ├── attendance_calendar_page.dart
│   │   │       └── widgets/
│   │   │           └── day_cell.dart       # 含異常色彩標示
│   │   ├── anomaly/               # 異常紀錄中心
│   │   │   └── presentation/
│   │   │       ├── anomaly_list_page.dart
│   │   │       ├── anomaly_detail_page.dart
│   │   │       └── widgets/
│   │   │           ├── anomaly_badge.dart
│   │   │           └── quick_fix_sheet.dart  # 一鍵修正 BottomSheet
│   │   ├── leaves/                # 請假
│   │   ├── overtime/              # 加班
│   │   ├── makeup/                # 補卡
│   │   └── profile/               # 個人資料
│   ├── shared/                    # 共用 Widget
│   │   ├── widgets/
│   │   │   ├── app_bar.dart
│   │   │   ├── loading_indicator.dart
│   │   │   └── status_chip.dart
│   │   └── providers/             # 全域 Provider
│   ├── router/
│   │   └── app_router.dart        # GoRouter 路由設定
│   └── main.dart                  # 進入點
├── assets/
│   ├── images/
│   └── fonts/
├── test/
├── pubspec.yaml
├── analysis_options.yaml
└── README.md
```

### 6.4 Android 設定注意事項

**`android/app/build.gradle`** — 最低 SDK 版本：

```gradle
android {
    compileSdkVersion 34
    defaultConfig {
        minSdkVersion 23        // LINE SDK 要求最低 23
        targetSdkVersion 34
    }
}
```

**`android/app/src/main/AndroidManifest.xml`** — 權限宣告：

```xml
<!-- GPS 定位（打卡用）-->
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />

<!-- 網路 -->
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />

<!-- Wi-Fi SSID 讀取（打卡驗證用）-->
<uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
<uses-permission android:name="android.permission.CHANGE_WIFI_STATE" />

<!-- 相機（外勤打卡附照片）-->
<uses-permission android:name="android.permission.CAMERA" />
```

### 6.5 iOS 設定注意事項

> **iOS 開發環境：** 以下 `Info.plist` 設定可在 WSL 中直接編輯（純文字 XML 檔案）。iOS 的編譯與模擬器測試在 MacBook Pro + Xcode 中進行。

**`ios/Runner/Info.plist`** — 權限說明文字：

```xml
<!-- GPS 定位 -->
<key>NSLocationWhenInUseUsageDescription</key>
<string>差勤系統需要您的位置資訊以完成打卡作業</string>
<key>NSLocationAlwaysUsageDescription</key>
<string>差勤系統需要您的位置資訊以完成打卡作業</string>

<!-- 相機 -->
<key>NSCameraUsageDescription</key>
<string>外勤打卡時需要拍攝現場照片作為佐證</string>

<!-- 相簿 -->
<key>NSPhotoLibraryUsageDescription</key>
<string>上傳請假附件（如診斷證明）時需要存取相簿</string>
```

**LINE Login iOS 設定（`Info.plist`）：**

```xml
<key>CFBundleURLTypes</key>
<array>
  <dict>
    <key>CFBundleTypeRole</key>
    <string>Editor</string>
    <key>CFBundleURLSchemes</key>
    <array>
      <string>line3rdp.$(PRODUCT_BUNDLE_IDENTIFIER)</string>
    </array>
  </dict>
</array>
<key>LSApplicationQueriesSchemes</key>
<array>
  <string>lineauth2</string>
</array>
```

---

## 7. 雲端平台設定 — Render

### 7.1 建立帳號與專案

1. 前往 https://render.com 註冊帳號（建議用 GitHub 帳號直接登入）
2. 連結 GitHub 帳號並授權存取 `attendance-api` 和 `attendance-admin` Repo

### 7.2 部署後端 API（Web Service）

在 Render Dashboard 建立新的 Web Service：

| 設定項目          | 值                                        |
| ----------------- | ----------------------------------------- |
| Name              | `attendance-api`                          |
| Region            | Singapore（離台灣最近）                   |
| Branch            | `main`                                    |
| Runtime           | Docker（使用專案內的 Dockerfile）         |
| Instance Type     | Free（起步）→ 穩定後升級 Starter（$7/月） |
| Health Check Path | `/api/v1/health`                          |

**Environment Variables** — 在 Render Dashboard 中設定（對應 `.env.example` 的各項）。

### 7.3 部署管理後台（Static Site）

| 設定項目               | 值                             |
| ---------------------- | ------------------------------ |
| Name                   | `attendance-admin`             |
| Branch                 | `main`                         |
| Build Command          | `npm install && npm run build` |
| Publish Directory      | `dist`                         |
| Redirect/Rewrite Rules | `/* → /index.html`（SPA 路由） |

### 7.4 Render Blueprint（`render.yaml`）

放在 `attendance-api` Repo 根目錄，可一鍵建立所有服務：

```yaml
services:
  # 後端 API
  - type: web
    name: attendance-api
    runtime: docker
    region: singapore
    plan: free
    branch: main
    healthCheckPath: /api/v1/health
    envVars:
      - key: NODE_ENV
        value: production
      - key: PORT
        value: "3000"
      - key: DB_HOST
        sync: false
      - key: DB_PASSWORD
        sync: false
      - key: JWT_SECRET
        generateValue: true
      - key: JWT_REFRESH_SECRET
        generateValue: true

  # 管理後台
  - type: web
    name: attendance-admin
    runtime: static
    region: singapore
    branch: main
    buildCommand: npm install && npm run build
    staticPublishPath: ./dist
    routes:
      - type: rewrite
        source: /*
        destination: /index.html
```

### 7.5 免費方案注意事項

Render 免費方案的 Web Service 在 15 分鐘無流量後會自動休眠，下次請求會有 30~60 秒的冷啟動延遲。應對策略：

- 開發/測試階段：可接受，不影響功能驗證
- 正式上線後：升級至 Starter Plan（$7/月）即可保持常駐
- 過渡期方案：可設定外部 Cron（如 cron-job.org 免費服務）每 10 分鐘 ping 一次 Health Check 端點保持喚醒（但 Render 不建議此做法，可能被限制）

---

## 8. 資料庫服務設定 — Supabase

### 8.1 建立 Supabase 專案

1. 前往 https://supabase.com 註冊帳號
2. 建立新 Project：
   - **Project Name**: `attendance-system`
   - **Database Password**: 設定強密碼並妥善保存（此為 PostgreSQL 的 `postgres` 使用者密碼）
   - **Region**: Southeast Asia (Singapore)
   - **Pricing Plan**: Free（起步）

### 8.2 取得連線資訊

在 Supabase Dashboard > Project Settings > Database 頁面取得：

```
Host:     db.xxxxxxxxxxxx.supabase.co
Port:     5432（預設）或 6543（Connection Pooler，建議使用）
Database: postgres
User:     postgres
Password: [你設定的密碼]
```

> **建議使用 Connection Pooler（Port 6543）：** Supabase 免費方案直連有連線數限制，透過 Connection Pooler 可以更有效地管理連線，適合 Serverless 或多實例部署場景。

### 8.3 本階段僅驗證連線

Phase 0 **不建立任何資料表**，僅確認後端可成功連線至 Supabase PostgreSQL：

```bash
# 方法 1：使用 psql CLI 驗證
psql "postgresql://postgres:[PASSWORD]@db.xxxxxxxxxxxx.supabase.co:5432/postgres"

# 連線成功後輸入以下指令確認
SELECT version();    -- 應回傳 PostgreSQL 版本
SELECT now();        -- 應回傳目前時間
\q                   -- 離開

# 方法 2：啟動 NestJS 後端，觀察 console 是否出現連線成功訊息
cd attendance-api
npm run start:dev
# 觀察是否有 TypeORM 連線成功的 log
```

### 8.4 Supabase Storage 設定

在 Supabase Dashboard > Storage 建立 Bucket：

| Bucket 名稱         | 用途                      | 公開/私有              |
| ------------------- | ------------------------- | ---------------------- |
| `leave-attachments` | 請假附件（診斷書等）      | Private（需 JWT 存取） |
| `profile-photos`    | 員工大頭照 + 外勤打卡照片 | Public                 |

> `profile-photos` Bucket 中，外勤打卡照片存放於 `remote-clocks/{date}/` 子目錄。

> Storage 的 Bucket 現在就可以先建好，不影響資料庫 Schema 規劃。

### 8.5 免費方案規格

| 項目           | 免費方案限制          | 20 人企業預估用量              |
| -------------- | --------------------- | ------------------------------ |
| 資料庫空間     | 500 MB                | 數年內足夠（純文字資料量極小） |
| Storage        | 1 GB                  | 足夠（請假附件為主）           |
| 頻寬           | 5 GB / 月             | 綽綽有餘                       |
| API 請求       | 無限制                | —                              |
| 即時連線       | 200 concurrent        | 遠超需求                       |
| Edge Functions | 500K invocations / 月 | 不使用                         |
| 自動備份       | 每日（保留 7 天）     | 足夠                           |

---

## 9. LINE Developer Console 設定

### 9.1 建立 LINE Provider 與 Channel

#### 步驟一：建立 Provider

1. 前往 https://developers.line.biz/console/ 登入
2. 點擊「Create a new provider」
3. Provider Name 輸入公司名稱（如 `YourCompany`）

#### 步驟二：建立 LINE Login Channel

| 設定項目            | 值                     |
| ------------------- | ---------------------- |
| Channel Type        | LINE Login             |
| Channel Name        | 差勤管理系統           |
| Channel Description | 公司差勤打卡與請假管理 |
| App types           | ☑ Web app ☑ Mobile app |
| Email address       | 管理者信箱             |

建立完成後記錄：

- **Channel ID** → 填入後端 `.env` 的 `LINE_CHANNEL_ID`
- **Channel Secret** → 填入後端 `.env` 的 `LINE_CHANNEL_SECRET`

#### 步驟三：設定 LINE Login 回呼網址

在 LINE Login Channel > Basic settings > Callback URL 新增：

```
# 開發環境
http://localhost:3000/api/v1/auth/line/callback

# 測試/正式環境（Render 子網域）
https://attendance-api.onrender.com/api/v1/auth/line/callback

# ※ 日後申請自訂網域時，再新增一組對應的 Callback URL
```

#### 步驟四：啟用 OpenID Connect

LINE Login Channel > Basic settings > 最下方：

- **OpenID Connect**: 開啟
- 這樣才能在登入時取得使用者的 email（需在 scope 中加入 `openid email profile`）

#### 步驟五：申請 Email 權限

LINE Login Channel > 「Email address permission」申請：

- 需提交簡短的使用理由（如：用於員工帳號綁定驗證）
- 審核通常 1~3 個工作天

### 9.2 建立 LINE Messaging API Channel

#### 步驟一：建立 Channel

在同一個 Provider 下建立：

| 設定項目            | 值                  |
| ------------------- | ------------------- |
| Channel Type        | Messaging API       |
| Channel Name        | [公司名稱] 差勤助手 |
| Channel Description | 差勤打卡提醒與通知  |
| Category            | 企業內部工具        |
| Subcategory         | 人事管理            |

#### 步驟二：取得 Channel Access Token

Messaging API Channel > Messaging API tab > Channel access token：

- 點擊「Issue」產生 Long-lived Channel Access Token
- 記錄 Token → 填入後端 `.env` 的 `LINE_MESSAGING_CHANNEL_ACCESS_TOKEN`
- 記錄 Channel Secret → 填入 `LINE_MESSAGING_CHANNEL_SECRET`

#### 步驟三：設定 Webhook

Messaging API Channel > Messaging API tab > Webhook settings：

```
Webhook URL: https://attendance-api.onrender.com/api/v1/notifications/line/webhook

☑ Use webhook: 開啟
```

> **Phase 0 先設定 Webhook URL 但不實作處理邏輯**，Webhook handler 將在 Phase 4 開發通知模組時實作。日後切換自訂網域時，記得回來更新此 URL。

#### 步驟四：停用自動回覆

Messaging API Channel > Messaging API tab > LINE Official Account features：

- 點擊「Edit」進入 LINE Official Account Manager
- 回應設定 > 自動回應訊息：**停用**
- 加入好友的歡迎訊息：**停用**（或自訂歡迎訊息）

### 9.3 LINE Official Account 設定

進入 https://manager.line.biz ：

1. 選擇剛才建立的「[公司名稱] 差勤助手」帳號
2. 設定 > 帳號設定：
   - 大頭貼：上傳公司 Logo 或差勤系統圖示
   - 狀態訊息：如「公司差勤管理系統通知」
3. 方案確認：免費方案（Light Plan），每月 500 則免費訊息

### 9.4 LINE 設定彙整

完成後應取得以下資訊，全部記錄於安全位置：

```
# LINE Login
LINE_CHANNEL_ID=1234567890
LINE_CHANNEL_SECRET=abcdef1234567890abcdef1234567890
LINE_CALLBACK_URL=https://attendance-api.onrender.com/api/v1/auth/line/callback

# LINE Messaging API
LINE_MESSAGING_CHANNEL_ACCESS_TOKEN=xxxxxxxxxxxxxxxxxxxx...
LINE_MESSAGING_CHANNEL_SECRET=yyyyyyyyyyyyyyyy
LINE_MESSAGING_WEBHOOK_URL=https://attendance-api.onrender.com/api/v1/notifications/line/webhook
```

> **安全提醒：** 以上所有 Secret 與 Token 僅存放於 Render 的環境變數中，絕不寫入程式碼或提交至 Git。

---

## 10. Firebase 專案設定（FCM 推播）

### 10.1 建立 Firebase 專案

1. 前往 https://console.firebase.google.com
2. 「新增專案」：
   - 專案名稱：`attendance-system`
   - Google Analytics：可選擇不啟用（差勤系統通常不需要）
3. 等待專案建立完成

### 10.2 新增 Android APP

Firebase Console > 專案設定 > 一般 > 您的應用程式 > 新增 Android：

| 項目             | 值                                                      |
| ---------------- | ------------------------------------------------------- |
| Android 套件名稱 | `com.yourcompany.attendance_app`（與 Flutter 專案一致） |
| 應用程式暱稱     | 差勤管理 APP                                            |
| SHA-1 憑證指紋   | 開發用：`cd android && ./gradlew signingReport` 取得    |

下載 `google-services.json` 並放置於：

```
attendance_app/android/app/google-services.json
```

### 10.3 新增 iOS APP

Firebase Console > 專案設定 > 新增 iOS：

| 項目            | 值                                               |
| --------------- | ------------------------------------------------ |
| Apple Bundle ID | `com.yourcompany.attendanceApp`（與 Xcode 一致） |
| 應用程式暱稱    | 差勤管理 APP                                     |

下載 `GoogleService-Info.plist` 並放置於：

```
attendance_app/ios/Runner/GoogleService-Info.plist
```

### 10.4 產生 Server 端金鑰（後端推播用）

Firebase Console > 專案設定 > 服務帳戶 > Firebase Admin SDK：

1. 點擊「產生新的私密金鑰」
2. 下載 JSON 檔案（內含 `project_id`、`private_key`、`client_email`）
3. 將這三個值填入後端 `.env`：

```env
FIREBASE_PROJECT_ID=attendance-system-xxxxx
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@attendance-system-xxxxx.iam.gserviceaccount.com
```

> **安全提醒：** 此 JSON 檔案擁有完整的 Firebase 管理權限，下載後僅從中提取需要的欄位填入環境變數，原始 JSON 檔案不要提交至 Git，用完後建議刪除本地副本。

### 10.5 Flutter 端 FCM 初始化

在 `lib/main.dart` 中加入 Firebase 初始化（Phase 0 先確認可初始化，推播邏輯 Phase 4 再實作）：

```dart
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';

// 背景訊息處理（必須是頂層函式）
@pragma('vm:entry-point')
Future<void> _firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  await Firebase.initializeApp();
  // Phase 4 再實作背景通知處理邏輯
}

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp();
  FirebaseMessaging.onBackgroundMessage(_firebaseMessagingBackgroundHandler);

  // 取得 FCM Token（Phase 4 再串接至後端）
  final fcmToken = await FirebaseMessaging.instance.getToken();
  debugPrint('FCM Token: $fcmToken');

  runApp(const MyApp());
}
```

---

## 11. CI/CD 自動化部署

### 11.1 後端 CI/CD（GitHub Actions）

建立 `.github/workflows/api-ci.yml`：

```yaml
name: API CI/CD

on:
  push:
    branches: [main, dev]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: "20"
          cache: "npm"

      - name: Install dependencies
        run: npm ci

      - name: Lint check
        run: npm run lint

      - name: Type check
        run: npx tsc --noEmit

      - name: Run unit tests
        run: npm run test
        env:
          NODE_ENV: test

      - name: Build check
        run: npm run build

  # Render 自動部署由 Render 的 GitHub 整合觸發
  # 當 main 分支有新 commit 時，Render 會自動重新部署
  # 此處不需要額外的部署步驟
```

### 11.2 管理後台 CI/CD（GitHub Actions）

建立 `.github/workflows/admin-ci.yml`：

```yaml
name: Admin CI/CD

on:
  push:
    branches: [main, dev]
  pull_request:
    branches: [main]

jobs:
  test-and-build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: "20"
          cache: "npm"

      - name: Install dependencies
        run: npm ci

      - name: Lint check
        run: npm run lint

      - name: Type check
        run: npx tsc --noEmit

      - name: Build
        run: npm run build
        env:
          VITE_API_BASE_URL: ${{ secrets.VITE_API_BASE_URL }}
```

### 11.3 Flutter APP CI（GitHub Actions）

建立 `.github/workflows/app-ci.yml`：

```yaml
name: Flutter CI

on:
  push:
    branches: [main, dev]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Setup Flutter
        uses: subosito/flutter-action@v2
        with:
          flutter-version: "3.22.0"
          channel: "stable"
          cache: true

      - name: Install dependencies
        run: flutter pub get

      - name: Analyze code
        run: flutter analyze

      - name: Run tests
        run: flutter test
```

### 11.4 部署流程總覽

```
開發者 push 到 dev 分支
    ↓
GitHub Actions 自動執行 Lint + Test + Build
    ↓
PR 合併至 main 分支
    ↓
┌─────────────────────────────────────┐
│  Render 自動偵測 main 分支變更       │
│  → 自動重新部署後端 API              │
│  → 自動重新部署管理後台 Static Site   │
└─────────────────────────────────────┘
    ↓
Flutter APP 需手動打包上傳
（或後續建立 GitHub Actions + Fastlane 自動化）
```

---

## 12. 環境變數與機敏資訊管理

### 12.1 環境區分

| 環境        | 用途             | 環境變數檔案               | 部署位置               |
| ----------- | ---------------- | -------------------------- | ---------------------- |
| development | 本地開發         | `.env.development`（本地） | localhost              |
| staging     | 測試驗證（可選） | Render 環境變數            | Render（另建 Service） |
| production  | 正式環境         | Render 環境變數            | Render                 |

### 12.2 機敏資訊管理原則

1. **絕不將任何 Secret 提交至 Git**：所有 `.env` 檔案都在 `.gitignore` 中
2. **Render 環境變數**：所有正式環境的 Secret 透過 Render Dashboard 設定
3. **GitHub Secrets**：CI/CD 需要的變數透過 GitHub > Settings > Secrets 設定
4. **Firebase 金鑰檔案**：
   - `google-services.json`（Android）：可提交至 Git（內容非機密）
   - `GoogleService-Info.plist`（iOS）：可提交至 Git（內容非機密）
   - Firebase Admin SDK JSON：**絕不提交**，僅從中提取欄位至環境變數

### 12.3 完整環境變數清單

以下為所有需要設定的環境變數彙整：

```env
# ===== [後端 API] =====

# Application
NODE_ENV=production
PORT=3000
API_PREFIX=api/v1

# Database (Supabase)
DB_HOST=db.xxxxxxxxxxxx.supabase.co
DB_PORT=6543
DB_USERNAME=postgres
DB_PASSWORD=xxxxxxxxxx
DB_NAME=postgres
DB_SSL=true

# JWT
JWT_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
JWT_EXPIRES_IN=24h
JWT_REFRESH_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
JWT_REFRESH_EXPIRES_IN=7d

# LINE Login
LINE_CHANNEL_ID=1234567890
LINE_CHANNEL_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
LINE_CALLBACK_URL=https://attendance-api.onrender.com/api/v1/auth/line/callback

# LINE Messaging API
LINE_MESSAGING_CHANNEL_ACCESS_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
LINE_MESSAGING_CHANNEL_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Firebase
FIREBASE_PROJECT_ID=attendance-system-xxxxx
FIREBASE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@xxxxx.iam.gserviceaccount.com

# CORS
CORS_ORIGINS=https://attendance-admin-y4eu.onrender.com

# Encryption
ENCRYPTION_KEY=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Supabase Storage（外勤打卡照片上傳）
SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# ===== [管理後台] =====
VITE_API_BASE_URL=https://attendance-api.onrender.com/api/v1
VITE_APP_TITLE=差勤管理系統
```

---

## 13. 網域規劃（Phase 0 暫不執行）

> **本階段不申請網域。** 開發與測試階段使用 Render 提供的免費子網域，待 UAT 使用者驗收測試通過後，再申請自訂網域並切換上線。

### 13.1 目前使用的 Render 子網域

| 服務     | Render 子網域（測試階段）               |
| -------- | --------------------------------------- |
| 後端 API | `https://attendance-api.onrender.com`   |
| 管理後台 | `https://attendance-admin-y4eu.onrender.com` |

這些子網域在 Render 部署完成後自動生效，已內建 HTTPS（SSL），無需額外設定。

### 13.2 正式上線時的網域切換步驟（備查）

待 UAT 通過、決定正式上線時，依以下步驟執行：

**步驟一：購買網域**

- 建議註冊商：Gandi / Namecheap / GoDaddy
- 費用：約 NT$300~800/年

**步驟二：建議的子網域規劃**

| 子網域                  | 用途     | 指向               |
| ----------------------- | -------- | ------------------ |
| `api.yourcompany.com`   | 後端 API | Render Web Service |
| `admin.yourcompany.com` | 管理後台 | Render Static Site |

**步驟三：DNS 設定**

在網域註冊商的 DNS 管理面板新增 CNAME 記錄：

```
Type: CNAME  |  Name: api    |  Value: attendance-api.onrender.com
Type: CNAME  |  Name: admin  |  Value: attendance-admin.onrender.com
```

**步驟四：Render 自訂網域綁定**

Render Dashboard > 各 Service > Settings > Custom Domains > 新增對應網域。Render 會自動配置 SSL 憑證（Let's Encrypt），通常 10~30 分鐘內生效。

**步驟五：更新相關設定**

切換網域後需同步更新以下項目：

- Render 環境變數：`CORS_ORIGINS`、`LINE_CALLBACK_URL`、`VITE_API_BASE_URL`
- LINE Developer Console：LINE Login Callback URL、Messaging API Webhook URL
- Flutter APP：API base URL 設定（需重新打包發布）

---

## 14. 開發規範與團隊約定

### 14.1 API 設計規範

- RESTful 風格，使用複數名詞作為資源路徑
- 統一回應格式：

```json
// 成功回應
{
  "success": true,
  "data": { ... },
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 100
  }
}

// 錯誤回應
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "請假起始日期不得晚於結束日期",
    "details": [ ... ]
  }
}
```

- HTTP 狀態碼使用：200（成功）、201（新增成功）、400（參數錯誤）、401（未授權）、403（無權限）、404（找不到）、500（伺服器錯誤）
- 分頁參數：`?page=1&pageSize=20`
- 排序參數：`?sortBy=createdAt&sortOrder=desc`
- 篩選參數：`?status=pending&departmentId=1`

### 14.2 API 路由規劃預覽

```
POST   /api/v1/auth/login                    # 帳密登入
POST   /api/v1/auth/line/login               # LINE OAuth 登入
POST   /api/v1/auth/line/bind                 # LINE 帳號綁定
POST   /api/v1/auth/refresh                   # 刷新 Token
POST   /api/v1/auth/logout                    # 登出

GET    /api/v1/employees                      # 員工列表
POST   /api/v1/employees                      # 新增員工
GET    /api/v1/employees/:id                  # 員工詳情
PATCH  /api/v1/employees/:id                  # 更新員工

GET    /api/v1/departments                    # 部門列表
POST   /api/v1/departments                    # 新增部門

POST   /api/v1/attendance/clock-in            # 上班打卡
POST   /api/v1/attendance/clock-out           # 下班打卡
GET    /api/v1/attendance/today               # 今日出勤總覽
GET    /api/v1/attendance/my                  # 個人出勤紀錄

POST   /api/v1/leaves                         # 申請請假
GET    /api/v1/leaves/pending                  # 待簽核列表
PATCH  /api/v1/leaves/:id/approve             # 核准
PATCH  /api/v1/leaves/:id/reject              # 駁回

POST   /api/v1/overtime                       # 申請加班
POST   /api/v1/makeup                         # 申請補卡

GET    /api/v1/anomalies                      # 異常紀錄列表
GET    /api/v1/anomalies/stats                # 異常統計
PATCH  /api/v1/anomalies/:id/resolve          # 處理異常（一鍵修正）
POST   /api/v1/anomalies/:id/explain          # 員工提交說明

GET    /api/v1/reports/monthly                # 月出勤報表
GET    /api/v1/reports/salary-assist           # 薪資輔助報表
GET    /api/v1/reports/export                  # 匯出 Excel

POST   /api/v1/notifications/line/webhook     # LINE Webhook 接收

GET    /api/v1/settings                       # 系統設定
PATCH  /api/v1/settings                       # 更新設定
GET    /api/v1/holidays                       # 行事曆
```

### 14.3 程式碼品質工具

| 工具        | 用途                           | 設定位置       |
| ----------- | ------------------------------ | -------------- |
| ESLint      | 程式碼品質檢查                 | `.eslintrc.js` |
| Prettier    | 程式碼格式化                   | `.prettierrc`  |
| Husky       | Git Hook（commit 前自動 lint） | `package.json` |
| lint-staged | 僅 lint 暫存區檔案             | `package.json` |

安裝 Husky + lint-staged：

```bash
# 在 attendance-api 和 attendance-admin 都執行
npm install -D husky lint-staged
npx husky init
echo "npx lint-staged" > .husky/pre-commit
```

`package.json` 中加入：

```json
{
  "lint-staged": {
    "*.{ts,tsx}": ["eslint --fix", "prettier --write"],
    "*.{json,md}": ["prettier --write"]
  }
}
```

---

## 15. Phase 0 完成檢核

### 15.1 完成檢核清單

在進入 Phase 1 之前，請逐項確認以下項目全部通過：

| #   | 檢核項目                          | 驗證方式                                                              | 通過 |
| --- | --------------------------------- | --------------------------------------------------------------------- | ---- |
| 1   | WSL + Windows + Mac 開發環境就緒  | WSL: `node -v`, `claude --version`；Mac: `flutter doctor`, Xcode 正常 | ☐    |
| 2   | Git + GitHub 認證就緒             | `ssh -T git@github.com` 回傳成功；`gh auth status` 已登入             | ☐    |
| 3   | GitHub Repos 已建立               | 4 個 Repo 皆可 push/pull，dev 分支已建立                              | ☐    |
| 4   | 分支保護規則已設定                | `main` 分支需 PR 才能合併                                             | ☐    |
| 5   | 後端 NestJS 可啟動                | `npm run start:dev` 無錯誤                                            | ☐    |
| 6   | 健康檢查端點可存取                | `curl localhost:3000/api/v1/health` 回傳 200                          | ☐    |
| 7   | Swagger 文件可存取                | 瀏覽器開啟 `localhost:3000/api-docs`                                  | ☐    |
| 8   | 管理後台可啟動                    | `npm run dev` 可在瀏覽器看到頁面                                      | ☐    |
| 9   | Flutter APP 可啟動                | `flutter run` 可在模擬器執行                                          | ☐    |
| 10  | Supabase 資料庫可連線             | 後端啟動時 TypeORM 連線成功                                           | ☐    |
| 11  | Supabase Storage Bucket 已建立    | Dashboard 可見 `leave-attachments` Bucket                             | ☐    |
| 12  | Render 後端已部署                 | 存取 Render URL 的 `/api/v1/health` 回傳 200                          | ☐    |
| 13  | Render 管理後台已部署             | 存取 Render URL 可看到頁面                                            | ☐    |
| 14  | Render 子網域可存取               | `attendance-api.onrender.com/api/v1/health` 回傳 200                  | ☐    |
| 15  | Render HTTPS 正常運作             | 子網域 SSL 憑證有效（Render 內建）                                    | ☐    |
| 16  | LINE Login Channel 已建立         | Channel ID / Secret 已取得                                            | ☐    |
| 17  | LINE Login 回呼網址已設定         | 開發環境 + Render 子網域各一組                                        | ☐    |
| 18  | LINE Messaging API Channel 已建立 | Access Token 已取得                                                   | ☐    |
| 19  | LINE OA 自動回覆已停用            | LINE OA Manager 確認                                                  | ☐    |
| 20  | Firebase 專案已建立               | Console 可看到專案                                                    | ☐    |
| 21  | Firebase Android 設定完成         | `google-services.json` 已放置                                         | ☐    |
| 22  | Firebase iOS 設定完成             | `GoogleService-Info.plist` 已放置                                     | ☐    |
| 23  | Firebase Admin SDK 金鑰已設定     | 環境變數已填入                                                        | ☐    |
| 24  | Flutter Firebase 初始化成功       | APP 啟動時 console 印出 FCM Token                                     | ☐    |
| 25  | CI/CD 流程驗證                    | push 至 dev → GitHub Actions 通過 → 合併至 main → Render 自動部署     | ☐    |
| 26  | 所有環境變數已設定至 Render       | Render Dashboard 確認                                                 | ☐    |
| 27  | `.env.example` 已更新             | 包含所有必要變數（無真實值）                                          | ☐    |
| 28  | Apple Developer 帳號可用          | 確認既有帳號可正常登入與操作                                          | ☐    |
| 29  | Google Play Console 帳號可用      | 確認既有帳號可正常登入與操作                                          | ☐    |

### 15.2 Phase 0 交付物清單

| 交付物                  | 說明                                                               |
| ----------------------- | ------------------------------------------------------------------ |
| `attendance-api` Repo   | 含 NestJS 骨架、Dockerfile、render.yaml、CI workflow、健康檢查端點 |
| `attendance-admin` Repo | 含 React + Vite 骨架、Ant Design 設定、Axios client、CI workflow   |
| `attendance-app` Repo   | 含 Flutter 骨架、Firebase 初始化、LINE SDK 依賴、CI workflow       |
| Render 服務             | 後端 API + 管理後台已部署，透過 Render 子網域可存取                |
| Supabase 專案           | 資料庫連線就緒、Storage Bucket 已建立（Schema 待 Phase 1）         |
| LINE Developer Console  | Login Channel + Messaging API Channel 已建立並設定完成             |
| Firebase 專案           | Android + iOS APP 已註冊、Admin SDK 金鑰已設定                     |
| Apple / Google 帳號     | 確認既有開發者帳號可正常運作                                       |
| 環境變數文件            | `.env.example` 完整記錄所有必要變數                                |

> **備註：** 網域申請與 DNS 設定不在本階段範圍，將於 UAT 測試通過後執行。切換步驟已記錄於第 13 章備查。

---

> **Phase 0 完成後，即可進入 Phase 1：核心打卡 + 登入功能開發。**  
> Phase 1 的第一項工作將是與使用者確認需求後，設計並建立資料庫 Schema（Migration）。
