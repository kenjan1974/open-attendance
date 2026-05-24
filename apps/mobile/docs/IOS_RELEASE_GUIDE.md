# iOS 上架完整指引

本文件說明如何把 attendance_app 送到 Apple 生態的測試與正式發行流程，包含 Xcode 建置、終端機建置、TestFlight 測試人員與群組管理，以及測試完成後轉為 App Store 正式版。

## 專案識別

| 項目                       | 值                                          |
| -------------------------- | ------------------------------------------- |
| Flutter 專案目錄           | `app/`                                      |
| iOS workspace              | `ios/Runner.xcworkspace`                    |
| Bundle ID                  | `com.sandyarchfirm.attendanceApp`           |
| 版本來源                   | `pubspec.yaml` 的 `version`                 |
| 目前 Firebase 測試匯出設定 | `ios/ExportOptions.plist`，`method=ad-hoc`  |
| App Store 匯出範本         | `ios/ExportOptions.appstore.template.plist` |

> `pubspec.yaml` 的 `version: 1.0.0+1` 會映射到 iOS 的 `CFBundleShortVersionString=1.0.0`、`CFBundleVersion=1`。每次重新上傳到 App Store Connect，`build number` 必須遞增。

## 先分清三條路

| 情境                 | 推薦方式                               | 適用對象                 |
| -------------------- | -------------------------------------- | ------------------------ |
| 指定裝置快速安裝測試 | Firebase App Distribution + Ad Hoc IPA | 內部 QA、客戶端單機驗收  |
| Apple 官方 Beta 測試 | TestFlight                             | 內部員工、外部測試者     |
| App Store 非公開分發 | Unlisted App Distribution              | 特定客戶、員工、活動用途 |
| 正式上架 App Store   | App Store Connect Production           | 所有正式使用者           |

如果你只是要沿用目前 repo 已經存在的 Firebase 測試分發流程，請先看 [DEPLOYMENT.md](DEPLOYMENT.md)。本文件主軸是 App Store Connect / TestFlight。

## Unlisted App Distribution（App Store 非公開分發）

### 什麼是 Unlisted App

Unlisted App 仍然是透過 App Store 正式發布，也會經過審核與正常簽署流程，但它不會出現在 App Store 的搜尋結果、排行榜或分類頁面中。只有拿到專屬直接連結的人，才能打開並下載這個 App。

這種方式適合「想走 App Store 安裝流程，但不希望一般大眾搜尋到」的情境。對差勤系統來說，常見用途是公司內部員工 App、特定客戶專用 App，或活動／試用性質的封閉發佈。

### 與 TestFlight 的差異

- TestFlight 是 Beta 測試用，適合測試人員與功能驗證。
- Unlisted App 是正式 App Store 分發，適合需要正式安裝但不公開曝光的情境。
- TestFlight 安裝的是測試版；Unlisted App 安裝的是正式 App Store 版。

### 申請前提

申請 Unlisted App 之前，App 必須已經是可送審的正式 App Store 狀態，不能只停留在 TestFlight Beta。

如果你的 App 原本是走 Apple Business Manager 或 School Manager 的私下分發流程，通常需要先在 App Store Connect 建立對應的公開 App 記錄，重新上傳並完成正式審核，才有機會再申請 Unlisted 分發。

### 申請步驟

1. 在 App Store Connect 提交審核時，於 Review Notes 說明這個 App 是為了 Unlisted 分發用途。
2. 由 Apple Developer 帳號持有者登入申請表單：

```text
https://developer.apple.com/contact/request/unlisted-app/
```

3. 填寫 App Name、App ID、業務問題說明、申請理由、使用者規模、受眾類別與適用地區。
4. 送出後等待 Apple 審核，通常會以 Email 回覆結果。
5. 審核通過後，App Store Connect 的 Pricing and Availability 會顯示為 Unlisted App，系統也會提供專屬直接連結。

### 申請時常見要填的資訊

- App Name：App 顯示名稱。
- App ID：App Store Connect -> App Information -> Apple ID 的純數字值。
- 業務問題說明：這個 App 解決什麼商業需求。
- 申請理由：為什麼需要 Unlisted，而不是公開上架。
- 使用者規模：預估的使用人數。
- 受眾類別：員工、學生、特定客戶等。
- 適用地區：目標市場地區。

### 適用情境

- 公司內部員工 App，不想被一般搜尋到。
- 特定客戶專用 App，例如驗收、合作案或活動用途。
- 研究、試驗或封閉式推廣。
- 需要透過 App Store 安裝，但不想做公開曝光。

### 安裝與使用方式

申請通過後，你會拿到一條專屬直接連結。把這個連結傳給客戶或員工，他們就能透過 App Store 直接安裝，不需要搜尋 App 名稱。

### 版本關係提醒

- Unlisted App 不是 TestFlight 的替代品。
- 如果你還在測試階段，先用 TestFlight。
- 如果你要正式對特定對象發佈，但不希望公開搜尋到，就考慮 Unlisted App。
- 如果你要對所有人公開，才是一般 App Store 上架。

### 與其他分發方式比較

| 方式         | 需上架審核 | 裝置限制       | 搜尋可見    | 安裝方式       |
| ------------ | ---------- | -------------- | ----------- | -------------- |
| Unlisted App | ✅ 需要    | 無限制         | ❌ 不可搜尋 | App Store 直連 |
| TestFlight   | 輕度審核   | 最多 10,000 人 | ❌ 不可搜尋 | TestFlight App |
| Ad-Hoc       | ❌ 不需要  | 最多 100 台/年 | ❌          | 直接安裝 IPA   |
| 一般公開上架 | ✅ 需要    | 無限制         | ✅ 可搜尋   | App Store      |

### 實務建議

- 如果你要先驗證功能，再給客戶正式安裝，建議流程是 TestFlight -> Unlisted App -> 視需要轉公開上架。
- 如果你的對象是內部員工，但又希望安裝方式像正式 App 一樣，Unlisted App 通常比直接寄 IPA 更穩定。
- 若只是少量測試，TestFlight 還是比較適合；若要避免對外搜尋，則 Unlisted App 更符合需求。

## 一次性前置準備

### 1. Apple Developer 與 App Store Connect

1. 確認公司 Apple ID 已加入 Apple Developer Program。
2. 前往 App Store Connect 建立 App，平台選 iOS，Bundle ID 選 `com.sandyarchfirm.attendanceApp`。
3. App name 建議填 `差勤管理`；如果你想保留英文，也可以用 `Attendance Manager`。
4. SKU 可填 `attendance-app-ios`，或直接用 `attendance-app` 這類永久不變的識別字串；SKU 只要在同一個 App Store Connect 帳號內唯一即可，之後不會對外顯示。
5. 在 Apple Developer Portal 確認已建立對應的 App ID、Signing Certificate 與 Provisioning Profile。

### 2. Xcode Signing

1. 在 Mac 安裝最新版 Xcode。
2. 開啟 `ios/Runner.xcworkspace`。
3. 選 Runner target，進入 Signing & Capabilities。
4. 勾選 Automatically manage signing，選擇正確 Team。
5. 確認 Bundle Identifier 為 `com.sandyarchfirm.attendanceApp`。

### 3. 上架素材與合規資料

在第一次正式送審前，先準備好以下內容：

- App 名稱、副標題、描述、關鍵字。
- iPhone 螢幕截圖。
- 隱私權政策網址。
- Support URL（支援網址）。
- App Privacy、出口管制、帳號刪除與登入資訊。

隱私權政策單頁草稿已放在 [privacy-policy.html](privacy-policy.html)，可直接丟到 GitHub Pages。
支援頁單頁草稿已放在 [support.html](support.html)，可直接作為 App Store Connect 的 Support URL。

#### App Store 文案建議（可直接貼）

- App 名稱：`差勤管理`
- 副標題：`打卡、請假、加班與出勤查詢`
- 行銷宣傳文字（Promotional Text）：

```text
整合打卡、請假、補卡、加班與簽核流程，讓員工與主管即時掌握出勤狀態、申請進度與每月工時，日常差勤作業在手機上就能快速完成。
```

- 描述（Description）：

```text
差勤管理員工是專為企業員工打造的行動差勤 App，將每日打卡、請假、補卡、加班申請、出勤查詢與通知整合在同一個介面，降低紙本與人工往返的時間成本。

透過差勤管理員工，你可以更有效率地完成日常工作：

• 快速完成上下班打卡，掌握即時出勤狀態
• 線上送出請假、補卡與加班申請，隨時查看簽核進度
• 查詢假期餘額、個人出勤日曆與每月工時報表
• 即時接收申請、簽核與系統通知，不漏接重要資訊
• 支援帳密與 LINE 登入，降低使用門檻

無論是一般員工、主管簽核，或需要隨時確認出勤紀錄的使用者，都可以透過差勤管理員工，讓差勤流程更即時、更透明、更容易追蹤。
```

- 關鍵字（Keywords，請用半形逗號分隔）：

```text
補卡,考勤,簽核,工時,報表,員工,假期,日曆,定位,LINE登入,公司打卡,出勤紀錄
```

> 建議原則：關鍵字不要重複 App 名稱與副標題已經出現的字詞，這樣比較不浪費 App Store 搜尋欄位空間；若未來想主打特定產業，可把 `公司打卡` 改成更貼近使用情境的詞，例如 `門市打卡`、`工地打卡`、`員工出勤`。

#### 你在 App Store Connect 會需要填的內容

- App 名稱：`差勤管理`。
- SKU：`attendance-app-ios`。
- 隱私權政策網址：建議放 `https://<你的 GitHub Pages 網址>/privacy-policy.html` 這類永久網址。
- Support URL：建議放 `https://<你的 GitHub Pages 網址>/support.html`。
- App Privacy：依下方「App Privacy」段落填寫。
- Export compliance：依下方「出口管制」段落填寫。
- Account deletion / Sign-in：依下方「帳號刪除與登入資訊」段落填寫。

> 若你暫時還沒把隱私權政策頁面放上去，App Store Connect 會卡在提交或審核流程；實務上建議先把頁面架好，再開始送審。

## 發版前檢查

1. 更新 `app/pubspec.yaml` 的 `version`，例如從 `1.0.0+1` 改成 `1.0.1+2`。
2. 執行 `flutter pub get`。
3. 建議至少執行一次 `flutter analyze`。
4. 確認正式環境參數正確，例如：

```bash
--dart-define=API_URL=https://attendance-api-prod.onrender.com/api/v1
--dart-define=LINE_CHANNEL_ID=2009275631
```

## 用 Xcode 建置並上傳 TestFlight / App Store Connect

### 建置步驟

1. 在專案根目錄執行：

```bash
flutter pub get
```

2. 開啟 Xcode：

```bash
open ios/Runner.xcworkspace
```

3. 在 Xcode 上方裝置選單選 `Any iOS Device (arm64)`。
4. 選單列執行 Product -> Archive。
5. Archive 完成後，Organizer 會自動開啟。
6. 點選最新 Archive，按 Distribute App。
7. 若要送 TestFlight / App Store，選 App Store Connect -> Upload。
8. 依精靈完成符號上傳、簽章檢查與上傳。

### 什麼情況用這條路

- 需要由 Xcode 幫你檢查 signing、capabilities 與 archive 問題。
- 需要由同一位 Mac 操作者完成 build、驗證與上傳。
- 你要直接把 build 放到 TestFlight，後續再決定是否進正式版。

## 用終端機建置 iOS 發行包

### Flutter CLI 建議指令

如果目標是 App Store Connect，請不要直接重用目前的 `ios/ExportOptions.plist`，因為它是 `ad-hoc`。請改用 `--export-method app-store`，或由 repo 內的 `ios/ExportOptions.appstore.template.plist` 複製出一份實際使用檔。

`build-name, build-number 要對應app/pubspec.yaml 中的version`

#### Render WebApp

```bash
flutter build ipa \
  --release \
  --build-name 1.0.2 \
  --build-number 2 \
  --export-method app-store \
  --dart-define=API_URL=https://attendance-api-prod.onrender.com/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

#### Azure WebApp

```bash
flutter build ipa \
  --release \
  --build-name 1.0.2 \
  --build-number 8 \
  --export-method app-store \
  --dart-define=API_URL=https://attendance-api-prod-ara2f5d9hybrh2c5.southeastasia-01.azurewebsites.net/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

產物預設位於：

```text
build/ios/ipa/*.ipa
```

### 純 Xcode CLI 指令

如果你想把 archive/export 也完全放到終端機：

```bash
xcodebuild \
  -workspace ios/Runner.xcworkspace \
  -scheme Runner \
  -configuration Release \
  -archivePath build/ios/archive/Runner.xcarchive \
  archive
```

接著匯出 IPA：

```bash
xcodebuild \
  -exportArchive \
  -archivePath build/ios/archive/Runner.xcarchive \
  -exportPath build/ios/export \
  -exportOptionsPlist ios/ExportOptions.appstore.plist
```

> 建議先由 `ios/ExportOptions.appstore.template.plist` 複製出 `ios/ExportOptions.appstore.plist`，再填入實際 Team ID 與 App Store profile 名稱。不要覆寫目前給 Firebase Ad Hoc 用的 `ios/ExportOptions.plist`。

### CLI build 後如何上傳

CLI build 完成後，最穩定的上傳方式有兩種：

1. 用 Xcode Organizer 開啟 archive 後上傳。
2. 用 Apple 的 Transporter App 把 `.ipa` 拖進去上傳到 App Store Connect。

> 注意：`API_URL` 與 `LINE_CHANNEL_ID` 不會在 Xcode 的 Archive / Distribute 視窗裡手動輸入，它們必須在 `flutter build ipa` 或 CI 的 `--dart-define` 階段注入，否則 App 會沿用 `AppConfig` 的預設值。

### 你應該怎麼做

如果你要變更正式版的 API URL 或 LINE Channel ID，請把它當成 **Flutter build 階段的參數**，不是 Xcode Archive 畫面上的參數。

正確流程是：

1. 先執行 `flutter build ipa`，並帶上正式參數，例如：

```bash
flutter build ipa \
  --release \
  --export-options-plist ios/ExportOptions.appstore.plist \
  --dart-define=API_URL=https://attendance-api-prod.onrender.com/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631
```

2. Flutter 會把這些值寫進 `ios/Flutter/Generated.xcconfig` 的 `DART_DEFINES`。
3. 之後如果你再開 Xcode 去 Archive / Distribute，Xcode 會讀到這份已生成的設定。

換句話說：

- **不是**在 Xcode GUI 的 Archive 畫面輸入 `API_URL` / `LINE_CHANNEL_ID`
- **而是**先讓 Flutter build 把這些值注入進 iOS 產物，再由 Xcode Archive 使用

你可以把它記成一句話：**先 Flutter build，後 Xcode Archive；參數在 Flutter build 階段注入，不在 Archive 視窗輸入。**

### 常見警告：缺少 `objective_c.framework` 的 dSYM

如果 Xcode 上傳成功，但出現這類警告：

```text
The archive did not include a dSYM for the objective_c.framework with the UUIDs [...]
```

通常是 Flutter 或某個原生套件附帶的 framework 符號檔不完整，**多半不會影響上傳成功**。這種情況下可以先確認：

1. App 本體 archive 的 dSYM 是否有正常產生。
2. TestFlight 或 App Store Connect 是否真的接受了 build。
3. Crash 報告若需要符號化，再回頭檢查 Flutter / Pods / Xcode 的版本組合。

如果 App 已經成功上傳，而且沒有遇到實際的 crash log 符號化問題，這個警告通常可以先忽略。

### App Store 送審警告：缺少 `NSLocationAlwaysAndWhenInUseUsageDescription`

如果 Apple 回信提到：

```text
ITMS-90683: Missing purpose string in Info.plist
```

而內容要求補 `NSLocationAlwaysAndWhenInUseUsageDescription`，代表你的 App 或某個 iOS SDK / entitlement 被系統判定有可能用到定位相關 API。就算你目前只做「前景定位」或只在打卡時取定位，**App Store 仍可能要求同時提供 `When In Use` 與 `Always And When In Use` 的目的字串**。

建議處理方式：

1. 在 `ios/Runner/Info.plist` 同時保留 `NSLocationWhenInUseUsageDescription` 與 `NSLocationAlwaysAndWhenInUseUsageDescription`。
2. 內容要寫成使用者看得懂的目的，不要只寫「需要權限」。
3. 重新打包並上傳新 binary，讓這個 warning 在下一版消失。

範例文案可用：

```xml
<key>NSLocationAlwaysAndWhenInUseUsageDescription</key>
<string>差勤系統在打卡與外勤定位時需要您的位置資訊，以記錄出勤狀態並完成相關驗證</string>
```

### 如果你不打算支援 iPad

如果 App Store Connect 要求你上傳 13 吋 iPad 截圖，但你的 App 本來就只打算提供 iPhone 版，通常有兩種處理方式：

1. **維持 iPhone / iPad Universal App，但提供 iPad 截圖**

- 最常見的做法是用 iPhone 版畫面在 iPad 模擬器或 Xcode 直接產出 iPad 截圖。
- App 本體仍然可安裝在 iPad，只是介面多半是 iPhone 相容模式。
- 這是最少修改、最容易通過審查的路線。

2. **明確把 App 設成只支援 iPhone**

- 這需要調整 iOS target / deployment 設定，讓 App Store 不再把它當成 iPad 版 App。
- 但一旦你選擇這條路，通常要確保 Xcode 與 App Store Connect 的裝置家族設定一致，否則仍可能被要求補 iPad 素材。

就你目前的情況，我建議先走 **方案 1**：保留 iPad 兼容、上傳一組 iPad 截圖，讓審查先過。因為你的 App 是差勤工具，實際上很多團隊雖然主要用手機，但管理者在 iPad 上看表單、查報表也不算衝突。

如果你真的希望「完全不出現在 iPad 上」，再另外調整 Xcode target family 與 App Store Connect 設定；這部分我可以再幫你檢查目前專案是否已能安全切成 iPhone-only。

## GitHub Actions：TestFlight 自動發版

repo 已新增 workflow：[../.github/workflows/release-ios-testflight.yml](../.github/workflows/release-ios-testflight.yml)。

這條 workflow 會做四件事：

1. 匯入 iOS distribution certificate 與 App Store provisioning profile。
2. 由 `ios/ExportOptions.appstore.template.plist` 產生 CI 專用 ExportOptions。
3. 建置 App Store 版 IPA。
4. 上傳到 TestFlight，並寫入 release notes。

### 需要的 GitHub Variables

| 名稱                        | 用途                                                           |
| --------------------------- | -------------------------------------------------------------- |
| `RELEASE_BRANCH`            | 可觸發正式發版 workflow 的分支，預設 `main`                    |
| `TESTFLIGHT_ENVIRONMENT`    | TestFlight workflow 綁定的 environment 名稱，預設 `testflight` |
| `IOS_TEAM_ID`               | Apple Developer Team ID                                        |
| `IOS_APPSTORE_PROFILE_NAME` | App Store provisioning profile 名稱                            |
| `APPSTORE_ISSUER_ID`        | App Store Connect API Issuer ID                                |
| `APPSTORE_API_KEY_ID`       | App Store Connect API Key ID                                   |

### 需要的 GitHub Secrets

| 名稱                                | 用途                                    |
| ----------------------------------- | --------------------------------------- |
| `APPSTORE_API_PRIVATE_KEY`          | App Store Connect API Key 的 `.p8` 內容 |
| `IOS_CERTIFICATE_P12`               | iOS Distribution 憑證 `.p12` 的 base64  |
| `IOS_CERTIFICATE_PASSWORD`          | `.p12` 密碼                             |
| `IOS_KEYCHAIN_PASSWORD`             | CI 暫時 keychain 密碼                   |
| `IOS_APPSTORE_PROVISIONING_PROFILE` | App Store `.mobileprovision` 的 base64  |
| `API_URL`                           | 正式 API URL                            |
| `LINE_CHANNEL_ID`                   | LINE Login Channel ID                   |

### 重要限制

- 這條 workflow 會把 build 上傳到 TestFlight，但測試群組指派仍要在 App Store Connect 完成。
- 如果你要給外部測試群組使用，第一次通常仍需等待 Beta App Review。
- workflow 只允許從 `RELEASE_BRANCH` 觸發；未設定時預設只能從 `main` 執行。

### GitHub Environments 建議設定

1. GitHub repo -> Settings -> Environments。
2. 建立 environment：`testflight`。
3. 若你想把 TestFlight 用的 secrets / variables 與其他環境隔離，可直接改存到這個 environment。
4. 若不需要隔離，維持 repository-level secrets 也可正常運作。

## App Store Connect 其他欄位怎麼填

### App Privacy

這個 App 的核心資料是差勤與帳號資料，建議你在 App Store Connect 的 App Privacy 依實際使用情況填：

- 聯絡資訊：姓名、電子郵件、使用者 ID（若有收集）。
- 識別碼：員工編號、裝置識別資訊、推播 token。
- 使用資料：App 互動、功能使用狀態、錯誤日誌。
- 位置資訊：若打卡功能會用到 GPS，請勾選「精確位置」；若你只在打卡時取一次定位，不做背景定位，仍屬於位置資料的收集。
- 照片與檔案：如果有外勤照片或請假附件，請勾選相對應項目。

如果你不確定某項資料要不要勾，原則是：**只要 App 會用到、且資料會離開裝置送到後端，就應該算在 App Privacy 裡**。

### 出口管制（Export Compliance）

如果 App 只是使用 Apple / iOS 標準加密、HTTPS、Firebase、LINE 這類一般商用加密，通常在 App Store Connect 的出口管制問卷中可以回答：

- App 使用加密：`是`
- 是否僅使用免申報的標準加密：`是`（多數一般 App 都是這個）

如果 Apple 接著要你提供更進一步資訊，通常是因為你勾了會使用加密的功能；這時再依 App Store Connect 問題逐項回答即可。

### 帳號刪除與登入資訊

- 帳號刪除：如果你的 App 沒有使用者自行刪帳入口，通常可填「需要由公司或管理員協助刪除帳號」，並在隱私權政策頁說明聯絡方式。
- 登入資訊：這個 App 有帳密登入與 LINE 登入，所以要填「是」，並說明提供的登入方式。
- 若 Apple 要求提供示範帳號，建議準備一組測試帳密與一組 LINE 測試流程說明，避免審核人員無法登入。

## 建立 TestFlight 測試人員與群組

### 先釐清：為什麼左側只看得到「內部測試」

App Store Connect 的 TestFlight 介面中，外部測試不是預設就會顯示出來的。你必須先完成外部測試群組建立，左側才會出現「外部測試」區塊，之後才能把 build 指派進去、提交 Beta App Review，並邀請外部測試者。

另外要注意兩件事：

1. 內部測試人員必須是 App Store Connect 使用者，通常是你團隊成員，不是任意 Apple ID。
2. 外部測試人員只需要 Apple ID 或 Email 邀請，不必是 App Store Connect 使用者，但第一次對外分發前通常需要先送審。

### 1. 先準備 TestFlight 必填資訊

在建立外部測試群組前，先到 App Store Connect -> App -> TestFlight -> 一般資訊，補齊這些欄位：

- Beta 版 App 說明：這個測試版本要讓測試者知道在測什麼。
- 回饋電子郵件：測試者回報問題用的聯絡信箱。
- 隱私權政策網址：如果你的 App 有隱私權政策頁面，建議先填上。
- 行銷網址：選填。

### 2. 建立內部測試群組

如果你的團隊還沒有內部群組，先建立一個，因為 Apple 官方流程會先以內部測試為基礎管理 TestFlight 權限。

1. App Store Connect -> Users and Access。
2. 新增團隊成員，至少賦予可存取測試 build 的角色。
3. 回到 App -> TestFlight -> Internal Testing。
4. 建立或選擇 Internal Group。
5. 把剛新增的團隊成員加入群組。

### 3. 建立外部測試群組

完成前置設定後，才會有外部測試可用。

1. 進入 App Store Connect -> App -> TestFlight。
2. 在左側找到「外部測試」旁邊的「+」按鈕。
3. 輸入群組名稱，例如 `pilot-users`、`client-uat`。
4. 按「建立」。

### 4. 將 build 加入外部群組並送審

1. 進入剛建立的外部群組。
2. 在「建置版本」區塊點「+」，選擇已上傳到 App Store Connect 的 build。
3. 填寫這個 build 的 What to Test，說明測試重點。
4. 點「Submit for Review」提交 Beta 審查。
5. 審查通過後，狀態會從 Waiting for Review 變成 Testing。

### 5. 邀請外部測試人員

審核通過後才可以正式邀請外部測試者，常見有兩種方式：

**方式 A：Email 邀請**

1. 進入外部群組 -> 測試人員頁籤。
2. 點「+」新增測試者。
3. 輸入名字、姓氏與 Email。
4. 點新增，系統會自動寄出邀請信。

**方式 B：公開連結**

1. 進入外部群組 -> 測試人員頁籤。
2. 點「建立公開連結」。
3. 設定人數上限與有效期限。
4. 複製連結傳給客戶或測試者。

### 6. 客戶安裝與更新流程

1. 測試者收到邀請後，點 Email 裡的 View in TestFlight。
2. 手機先安裝 TestFlight App。
3. 開啟 TestFlight，接受邀請後即可安裝你的 App。
4. 之後你上傳新 build 時，若版本流程正常，測試者會在 TestFlight 收到更新通知。

### 實務提醒

- 如果你只看到「內部測試」，通常代表外部群組還沒建立，或前置資訊還沒填完。
- 若 Xcode Archive 上傳時選到 TestFlight Internal Only，該 build 會被鎖成僅內部使用，之後無法拿去做外部測試。
- 要給外部測試，請用 App Store Connect 的一般上傳流程，讓 build 進到 TestFlight 可分發狀態。

### 建議分組方式

- `internal-dev`: 公司內部開發與 PM，成員需先加入 App Store Connect。
- `uat-client`: 客戶驗收，屬外部測試群組。
- `pre-release`: 正式版前最後驗證，屬外部測試群組。

## 測試完成後轉正式版

1. 在 App Store Connect -> My Apps -> 該 App -> App Store 分頁建立新版本，例如 `1.0.1`。
2. 在 Build 區塊選擇已經過 TestFlight 驗證的同一個 build。
3. 補齊版本說明、螢幕截圖、隱私與審核資訊。
4. 點 Submit for Review。
5. 審核通過後，選擇：
   - 手動發佈：你自己按 Release This Version。
   - 自動發佈：Apple 通過後自動上線。

### 實務建議

- 測試版與正式版可以使用同一個 build，但前提是 metadata 與合規欄位都補齊。
- 如果測試後又改了任何程式碼，請遞增 `build number` 再重送，不要重用同一個 build number。
- 若要保留目前 Firebase 裝置測試流程，建議用它做前段驗證，再把穩定版本送 TestFlight。

## 常見問題

### `ios/ExportOptions.plist` 可以直接拿去上 App Store 嗎？

不建議。repo 目前這份檔案的 `method=ad-hoc`，是給 Firebase App Distribution 用的；App Store 請改成 `app-store` 並分開維護。

### 為什麼 TestFlight 看不到新 build？

常見原因：

- `build number` 沒增加。
- 上傳後還在 Apple 處理中。
- Bundle ID、簽章或 capability 不一致導致處理失敗。

### 外部測試者一定要等 Beta App Review 嗎？

通常需要。內部測試通常不用；但外部測試者第一次接觸某個 build 時，Apple 很常要求先完成 Beta App Review 才能開始分發。

### 內部群組跟外部群組都是 email 嗎？

不是。兩者都可以用 email 來加人，但判斷標準不同：內部群組的重點是「這個人是不是 App Store Connect 使用者」，外部群組的重點是「這個人是不是被你邀請的 Apple ID / email 測試者」。
