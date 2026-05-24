# Flutter APP 開發指南（Windows 原生環境）

> 此檔保留 Flutter 與 Windows / iOS 細節指南；跨專案現況請先看 `../../docs/current-state.md`。

> **所屬專案：** 中小企業差勤管理系統
> **文件範圍：** Flutter APP 從環境建置到 Phase 3 打卡功能的完整開發指南
> **開發環境：** Windows + Android Studio（原生，非 WSL）+ MacBook Pro（iOS 編譯）
> **摘錄自：** Phase0_Environment_Setup.md、Phase2_Auth_Login.md、Phase3_Attendance_Checkin.md

---

## 目錄

1. [開發環境建置（Windows 原生）](#1-開發環境建置windows-原生)
2. [Flutter 專案初始化](#2-flutter-專案初始化)
3. [Phase 2：APP 端登入實作](#3-phase-2app-端登入實作)
4. [Phase 3：APP 打卡頁設計](#4-phase-3app-打卡頁設計)
5. [Phase 3：APP 月曆紀錄頁設計](#5-phase-3app-月曆紀錄頁設計)
6. [邊界情境與防呆設計](#6-邊界情境與防呆設計)
7. [完成檢核清單](#7-完成檢核清單)
8. [核心檔案完整實作（AI Agent 建置必讀）](#8-核心檔案完整實作ai-agent-建置必讀)
9. [Phase 2：Flutter APP 測試指南](#9-phase-2flutter-app-測試指南)

---

## 1. 開發環境建置（Windows 原生）

### 1.1 開發環境概述

Flutter APP 以 **Windows 原生環境** 開發，不透過 WSL。所有 Flutter 工具鏈、Android Studio、專案程式碼均直接安裝與存放於 Windows 檔案系統中。

```
┌─────────────────────────────────────────┐
│  Windows 主機（Flutter APP 開發環境）     │
│  ├── Flutter SDK（Windows 原生）         │
│  ├── Dart SDK（隨 Flutter 安裝）         │
│  ├── Android Studio（模擬器 + SDK）      │
│  ├── VS Code（輔助編輯器）               │
│  └── 專案程式碼（Windows 路徑）          │
├─────────────────────────────────────────┤
│  MacBook Pro（iOS 開發）                 │
│  ├── Xcode（iOS 模擬器 + 編譯）          │
│  ├── Flutter SDK（Mac 版）              │
│  ├── CocoaPods                           │
│  └── iOS 真機測試 / App Store 上架        │
└─────────────────────────────────────────┘
```

> **後端 API 與管理後台（WSL/Linux）** 的開發環境與 Flutter APP 完全獨立，各自在不同目錄中操作，不互相干擾。

### 1.2 Flutter SDK 安裝（Windows）

#### 方式一：使用 winget 安裝（推薦）

在 **Windows PowerShell** 或 **命令提示字元** 中執行：

```powershell
winget install -e --id Google.Flutter
```

安裝完成後重新開啟 Terminal，驗證：

```powershell
flutter --version   # 預期：Flutter 3.22.x 以上
dart --version      # 預期：Dart 3.x.x
```

#### 方式二：手動安裝（本專案已採用此方式）

Flutter SDK 已安裝於 `C:\Users\myann\flutter`，`C:\Users\myann\flutter\bin` 已加入 PATH。

若需要在新機器上安裝：

1. 前往 https://flutter.dev/docs/get-started/install/windows 下載最新 stable ZIP
2. 解壓縮至指定路徑（例如 `C:\Users\yourname\flutter`，避免空格或特殊字元）
3. 將 `<解壓路徑>\flutter\bin` 加入 **系統環境變數 PATH**：
   - 開啟「系統內容」→「進階」→「環境變數」
   - 在「使用者變數」中找到 `Path`，點擊「編輯」
   - 新增路徑（例如 `C:\Users\myann\flutter\bin`）
4. 重新開啟 Terminal 驗證

#### 接受 Android SDK 授權

```powershell
flutter doctor --android-licenses
# 全部輸入 y 同意授權
```

#### 執行環境診斷

```powershell
flutter doctor
```

預期輸出（Phase 0 目標）：

```
[✓] Flutter (Channel stable, 3.22.x)
[✓] Windows Version
[✓] Android toolchain
[✓] Android Studio (version 2023.x)
[✓] VS Code
[!] Xcode - (僅 Mac 上需要，Windows 可忽略)
[✓] Connected device
[✓] Network resources
```

### 1.3 Android Studio 設定

Android Studio 安裝於 Windows 原生環境（下載：https://developer.android.com/studio）。

**安裝 Flutter / Dart 插件：**

1. 開啟 Android Studio → **File → Settings → Plugins**
2. 搜尋並安裝 `Flutter`（Dart 插件會自動隨之安裝）
3. 重啟 Android Studio

**設定 Flutter SDK 路徑：**

1. **File → Settings → Languages & Frameworks → Flutter**
2. **Flutter SDK path** 設定為 Flutter 安裝的 **Windows 路徑**：
   - **本專案實際路徑：`C:\Users\myann\flutter`**（SDK 已安裝於此）
   - 若使用 winget 安裝可用 `where flutter` 查詢，然後去掉末尾的 `\bin`
3. 點擊 **Apply → OK**

**建立 Android 模擬器：**

1. **Tools → Device Manager → Create Device**
2. 選擇 **Pixel 7** → 勾選 **API 34（Android 14）** 映像檔下載
3. 建立後點擊 ▶ 啟動

### 1.4 MacBook Pro 環境設定（iOS 開發用）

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
# 預期：Flutter、Xcode、CocoaPods 皆打勾
```

**MacBook Pro 日常使用流程：**

```bash
# 同步最新程式碼
cd ~/projects/attendance/app
git pull origin dev

# 安裝依賴（如有變動）
flutter pub get

# 啟動 iOS 模擬器測試（無需 -d 參數）
open -a Simulator
flutter run \
  --dart-define=API_URL=http://localhost:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com

# 連接 iPhone 真機測試（需 -d 指定裝置 ID，API URL 改為 Mac 區域 IP）
mac_ip=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -1)
echo "Mac IP: $mac_ip"

flutter run -d 00008120-001E090A3C87C01E \
  --dart-define=API_URL=http://$mac_ip:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com

# 正式打包（App Store 上架）
flutter build ipa \
  --dart-define=API_URL=https://attendance-api.onrender.com/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

### 1.4.1 查詢 iOS Device ID 與啟用開發者模式

#### 查詢可用的 Device ID

執行以下命令取得所有連接的 iOS 設備及其 ID：

```bash
flutter devices
```

**輸出範例：**

```
3 connected devices:

iPhone 14 Pro (mobile)           • xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx • ios • iOS 17.3
iPhone 15 (mobile)               • yyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyy • ios • iOS 17.2
macOS (desktop)                  • macos                             • macos • macOS 13.2
```

- 第一欄 = 裝置名稱
- 第二欄 = **Device ID**（用於 `flutter run -d` 的參數）
- 第三欄 = 平台
- 第四欄 = 系統版本

**iOS 模擬器執行（無需 -d 參數）：**

```bash
# iOS Simulator 與 Mac 共用網路堆疊，localhost 即指 Mac 本機
open -a Simulator
flutter run \
  --dart-define=API_URL=http://localhost:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

**iOS 實機執行（需 -d 參數 + Mac 區域 IP）：**

```bash
# 用完整 Device ID 執行
mac_ip=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -1)
echo "Mac IP: $mac_ip"

flutter run -d 00008120-001E090A3C87C01E \
  --dart-define=API_URL=http://$mac_ip:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com

# 或用設備名稱執行（若名稱唯一）
flutter run -d "iPhone 14 Pro" \
  --dart-define=API_URL=http://192.168.x.x:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

> ⚠ **iOS 實機 API 位址說明**：iOS 裝置無法使用 `adb reverse`，必須改用 Mac 的實際區域網路 IP（例如 `192.168.1.100`），且 iPhone 與 Mac 需在同一 Wi-Fi 網路。
> 執行 `ifconfig | grep "inet 192"` 可查詢 Mac 的區域 IP。

#### 啟用 iPhone 開發者模式（iOS 16+）

iOS 16+ 版本的 iPhone 使用真機測試前，**必須啟用開發者模式**。以下是完整步驟：

**步驟 1：進入隱私權與安全性設定**

1. 開啟 iPhone 的「設定」應用程式
2. 點擊「隱私權與安全性」
3. 滑到最底部，查找「開發者模式」選項

**步驟 2：啟用開發者模式**

1. 點選「開發者模式」並將其開啟
2. 系統會提示您重新啟動手機 → 點擊「重新啟動」
3. 重啟後，解鎖手機會彈出確認框
4. 點選「開啟」並輸入螢幕鎖定密碼以確認

**步驟 3：信任電腦（首次連接 Mac 時）**

1. 將 iPhone 連接到 Mac
2. iPhone 螢幕會出現「要信任此電腦嗎？」的提示
3. 點擊「信任」並輸入 iPhone 螢幕鎖定密碼

#### 找不到「開發者模式」的解決方法

如果「隱私權與安全性」中沒有顯示「開發者模式」選項，通常是因為之前沒有使用 Xcode 進行過開發測試。

**解決方法：使用 Xcode 激活**

1. 在 Xcode 中建立或開啟任何 iOS 專案
2. 連接 iPhone 到 Mac
3. 在 Xcode 中選擇 iPhone 作為部署目標
4. 執行一次簡單的 Build & Run
5. 完成後，「開發者模式」選項會在 iPhone 設定中出現

### 1.5 VS Code 建議擴充套件（Windows）

```
dart-code.dart-code               # Dart 語言支援
dart-code.flutter                 # Flutter 開發工具
dbaeumer.vscode-eslint            # ESLint 整合
esbenp.prettier-vscode            # Prettier 格式化
eamodio.gitlens                   # Git 進階功能
```

---

## 2. Flutter 專案初始化

### 2.1 建立 Flutter 專案

**在 Windows 命令提示字元 / PowerShell 中執行：**

```powershell
# 切換至專案根目錄（Windows 路徑）
cd C:\projects\attendance

# 建立 Flutter 專案
flutter create --org com.yourcompany attendance_app
cd attendance_app

# 確認環境
flutter doctor

# 在模擬器上確認空白 APP 可啟動
flutter run
```

### 2.2 核心依賴套件（`pubspec.yaml`）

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

  # 日曆
  table_calendar: ^3.1.2 # 月曆元件（Phase 3）

  # 定位與地圖
  geolocator: ^12.0.0 # GPS 定位
  geocoding: ^3.0.0

  # 網路 / Wi-Fi
  network_info_plus: ^6.0.0 # Wi-Fi SSID 取得
  connectivity_plus: ^6.0.3 # 網路狀態偵測

  # 相機
  image_picker: ^1.1.2 # 相機拍照（外勤打卡）

  # LINE SDK
  flutter_line_sdk: ^2.3.6 # LINE Login

  # Firebase
  firebase_core: ^2.31.0
  firebase_messaging: ^14.9.1 # FCM 推播

  # 其他
  permission_handler: ^11.3.1 # 權限請求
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

### 2.3 專案目錄結構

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

### 2.4 Android 設定注意事項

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

### 2.5 iOS 設定注意事項

> **iOS 開發環境：** 以下 `Info.plist` 設定可在 Windows 上直接編輯（純文字 XML 檔案），再透過 git 同步至 MacBook Pro 後由 Xcode 編譯。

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

## 3. Phase 2：APP 端登入實作

> **前置條件：** Phase 2 後端 Auth 模組完成（`POST /auth/login`、`POST /auth/refresh`、`POST /auth/line/mobile`、`POST /auth/line/bind`）

### 3.1 子任務拆分（Phase 2-APP-A）

| #   | 子任務                        | 說明                                                                       |
| --- | ----------------------------- | -------------------------------------------------------------------------- |
| 1   | Flutter 專案初始化            | 在 `app/` 目錄建立 Flutter 專案                                            |
| 2   | 安裝依賴套件                  | flutter_secure_storage, dio, go_router, flutter_riverpod, flutter_line_sdk |
| 3   | 建立 API 層                   | Dio client + AuthInterceptor（自動帶 Token、自動 refresh）                 |
| 4   | 建立 TokenService             | flutter_secure_storage 存取 Token                                          |
| 5   | 建立 AuthProvider（Riverpod） | 管理登入狀態                                                               |
| 6   | 實作登入頁 UI                 | 帳密表單 + LINE 登入按鈕                                                   |
| 7   | 實作 LINE SDK 登入流程        | 呼叫 LINE SDK → POST /auth/line/mobile                                     |
| 8   | 實作 LINE 綁定引導頁          | 員工編號 + 驗證碼輸入                                                      |
| 9   | 實作自動登入                  | 啟動時檢查 secure storage 中的 Token                                       |
| 10  | 實作路由守衛                  | 未登入跳轉登入頁                                                           |
| 11  | Android LINE SDK 設定         | `android/app/build.gradle` 加入 LINE Channel ID                            |

### 3.2 Token 服務

```dart
// lib/services/token_service.dart
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class TokenService {
  static const _storage = FlutterSecureStorage();
  static const _accessKey = 'access_token';
  static const _refreshKey = 'refresh_token';

  Future<void> saveTokens({
    required String accessToken,
    required String refreshToken,
  }) async {
    await _storage.write(key: _accessKey, value: accessToken);
    await _storage.write(key: _refreshKey, value: refreshToken);
  }

  Future<String?> getAccessToken() => _storage.read(key: _accessKey);
  Future<String?> getRefreshToken() => _storage.read(key: _refreshKey);

  Future<void> clearTokens() async {
    await _storage.delete(key: _accessKey);
    await _storage.delete(key: _refreshKey);
  }
}
```

### 3.3 Dio Interceptor（自動 Refresh）

```dart
// lib/network/auth_interceptor.dart
import 'package:dio/dio.dart';
import '../services/token_service.dart';

class AuthInterceptor extends Interceptor {
  final Dio dio;
  final TokenService tokenService;
  bool _isRefreshing = false;

  AuthInterceptor({required this.dio, required this.tokenService});

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    final token = await tokenService.getAccessToken();
    if (token != null) {
      options.headers['Authorization'] = 'Bearer $token';
    }
    handler.next(options);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) async {
    if (err.response?.statusCode == 401 && !_isRefreshing) {
      _isRefreshing = true;

      final refreshToken = await tokenService.getRefreshToken();
      if (refreshToken == null) {
        await tokenService.clearTokens();
        handler.next(err);
        return;
      }

      try {
        final response = await Dio().post(
          '${const String.fromEnvironment('API_URL')}/auth/refresh',
          options: Options(
            headers: {'Authorization': 'Bearer $refreshToken'},
          ),
        );

        final newAccessToken = response.data['data']['accessToken'] as String;
        await tokenService.saveTokens(
          accessToken: newAccessToken,
          refreshToken: refreshToken,
        );

        // 重試原始請求
        err.requestOptions.headers['Authorization'] = 'Bearer $newAccessToken';
        final retryResponse = await dio.fetch(err.requestOptions);
        handler.resolve(retryResponse);
      } catch (_) {
        await tokenService.clearTokens();
        // 導向登入頁
        handler.next(err);
      } finally {
        _isRefreshing = false;
      }
    } else {
      handler.next(err);
    }
  }
}
```

### 3.4 登入頁 UI

```dart
// lib/screens/login_screen.dart
class LoginScreen extends ConsumerStatefulWidget {
  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _empNoController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _isLoading = false;

  Future<void> _handlePasswordLogin() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _isLoading = true);

    try {
      await ref.read(authProvider.notifier).loginWithPassword(
        empNo: _empNoController.text.trim(),
        password: _passwordController.text,
      );
      context.go('/home');
    } on Exception catch (e) {
      // 捕捉 authProvider.notifier 拋出的異常
      String errorMsg = '登入失敗：${e.toString()}';

      // 簡化錯誤訊息（去掉 "Exception: " 前綴）
      if (errorMsg.contains('Exception: ')) {
        errorMsg = errorMsg.replaceFirst('Exception: ', '登入失敗，');
      }

      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(errorMsg),
          backgroundColor: Colors.red,
        ),
      );
    } catch (e) {
      // 其他未預期的異常（如網路錯誤）
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text('登入失敗，網路連線錯誤，請稍後再試'),
          backgroundColor: Colors.red,
        ),
      );
    } finally {
      setState(() => _isLoading = false);
    }
  }

  Future<void> _handleLineLogin() async {
    setState(() => _isLoading = true);
    try {
      final result = await ref.read(authProvider.notifier).loginWithLine();
      if (result.status == 'unbound') {
        context.go('/line-bind', extra: result.tempToken);
      } else {
        context.go('/home');
      }
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('LINE 登入失敗：${e.toString()}')),
      );
    } finally {
      setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 400),
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Form(
              key: _formKey,
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  // Logo + 標題
                  const FlutterLogo(size: 80),
                  const SizedBox(height: 16),
                  const Text('差勤管理系統', style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold)),
                  const SizedBox(height: 40),
                  // 員工編號
                  TextFormField(
                    controller: _empNoController,
                    decoration: const InputDecoration(labelText: '員工編號'),
                    validator: (v) => v?.isEmpty == true ? '請輸入員工編號' : null,
                  ),
                  const SizedBox(height: 16),
                  // 密碼
                  TextFormField(
                    controller: _passwordController,
                    obscureText: true,
                    decoration: const InputDecoration(labelText: '密碼'),
                    validator: (v) => v?.isEmpty == true ? '請輸入密碼' : null,
                  ),
                  const SizedBox(height: 24),
                  // 登入按鈕
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: _isLoading ? null : _handlePasswordLogin,
                      child: _isLoading
                        ? const CircularProgressIndicator()
                        : const Text('登入'),
                    ),
                  ),
                  const SizedBox(height: 16),
                  const Divider(),
                  const SizedBox(height: 16),
                  // LINE 登入按鈕
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      icon: const Icon(Icons.chat_bubble, color: Color(0xFF06C755)),
                      label: const Text('以 LINE 登入'),
                      onPressed: _isLoading ? null : _handleLineLogin,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
```

### 3.5 LINE 綁定引導頁

```dart
// lib/screens/line_bind_screen.dart
class LineBindScreen extends ConsumerStatefulWidget {
  final String tempToken;
  const LineBindScreen({required this.tempToken});

  @override
  ConsumerState<LineBindScreen> createState() => _LineBindScreenState();
}

class _LineBindScreenState extends ConsumerState<LineBindScreen> {
  final _empNoController = TextEditingController();
  final _codeController = TextEditingController();

  Future<void> _handleBind() async {
    await ref.read(authProvider.notifier).bindLine(
      empNo: _empNoController.text.trim(),
      bindingCode: _codeController.text.trim(),
      tempToken: widget.tempToken,
    );
    context.go('/home');
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('LINE 帳號綁定')),
      body: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('請輸入您的員工編號與人事提供的驗證碼，完成 LINE 帳號與系統的連結。'),
            const SizedBox(height: 24),
            TextField(
              controller: _empNoController,
              decoration: const InputDecoration(labelText: '員工編號'),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: _codeController,
              decoration: const InputDecoration(labelText: '驗證碼（6位數字）'),
              keyboardType: TextInputType.number,
              maxLength: 6,
            ),
            const SizedBox(height: 24),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: _handleBind,
                child: const Text('完成綁定'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
```

---

## 4. Phase 3：APP 打卡頁設計

> **前置條件：** Phase 2 完成（員工可正常登入、JWT 驗證機制就緒）

### 4.1 依賴套件安裝

在 `pubspec.yaml` 加入（Phase 0 已有部分）：

```yaml
geolocator: ^12.0.0 # GPS 定位
network_info_plus: ^6.0.0 # Wi-Fi SSID 取得
image_picker: ^1.1.2 # 相機拍照
permission_handler: ^11.3.1 # 權限請求
```

> `AndroidManifest.xml` 所需的 `ACCESS_FINE_LOCATION`、`ACCESS_WIFI_STATE`、`CAMERA` 等權限宣告已在 [2.4 節](#24-android-設定注意事項)列出。

### 4.2 打卡服務（LocationService）

```dart
// lib/services/location_service.dart
import 'package:geolocator/geolocator.dart';

class LocationService {
  Future<Position?> getCurrentPosition() async {
    final serviceEnabled = await Geolocator.isLocationServiceEnabled();
    if (!serviceEnabled) return null;

    LocationPermission permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
      if (permission == LocationPermission.denied) return null;
    }

    if (permission == LocationPermission.deniedForever) return null;

    return Geolocator.getCurrentPosition(
      locationSettings: const LocationSettings(
        accuracy: LocationAccuracy.high,
        timeLimit: Duration(seconds: 10),
      ),
    );
  }

  /// 計算兩點距離（公尺）
  double calculateDistance(
    double lat1, double lng1,
    double lat2, double lng2,
  ) {
    return Geolocator.distanceBetween(lat1, lng1, lat2, lng2);
  }
}
```

### 4.3 主打卡頁 UI

```dart
// lib/screens/checkin_screen.dart
class CheckinScreen extends ConsumerStatefulWidget {
  @override
  ConsumerState<CheckinScreen> createState() => _CheckinScreenState();
}

class _CheckinScreenState extends ConsumerState<CheckinScreen>
    with SingleTickerProviderStateMixin {
  late AnimationController _pulseController;
  Position? _currentPosition;
  String? _wifiSsid;
  bool _isInFence = false;
  bool _isLoading = false;
  double? _distanceToCompany;

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 2),
    )..repeat(reverse: true);
    _initLocationAndWifi();
  }

  Future<void> _initLocationAndWifi() async {
    final locationService = ref.read(locationServiceProvider);
    final wifiService = ref.read(wifiServiceProvider);
    final companySettings = ref.read(companySettingsProvider);

    final position = await locationService.getCurrentPosition();
    final ssid = await wifiService.getCurrentSsid();

    if (mounted) {
      setState(() {
        _currentPosition = position;
        _wifiSsid = ssid;
      });

      if (position != null && companySettings != null) {
        final distance = locationService.calculateDistance(
          position.latitude, position.longitude,
          companySettings.lat, companySettings.lng,
        );
        setState(() {
          _distanceToCompany = distance;
          _isInFence = distance <= (companySettings.geoFenceRadius ?? 100);
        });
      }

      // Wi-Fi 也可判斷圍欄
      if (companySettings?.wifiSsid != null && ssid == companySettings!.wifiSsid) {
        setState(() => _isInFence = true);
      }
    }
  }

  Future<void> _handleClockin() async {
    final todayStatus = ref.read(todayAttendanceProvider);
    final isRemote = !_isInFence;

    if (isRemote) {
      final confirmed = await _showRemoteCheckInDialog();
      if (!confirmed) return;
    }

    setState(() => _isLoading = true);

    try {
      final method = _wifiSsid != null && _isInFence ? 'wifi' : 'gps';

      await ref.read(attendanceServiceProvider).clockIn(
        method: method,
        lat: _currentPosition?.latitude,
        lng: _currentPosition?.longitude,
        wifiSsid: _wifiSsid,
        isRemote: isRemote,
      );

      _showSuccessAnimation('上班打卡成功！');
      ref.invalidate(todayAttendanceProvider);
    } on AttendanceException catch (e) {
      _showErrorMessage(e.message);
    } finally {
      setState(() => _isLoading = false);
    }
  }

  Future<bool> _showRemoteCheckInDialog() async {
    return await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('外勤打卡'),
        content: const Text('目前不在公司範圍內，確定要進行外勤打卡嗎？\n外勤打卡需拍照確認。'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('取消'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('外勤打卡'),
          ),
        ],
      ),
    ) ?? false;
  }

  void _showSuccessAnimation(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            const Icon(Icons.check_circle, color: Colors.white),
            const SizedBox(width: 8),
            Text(message),
          ],
        ),
        backgroundColor: Colors.green,
        duration: const Duration(seconds: 3),
      ),
    );
  }

  void _showErrorMessage(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message), backgroundColor: Colors.red),
    );
  }

  @override
  Widget build(BuildContext context) {
    final todayStatus = ref.watch(todayAttendanceProvider);
    final hasClockedIn = todayStatus?.clockIn != null;
    final hasClockedOut = todayStatus?.clockOut != null;

    return Scaffold(
      appBar: AppBar(title: const Text('打卡')),
      body: Column(
        children: [
          _buildLocationStatus(),
          const Spacer(),
          Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  hasClockedIn && hasClockedOut
                    ? '今日已完成打卡'
                    : hasClockedIn
                      ? '已打上班卡，點擊打下班卡'
                      : '點擊上班打卡',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const SizedBox(height: 24),
                // 大圓形按鈕（含脈動動畫）
                AnimatedBuilder(
                  animation: _pulseController,
                  builder: (context, child) {
                    final scale = _isInFence
                      ? 1.0 + (_pulseController.value * 0.05)
                      : 1.0;
                    return Transform.scale(scale: scale, child: child);
                  },
                  child: GestureDetector(
                    onTap: _isLoading || hasClockedOut
                      ? null
                      : (hasClockedIn ? _handleClockout : _handleClockin),
                    child: Container(
                      width: 160,
                      height: 160,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: hasClockedOut
                          ? Colors.grey
                          : (hasClockedIn ? Colors.orange : Colors.green),
                        boxShadow: [
                          BoxShadow(
                            color: (hasClockedIn ? Colors.orange : Colors.green)
                              .withOpacity(0.4),
                            blurRadius: 20,
                            spreadRadius: 5,
                          ),
                        ],
                      ),
                      child: Center(
                        child: _isLoading
                          ? const CircularProgressIndicator(color: Colors.white)
                          : Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(
                                  hasClockedOut
                                    ? Icons.check
                                    : (hasClockedIn ? Icons.logout : Icons.login),
                                  color: Colors.white,
                                  size: 48,
                                ),
                                Text(
                                  hasClockedOut
                                    ? '完成'
                                    : (hasClockedIn ? '下班' : '上班'),
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 20,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ],
                            ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const Spacer(),
          _buildTodayStatus(todayStatus),
          const SizedBox(height: 32),
        ],
      ),
    );
  }

  Widget _buildLocationStatus() {
    return Container(
      padding: const EdgeInsets.all(16),
      color: _isInFence ? Colors.green.shade50 : Colors.orange.shade50,
      child: Row(
        children: [
          Icon(
            _isInFence ? Icons.location_on : Icons.location_off,
            color: _isInFence ? Colors.green : Colors.orange,
          ),
          const SizedBox(width: 8),
          Text(
            _isInFence
              ? '在公司範圍內 ✓'
              : _distanceToCompany != null
                ? '距公司 ${_distanceToCompany!.toStringAsFixed(0)} 公尺（外勤模式）'
                : '正在定位...',
            style: TextStyle(
              color: _isInFence ? Colors.green.shade700 : Colors.orange.shade700,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTodayStatus(TodayAttendance? status) {
    if (status == null) return const SizedBox.shrink();

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceAround,
        children: [
          _buildTimeCard(
            '上班',
            status.clockIn != null
              ? TimeOfDay.fromDateTime(status.clockIn!).format(context)
              : '--:--',
            Icons.login,
          ),
          _buildTimeCard(
            '下班',
            status.clockOut != null
              ? TimeOfDay.fromDateTime(status.clockOut!).format(context)
              : '--:--',
            Icons.logout,
          ),
        ],
      ),
    );
  }

  Widget _buildTimeCard(String label, String time, IconData icon) {
    return Column(
      children: [
        Icon(icon, color: Colors.grey),
        const SizedBox(height: 4),
        Text(label, style: const TextStyle(color: Colors.grey, fontSize: 12)),
        Text(time, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
      ],
    );
  }

  @override
  void dispose() {
    _pulseController.dispose();
    super.dispose();
  }
}
```

### 4.4 外勤打卡（拍照 + 上傳）

```dart
// lib/services/remote_checkin_service.dart
import 'package:image_picker/image_picker.dart';
import 'dart:io';

class RemoteCheckinService {
  final ImagePicker _picker = ImagePicker();
  final AttendanceApiService _api;
  final SupabaseStorageService _storage;

  RemoteCheckinService(this._api, this._storage);

  Future<void> performRemoteCheckin({
    required String method,
    required double? lat,
    required double? lng,
    required bool isClockIn,
  }) async {
    // 1. 拍照
    final photo = await _picker.pickImage(
      source: ImageSource.camera,
      imageQuality: 70,  // 壓縮品質
    );

    if (photo == null) throw Exception('已取消拍照');

    // 2. 上傳至 Supabase Storage
    final photoUrl = await _storage.uploadAttendancePhoto(
      file: File(photo.path),
      employeeId: 'current',  // 由服務層填入
    );

    // 3. 打卡
    if (isClockIn) {
      await _api.clockIn(
        method: method,
        lat: lat,
        lng: lng,
        isRemote: true,
        photoUrl: photoUrl,
      );
    } else {
      await _api.clockOut(
        method: method,
        lat: lat,
        lng: lng,
        photoUrl: photoUrl,
      );
    }
  }
}
```

---

## 5. Phase 3：APP 月曆紀錄頁設計

### 5.1 打卡狀態顏色標示

| 狀態                 | 顏色   | 說明     |
| -------------------- | ------ | -------- |
| `normal`             | 綠色   | 正常出勤 |
| `late`               | 黃色   | 遲到     |
| `early_leave`        | 橙色   | 早退     |
| `absent`             | 紅色   | 缺席     |
| `insufficient_hours` | 橙色   | 時數不足 |
| 假日 / 休假          | 灰色   | 不需打卡 |
| 未來日期             | 無標記 | 尚未到來 |

### 5.2 月曆頁實作

```dart
// lib/screens/attendance_calendar_screen.dart
class AttendanceCalendarScreen extends ConsumerStatefulWidget {
  @override
  ConsumerState<AttendanceCalendarScreen> createState() =>
      _AttendanceCalendarScreenState();
}

class _AttendanceCalendarScreenState
    extends ConsumerState<AttendanceCalendarScreen> {
  DateTime _focusedDay = DateTime.now();
  DateTime? _selectedDay;

  Color _getStatusColor(String? status) {
    switch (status) {
      case 'normal':             return Colors.green;
      case 'late':               return Colors.yellow.shade700;
      case 'early_leave':        return Colors.orange;
      case 'absent':             return Colors.red;
      case 'insufficient_hours': return Colors.orange;
      default:                   return Colors.grey.shade300;
    }
  }

  @override
  Widget build(BuildContext context) {
    final monthlyData = ref.watch(
      monthlyAttendanceProvider(_focusedDay.year, _focusedDay.month),
    );

    return Scaffold(
      appBar: AppBar(title: const Text('出勤紀錄')),
      body: Column(
        children: [
          TableCalendar(
            firstDay: DateTime(2024),
            lastDay: DateTime.now().add(const Duration(days: 30)),
            focusedDay: _focusedDay,
            selectedDayPredicate: (day) => isSameDay(_selectedDay, day),
            onDaySelected: (selectedDay, focusedDay) {
              setState(() {
                _selectedDay = selectedDay;
                _focusedDay = focusedDay;
              });
            },
            onPageChanged: (focusedDay) {
              setState(() => _focusedDay = focusedDay);
            },
            calendarBuilders: CalendarBuilders(
              markerBuilder: (context, date, events) {
                final dateStr = '${date.year}-'
                  '${date.month.toString().padLeft(2, '0')}-'
                  '${date.day.toString().padLeft(2, '0')}';

                final record = monthlyData.value?.records
                    .where((r) => r.date == dateStr)
                    .firstOrNull;

                if (record == null || date.isAfter(DateTime.now())) {
                  return null;
                }

                return Positioned(
                  bottom: 1,
                  child: Container(
                    width: 8,
                    height: 8,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: _getStatusColor(record.status),
                    ),
                  ),
                );
              },
            ),
          ),
          if (_selectedDay != null) _buildSelectedDayDetail(monthlyData),
        ],
      ),
    );
  }

  Widget _buildSelectedDayDetail(AsyncValue<MonthlyAttendance?> monthlyData) {
    final dateStr = '${_selectedDay!.year}-'
      '${_selectedDay!.month.toString().padLeft(2, '0')}-'
      '${_selectedDay!.day.toString().padLeft(2, '0')}';

    final record = monthlyData.value?.records
        .where((r) => r.date == dateStr)
        .firstOrNull;

    return Card(
      margin: const EdgeInsets.all(16),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              '${_selectedDay!.year}/${_selectedDay!.month}/${_selectedDay!.day}',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const Divider(),
            if (record != null) ...[
              ListTile(
                leading: const Icon(Icons.login, color: Colors.green),
                title: const Text('上班時間'),
                trailing: Text(
                  record.clockIn != null
                    ? TimeOfDay.fromDateTime(record.clockIn!).format(context)
                    : '無記錄',
                ),
              ),
              ListTile(
                leading: const Icon(Icons.logout, color: Colors.orange),
                title: const Text('下班時間'),
                trailing: Text(
                  record.clockOut != null
                    ? TimeOfDay.fromDateTime(record.clockOut!).format(context)
                    : '無記錄',
                ),
              ),
              if (record.isRemote)
                const ListTile(
                  leading: Icon(Icons.work_off, color: Colors.blue),
                  title: Text('外勤打卡'),
                ),
            ] else
              const Center(child: Text('本日無打卡紀錄')),
          ],
        ),
      ),
    );
  }
}
```

---

## 6. 邊界情境與防呆設計

### 6.1 無 GPS 權限

```dart
// 在打卡前檢查權限
final permission = await Geolocator.checkPermission();
if (permission == LocationPermission.denied ||
    permission == LocationPermission.deniedForever) {
  _showPermissionDialog();
  return;
}

void _showPermissionDialog() {
  showDialog(
    context: context,
    builder: (ctx) => AlertDialog(
      title: const Text('需要位置權限'),
      content: const Text('打卡需要存取您的位置，請在設定中允許。'),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(ctx),
          child: const Text('取消'),
        ),
        ElevatedButton(
          onPressed: () {
            Navigator.pop(ctx);
            Geolocator.openAppSettings();
          },
          child: const Text('前往設定'),
        ),
      ],
    ),
  );
}
```

### 6.2 GPS 精度不足

```dart
final position = await Geolocator.getCurrentPosition(
  locationSettings: const LocationSettings(
    accuracy: LocationAccuracy.high,
  ),
);

if (position.accuracy > 50) {  // 精度 > 50 公尺視為不足
  _showWarning('GPS 精度不足（誤差 ${position.accuracy.toInt()} 公尺），建議移至空曠處重試');
  // 允許繼續打卡，但 log accuracy 值（後端可用於審計）
}
```

### 6.3 無網路處理

```dart
final connectivity = await Connectivity().checkConnectivity();
if (connectivity == ConnectivityResult.none) {
  _showErrorMessage('無網路連線，請確認網路後重試');
  return;
}
```

### 6.4 後端防呆清單

| 情境                     | 後端處理                                        |
| ------------------------ | ----------------------------------------------- |
| 重複打上班卡             | 回傳 409 Conflict `今日已打上班卡`              |
| 先打下班卡（無上班卡）   | 回傳 400 Bad Request `尚未打上班卡`             |
| 下班時間早於上班時間     | 回傳 400 Bad Request `下班時間不得早於上班時間` |
| 跨日打卡（超過 00:00）   | 依 date 欄位判斷，僅允許當天日期                |
| GPS 座標異常（超範圍值） | dto 驗證：lat -90~90, lng -180~180              |

---

## 7. 完成檢核清單

### 7.1 Phase 2 APP 端檢核（Phase 2-APP-A）

| #   | 檢核項目                                          | 驗證方式             | 通過 |
| --- | ------------------------------------------------- | -------------------- | ---- |
| 1   | 帳密登入成功，進入主頁                            | APP 操作（正確帳密） | ☐    |
| 2   | 帳密錯誤，顯示錯誤 SnackBar                       | APP 操作（錯誤密碼） | ☐    |
| 3   | 關閉後重開 APP，自動登入（Token 持久化）          | APP 退出後重開       | ☐    |
| 4   | LINE 登入（已綁定），直接進入主頁                 | 實體手機測試         | ☐    |
| 5   | LINE 登入（未綁定），跳轉綁定頁                   | 實體手機測試         | ☐    |
| 6   | 輸入員工編號 + 驗證碼完成綁定，進入主頁           | 與管理後台協作測試   | ☐    |
| 7   | Access Token 過期後，Dio Interceptor 自動 Refresh | 短效 Token 測試      | ☐    |
| 8   | Refresh Token 失效後，自動跳轉登入頁              | 資料庫 revoke 後測試 | ☐    |
| 9   | 未登入狀態直接深層連結，跳轉登入頁                | Router guard 測試    | ☐    |

### 7.2 Phase 3 APP 端檢核

| #   | 檢核項目                                   | 驗證方式              | 通過 |
| --- | ------------------------------------------ | --------------------- | ---- |
| 1   | APP 啟動後顯示 GPS 定位狀態（在/不在圍欄） | 實機測試              | ☐    |
| 2   | 在圍欄內打卡成功，按鈕顯示動畫             | 公司 Wi-Fi 環境測試   | ☐    |
| 3   | 在圍欄外按下打卡，出現外勤確認對話框       | 離開公司後測試        | ☐    |
| 4   | 外勤流程：確認 → 拍照 → 上傳 → 打卡成功    | 完整外勤流程          | ☐    |
| 5   | 打卡成功後畫面即時更新（顯示打卡時間）     | 打卡後觀察            | ☐    |
| 6   | 已打過的按鈕顯示對應狀態（灰色/完成）      | 打兩次卡後觀察        | ☐    |
| 7   | 月曆頁顯示當月所有打卡紀錄點               | 瀏覽月曆頁            | ☐    |
| 8   | 月曆點擊日期顯示詳細資訊                   | 點擊有記錄的日期      | ☐    |
| 9   | 無 GPS 權限時顯示引導對話框                | 拒絕位置權限後打卡    | ☐    |
| 10  | 無網路時顯示錯誤訊息                       | 關閉 Wi-Fi + 行動數據 | ☐    |
| 11  | 打卡後若有異常（遲到），顯示警示訊息       | 模擬遲到打卡          | ☐    |

### 7.3 Phase 3 交付物清單

| 交付物               | 說明                                       |
| -------------------- | ------------------------------------------ |
| Flutter 主打卡頁     | 大圓形按鈕、GPS 狀態指示、今日打卡時間顯示 |
| Flutter 外勤打卡流程 | 拍照 + 上傳 + 打卡完整流程                 |
| Flutter 月曆紀錄頁   | table_calendar 顏色標示 + 日期詳情         |
| 邊界防呆處理         | 無權限、無網路、重複打卡防呆               |

---

> **Phase 3 完成後，即可進入 Phase 4：申請與簽核模組。**
> Phase 4 將實作請假、加班、補卡申請的 APP + 後台雙端介面，以及基於 Phase 0.1 設計的兩階段簽核流程。

---

## 8. 核心檔案完整實作（AI Agent 建置必讀）

> 本節提供所有「黏合程式碼」——即 main.dart、AppConfig、Dio Provider、Riverpod 狀態管理、GoRouter、資料模型、Scaffold 等，與第 3、5、6 節的 UI 程式碼共同構成完整 APP。

### 8.1 AppConfig（API URL + LINE Channel ID）

```dart
// lib/core/config/app_config.dart
class AppConfig {
  // 透過 --dart-define=API_URL=xxx 注入，預設為 Android 模擬器位址
  static const String apiBaseUrl = String.fromEnvironment(
    'API_URL',
    defaultValue: 'http://10.0.2.2:3000/api/v1',
  );

  // 填入 LINE Developer Console 的 Channel ID
  static const String lineChannelId = String.fromEnvironment(
    'LINE_CHANNEL_ID',
    defaultValue: '2009275631',
  );
}
```

### 8.2 DioClient + Riverpod Providers

```dart
// lib/core/network/dio_client.dart
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../config/app_config.dart';
import '../storage/secure_storage.dart';
import 'auth_interceptor.dart';

// TokenService provider（flutter_secure_storage 封裝）
final tokenServiceProvider = Provider<TokenService>((ref) => TokenService());

// 已掛載 AuthInterceptor 的 Dio 實例
final authenticatedDioProvider = Provider<Dio>((ref) {
  final tokenService = ref.read(tokenServiceProvider);
  final dio = Dio(BaseOptions(
    baseUrl: AppConfig.apiBaseUrl,
    connectTimeout: const Duration(seconds: 30),
    receiveTimeout: const Duration(seconds: 30),
    headers: {'Content-Type': 'application/json'},
  ));
  dio.interceptors.add(AuthInterceptor(dio: dio, tokenService: tokenService));
  return dio;
});
```

### 8.3 Dart 資料模型

```dart
// lib/core/models/employee.dart
class Employee {
  final String id;
  final String empNo;
  final String name;
  final int role;          // 1=管理員, 2=一般員工, 99=老闆
  final String? lineUserId;

  const Employee({
    required this.id, required this.empNo,
    required this.name, required this.role, this.lineUserId,
  });

  factory Employee.fromJson(Map<String, dynamic> json) => Employee(
    id:          json['id']          as String,
    empNo:       json['empNo']       as String,
    name:        json['name']        as String,
    role:        json['role']        as int,
    lineUserId:  json['lineUserId']  as String?,
  );
}
```

```dart
// lib/core/models/today_attendance.dart
class TodayAttendance {
  final String date;
  final DateTime? clockIn;
  final DateTime? clockOut;
  final String? clockInMethod;   // 'gps' | 'wifi'
  final String? clockOutMethod;
  final bool isRemote;
  final String status;           // normal | late | early_leave | absent | not_clocked

  const TodayAttendance({
    required this.date, this.clockIn, this.clockOut,
    this.clockInMethod, this.clockOutMethod,
    this.isRemote = false, this.status = 'not_clocked',
  });

  factory TodayAttendance.fromJson(Map<String, dynamic> json) => TodayAttendance(
    date:          json['date']          as String,
    clockIn:       json['clockIn']  != null ? DateTime.parse(json['clockIn']  as String) : null,
    clockOut:      json['clockOut'] != null ? DateTime.parse(json['clockOut'] as String) : null,
    clockInMethod: json['clockInMethod']  as String?,
    clockOutMethod:json['clockOutMethod'] as String?,
    isRemote:      json['isRemote']  as bool? ?? false,
    status:        json['status']    as String? ?? 'not_clocked',
  );
}
```

```dart
// lib/core/models/attendance_record.dart
class AttendanceRecord {
  final String date;
  final DateTime? clockIn;
  final DateTime? clockOut;
  final String? status;
  final bool isRemote;

  const AttendanceRecord({
    required this.date, this.clockIn, this.clockOut, this.status, this.isRemote = false,
  });

  factory AttendanceRecord.fromJson(Map<String, dynamic> json) => AttendanceRecord(
    date:     json['date']     as String,
    clockIn:  json['clockIn']  != null ? DateTime.parse(json['clockIn']  as String) : null,
    clockOut: json['clockOut'] != null ? DateTime.parse(json['clockOut'] as String) : null,
    status:   json['status']   as String?,
    isRemote: json['isRemote'] as bool? ?? false,
  );
}

// lib/core/models/monthly_attendance.dart
class MonthlyAttendance {
  final int year;
  final int month;
  final List<AttendanceRecord> records;

  const MonthlyAttendance({required this.year, required this.month, required this.records});

  factory MonthlyAttendance.fromJson(Map<String, dynamic> json) => MonthlyAttendance(
    year:    json['year']    as int,
    month:   json['month']   as int,
    records: (json['records'] as List<dynamic>)
        .map((r) => AttendanceRecord.fromJson(r as Map<String, dynamic>))
        .toList(),
  );
}
```

```dart
// lib/core/models/company_settings.dart
class CompanySettings {
  final double? lat;
  final double? lng;
  final double geoFenceRadius;   // 公尺
  final String? wifiSsid;

  const CompanySettings({this.lat, this.lng, this.geoFenceRadius = 100, this.wifiSsid});

  factory CompanySettings.fromJson(Map<String, dynamic> json) => CompanySettings(
    lat:            (json['lat']            as num?)?.toDouble(),
    lng:            (json['lng']            as num?)?.toDouble(),
    geoFenceRadius: (json['geoFenceRadius'] as num?)?.toDouble() ?? 100,
    wifiSsid:       json['wifiSsid']        as String?,
  );
}
```

### 8.4 AuthNotifier（Riverpod StateNotifier）

```dart
// lib/features/auth/auth_notifier.dart
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:dio/dio.dart';
import 'package:flutter_line_sdk/flutter_line_sdk.dart';
import '../../core/config/app_config.dart';
import '../../core/models/employee.dart';
import '../../core/network/dio_client.dart';
import '../../core/storage/secure_storage.dart';

class LineLoginResult {
  final String status;       // 'success' | 'unbound'
  final String? tempToken;
  const LineLoginResult({required this.status, this.tempToken});
}

class AuthState {
  final bool isChecking;     // 初始化中（讀取儲存的 Token）
  final bool isLoggedIn;
  final Employee? employee;

  const AuthState({this.isChecking = true, this.isLoggedIn = false, this.employee});

  AuthState copyWith({bool? isChecking, bool? isLoggedIn, Employee? employee}) => AuthState(
    isChecking: isChecking ?? this.isChecking,
    isLoggedIn: isLoggedIn ?? this.isLoggedIn,
    employee:   employee   ?? this.employee,
  );
}

class AuthNotifier extends StateNotifier<AuthState> {
  AuthNotifier(this._tokenService, this._dio)
      : super(const AuthState(isChecking: true)) {
    _checkStoredAuth();
  }

  final TokenService _tokenService;
  final Dio _dio;

  /// APP 啟動時檢查是否有有效 Token
  Future<void> _checkStoredAuth() async {
    final token = await _tokenService.getAccessToken();
    state = AuthState(isLoggedIn: token != null, isChecking: false);
  }

  /// 帳密登入
  /// 拋出異常：
  ///   - 401: 員工編號或密碼錯誤
  ///   - 其他: DioException（網路錯誤等）
  Future<void> loginWithPassword({
    required String empNo,
    required String password,
  }) async {
    try {
      final response = await _dio.post(
        '/auth/login',
        data: {'empNo': empNo, 'password': password},
      );
      final data = response.data['data'] as Map<String, dynamic>;
      await _tokenService.saveTokens(
        accessToken:  data['accessToken']  as String,
        refreshToken: data['refreshToken'] as String,
      );
      state = AuthState(
        isLoggedIn: true,
        isChecking: false,
        employee: Employee.fromJson(data['employee'] as Map<String, dynamic>),
      );
    } on DioException catch (e) {
      // 401: 員工編號或密碼錯誤
      if (e.response?.statusCode == 401) {
        throw Exception('員工編號或密碼錯誤');
      }
      // 其他狀態碼或網路錯誤
      rethrow;
    }
  }

  /// LINE 登入（APP 端）
  Future<LineLoginResult> loginWithLine() async {
    // flutter_line_sdk 2.x：取得 LINE Access Token
    final result = await LineSDK.instance.login(scopes: ['profile', 'openid']);
    final lineAccessToken = result.accessToken.data.value;

    final response = await _dio.post(
      '/auth/line/mobile',
      data: {'lineAccessToken': lineAccessToken},
    );
    final data = response.data['data'] as Map<String, dynamic>;

    if (data['status'] == 'success') {
      await _tokenService.saveTokens(
        accessToken:  data['accessToken']  as String,
        refreshToken: data['refreshToken'] as String,
      );
      state = AuthState(
        isLoggedIn: true,
        isChecking: false,
        employee: Employee.fromJson(data['employee'] as Map<String, dynamic>),
      );
      return const LineLoginResult(status: 'success');
    } else {
      // 需要帳號綁定（回傳 tempToken 供 LineBindScreen 使用）
      return LineLoginResult(
        status: 'unbound',
        tempToken: data['tempToken'] as String,
      );
    }
  }

  /// LINE 帳號綁定（tempToken 15 分鐘有效）
  Future<void> bindLine({
    required String empNo,
    required String bindingCode,
    required String tempToken,
  }) async {
    // 用另一個 Dio 實例以避免 AuthInterceptor 干擾（tempToken 非 accessToken）
    final response = await Dio().post(
      '${AppConfig.apiBaseUrl}/auth/line/bind',
      data: {'empNo': empNo, 'bindingCode': bindingCode},
      options: Options(headers: {'Authorization': 'Bearer $tempToken'}),
    );
    final data = response.data['data'] as Map<String, dynamic>;
    await _tokenService.saveTokens(
      accessToken:  data['accessToken']  as String,
      refreshToken: data['refreshToken'] as String,
    );
    state = AuthState(
      isLoggedIn: true,
      isChecking: false,
      employee: Employee.fromJson(data['employee'] as Map<String, dynamic>),
    );
  }

  /// 登出
  Future<void> logout() async {
    try { await _dio.post('/auth/logout'); } catch (_) {}
    await _tokenService.clearTokens();
    state = const AuthState(isLoggedIn: false, isChecking: false);
  }
}

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  return AuthNotifier(
    ref.read(tokenServiceProvider),
    ref.read(authenticatedDioProvider),
  );
});
```

### 8.5 打卡 API Service + Providers

```dart
// lib/features/clock_in/attendance_api.dart
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/models/company_settings.dart';
import '../../core/models/monthly_attendance.dart';
import '../../core/models/today_attendance.dart';
import '../../core/network/dio_client.dart';

// 公司 GPS / Wi-Fi 設定（打卡頁啟動時呼叫）
final companySettingsProvider = FutureProvider<CompanySettings?>((ref) async {
  final dio = ref.read(authenticatedDioProvider);
  try {
    final response = await dio.get('/company');
    return CompanySettings.fromJson(response.data['data'] as Map<String, dynamic>);
  } catch (_) {
    return null;   // 取得失敗時不阻擋打卡
  }
});

// 當日打卡狀態
final todayAttendanceProvider = FutureProvider<TodayAttendance?>((ref) async {
  final dio = ref.read(authenticatedDioProvider);
  final response = await dio.get('/attendance/today');
  return TodayAttendance.fromJson(response.data['data'] as Map<String, dynamic>);
});

// 月曆資料（以 (year, month) 為 family key）
final monthlyAttendanceProvider =
    FutureProvider.family<MonthlyAttendance?, (int, int)>((ref, params) async {
  final dio = ref.read(authenticatedDioProvider);
  final (year, month) = params;
  final response = await dio.get(
    '/attendance/monthly',
    queryParameters: {'year': year, 'month': month},
  );
  return MonthlyAttendance.fromJson(response.data['data'] as Map<String, dynamic>);
});

// 打卡服務
class AttendanceApiService {
  AttendanceApiService(this._dio);
  final Dio _dio;

  Future<void> clockIn({
    required String method,    // 'gps' | 'wifi'
    double? lat,
    double? lng,
    String? wifiSsid,
    bool isRemote = false,
    String? photoUrl,
  }) async {
    await _dio.post('/attendance/clock-in', data: {
      'method': method,
      if (lat      != null) 'lat':      lat,
      if (lng      != null) 'lng':      lng,
      if (wifiSsid != null) 'wifiSsid': wifiSsid,
      'isRemote': isRemote,
      if (photoUrl != null) 'photoUrl': photoUrl,
    });
  }

  Future<void> clockOut({
    required String method,
    double? lat,
    double? lng,
    String? wifiSsid,
    bool isRemote = false,
    String? photoUrl,
  }) async {
    await _dio.post('/attendance/clock-out', data: {
      'method': method,
      if (lat      != null) 'lat':      lat,
      if (lng      != null) 'lng':      lng,
      if (wifiSsid != null) 'wifiSsid': wifiSsid,
      'isRemote': isRemote,
      if (photoUrl != null) 'photoUrl': photoUrl,
    });
  }
}

final attendanceServiceProvider = Provider<AttendanceApiService>((ref) {
  return AttendanceApiService(ref.read(authenticatedDioProvider));
});
```

### 8.6 GoRouter（Auth Redirect）

```dart
// lib/router/app_router.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../features/auth/auth_notifier.dart';
import '../features/auth/presentation/login_screen.dart';
import '../features/auth/presentation/line_bind_screen.dart';
import '../features/clock_in/presentation/checkin_screen.dart';
import '../features/attendance/presentation/attendance_calendar_screen.dart';
import '../features/profile/presentation/profile_screen.dart';
import '../shared/widgets/main_scaffold.dart';

class RouterNotifier extends ChangeNotifier {
  RouterNotifier(this._ref) {
    _ref.listen<AuthState>(authProvider, (_, __) => notifyListeners());
  }
  final Ref _ref;

  String? redirect(BuildContext context, GoRouterState state) {
    final authState = _ref.read(authProvider);
    if (authState.isChecking) return null;   // 等初始化完成

    final isLoggedIn  = authState.isLoggedIn;
    final onLoginPath = state.matchedLocation == '/login' ||
                        state.matchedLocation.startsWith('/line-bind');

    if (!isLoggedIn && !onLoginPath) return '/login';
    if ( isLoggedIn && state.matchedLocation == '/login') return '/home';
    return null;
  }
}

final routerProvider = Provider<GoRouter>((ref) {
  final notifier = RouterNotifier(ref);
  return GoRouter(
    initialLocation: '/home',
    refreshListenable: notifier,
    redirect: notifier.redirect,
    routes: [
      GoRoute(path: '/login', builder: (_, __) => const LoginScreen()),
      GoRoute(
        path: '/line-bind',
        builder: (context, state) => LineBindScreen(tempToken: state.extra as String),
      ),
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigationShell) =>
            MainScaffold(navigationShell: navigationShell),
        branches: [
          StatefulShellBranch(routes: [
            GoRoute(path: '/home', builder: (_, __) => const CheckinScreen()),
          ]),
          StatefulShellBranch(routes: [
            GoRoute(path: '/calendar', builder: (_, __) => const AttendanceCalendarScreen()),
          ]),
          StatefulShellBranch(routes: [
            GoRoute(path: '/profile', builder: (_, __) => const ProfileScreen()),
          ]),
        ],
      ),
    ],
  );
});
```

### 8.7 MainScaffold + ProfileScreen

```dart
// lib/shared/widgets/main_scaffold.dart
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

class MainScaffold extends StatelessWidget {
  const MainScaffold({required this.navigationShell, super.key});
  final StatefulNavigationShell navigationShell;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: navigationShell,
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: navigationShell.currentIndex,
        onTap: (index) => navigationShell.goBranch(
          index,
          initialLocation: index == navigationShell.currentIndex,
        ),
        items: const [
          BottomNavigationBarItem(icon: Icon(Icons.fingerprint),    label: '打卡'),
          BottomNavigationBarItem(icon: Icon(Icons.calendar_month), label: '出勤紀錄'),
          BottomNavigationBarItem(icon: Icon(Icons.person),         label: '個人'),
        ],
      ),
    );
  }
}
```

```dart
// lib/features/profile/presentation/profile_screen.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../auth/auth_notifier.dart';

class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final employee = ref.watch(authProvider).employee;
    return Scaffold(
      appBar: AppBar(title: const Text('個人')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (employee != null)
            ListTile(
              leading: const CircleAvatar(child: Icon(Icons.person)),
              title:    Text(employee.name),
              subtitle: Text('員工編號：${employee.empNo}'),
            ),
          const Divider(),
          ListTile(
            leading:  const Icon(Icons.logout, color: Colors.red),
            title:    const Text('登出', style: TextStyle(color: Colors.red)),
            onTap: () => ref.read(authProvider.notifier).logout(),
          ),
        ],
      ),
    );
  }
}
```

### 8.8 main.dart（進入點）

```dart
// lib/main.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_line_sdk/flutter_line_sdk.dart';
import 'core/config/app_config.dart';
import 'router/app_router.dart';

// Phase 5+ 啟用（需先執行 flutterfire configure）：
// import 'package:firebase_core/firebase_core.dart';
// import 'firebase_options.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // LINE SDK 初始化（需在 build.gradle 設定 line_channel_id，並透過 --dart-define 注入）
  await LineSDK.instance.setup(AppConfig.lineChannelId);

  // FCM 初始化（Phase 5 通知功能啟用時取消注解）
  // await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);

  runApp(const ProviderScope(child: AttendanceApp()));
}

class AttendanceApp extends ConsumerWidget {
  const AttendanceApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router    = ref.watch(routerProvider);
    final authState = ref.watch(authProvider);

    // Auth 初始化期間顯示 Splash
    if (authState.isChecking) {
      return const MaterialApp(
        home: Scaffold(body: Center(child: CircularProgressIndicator())),
      );
    }

    return MaterialApp.router(
      title: '差勤管理系統',
      routerConfig: router,
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: Colors.blue),
        useMaterial3: true,
      ),
    );
  }
}
```

### 8.9 Android 平台設定

**`android/app/build.gradle`**（更新 minSdkVersion 並加入 LINE Channel ID）：

```gradle
android {
    compileSdkVersion 34
    defaultConfig {
        applicationId "com.yourcompany.attendance_app"
        minSdkVersion 23          // LINE SDK 要求 >= 23；GPS/Wi-Fi 需 >= 21
        targetSdkVersion 34
        versionCode flutterVersionCode.toInteger()
        versionName flutterVersionName
        // LINE SDK 的 Channel ID（執行期由 --dart-define 覆蓋）
        manifestPlaceholders += [line_channel_id: "2009275631"]
    }
}
```

**`android/app/src/main/AndroidManifest.xml`**（`<manifest>` 層級加入所有必要權限）：

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
<uses-permission android:name="android.permission.CHANGE_WIFI_STATE" />
<uses-permission android:name="android.permission.CAMERA" />
```

### 8.10 VS Code launch.json

在 Flutter 專案根目錄建立 `.vscode/launch.json`：

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Android 模擬器",
      "type": "dart",
      "request": "launch",
      "program": "lib/main.dart",
      "args": [
        "--dart-define=API_URL=http://10.0.2.2:3000/api/v1",
        "--dart-define=LINE_CHANNEL_ID=2009275631"
      ]
    },
    {
      "name": "實體 Android 裝置（需先 adb reverse）",
      "type": "dart",
      "request": "launch",
      "program": "lib/main.dart",
      "args": [
        "--dart-define=API_URL=http://localhost:3000/api/v1",
        "--dart-define=LINE_CHANNEL_ID=2009275631"
      ]
    }
  ]
}
```

### 8.11 執行指令

#### 前置準備

```
# 安裝專案依賴
flutter pub get
```

---

#### 📌 Windows PowerShell（推薦）

**Android 模擬器**（API 連接 Windows 主機 localhost:3000）：

```powershell
flutter run `
  --dart-define=API_URL=http://10.0.2.2:3000/api/v1 `
  --dart-define=LINE_CHANNEL_ID=2009275631 `
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

**實體 Android 裝置**（需先轉發 port，假設 API 在 Windows localhost:3000）：

```powershell
adb reverse tcp:3000 tcp:3000
flutter run `
  --dart-define=API_URL=http://localhost:3000/api/v1 `
  --dart-define=LINE_CHANNEL_ID=2009275631 `
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

**建置 APK**（用於測試或上架）：

```powershell
flutter build apk `
  --dart-define=API_URL=https://attendance-api-prod.onrender.com/api/v1 `
  --dart-define=LINE_CHANNEL_ID=2009275631
```

---

#### 📌 macOS（Terminal）

> **macOS 說明**：API 直接執行在 Mac 本機（無需 WSL），`localhost:3000` 即為 API 位址。
>
> - **iOS / Android 模擬器** → 使用 `localhost`（與 Mac 共用同一網路堆疊）
> - **Android 實體裝置** → 透過 USB `adb reverse` 橋接，仍可用 `localhost`
> - **iOS 實體裝置** → 無 `adb reverse` 機制，需改用 **Mac 的區域 IP**，且裝置與 Mac 需在同一 Wi-Fi

**查詢 Mac 的區域 IP**（用於 iOS 實機）：

```bash
# 查詢 Mac 在 Wi-Fi 上的區域 IP
ifconfig | grep "inet " | grep -v 127.0.0.1
# 通常形如 192.168.x.x
```

---

**Android 模擬器**（`10.0.2.2` 指向 Mac localhost）：

```bash
flutter run \
  --dart-define=API_URL=http://10.0.2.2:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

**iOS 模擬器**（無需 `-d` 參數，`localhost` 直連）：

```bash
open -a Simulator
flutter run \
  --dart-define=API_URL=http://localhost:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

**Android 實體裝置**（`adb reverse` 橋接，用 localhost）：

```bash
adb reverse tcp:3000 tcp:3000
flutter run \
  --dart-define=API_URL=http://localhost:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

**iOS 實體裝置**（需用 Mac 區域 IP，與 iPhone 同一 Wi-Fi）：

```bash
# 1. 查詢連接的 iOS 裝置 ID
flutter devices
# 輸出範例：
#   iPhone 14 Pro (mobile) • 00008120-001E090A3C87C01E • ios • iOS 17.3
# 第二欄即為 device_id，可用完整 ID 或裝置名稱

# 2. 查詢 Mac 區域 IP
mac_ip=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -1)
echo "Mac IP: $mac_ip"

# 3. 指定裝置 ID 執行（用 ID 或名稱皆可）
flutter run -d 00008120-001E090A3C87C01E \
  --dart-define=API_URL=http://$mac_ip:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com

# 或用裝置名稱（名稱唯一時）
flutter run -d "iPhone 14 Pro" \
  --dart-define=API_URL=http://$mac_ip:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

> **取得 device_id 的其他方式：**
>
> - Xcode → Window → Devices and Simulators → 選取裝置 → Identifier 欄位
> - 終端機執行 `xcrun xctrace list devices`
> - 首次連接需先啟用 iPhone 開發者模式（詳見本文件 1.4.1 節）

**建置 APK / IPA**（上架或測試）：

```bash
# Android APK
flutter build apk \
  --dart-define=API_URL=https://attendance-api-prod.onrender.com/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631

# iOS IPA
flutter build ipa \
  --dart-define=API_URL=https://attendance-api-prod.onrender.com/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631
```

---

#### 📌 WSL 上的 API（API 執行在 WSL2 的虛擬網路）── 僅 Windows 適用

> **macOS 不需此步驟** — macOS 上 API 直接執行在 Mac 本機，無 WSL 環境，可直接使用 `localhost`。

WSL2 內的 API (`localhost:3000`) **無法直接**被 Android 模擬器存取。需使用 WSL2 的實際網路 IP。

**步驟 1：查詢 WSL2 IP**（在 Windows PowerShell 執行）

```powershell
wsl hostname -I
```

輸出例如：`192.168.0.107 172.17.0.1 ...`，取第一個 IP（`192.168.0.107`）。

**步驟 2：用 WSL IP 執行 Flutter**

**PowerShell**：

```powershell
flutter run `
  --dart-define=API_URL=http://192.168.0.107:3000/api/v1 `
  --dart-define=LINE_CHANNEL_ID=2009275631 `
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

**bash**：

```bash
wsl_ip=$(wsl hostname -I | awk '{print $1}')
flutter run \
  --dart-define=API_URL=http://$wsl_ip:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

> 如果 WSL2 IP 經常變動，可以在 Windows 設定 `netsh` 連接埠轉發（見 CLAUDE.md 第十節），使得 `10.0.2.2:3000` 自動轉向 WSL2。

---

#### 🔍 驗證連線

執行前可用 curl 測試 API 是否可達：

```bash
# PowerShell
curl http://192.168.0.107:3000/api/v1/health

# bash
curl http://192.168.0.107:3000/api/v1/health
```

---

#### ⚠️ 重要注意

- **PowerShell**：行尾續行用 **backtick** (`` ` ``)
- **bash/zsh**：行尾續行用 **backslash** (`\`)
- **LINE 登入**：必須用**實體手機**測試（需安裝 LINE App），Android 模擬器無法執行 LINE OAuth 流程
- **Android 模擬器 localhost**：模擬器內的 `localhost` 指向**模擬器自身**，需用 `10.0.2.2` 訪問 Windows 主機，或用 WSL 實際 IP 訪問 WSL2

## 9. Phase 2：Flutter APP 測試指南

> **重要**：LINE SDK 登入必須在實體 Android 裝置或已安裝 LINE 的模擬器上測試。帳密登入可在模擬器上測試。

### 9.1 環境準備

#### A. 開啟 Android Studio 並載入專案

1. 開啟 Windows 上的 Android Studio
2. 選擇 **File → Open** → 選擇 Windows 中的 Flutter 專案路徑，例如：
   `C:\projects\attendance\app`
3. 等待 Gradle sync 完成（首次可能需要幾分鐘）
4. 確認右下角狀態列無紅色錯誤
5. 確認 Flutter Plugin 已識別專案（左上角 Project 結構應顯示 `lib/`）

#### B. 連接測試裝置

**方式一：USB 連接實體手機（推薦，測 LINE 登入必須）**

1. 手機開啟「開發人員選項」→ 啟用「USB 偵錯」
2. 用 USB 線連接電腦
3. 手機彈出「允許 USB 偵錯」→ 點選「允許」
4. Android Studio 上方裝置選單應出現你的手機型號
5. 確認連接：在 PowerShell 執行 `adb devices`，預期：列出裝置 ID，狀態為 `device`

**方式二：Android 模擬器（僅能測帳密登入）**

1. Android Studio → **Tools → Device Manager**
2. 點選 **Create Device** → 選擇 Pixel 7 → 下載 API 34 image
3. 建立後點擊 ▶ 啟動模擬器
4. ⚠ 注意：模擬器上的 LINE 登入可能無法正常運作（缺少 Google Play Services 或 LINE App）

#### C. 確認後端服務運行中

後端服務在 WSL/Linux 環境中啟動：

```bash
# 在 WSL 的 api/ 目錄啟動後端
cd ~/projects/attendance/api
npm run start:dev
# 預期：Application is running on: http://localhost:3000
```

#### D. 設定 APP 連接後端

APP 需要知道後端 API 位址。使用 USB 連接實體手機時，需將電腦的 Port 轉發到手機：

```powershell
# Windows PowerShell 執行
adb reverse tcp:3000 tcp:3000
# 這樣 APP 中用 http://localhost:3000 就能連到電腦的後端（透過 USB 橋接）
```

> **使用模擬器時**：模擬器內 `10.0.2.2` 即為 Windows 主機的 localhost，可直接在 API 設定中改用 `http://10.0.2.2:3000`。

---

#### 📌 測試帳號認證資訊

| 欄位         | 值           |
| ------------ | ------------ |
| **員工編號** | `ADMIN001`   |
| **密碼**     | `Admin@1234` |

---

### 9.2 測試案例一：帳密登入

#### 測試 A：正確帳密登入

| 步驟 | 操作                              | 預期結果                           |
| ---- | --------------------------------- | ---------------------------------- |
| 1    | 在「員工編號」欄位輸入 `ADMIN001` | 欄位顯示 ADMIN001                  |
| 2    | 在「密碼」欄位輸入 `Admin@1234`   | 欄位顯示 ●●●●●●●●●●                |
| 3    | 點擊「登入」按鈕                  | 按鈕顯示 loading 圓圈              |
| 4    | 等待 1-2 秒                       | 自動跳轉至 **主頁**（Home Screen） |
| 5    | 檢查主頁                          | 顯示使用者名稱，無錯誤訊息         |

#### 測試 B：錯誤密碼

| 步驟 | 操作                               | 預期結果                                                    |
| ---- | ---------------------------------- | ----------------------------------------------------------- |
| 1    | 在「員工編號」欄位輸入 `ADMIN001`  | —                                                           |
| 2    | 在「密碼」欄位輸入 `wrongpassword` | —                                                           |
| 3    | 點擊「登入」按鈕                   | —                                                           |
| 4    | 等待 1-2 秒                        | 畫面底部出現紅色 SnackBar：「登入失敗：員工編號或密碼錯誤」 |
| 5    | 確認仍在登入頁                     | 未跳轉，可重新輸入                                          |

#### 測試 C：自動登入（Token 持久化）

| 步驟 | 操作                       | 預期結果                       |
| ---- | -------------------------- | ------------------------------ |
| 1    | 完成測試 A 成功登入        | 在主頁                         |
| 2    | 按手機的「返回」鍵退出 APP | APP 關閉                       |
| 3    | 從手機桌面重新開啟 APP     | —                              |
| 4    | 等待 APP 啟動              | **直接進入主頁**，不需重新登入 |

### 9.3 測試案例二：LINE 登入（需實體手機 + LINE App）

#### 前置條件

- ✅ 實體手機已安裝 LINE App 並登入 LINE 帳號
- ✅ LINE Developer Console 已設定好 Channel
- ✅ `android/app/build.gradle` 已設定 LINE Channel ID

#### 測試 D：LINE 登入（已綁定員工）

> 需先由管理員在後台完成該 LINE 帳號與員工的綁定

| 步驟 | 操作                             | 預期結果                            |
| ---- | -------------------------------- | ----------------------------------- |
| 1    | 在登入頁點擊「以 LINE 登入」按鈕 | 跳轉至 LINE 授權畫面（或 LINE App） |
| 2    | 在 LINE 授權頁點擊「許可」       | 返回 APP                            |
| 3    | 等待 1-2 秒                      | 自動跳轉至 **主頁**                 |
| 4    | 檢查主頁                         | 顯示該員工的名稱                    |

#### 測試 E：LINE 登入（未綁定，需引導綁定）

| 步驟 | 操作                                       | 預期結果                                           |
| ---- | ------------------------------------------ | -------------------------------------------------- |
| 1    | 在登入頁點擊「以 LINE 登入」按鈕           | 跳轉至 LINE 授權畫面                               |
| 2    | 在 LINE 授權頁點擊「許可」                 | 返回 APP                                           |
| 3    | 等待 1-2 秒                                | 跳轉至 **LINE 帳號綁定頁**（非主頁）               |
| 4    | 畫面顯示                                   | 「請輸入您的員工編號與人事提供的驗證碼」文字       |
| 5    | —                                          | **此時需要管理員操作後台生成驗證碼（見步驟 6-8）** |
| 6    | 管理員在 Web 後台登入                      | 進入管理後台                                       |
| 7    | 管理員到「員工管理」找到對應員工           | —                                                  |
| 8    | 點擊「生成 LINE 綁定碼」                   | 螢幕顯示 6 位數驗證碼（如 `483921`），5 分鐘有效   |
| 9    | 回到手機 APP 綁定頁，輸入員工編號 `EMP003` | —                                                  |
| 10   | 輸入驗證碼 `483921`                        | —                                                  |
| 11   | 點擊「完成綁定」按鈕                       | —                                                  |
| 12   | 等待 1-2 秒                                | 跳轉至 **主頁**，顯示該員工名稱                    |
| 13   | 驗證綁定成功                               | 下次使用 LINE 登入時直接進入主頁（測試 D 流程）    |

### 9.4 測試案例三：Token 自動刷新

#### 測試 F：模擬 Access Token 過期

| 步驟 | 操作                                  | 預期結果                                                                                   |
| ---- | ------------------------------------- | ------------------------------------------------------------------------------------------ |
| 1    | 確認已登入狀態（在主頁）              | —                                                                                          |
| 2    | 開發時可將 JWT 過期時間暫時改為 `10s` | 後端 `.env` 中 `JWT_EXPIRES_IN=10s`                                                        |
| 3    | 重啟後端 `npm run start:dev`          | —                                                                                          |
| 4    | 在 APP 重新登入                       | 取得新的短效 Token                                                                         |
| 5    | 等待 15 秒                            | Access Token 過期                                                                          |
| 6    | 在 APP 中執行任何操作（如瀏覽頁面）   | —                                                                                          |
| 7    | 觀察行為                              | APP **不應顯示錯誤**，Dio interceptor 自動用 Refresh Token 換新 Access Token，操作正常完成 |
| 8    | ⚠ 測試完成後恢復 `JWT_EXPIRES_IN=2h`  | —                                                                                          |

#### 測試 G：Refresh Token 也失效

| 步驟 | 操作                                                | 預期結果                                                                     |
| ---- | --------------------------------------------------- | ---------------------------------------------------------------------------- |
| 1    | 在後端資料庫將該使用者的 refresh_tokens 全部 revoke | `UPDATE refresh_tokens SET revoked_at = NOW() WHERE employee_id = '<uuid>';` |
| 2    | 等待 Access Token 過期（或用短效 Token）            | —                                                                            |
| 3    | 在 APP 中操作                                       | —                                                                            |
| 4    | 觀察行為                                            | APP 自動跳轉至 **登入頁面**，需要重新登入                                    |

### 9.5 常見問題排除

| 問題                         | 可能原因                   | 解決方式                                             |
| ---------------------------- | -------------------------- | ---------------------------------------------------- |
| APP 無法連接後端（實體手機） | 未設定 adb reverse         | 在 PowerShell 執行 `adb reverse tcp:3000 tcp:3000`   |
| APP 無法連接後端（模擬器）   | localhost 指向模擬器本身   | 將 API 位址改為 `http://10.0.2.2:3000`               |
| LINE 登入按鈕無反應          | LINE SDK Channel ID 未設定 | 檢查 `android/app/build.gradle` 中的 LINE Channel ID |
| LINE 授權後閃退              | Callback scheme 設定錯誤   | 檢查 `AndroidManifest.xml` 中的 intent-filter        |
| 登入成功但看到空白頁         | 主頁元件尚未實作           | Phase 2 僅需看到基本主頁骨架即可                     |
| 模擬器上 LINE 登入失敗       | 模擬器無 LINE App          | 使用實體手機測試 LINE 功能                           |
| `flutter run` 失敗           | Flutter SDK 版本不符       | 執行 `flutter doctor` 檢查環境                       |
| Gradle sync 失敗             | Android SDK 版本不符       | 確認 `compileSdkVersion` 與本機 SDK 一致             |

---
