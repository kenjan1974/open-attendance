# Attendance App

差勤管理系統的 Flutter 員工 App，涵蓋登入、打卡、申請單、通知、個人頁與月報表；同倉庫另附 Web 版 E2E 測試設定。

## 功能範圍

- 帳密登入、LINE Login 與 LINE 綁定。
- GPS / Wi-Fi / 外勤打卡、月曆出勤紀錄、個人月報表。
- 請假、加班、補卡申請與明細。
- 通知中心、個人頁、變更密碼、LINE 解除綁定。

## 開發指令

Flutter 主程式：

```bash
flutter pub get
flutter run --dart-define=API_URL=http://127.0.0.1:3000/api/v1
flutter analyze
```

Web E2E（Playwright）：

```bash
npm install
npm run test:web-e2e
```

## 主要目錄

| 路徑                          | 說明                            |
| ----------------------------- | ------------------------------- |
| `lib/features/auth/`          | 登入、LINE 綁定與 token 流程    |
| `lib/features/clock_in/`      | 打卡 API 與打卡頁               |
| `lib/features/attendance/`    | 月曆出勤與個人月報表            |
| `lib/features/requests/`      | 請假、加班、補卡                |
| `lib/features/notifications/` | 通知中心與未讀數                |
| `lib/features/profile/`       | 個人頁、變更密碼、LINE 綁定管理 |
| `e2e/`                        | Flutter Web Playwright 測試     |

## 文件入口

- [../docs/README.md](../docs/README.md)
- [../docs/system-overview.md](../docs/system-overview.md)
- [../docs/current-state.md](../docs/current-state.md)
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- [docs/IOS_RELEASE_GUIDE.md](docs/IOS_RELEASE_GUIDE.md)
- [docs/ANDROID_RELEASE_GUIDE.md](docs/ANDROID_RELEASE_GUIDE.md)
- [docs/APP_Development_Plan.md](docs/APP_Development_Plan.md)
- [docs/APP_Tasks.md](docs/APP_Tasks.md)
- [docs/Flutter_APP_Development.md](docs/Flutter_APP_Development.md)
