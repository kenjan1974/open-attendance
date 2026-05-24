# LINE Login 外部測試與正式發布設定紀錄

## 背景

2026-05-08 客戶測試 LINE 綁定時，在 LINE 授權頁看到：

```text
400 Bad Request
This channel is now developing status.
User need to have developer role.
```

這代表目前使用的 LINE Login Channel 仍是 `Developing` 狀態。此狀態下，只有該 Channel 的 `Admin` 或 `Tester` 可以登入；一般客戶帳號即使 App、API、package name、SHA-1 都正確，也會被 LINE 授權頁擋下。

官方文件重點：

- LINE Login Channel 建立後預設是 `Developing`。
- `Developing` 狀態只有 Channel `Admin` 或 `Tester` 可以使用 LINE Login。
- 要讓一般使用者使用 LINE Login，必須將 LINE Login Channel 設為 `Published`。
- Channel role 中，`Member` 不能測試 `Developing` 狀態的 Channel，必須是 `Admin` 或 `Tester`。

參考文件：

- [LINE Developers Console overview](https://developers.line.biz/en/docs/line-developers-console/overview/)
- [Managing roles](https://developers.line.biz/en/docs/line-developers-console/managing-roles/)

## 本專案目前需要對齊的值

| 項目 | 值 |
| --- | --- |
| Flutter 專案 | `app/` |
| Android applicationId | `com.sandyarchfirm.attendance_app` |
| LINE Channel ID | `2009275631` |
| Android 建置參數 | `--dart-define=LINE_CHANNEL_ID=2009275631` |

確認位置：

- `android/app/build.gradle.kts`：`applicationId = "com.sandyarchfirm.attendance_app"`
- `lib/core/config/app_config.dart`：讀取 `LINE_CHANNEL_ID`
- Android 發版指令：需帶入 `--dart-define=LINE_CHANNEL_ID=2009275631`

## 建議處理方式

### 方案 A：客戶或正式使用者可綁定，建議採用

將 LINE Login Channel 從 `Developing` 改成 `Published`。

適用情境：

- 客戶驗收測試。
- Play Console internal / closed testing 中有外部客戶帳號。
- 正式上架後要讓一般員工自行綁定 LINE。

### 方案 B：只讓少數指定帳號測試

維持 `Developing`，但把測試者加入 LINE Login Channel 的 `Tester`。

適用情境：

- 只做內部開發測試。
- 測試者願意登入 LINE Developers Console 並接受邀請。

限制：

- 一般客戶通常不適合這條路，因為客戶需要有 LINE Developers account。
- `Member` 不具備測試 `Developing` Channel 的權限，必須給 `Tester` 或 `Admin`。

## 將 LINE Login Channel 發布給外部使用者

1. 開啟 LINE Developers Console。

   ```text
   https://developers.line.biz/console/
   ```

2. 選擇正確的 Provider。

   注意：如果同時有 Messaging API Channel 與 LINE Login Channel，請確認進入的是 App 目前使用的同一組 Provider。

3. 進入 Channel type 為 `LINE Login` 的 Channel。

   不要誤進 `Messaging API` Channel。App 內的 LINE 綁定使用的是 LINE Login Channel ID。

4. 檢查 `Basic settings`。

   建議確認：

   - Channel ID 是否為 `2009275631`
   - Channel name 是否正確
   - Channel icon 是否已設定
   - Email address 是否正確
   - Privacy policy URL 是否已填
   - Terms of use URL 是否已填，若 Console 有要求
   - App types 是否包含 Android app；若 iOS 也使用 LINE Login，需包含 iOS app

5. 檢查 `LINE Login` 分頁。

   Android 設定需確認：

   - Package name：`com.sandyarchfirm.attendance_app`
   - Package signatures：填入 Play Console 的 App signing key certificate SHA-1

   SHA-1 範例：

   ```text
   59:DC:96:E4:3F:76:F6:49:14:BC:CF:A9:...
   ```

   LINE 後台儲存時自動移除冒號是正常的：

   ```text
   59DC96E43F76F64914BCCFA9...
   ```

   兩者等價，重點是字元內容必須完整一致。

6. 如需本機 debug 測試，額外加入 debug keystore SHA-1。

   Debug SHA-1 可用：

   ```bash
   keytool -list -v \
     -keystore ~/.android/debug.keystore \
     -alias androiddebugkey \
     -storepass android \
     -keypass android
   ```

7. 如需 Play 測試版或正式版，必須加入 Play App Signing SHA-1。

   Play Console 路徑：

   ```text
   Play Console -> App integrity -> App signing -> App signing key certificate -> SHA-1
   ```

   注意：AAB 上傳後，Google Play 會用 Play App Signing key 重新簽署給使用者安裝。因此只填本機 upload key SHA-1 不一定能讓 Play 安裝版登入成功。

8. 將 Channel 狀態改為 `Published`。

   發布後，再用沒有被加入 `Admin` / `Tester` 的一般 LINE 帳號測試。

## 維持 Developing，但加入 Tester

1. 開啟 LINE Developers Console。
2. 選擇正確 Provider。
3. 進入 LINE Login Channel。
4. 打開 `Roles` 分頁。
5. 點 `Invite by email`。
6. 輸入測試者 email。
7. Role 選 `Tester`。
8. 測試者收信並接受邀請。
9. 測試者用該 Developer account 綁定的 LINE 帳號測試登入。

常見錯誤：

- 只給 `Member`：不能測試 `Developing` Channel。
- 邀請 email 被另一個 Developer account 接受：權限會加到接受邀請時登入的 Developer account。
- 測試者用的 LINE 帳號不是該 Developer account 綁定的 LINE 帳號。

## App 建置檢查

Android 發版或 Play 測試軌建置時，需確認 `LINE_CHANNEL_ID` 正確：

```bash
flutter build appbundle \
  --release \
  --build-name 1.0.2 \
  --build-number 7 \
  --dart-define=API_URL=https://attendance-api-prod-ara2f5d9hybrh2c5.southeastasia-01.azurewebsites.net/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

如果懷疑手機裝到舊版，先確認 versionCode：

```bash
adb shell dumpsys package com.sandyarchfirm.attendance_app | rg "versionCode|versionName|installerPackageName"
```

## 驗證流程

1. 使用一般客戶 LINE 帳號測試，不要用已加入 Channel 的 Admin / Tester。
2. 從正確的 Play 測試軌或正式商店安裝最新版本。
3. 開啟 App，進入 LINE 綁定流程。
4. 正常情況應看到 LINE 授權同意畫面。
5. 不應再看到：

   ```text
   This channel is now developing status.
   User need to have developer role.
   ```

6. 若仍失敗，依序檢查：

   - App 內 `LINE_CHANNEL_ID` 是否為 `2009275631`
   - LINE Developers Console 是否進入正確 Provider / LINE Login Channel
   - Channel 是否已 `Published`
   - Android package name 是否為 `com.sandyarchfirm.attendance_app`
   - Package signatures 是否包含 Play App Signing SHA-1
   - 手機實際安裝的 versionCode 是否為最新測試軌版本

## 結論

這次客戶無法綁定 LINE 的根因不是 App 程式碼，也不是 API 綁定流程，而是 LINE Login Channel 還在 `Developing`。若要讓外部客戶或正式員工測試 LINE 綁定，需將該 LINE Login Channel 設為 `Published`；若不發布，則每個測試者都必須被加入 Channel `Tester`。
