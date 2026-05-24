# Android 上架完整指引

本文件說明如何把 attendance_app 送到 Google Play 的測試與正式發行流程，包含 Android Studio 建置、終端機建置、測試人員或群組管理，以及測試完成後如何轉正式版。

## 專案識別

| 項目                       | 值                                 |
| -------------------------- | ---------------------------------- |
| Flutter 專案目錄           | `app/`                             |
| Android applicationId      | `com.sandyarchfirm.attendance_app` |
| 版本來源                   | `pubspec.yaml` 的 `version`        |
| 正式上架建議產物           | `AAB` (`appbundle`)                |
| 目前 Firebase 測試流程產物 | `APK`                              |
| release keystore 範本      | `android/key.properties.example`   |

> repo 現在已支援讀取 `android/key.properties` 作為 release signingConfig；若本機未提供該檔，仍會 fallback 到 debug signing 方便測試。要走 Play Console，仍必須準備正式 release keystore。

## 先分清三條路

| 情境               | 推薦方式                               | 備註                        |
| ------------------ | -------------------------------------- | --------------------------- |
| 快速裝機測試       | Firebase App Distribution + APK        | 沿用目前 repo workflow      |
| 小範圍正式環境測試 | Play Console Internal / Closed Testing | 適合公司 QA、客戶驗收       |
| 正式上架           | Play Console Production                | 建議用 AAB + staged rollout |

如果你只是要用現有 GitHub Actions 發送 APK 給測試者，請先看 [DEPLOYMENT.md](DEPLOYMENT.md)。本文件主軸是 Google Play 測試軌與正式上架。

## 一次性前置準備

### 1. 建立 Google Play Console 應用程式

1. 登入 Google Play Console。
2. 建立新 App，套件名稱必須對應 `com.sandyarchfirm.attendance_app`。
3. 完成 App access、Ads、Content rating、Data safety、Privacy policy 等基本表單。

### 2. 啟用 Play App Signing

Google Play 建議啟用 Play App Signing。啟用後，你本地只需維護 upload key，Google 會代管最終簽章金鑰。

### 3. 建立 release keystore

如果還沒有正式簽章金鑰，可先建立一組：

```bash
keytool -genkeypair \
  -v \
  -keystore ~/keys/attendance-upload.jks \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000 \
  -alias attendance-upload
```

請把 `.jks` 檔與密碼保存在安全位置，不要提交到 repo。

### 4. 補齊 Android release signing 設定

repo 已提供 `android/key.properties.example`，但實際 `android/key.properties` 仍不進版控。若要用 CLI 建 `AAB` 上架，先補以下兩件事。

#### 建立 `android/key.properties`

```properties
storePassword=你的 keystore 密碼
keyPassword=你的 alias 密碼
keyAlias=attendance-upload
storeFile=/Users/你的帳號/keys/attendance-upload.jks
```

#### 在 `android/app/build.gradle.kts` 改成 release signing

可參考這個結構：

```kotlin
val keystoreProperties = java.util.Properties().apply {
    load(rootProject.file("key.properties").inputStream())
}

android {
    signingConfigs {
        create("release") {
            storeFile = file(keystoreProperties["storeFile"] as String)
            storePassword = keystoreProperties["storePassword"] as String
            keyAlias = keystoreProperties["keyAlias"] as String
            keyPassword = keystoreProperties["keyPassword"] as String
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName("release")
        }
    }
}
```

> `android/.gitignore` 已忽略 `key.properties`，保持這份檔案只存在本機或 CI secret 解密流程即可。

## 發版前檢查

1. 更新 `pubspec.yaml` 的 `version`，例如 `1.0.1+2`。
2. 確認這次 `build number` 會映射為 Android `versionCode`，必須比 Google Play 上已發佈的版本大。
3. 執行 `flutter pub get`。
4. 建議執行 `flutter analyze`。
5. 準備正式環境參數，例如：

```bash
--dart-define=API_URL=https://attendance-api-prod.onrender.com/api/v1
--dart-define=LINE_CHANNEL_ID=2009275631
```

## 用 Android Studio 建置可上架版本

### 產生 Google Play 用 AAB

1. 用 Android Studio 開啟 `app/` Flutter 專案。
2. 等 Gradle sync 完成。
3. 選單列執行 Build -> Generate Signed Bundle / APK。
4. 選 Android App Bundle。
5. 若沒有 keystore，先用精靈建立；若已有，填入 `.jks`、alias 與密碼。
6. Build Variant 選 `release`。
7. 完成後取得 `.aab` 檔，通常位於：

```text
build/app/outputs/bundle/release/app-release.aab
```

### 什麼情況用這條路

- 你還沒有把 release signing 配到 Gradle，想先用 Android Studio 精靈完成簽章。
- 你需要 UI 方式確認 keystore、V1/V2 signing 與輸出路徑。

## 用終端機建置 Android 發行包

### 正式上架建議：AAB

先確認已完成 release signing 設定，再執行：

#### Render WebApp

```bash
flutter build appbundle \
  --release \
  --build-name 1.0.2 \
  --build-number 6 \
  --dart-define=API_URL=https://attendance-api-prod.onrender.com/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

#### Azure WebApp

```bash
flutter build appbundle \
  --release \
  --build-name 1.0.2 \
  --build-number 8 \
  --dart-define=API_URL=https://attendance-api-prod-ara2f5d9hybrh2c5.southeastasia-01.azurewebsites.net/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

輸出檔案：

```text
build/app/outputs/bundle/release/app-release.aab
```

### 只做裝機測試：APK

若只是給 Firebase App Distribution 或本機 sideload，可建 APK：

```bash
flutter build apk \
  --release \
  --build-name 1.0.1 \
  --build-number 2 \
  --dart-define=API_URL=https://attendance-api-prod.onrender.com/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631
```

輸出檔案：

```text
build/app/outputs/flutter-apk/app-release.apk
```

> APK 適合 Firebase 或手動安裝；Google Play 正式版請以 AAB 為主。

## GitHub Actions：Google Play 自動發版

repo 已新增 workflow：[../.github/workflows/release-android-play.yml](../.github/workflows/release-android-play.yml)。

這條 workflow 會做四件事：

1. 由 GitHub Secrets 還原 Android release keystore 與 `android/key.properties`。
2. 建置正式簽章的 AAB。
3. 產生 `zh-TW` 的 release notes 檔。
4. 上傳到指定的 Google Play track。

### 需要的 GitHub Secrets

| 名稱                               | 用途                                      |
| ---------------------------------- | ----------------------------------------- |
| `ANDROID_KEYSTORE_BASE64`          | `.jks` 或 `.keystore` 的 base64           |
| `ANDROID_KEYSTORE_PASSWORD`        | keystore 密碼                             |
| `ANDROID_KEY_ALIAS`                | key alias                                 |
| `ANDROID_KEY_PASSWORD`             | key 密碼                                  |
| `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | Google Play API service account JSON 原文 |
| `API_URL`                          | 正式 API URL                              |
| `LINE_CHANNEL_ID`                  | LINE Login Channel ID                     |

### 需要的 GitHub Variables

| 名稱                      | 用途                                                            |
| ------------------------- | --------------------------------------------------------------- |
| `RELEASE_BRANCH`          | 可觸發正式發版 workflow 的分支，預設 `main`                     |
| `GOOGLE_PLAY_ENVIRONMENT` | 非 production track 綁定的 environment 名稱，預設 `google-play` |
| `PRODUCTION_ENVIRONMENT`  | production track 綁定的 environment 名稱，預設 `production`     |

### workflow 輸入建議

- `tracks`: 建議先用 `internal` 或 `beta`，確認沒問題再改 `production`。
- `status`: 若要 staged rollout，改成 `inProgress` 並提供 `user_fraction`。
- `changes_not_sent_for_review`: 若想先把 edit 留在 Console 內人工確認，可設 `true`。

### 重要限制

- `r0adkll/upload-google-play` 要求 package 已在 Play Console 存在；若是全新 App，第一次仍可能需要你先在 Console 手動建立 release。
- 若 `tracks` 用逗號分隔，請不要在逗號後加空白，避免 action 將空白當成 track 名的一部分。
- workflow 只允許從 `RELEASE_BRANCH` 觸發；未設定時預設只能從 `main` 執行。
- 當 `tracks` 包含 `production` 時，job 會切到 `PRODUCTION_ENVIRONMENT`；要有真正的人工核准，請在 GitHub UI 幫該 environment 設定 `Required reviewers`。

### GitHub Environments 建議設定

1. GitHub repo -> Settings -> Environments。
2. 建立 environment：`google-play` 與 `production`。
3. 在 `production` environment 設定 `Required reviewers`，這就是正式版人工核准關卡。
4. 若 production 想和非 production 用不同的 secrets / variables，可改放到對應 environment。

## 建立 Google Play 測試人員與群組

Google Play 的測試管理主要分成 Internal testing、Closed testing、Open testing。

### Internal testing

1. Play Console -> Testing -> Internal testing。
2. 建立 release。
3. 上傳 `.aab`。
4. 在 Testers 區塊建立 email list，加入最多 100 位測試者。
5. 發佈後，系統會提供安裝連結給這份名單。

### Closed testing

1. Play Console -> Testing -> Closed testing。
2. 建立一個 closed track，例如 `uat`、`pilot`。
3. 建立 testers 名單，來源可以是：
   - 直接輸入 email list。
   - Google Group。
   - Google Workspace 群組。
4. 上傳 `.aab` 並發布到該 track。

### Open testing

1. Play Console -> Testing -> Open testing。
2. 建立公開測試軌。
3. 設定國家、名額與說明。
4. 發佈後可取得公開加入連結。

### 建議分組方式

- `internal-qa`: 公司內部驗證。
- `client-uat`: 客戶驗收。
- `pre-prod`: 正式版前最後回歸。

如果你們平常已經用 Google Groups 管理名單，Closed testing 最省事，因為之後只要維護 Google Group 成員，不需要每次進 Play Console 逐一改 email。

## 測試完成後轉正式版

1. Play Console -> Releases overview 或 Production。
2. 直接選 Promote release，或建立新的 production release。
3. 選擇已經在 Internal / Closed 測過的同一個 `.aab`。
4. 填寫版本說明。
5. 確認 Store listing、Data safety、Content rating、App access、隱私政策都已完成。
6. 送審後可選擇：
   - 直接全量發佈。
   - 先做 staged rollout，例如 10%、20%、50%。

### 實務建議

- 若是第一次正式上架，先走 Closed testing，等流程穩定再升 Production。
- 已經通過測試的同一個 `.aab` 可以直接升到 production，不一定要重新 build。
- 若測試後有任何程式改動，`versionCode` 一定要增加再重送。

## 常見問題

### 為什麼現在 repo 的 release APK 不能直接上 Google Play？

因為沒有提供實際 `android/key.properties` 與 release keystore 時，專案會 fallback 到 debug signing。Google Play 不接受這種正式簽章流程。

### Google Play 要上傳 APK 還是 AAB？

正式版與大部分測試軌都建議上傳 AAB。APK 比較適合 Firebase App Distribution 或手動安裝。

### package name 可以在上架後改嗎？

不行。`com.sandyarchfirm.attendance_app` 一旦建立 Play Console App 並開始發佈，就不應再變更。
