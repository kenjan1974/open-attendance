# APP 部署指南：Firebase App Distribution

> 本文件只處理 Firebase App Distribution 測試分發。
>
> 若你要走官方商店流程，請改看：
>
> - [IOS_RELEASE_GUIDE.md](IOS_RELEASE_GUIDE.md)
> - [ANDROID_RELEASE_GUIDE.md](ANDROID_RELEASE_GUIDE.md)

本文件描述如何透過 Firebase App Distribution 將測試版 APP 發布給客戶，以及搭配 GitHub Actions 的自動化流程。

## 什麼是 Firebase App Distribution

Firebase App Distribution 是 Google 提供的免費測試分發平台，讓你在**不上架 App Store / Play Store** 的情況下，把 APK（Android）或 IPA（iOS）發送給指定的測試者。客戶收到 Email 邀請後按步驟安裝，每次有新版本也會自動收到通知。

- 免費使用，無建置費用
- 最多 500 位測試人員，每個群組最多 200 人
- Android 與 iOS 使用同一個 Firebase 專案統一管理

## 專案現況

Firebase 已完成基本連接，以下設定已存在於 repo：

| 檔案                                  | 說明                                           |
| ------------------------------------- | ---------------------------------------------- |
| `android/app/google-services.json`    | Firebase Android 設定                          |
| `ios/Runner/GoogleService-Info.plist` | Firebase iOS 設定                              |
| `android/app/build.gradle.kts`        | 已套用 `com.google.gms.google-services` plugin |

Firebase 專案資訊：

| 項目             | 值                                              |
| ---------------- | ----------------------------------------------- |
| Firebase 專案 ID | `attendance-system-35ec3`                       |
| Android App ID   | `1:175926956913:android:15c98f9297437a7a66dcd0` |
| iOS App ID       | `1:175926956913:ios:fdc0c19866c0418466dcd0`     |
| Android 套件名稱 | `com.sandyarchfirm.attendanceApp`               |
| iOS Bundle ID    | `com.sandyarchfirm.attendanceApp`               |

## 整體流程

```text
開發者                                    測試者（客戶）
──────────────────────────────────────────────────────
1. push dev → 或手動觸發 GitHub Actions
2. Actions 建置 APK / IPA
3. 上傳到 Firebase App Distribution  →  4. 收到 Email 邀請
                                     →  5. 安裝 Firebase 測試 App
                                     →  6. 下載並安裝 APP
                                     →  7. 有新版本時自動收通知
```

## 一次性設定

### 1. Firebase Console：啟用 App Distribution 並建立測試群組

1. 前往 [console.firebase.google.com](https://console.firebase.google.com)，選擇 `attendance-system-35ec3` 專案。
2. 左側選單點 **Release & Monitor → App Distribution**。
3. 若第一次進入，點 **Get started** 完成啟用。
4. 點上方 **Testers & Groups** 頁籤。
5. 點 **Add group**，建立群組 `testers`（這是 workflow 的預設群組名稱）。
6. 在群組中點 **Add testers**，輸入客戶的 Email。

> 群組別名（alias）區分大小寫，請與 workflow 的 `groups` 參數保持一致。

---

### 2. 建立 Google Service Account（CI 驗證用）

GitHub Actions 使用 Google Service Account 向 Firebase 驗證身分，不需要在 CI 機器上執行 `firebase login`。

1. 前往 [console.cloud.google.com](https://console.cloud.google.com)，在右上角下拉選單切換到 `attendance-system-35ec3` 專案。
2. 左側選單點 **IAM 與管理 → 服務帳戶**。
3. 點 **建立服務帳戶**。
4. 服務帳戶名稱填 `github-actions`，說明填 `GitHub Actions CI`，點 **建立並繼續**。
5. 在「授予此服務帳戶專案存取權」步驟，新增角色：
   - `Firebase App Distribution 管理員`
6. 點 **完成**。
7. 在服務帳戶清單中，點剛建立的帳戶 → **金鑰** 頁籤 → **新增金鑰 → 建立新金鑰 → JSON**。
8. 下載 JSON 金鑰檔，妥善保存（這是唯一一次可以下載）。

---

### 3. GitHub Secrets 設定

在 `attendance-app` repo 的 **Settings → Secrets and variables → Actions** 中新增以下 Secrets。

> 選擇 **Repository secrets**（不是 Environment secrets）。此專案只有單一部署目標，Repository secrets 即可，不需要環境隔離。

#### Android 與 iOS 共用

| Secret 名稱                    | 說明                                                                  | 來源                                              |
| ------------------------------ | --------------------------------------------------------------------- | ------------------------------------------------- |
| `FIREBASE_SERVICE_CREDENTIALS` | Google Service Account JSON 的完整內容（非 base64，直接貼 JSON 文字） | 上一步下載的 JSON 金鑰                            |
| `FIREBASE_APP_ID_ANDROID`      | Android App ID                                                        | `1:175926956913:android:15c98f9297437a7a66dcd0`   |
| `FIREBASE_APP_ID_IOS`          | iOS App ID                                                            | `1:175926956913:ios:fdc0c19866c0418466dcd0`       |
| `API_URL`                      | 正式 API 網址                                                         | `https://attendance-api-prod.onrender.com/api/v1` |
| `LINE_CHANNEL_ID`              | LINE Login Channel ID                                                 | `2009275631`                                      |

> `FIREBASE_SERVICE_CREDENTIALS` 貼入的是 JSON 原始文字，不需要 base64 編碼。

#### iOS 專用（見「iOS 簽署設定」章節）

| Secret 名稱                | 說明                                                             |
| -------------------------- | ---------------------------------------------------------------- |
| `IOS_CERTIFICATE_P12`      | Ad-Hoc 或 Development 憑證（base64 編碼）                        |
| `IOS_CERTIFICATE_PASSWORD` | 匯出 .p12 時設定的密碼                                           |
| `IOS_PROVISIONING_PROFILE` | .mobileprovision 描述檔（base64 編碼）                           |
| `IOS_KEYCHAIN_PASSWORD`    | CI 建立暫時 keychain 用的任意密碼（自訂，如 `ci-keychain-1234`） |

---

### 4. 設定 GitHub 預設分支

`workflow_dispatch`（手動觸發）只會讀取 **GitHub 預設分支** 上的 workflow 檔案。本專案開發主力在 `dev`，需將預設分支改為 `dev`，Actions 頁面才會出現 workflow 清單。

1. GitHub repo → **Settings → Branches**
2. Default branch 右側點鉛筆圖示
3. 改選 `dev` → **Update → 確認**

---

### 5. iOS 簽署設定（首次使用 iOS CI 前必做）

iOS App 必須用有效的憑證簽署，才能安裝到測試裝置上。

#### 5-A. 查找測試裝置 UDID

有三種方式：

**方法一：iTunes（Windows，最可靠）**

1. 電腦安裝 [iTunes for Windows](https://www.apple.com/tw/itunes/)
2. iPhone 用 USB 連接電腦，點**信任此電腦**
3. iTunes 左上角點裝置圖示
4. 點「序號」那行，會切換顯示 **UDID**
5. 右鍵複製

**方法二：iMazing（Windows，免費版夠用）**

1. 下載 [iMazing](https://imazing.com/)
2. 連接 iPhone 後，左側選裝置
3. 右下角會直接顯示 UDID，可一鍵複製

**方法三：網頁自助（讓測試者自行查詢，不需電腦）**

1. 測試者用 iPhone 的 **Safari** 打開 `https://udid.io`（不能用 Chrome）
2. 點頁面按鈕下載描述檔，跳出提示後點**允許**
3. 開啟**設定 App**，畫面最上方（Apple ID 帳號上方）出現**「已下載描述檔」**橫幅 → 點它
4. 右上角點**安裝** → 輸入 iPhone 密碼 → 再點安裝
5. 安裝完成後 Safari 自動跳回頁面並顯示 UDID
6. 查完後到**設定 → 一般 → VPN 與裝置管理**刪除描述檔

> 若找不到「已下載描述檔」橫幅，可到 **設定 → 一般 → VPN 與裝置管理** 中找。

#### 5-B. 在 Apple Developer Portal 登記測試裝置

1. 前往 [developer.apple.com](https://developer.apple.com) → **Certificates, Identifiers & Profiles → Devices**。
2. 點 **+** 新增裝置，輸入裝置名稱與 UDID。
3. 每位客戶的 iOS 裝置都需要在這裡登記，才能安裝 Ad-Hoc 版本。

#### 5-C. 建立或下載 Ad-Hoc Distribution Certificate

1. 在 Apple Developer Portal → **Certificates** 中，確認已有 **iOS Distribution** 憑證。
2. 若沒有，點 **+** 建立 → 選 **iOS Distribution (App Store and Ad Hoc)**，依指示完成 CSR 流程。
3. 下載憑證（.cer），在 Mac 上雙擊安裝到 Keychain Access。

> **安裝 .cer 前必做**：憑證需搭配當初產生 CSR 時的私鑰才能安裝。若出現錯誤 -25294，表示私鑰不在目前這台 Mac，需先在這台 Mac 產生新的 CSR：
> 開啟 **Keychain Access → 上方選單 → 憑證輔助程式 → 從憑證授權單位要求憑證...**，填入 Apple ID、選「儲存到磁碟」，再用此 CSR 到 Apple Developer Portal 重新申請憑證並下載。

#### 5-D. 建立 Ad-Hoc Provisioning Profile

1. Apple Developer Portal → **Profiles → +**。
2. 選 **Ad Hoc**，選擇 `com.sandyarchfirm.attendanceApp` 的 App ID。
3. 選擇剛才的 Distribution Certificate。
4. 勾選所有要測試的裝置（必須是已在 Devices 登記的）。
5. 命名（如 `AttendanceApp AdHoc`），下載 .mobileprovision 檔。

#### 5-E. 匯出 .p12 憑證並轉成 base64

在 Mac 上的 Keychain Access 中：

1. 點上方**「我的憑證」頁籤**（不是「所有項目」或「憑證」頁籤）。
2. 找到 `iPhone Distribution: ...`，此頁籤下的憑證已包含私鑰，`.p12` 格式才可選。
3. 右鍵 → **匯出**，選擇 .p12 格式，設定一個匯出密碼。
4. 執行以下指令將 .p12 轉成 base64：

```bash
base64 -i YourCertificate.p12 | pbcopy
```

> `pbcopy` 不會顯示任何輸出，結果已直接複製到剪貼簿，直接貼到 GitHub Secret 即可。

5. 把輸出結果貼到 GitHub Secret `IOS_CERTIFICATE_P12`。

#### 5-F. 將 Provisioning Profile 轉成 base64

```bash
base64 -i AttendanceApp_AdHoc.mobileprovision | pbcopy
```

把輸出結果貼到 GitHub Secret `IOS_PROVISIONING_PROFILE`。

#### 5-G. 建立 `ios/ExportOptions.plist`

在 Flutter 專案根目錄執行：

```bash
cat > ios/ExportOptions.plist << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>method</key>
    <string>ad-hoc</string>
    <key>teamID</key>
    <string>YOUR_APPLE_TEAM_ID</string>
    <key>uploadBitcode</key>
    <false/>
    <key>compileBitcode</key>
    <false/>
    <key>thinning</key>
    <string>&lt;none&gt;</string>
    <key>provisioningProfiles</key>
    <dict>
        <key>com.sandyarchfirm.attendanceApp</key>
        <string>AttendanceApp AdHoc</string>
    </dict>
</dict>
</plist>
EOF
```

將 `YOUR_APPLE_TEAM_ID` 替換成你的 Apple Team ID（可在 Apple Developer Portal → Membership 頁面找到），`AttendanceApp AdHoc` 替換成步驟 5-D 中設定的 Profile 名稱。

將此檔案提交到 repo：

```bash
git add ios/ExportOptions.plist
git commit -m "chore(ios): add ExportOptions.plist for Ad-Hoc distribution"
```

---

## GitHub Actions 工作流程

### 觸發方式

兩個 workflow 均為**手動觸發**（`workflow_dispatch`）：

- `distribute-android.yml`：建置 APK 並發布 Android
- `distribute-ios.yml`：建置 IPA 並發布 iOS

### 如何觸發

1. 前往 GitHub `attendance-app` repo → **Actions**。
2. 左側選擇 **Android App Distribution** 或 **iOS App Distribution**。
3. 點右上角 **Run workflow**。
4. 填入：
   - **版本說明**：顯示給測試者的更新內容（如 `v1.2：新增補卡申請功能、修正打卡時間顯示問題`）
   - **測試群組**：留空使用預設 `testers` 群組，或輸入其他群組名稱
5. 點 **Run workflow**。

> 若 Actions 頁面找不到 workflow 清單，確認 GitHub 預設分支已設為 `dev`（見第 4 節）。

觸發後 CI 建置完成，會自動上傳到 Firebase App Distribution，Firebase 對 `testers` 群組裡的所有 Email 發送邀請通知，使用者收到後照「客戶端安裝流程」操作即可，不需要任何額外步驟。

### Android 流程

```text
checkout → setup Java 17 → setup Flutter → flutter pub get
  → flutter build apk --release（含 API_URL、LINE_CHANNEL_ID）
  → Firebase App Distribution（APK → testers 群組）
```

Android APK 使用 `build.gradle.kts` 中的 debug signing config，不需要額外設定 keystore，適合 App Distribution 測試階段。

### iOS 流程

```text
checkout → setup Flutter → flutter pub get
  → 匯入簽署憑證到臨時 keychain
  → 安裝 provisioning profile
  → flutter build ipa --release（含 API_URL、LINE_CHANNEL_ID）
  → Firebase App Distribution（IPA → testers 群組）
  → 清除臨時 keychain
```

iOS 需要有效的 Ad-Hoc 簽署，且測試裝置必須預先登記在 Apple Developer Portal。

---

## 手動發布（不使用 CI，本地執行）

適合臨時分發或初次測試時使用。

> **手動發布不是直接傳檔案給使用者。** 這裡的手動發布仍是透過 `firebase appdistribution:distribute` CLI 指令上傳到 Firebase App Distribution，使用者一樣會收到 Firebase Email 邀請，再照「客戶端安裝流程」安裝。與 GitHub Actions 的差別只在建置環境：
>
> |                | 建置位置         | 觸發方式       |
> | -------------- | ---------------- | -------------- |
> | GitHub Actions | GitHub CI 伺服器 | 網頁點按鈕     |
> | 手動發布       | 你自己的電腦     | 終端機執行指令 |
>
> 手動發布同樣需要完成「新增 iOS 測試者」的所有步驟（登記 UDID、更新 Provisioning Profile、加入 Firebase Email），缺一不可。
>
> 若要直接傳 APK 檔給 Android 使用者（不透過 Firebase），使用者需開啟「允許安裝未知來源」後即可安裝。但 iOS IPA 無法直接傳檔安裝，必須走 Ad-Hoc 簽署與 Firebase 流程。

### 安裝 Firebase CLI

```bash
npm install -g firebase-tools
firebase login
```

### Android APK

#### 方式一：終端機

```bash
# 建置
flutter build apk --release \
  --dart-define=API_URL=https://attendance-api-prod.onrender.com/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631

# 上傳
firebase appdistribution:distribute \
  build/app/outputs/flutter-apk/app-release.apk \
  --app 1:175926956913:android:15c98f9297437a7a66dcd0 \
  --release-notes "v1.0 初版測試" \
  --groups testers
```

#### 方式二：Android Studio

1. 開啟 Flutter 專案
2. 上方選單 **Build → Flutter → Build APK**
3. APK 產出路徑：`build/app/outputs/flutter-apk/app-release.apk`
4. 開啟 Android Studio 內建終端機，執行上方的 `firebase appdistribution:distribute` 上傳指令

> Android Studio 的 Build → Flutter 選單需安裝 Flutter 外掛（Plugins → 搜尋 Flutter）。

---

### iOS IPA（需在 Mac 上執行）

#### 方式一：終端機

```bash
# 建置
flutter build ipa --release \
  --export-options-plist ios/ExportOptions.plist \
  --dart-define=API_URL=https://attendance-api-prod.onrender.com/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631

# 上傳
firebase appdistribution:distribute \
  build/ios/ipa/attendance_app.ipa \
  --app 1:175926956913:ios:fdc0c19866c0418466dcd0 \
  --release-notes "v1.0 初版測試" \
  --groups testers
```

#### 方式二：Xcode

1. 在終端機執行以下指令，產生 Xcode 可用的建置產物：
   ```bash
   flutter build ios --release \
     --dart-define=API_URL=https://attendance-api-prod.onrender.com/api/v1 \
     --dart-define=LINE_CHANNEL_ID=2009275631
   ```
2. 用 Xcode 開啟 `ios/Runner.xcworkspace`（注意是 `.xcworkspace`，不是 `.xcodeproj`）
3. 上方 Target 選實體裝置（不能選模擬器）
4. **Product → Archive**，等待封存完成
5. 封存完成後自動開啟 **Organizer** 視窗，選剛建立的封存檔
6. 點 **Distribute App → Ad Hoc → Next**
7. 選擇 Distribution Certificate 與 Provisioning Profile → **Export**
8. 選擇輸出資料夾，得到 `.ipa` 檔
9. 回到終端機執行上傳指令：
   ```bash
    firebase appdistribution:distribute \
      build/ios/ipa/attendance_app.ipa \
      --app 1:175926956913:ios:fdc0c19866c0418466dcd0 \
      --release-notes "v1.0 初版測試" \
      --groups testers
   ```

---

## 新增 iOS 測試者

新增一位 iOS 測試者需要同時在兩個系統操作，缺一不可：

| 動作          | 在哪裡做                  | 目的                       |
| ------------- | ------------------------- | -------------------------- |
| 登記裝置 UDID | Apple Developer Portal    | 讓裝置可以**安裝** IPA     |
| 加入 Email    | Firebase App Distribution | 讓測試者**收到通知**並下載 |

### 步驟

1. **查找新裝置 UDID**（見「5-A. 查找測試裝置 UDID」）

2. **登記 UDID**：Apple Developer Portal → Devices → **+**

3. **重新產生 Provisioning Profile**（重做 5-D 步驟）
   - 進入舊的 Profile → Edit，勾選新裝置 → 下載新的 `.mobileprovision`

4. **更新 GitHub Secret**：

   ```bash
   base64 -i AttendanceApp_AdHoc.mobileprovision | pbcopy
   ```

   將新的 base64 覆蓋 `IOS_PROVISIONING_PROFILE` Secret

5. **加入 Email**：Firebase Console → App Distribution → Testers & Groups → Add testers

6. **重新觸發 iOS CI**，讓新的 Provisioning Profile 生效

> 只加 Email 但沒有登記 UDID → 收到邀請但安裝失敗。只登記 UDID 但沒有加 Email → 能安裝但收不到通知。

---

## 測試人員管理

### Firebase Console 操作

1. Firebase Console → **App Distribution → Testers & Groups**。
2. 點群組名稱，再點 **Add testers** 新增 Email。
3. 若要從群組移除，點 Email 右側的垃圾桶圖示。

### CLI 操作

```bash
# 建立新群組
firebase appdistribution:group:create "客戶A公司" client-a

# 新增測試者到群組
firebase appdistribution:testers:add \
  --group-alias=client-a \
  user1@client-a.com user2@client-a.com

# 從群組移除測試者
firebase appdistribution:testers:remove \
  --group-alias=client-a \
  user1@client-a.com
```

---

## 客戶端安裝流程

發布後，客戶收到 Email 邀請的安裝步驟如下：

| 步驟 | Android                      | iOS                                                 |
| ---- | ---------------------------- | --------------------------------------------------- |
| 1    | 收到 Email，點連結           | 收到 Email，**用 Safari** 開啟連結（不能用 Chrome） |
| 2    | 用 Google 帳號登入並接受邀請 | 用 Google 帳號登入，安裝 Firebase 測試設定描述檔    |
| 3    | 允許「安裝未知來源應用程式」 | 前往**設定 → 一般 → VPN 與裝置管理**，信任憑證      |
| 4    | 下載並安裝 APP               | 返回 Firebase 頁面，下載並安裝 APP                  |
| 5    | 後續有新版本時收到通知       | 後續有新版本時收到 Email 通知                       |

> **iOS 注意**：客戶的裝置 UDID 必須事先登記在 Apple Developer Portal，並包含在 Provisioning Profile 中，否則無法安裝。每次新增測試裝置都需要重新產生並上傳 Provisioning Profile，然後觸發一次新的 iOS CI 建置。

---

## 版本說明撰寫建議

版本說明會直接顯示在 Firebase 邀請 Email 和測試者 APP 中，建議格式：

```
v1.2（2026-04-27）
• 新增補卡申請功能
• 修正打卡時間顯示錯誤
• 改善首頁載入速度
```

觸發 workflow 時在「版本說明」欄位貼入此格式即可。

---

## 正式上線前必做：移除明文傳輸設定

目前 repo 為方便本地開發，同時開啟了 Android `usesCleartextTraffic` 與 iOS `NSAllowsArbitraryLoads`，允許 HTTP 連線。**正式環境必須在建置正式版前移除這兩項設定**，否則 Google Play / App Store 審核可能拒絕，且傳輸的資料無任何加密保護。

### 1. Android — 移除 `usesCleartextTraffic`

檔案：`android/app/src/main/AndroidManifest.xml`

將 `<application>` 標籤中的 `android:usesCleartextTraffic="true"` 這一行刪除：

```xml
<!-- 移除前 -->
<application
    android:label="attendance_app"
    android:name="${applicationName}"
    android:icon="@mipmap/ic_launcher"
    android:usesCleartextTraffic="true">

<!-- 移除後 -->
<application
    android:label="attendance_app"
    android:name="${applicationName}"
    android:icon="@mipmap/ic_launcher">
```

### 2. iOS — 移除 `NSAllowsArbitraryLoads`

檔案：`ios/Runner/Info.plist`

將以下整個 `NSAppTransportSecurity` 區塊（含上方的開發環境說明註解）完整刪除：

```xml
<!-- 刪除此整段 -->
<!-- 允許開發環境的 HTTP 連線（正式環境應改為 HTTPS 並移除此設定）-->
<key>NSAppTransportSecurity</key>
<dict>
    <key>NSAllowsArbitraryLoads</key>
    <true/>
</dict>
```

### 3. 確認 `API_URL` 使用 HTTPS

CI workflow 透過 GitHub Secret `API_URL` 帶入正式 API 網址，確認填入的值是 `https://` 開頭。

### 4. 驗證

移除後可用 Charles Proxy 或 Android Profiler 確認所有 API 呼叫均走 HTTPS（無 `http://` 明文請求）。

---

## 常見問題

### Actions 頁面找不到 workflow 清單

`workflow_dispatch` 只讀取預設分支上的 workflow。請確認 GitHub repo 的預設分支已設為 `dev`（Settings → Branches）。

### Android APK 安裝時顯示「未知來源」警告

Android 預設禁止安裝非 Play Store 的 APP。測試者需要：設定 → 安全性 → 允許安裝未知來源。部分 Android 版本需要針對特定瀏覽器或 Firebase Tester App 開啟權限。

### iOS 顯示「無法安裝，因為需要信任開發者憑證」

到**設定 → 一般 → VPN 與裝置管理**，點開發者帳戶下的憑證，點**信任**即可。

### iOS 顯示「此 iPhone 未包含在 Provisioning Profile 中」

該裝置的 UDID 尚未在 Apple Developer Portal 登記，或未包含在最新的 Provisioning Profile 中。需要：登記 UDID → 重新產生 Profile → 更新 GitHub Secret `IOS_PROVISIONING_PROFILE` → 重新觸發 iOS CI。

### 安裝 .cer 時出現錯誤 -25294

目前這台 Mac 的 Keychain 裡找不到對應的私鑰。需在這台 Mac 重新產生 CSR，再用新的 CSR 到 Apple Developer Portal 申請憑證（見步驟 5-C 說明）。

### CI 失敗：`Error: App Distribution failed with: app not found`

`FIREBASE_APP_ID_ANDROID` 或 `FIREBASE_APP_ID_IOS` 填錯。確認格式為 `1:175926956913:android:15c98f9297437a7a66dcd0`（包含平台前綴）。

### CI 失敗：`Error: Failed to authorize`

`FIREBASE_SERVICE_CREDENTIALS` 設定有問題。確認貼的是 JSON 原始文字（不是 base64），且 Service Account 已被授予 `Firebase App Distribution 管理員` 角色。

### iOS CI 失敗：`No signing certificate found`

憑證匯入失敗，通常是 `IOS_CERTIFICATE_P12` 的 base64 不完整，或 `IOS_CERTIFICATE_PASSWORD` 填錯。在 Mac 本地重新執行 `base64 -i cert.p12` 並完整複製輸出（包含末尾的換行）後重新設定 Secret。

### iOS IPA 建置失敗：`ExportOptions.plist not found`

確認 `ios/ExportOptions.plist` 已提交到 repo，且 Team ID 與 Profile 名稱填寫正確。

### 更新了 Provisioning Profile 但 iOS CI 仍舊失敗

GitHub Secrets 更新後，下次觸發 workflow 才會生效，不需要額外操作。

---

## 一次性建置步驟總覽

| 步驟 | 平台 | 操作                                                                                                                                                      |
| ---- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | 共用 | Firebase Console 啟用 App Distribution，建立 `testers` 群組，新增測試者 Email                                                                             |
| 2    | 共用 | 建立 Google Service Account，下載 JSON 金鑰                                                                                                               |
| 3    | 共用 | 設定 GitHub Secrets（Repository secrets）：`FIREBASE_SERVICE_CREDENTIALS`、`FIREBASE_APP_ID_ANDROID`、`FIREBASE_APP_ID_IOS`、`API_URL`、`LINE_CHANNEL_ID` |
| 4    | 共用 | GitHub repo → Settings → Branches，將預設分支改為 `dev`                                                                                                   |
| 5    | iOS  | 查找所有測試裝置 UDID，在 Apple Developer Portal 登記                                                                                                     |
| 6    | iOS  | 建立或更新 Ad-Hoc Provisioning Profile（含所有測試裝置）                                                                                                  |
| 7    | iOS  | 匯出 Distribution Certificate 為 .p12，轉 base64 後設定 `IOS_CERTIFICATE_P12`、`IOS_CERTIFICATE_PASSWORD`                                                 |
| 8    | iOS  | 將 Provisioning Profile 轉 base64 後設定 `IOS_PROVISIONING_PROFILE`                                                                                       |
| 9    | iOS  | 設定 `IOS_KEYCHAIN_PASSWORD`（任意字串，如 `ci-keychain-1234`）                                                                                           |
| 10   | iOS  | 建立 `ios/ExportOptions.plist` 並提交到 repo                                                                                                              |
| 11   | 共用 | 前往 GitHub Actions → 手動觸發第一次 distribute，確認 APK / IPA 成功上傳                                                                                  |
