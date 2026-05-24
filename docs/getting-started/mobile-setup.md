# Mobile Setup Guide

這份文件說明外部使用者 clone repo 後，如何把 Flutter 員工 App 接到自己的本機 API 與第三方服務。開源 repo 只保留 placeholder，不包含正式 Firebase、Google、LINE 或 Apple 憑證。

## 前置需求

- Flutter SDK，版本需符合 `apps/mobile/pubspec.yaml` 的 Dart SDK constraint。
- Android Studio 與 Android SDK，用於 Android emulator 或實機測試。
- Xcode 與 CocoaPods，用於 iOS simulator 或實機測試。
- 已可啟動 API 與 Admin。請先完成 [Quickstart](quickstart.md)。

## 主要設定檔

| 路徑 | 說明 |
| ---- | ---- |
| `apps/mobile/lib/core/config/app_config.dart` | 透過 `--dart-define` 注入 API URL、LINE Channel ID、Google Web Client ID。 |
| `apps/mobile/lib/firebase_options.dart` | Firebase placeholder。正式專案請用 FlutterFire CLI 產生或自行替換。 |
| `apps/mobile/android/app/google-services.json.example` | Android Firebase 設定範例；正式檔名需為 `google-services.json`。 |
| `apps/mobile/ios/Runner/GoogleService-Info.plist.example` | iOS Firebase 設定範例；正式檔名需為 `GoogleService-Info.plist`。 |
| `apps/mobile/android/key.properties.example` | Android release signing 範例。開發模式不需要。 |

正式設定檔不應提交到 Git。請保留 `.example`，把實際檔案放在本機或 CI secret 流程中。

## API URL

App 預設 API URL 是 Android emulator 連宿主機的位址：

```text
http://10.0.2.2:3000/api/v1
```

依執行環境改用 `--dart-define=API_URL=...`：

| 環境 | API URL 範例 |
| ---- | ------------ |
| Android emulator | `http://10.0.2.2:3000/api/v1` |
| iOS simulator | `http://127.0.0.1:3000/api/v1` |
| 同網段實機 | `http://YOUR_LAN_IP:3000/api/v1` |
| HTTPS 測試環境 | `https://api.example.com/api/v1` |

同網段實機不能使用 `localhost`，必須改成電腦的 LAN IP，並確認防火牆允許 3000 port。

## Firebase / FCM

若只測帳密登入、申請單與一般 API 流程，可先使用 repo 內的 placeholder。若要測推播，請建立自己的 Firebase project：

1. 在 Firebase Console 建立 project。
2. 新增 Android app，package name 對應目前 Android application id。
3. 下載 `google-services.json`，放到：

```text
apps/mobile/android/app/google-services.json
```

4. 新增 iOS app，Bundle ID 對應 Xcode project 設定。
5. 下載 `GoogleService-Info.plist`，放到：

```text
apps/mobile/ios/Runner/GoogleService-Info.plist
```

6. 重新產生或更新：

```text
apps/mobile/lib/firebase_options.dart
```

建議使用 FlutterFire CLI 產生正式 `firebase_options.dart`。開源 repo 內的檔案只用於避免專案缺檔，不能代表你的 Firebase project。

## Google Sign-In

Google Sign-In 會用到 Web Client ID 作為 Android server client id。啟動時透過 `--dart-define` 傳入：

```bash
flutter run \
  --dart-define=API_URL=http://10.0.2.2:3000/api/v1 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=YOUR_GOOGLE_WEB_CLIENT_ID.apps.googleusercontent.com
```

同時確認 API `.env` 內的 `GOOGLE_WEB_CLIENT_ID` 與 App 使用的是同一組 Web Client ID。

## LINE Login

LINE Login 需要你在 LINE Developers 建立自己的 Login Channel。

啟動 App 時傳入 Channel ID：

```bash
flutter run \
  --dart-define=API_URL=http://10.0.2.2:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=YOUR_LINE_CHANNEL_ID
```

API 端也要設定：

```text
LINE_CHANNEL_ID=YOUR_LINE_CHANNEL_ID
LINE_CHANNEL_SECRET=YOUR_LINE_CHANNEL_SECRET
LINE_CALLBACK_URL=http://localhost:3000/api/v1/auth/line/callback
```

若使用正式 HTTPS 網域，請同步更新 LINE Developers Console 的 callback URL 與 API `.env`。

## Apple Sign-In

Apple Sign-In 主要用於 iOS 實機或支援 Apple 登入的平台。請確認：

- Apple Developer 帳號已啟用 Sign in with Apple。
- Bundle ID 與 API `.env` 的 `APPLE_CLIENT_ID` 一致。
- Xcode signing team 正確。

本機 Android 或一般帳密登入不需要 Apple 設定。

## Android 啟動

```bash
cd apps/mobile
flutter pub get
flutter run \
  --dart-define=API_URL=http://10.0.2.2:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=YOUR_LINE_CHANNEL_ID \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=YOUR_GOOGLE_WEB_CLIENT_ID.apps.googleusercontent.com
```

常見問題：

- Android emulator 連本機 API 要用 `10.0.2.2`，不是 `localhost`。
- 若測外勤打卡，emulator 或實機需要授權定位與相機。
- 若要測 Wi-Fi SSID，實機通常比 emulator 更可靠。

## iOS 啟動

```bash
cd apps/mobile
flutter pub get
cd ios
pod install
cd ..
flutter run \
  --dart-define=API_URL=http://127.0.0.1:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=YOUR_LINE_CHANNEL_ID \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=YOUR_GOOGLE_WEB_CLIENT_ID.apps.googleusercontent.com
```

常見問題：

- iOS simulator 連本機 API 可用 `127.0.0.1`。
- iOS 實機需使用同網段 LAN IP 或 HTTPS 測試網域。
- 實機需要設定 signing team 與有效 Bundle ID。
- 若 CocoaPods 失敗，先確認 Xcode command line tools 與 Ruby/CocoaPods 安裝狀態。

## 驗證指令

```bash
cd apps/mobile
flutter pub get
flutter analyze
flutter test
```

如果目前沒有 Flutter unit tests，`flutter test` 可能只確認測試目錄狀態；至少應通過 `flutter analyze`。

## Troubleshooting

| 問題 | 處理方式 |
| ---- | -------- |
| App 無法連 API | 確認 `API_URL`、Docker/API 是否啟動、手機是否能連到該 IP。 |
| Android emulator 連不到 `localhost` | 改用 `http://10.0.2.2:3000/api/v1`。 |
| iOS 實機連不到 API | 改用 LAN IP 或 HTTPS 測試網域，並確認電腦防火牆。 |
| Firebase 初始化錯誤 | 確認 `firebase_options.dart` 與平台設定檔屬於同一 Firebase project。 |
| Google 登入 aud mismatch | 確認 App 的 `GOOGLE_SERVER_CLIENT_ID` 與 API 的 `GOOGLE_WEB_CLIENT_ID` 相同。 |
| LINE 登入失敗 | 確認 Channel ID、Channel Secret、callback URL 與 LINE Console 設定一致。 |
| iOS signing 失敗 | 確認 Apple Developer team、Bundle ID、Signing & Capabilities。 |

## 開源注意事項

- 不要提交 `google-services.json`、`GoogleService-Info.plist`、`.env`、keystore 或 Apple private key。
- 文件與 issue 中不要貼正式 OAuth client secret、Firebase private key、Supabase service role key。
- 若要提供範例，使用 `YOUR_*` placeholder 或 `.example` 檔案。
