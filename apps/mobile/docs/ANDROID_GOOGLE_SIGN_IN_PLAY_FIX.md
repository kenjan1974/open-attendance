# Android Google Sign-In Play 內測錯誤處理

## 現象

Play Console 內部測試安裝後，Google 登入或個人資訊頁綁定 Google 失敗：

```text
PlatformException(sign_in_failed, g1.e: 10:, null, null)
```

這是 Android Google Sign-In 的 `DEVELOPER_ERROR`。通常不是 Flutter 呼叫流程或 API 壞掉，而是 Google Cloud / Firebase 的 Android OAuth client 設定與 Play 內測實際簽章不一致。

## 專案目前識別值

| 項目                          | 值                                                                         |
| ----------------------------- | -------------------------------------------------------------------------- |
| Android applicationId         | `com.sandyarchfirm.attendance_app`                                         |
| Web client ID                 | `175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com` |
| 本機 release/upload key SHA-1 | `41:BC:15:FA:E8:7C:31:AF:32:93:C4:92:A5:FE:BD:34:9F:32:07:91`              |

注意：Play Console 內部測試透過 AAB 發佈時，實際安裝到測試者手機的 APK 通常會由 Google Play App Signing 重新簽章。因此 Google Cloud / Firebase 必須加入 Play Console 顯示的 App signing key certificate SHA-1，不只加入本機 upload key SHA-1。

## 修正步驟

1. 到 Play Console -> App integrity -> App signing。
2. 複製 `App signing key certificate` 的 SHA-1。
3. 到 Firebase Console -> Project settings -> Android app。
4. Android package name 必須是 `com.sandyarchfirm.attendance_app`。
5. 加入 Play App Signing SHA-1；建議也保留本機 upload key SHA-1 方便側載測試。
6. 到 Google Cloud Console -> APIs & Services -> Credentials。
7. 確認 Android OAuth client 的 package name 是 `com.sandyarchfirm.attendance_app`，SHA-1 是 Play App Signing SHA-1。
8. 確認 Web OAuth client ID 仍是建置參數 `GOOGLE_SERVER_CLIENT_ID` 使用的值。
9. 重新下載 `google-services.json`，覆蓋 `android/app/google-services.json`。
10. 重新建置 AAB、提高 `--build-number` 後上傳 Play Console 內部測試。

## 驗證

使用和正式發版相同的指令建置：

```bash
flutter build appbundle \
  --release \
  --build-name 1.0.2 \
  --build-number 4 \
  --dart-define=API_URL=https://attendance-api-prod-ara2f5d9hybrh2c5.southeastasia-01.azurewebsites.net/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

若 Google Sign-In 成功但 API 回 `Google ID token 無效`，代表 App 端 OAuth 已通過，下一步要檢查 API 正式環境的 `GOOGLE_ANDROID_CLIENT_ID` 是否填入同一組 Android OAuth client ID。

## 2026-05-05 排查紀錄：測試軌連結裝到舊版

### 現象

Play Console 顯示內部測試最新版本是 `App bundle 5 (1.0.2)`，但手機從下列連結安裝後仍是舊版：

```text
https://play.google.com/store/apps/details?id=com.sandyarchfirm.attendance_app
```

手機實際版本可用下列指令確認：

```bash
adb shell dumpsys package com.sandyarchfirm.attendance_app | rg "versionCode|versionName|firstInstallTime|lastUpdateTime|installerPackageName"
```

當時輸出顯示：

```text
versionCode=3
versionName=1.0.2
installerPackageName=com.android.vending
```

因此手機並沒有安裝到內部測試的 `versionCode=5`。

### 根因

同一個 Google 帳號同時被加入「內部測試」與「封閉測試」群組，而 `https://play.google.com/store/apps/details?id=com.sandyarchfirm.attendance_app` 實際開到的是封閉測試 App 連結。手機因此安裝到封閉測試軌上的舊版 AAB，而不是內部測試軌最新 AAB。

舊版 AAB 仍使用舊的 Google Web server client：

```text
175926956913-rtol2kiubv23n7alnqfalsnkuvkt0n6c.apps.googleusercontent.com
```

API 正式環境當時只接受新版 client：

```text
175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

所以 API log 顯示：

```text
Wrong recipient, payload audience != requiredAudience
tokenAudience: 175926956913-rtol2kiubv23n7alnqfalsnkuvkt0n6c.apps.googleusercontent.com
```

### 下次排查順序

1. 先在 Play Console 確認目標測試軌的最新 `versionCode`。
2. 用 `adb shell dumpsys package ...` 確認手機實際安裝的 `versionCode` 與 `installerPackageName`。
3. 若同一帳號同時加入多個測試軌，先移除非目標測試軌資格，或改用該測試軌專屬邀請 / opt-in 連結。
4. 手機解除安裝 App 後，從正確測試軌重新安裝。
5. 再測 Google 登入；若仍失敗，查看 API log 的 `tokenAudience` 是否落在 `expectedAudiences`。

重點：不要只看 Play Console 上某個測試軌已上傳新版，也要確認手機實際裝到的是同一個測試軌的版本。
