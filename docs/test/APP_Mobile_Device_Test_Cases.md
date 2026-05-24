# APP 實機測試案例

> 產生日期：2026-03-22
> 適用範圍：需要實體手機（iOS / Android）才能驗證的測試案例
> 完整案例來源：`docs/test/APP_Test_Cases.md`
> 分流依據：`docs/test/APP_Web_Mobile_Testing_Matrix_2026-03-20.md`

---

## 為什麼這些案例需要實機？

| 能力             | 說明                                                          |
| ---------------- | ------------------------------------------------------------- |
| GPS / Wi-Fi SSID | Flutter Web 無法存取真實位置感知或 Wi-Fi 資訊                 |
| FCM 推播         | 需要 APNs (iOS) / FCM (Android) 原生通道                      |
| LINE SDK         | LINE OAuth 回跳依賴原生 App Scheme                            |
| Secure Storage   | `flutter_secure_storage` 在 Web 降級為 localStorage，行為不同 |
| 相機             | 外勤打卡拍照需原生相機存取                                    |
| 背景 / 前景切換  | 系統層推播行為只能在真實 OS 上驗證                            |

---

## 測試前置準備

### 裝置需求

| 項目     | 需求                                                     |
| -------- | -------------------------------------------------------- |
| iOS      | iPhone，已安裝 TestFlight build 或 Xcode 直接安裝        |
| Android  | Android 10+，已安裝 APK 或透過 Firebase App Distribution |
| Wi-Fi    | 手機連接公司 SSID `TP-LINK_BE64`                         |
| GPS      | 手機位置服務開啟，GPS 訊號正常                           |
| LINE App | 手機已安裝 LINE App（用於 LINE 登入案例）                |

### 測試帳號

| 員工編號   | 姓名       | 角色     | 密碼         |
| ---------- | ---------- | -------- | ------------ |
| `EMP001`   | 王小明     | 一般員工 | `Emp@1234`   |
| `MGR001`   | 林經理     | 部門主管 | `Mgr@1234`   |
| `BOSS001`  | 李老闆     | 老闆     | `Boss@1234`  |
| `ADMIN001` | 系統管理員 | 管理員   | `Admin@1234` |

### 公司 GPS / Wi-Fi 設定（Admin 後台確認）

| 項目       | 值           |
| ---------- | ------------ |
| GPS 緯度   | 22.6739311   |
| GPS 經度   | 120.3132969  |
| 圍欄半徑   | 200 公尺     |
| Wi-Fi SSID | TP-LINK_BE64 |

### 確認手機連接的 Wi-Fi SSID

打卡測試需確認手機已連接公司 Wi-Fi（`TP-LINK_BE64`）。確認方式：

**iOS：**

- 設定 → Wi-Fi → 已連線的網路名稱即為 SSID

**Android：**

- 設定 → 網路和網際網路 → Wi-Fi → 已連線的網路名稱即為 SSID

**Mac 終端機查詢（除錯用）：**

```bash
# 查詢 Mac 目前連接的 Wi-Fi SSID（macOS 通用）
networksetup -getairportnetwork en0

# 若上方顯示 "not associated"，代表 Mac 未連接 Wi-Fi
# macOS Ventura 以後可用（輸出可能顯示 <redacted>，為系統隱私保護）
ipconfig getsummary en0 | grep SSID

# 或透過 system_profiler 查詢（macOS Ventura 以後）
system_profiler SPAirPortDataType | grep -A1 "Current Network"
```

> **注意：** macOS Ventura 之後已移除 `airport` 工具，且部分新版 macOS 會將 SSID 顯示為 `<redacted>`（位置隱私保護）。最直接的方式是查看右上角 Wi-Fi 選單，或開啟「系統設定 → Wi-Fi」確認已連線的網路名稱。

> 若公司測試環境尚未設定 SSID，需先到 Admin 後台 → 公司設定 → 填入 Wi-Fi SSID。

---

### APP 安裝與執行指令

> 完整開發環境設定請見 `app/docs/Flutter_APP_Development.md`

#### 前置準備

```bash
cd ~/projects/attendance/app
flutter pub get
```

#### Android 實體裝置

```bash
# USB 連接手機後，轉發 API port
adb reverse tcp:3000 tcp:3000

# 執行
flutter run \
  --dart-define=API_URL=http://localhost:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631
```

#### iOS 實體裝置

```bash
# 1. 查詢連接的裝置 ID
flutter devices
# 輸出範例：
#   iPhone 14 Pro (mobile) • 00008120-001E090A3C87C01E • ios • iOS 17.3
# 第二欄即為 device_id

# 2. 查詢 Mac 區域 IP（iPhone 需與 Mac 在同一 Wi-Fi）
mac_ip=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -1)
echo "Mac IP: $mac_ip"

# 若這裡輸出空字串，下面 flutter run 的 API_URL 會變成 http://:3000/api/v1
test -n "$mac_ip" || { echo "mac_ip 未設定，請先確認 Mac 已連上 Wi-Fi"; exit 1; }

# 3. 執行（用裝置 ID 或名稱皆可）
flutter run -d 00008120-001E090A3C87C01E \
  --dart-define=API_URL=http://$mac_ip:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

> **取得 device_id 的其他方式：**
>
> - `flutter devices` — 列出所有連接裝置
> - Xcode → Window → Devices and Simulators → Identifier 欄位
> - 終端機執行 `xcrun xctrace list devices`

> **iOS 首次連接注意事項：**
>
> - iPhone 需啟用「開發者模式」（設定 → 隱私權與安全性 → 開發者模式）
> - 首次連接 Mac 時需在 iPhone 點擊「信任此電腦」
> - iOS 無法使用 `adb reverse`，必須用 Mac 的區域 IP，且手機與 Mac 需在同一 Wi-Fi

#### 直接安裝 APK / TestFlight（不透過開發環境）

若測試人員不使用開發環境，可直接安裝已建置的 APP：

```bash
# 建置 Android APK
flutter build apk \
  --dart-define=API_URL=https://attendance-api-prod.onrender.com/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631
# 產出位置：build/app/outputs/flutter-apk/app-release.apk

# 建置 iOS IPA（需在 Mac 上執行）
flutter build ipa \
  --dart-define=API_URL=https://attendance-api-prod.onrender.com/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631
# 產出後上傳至 TestFlight 供測試人員安裝
```

---

### 本地開發環境測試 LINE 登入（ngrok）

LINE OAuth 的 Callback URL 必須是公開的 HTTPS 網址，無法直接使用 `localhost`。本地測試時需透過 ngrok 建立公開隧道。

#### 步驟 1：安裝並啟動 ngrok

```bash
# 安裝（macOS）
brew install ngrok

# 啟動隧道（API 預設跑在 3000 port）
ngrok http 3000
```

啟動後會顯示類似：

```
Forwarding  https://xxxx-xxx-xxx-xxx.ngrok-free.app -> http://localhost:3000
```

複製 `https://xxxx-xxx-xxx-xxx.ngrok-free.app` 這個網址。

#### 步驟 2：更新 API 的 .env.development

編輯 `api/.env.development`，將 `LINE_CALLBACK_URL` 改為 ngrok 網址：

```env
LINE_CALLBACK_URL=https://xxxx-xxx-xxx-xxx.ngrok-free.app/api/v1/auth/line/callback
```

> 每次重新啟動 ngrok 都會產生新的網址，需重複此步驟。

#### 步驟 3：更新 LINE Developers Console

1. 前往 [LINE Developers Console](https://developers.line.biz/)
2. 選擇對應的 Channel → **LINE Login** → **Callback URL**
3. 新增（或替換）為：`https://xxxx-xxx-xxx-xxx.ngrok-free.app/api/v1/auth/line/callback`
4. 儲存

#### 步驟 4：重新啟動 API

```bash
cd api
pnpm run start:dev
```

> **注意事項：**
>
> - ngrok 免費版每次重啟產生新網址，LINE Console 也需同步更新
> - APP 的 `LINE_CHANNEL_ID` 不受影響，保持不變
> - Android 實體裝置仍需執行 `adb reverse tcp:3000 tcp:3000`
> - 若使用付費版 ngrok 可設定固定 domain，避免每次更新

---

## 一、打卡功能（全部需實機）

### TC-APP-CLOCK-01：上班打卡（Wi-Fi 在公司範圍）

**前置條件：**

- 手機連接 `TP-LINK_BE64`
- GPS 位置在公司圍欄 200m 內
- 今日尚未打卡
- 以 EMP001 登入

**操作步驟：**

1. 進入打卡首頁（底部導覽 Tab 1）
2. 確認頁面顯示：今日日期、即時時鐘、GPS 狀態（綠色 ✓）、Wi-Fi 狀態（綠色 ✓）
3. 點擊「上班打卡」按鈕
4. 確認對話框點擊「確定」

**預期結果：**

- 打卡成功 SnackBar 提示
- 頁面更新：上班時間 = 實際時間、打卡方式 = Wi-Fi、狀態 = 正常
- 「上班打卡」按鈕消失，出現「下班打卡」按鈕

---

### TC-APP-CLOCK-02：下班打卡

**前置條件：** 今日已完成上班打卡（TC-APP-CLOCK-01）

**操作步驟：**

1. 下班時間（17:30 後）進入打卡頁
2. 點擊「下班打卡」
3. 確認

**預期結果：**

- 下班打卡成功
- 顯示下班時間 = 實際時間、狀態 = 正常
- 兩個打卡按鈕皆消失（今日已完成）

---

### TC-APP-CLOCK-03：遲到打卡

**前置條件：** 班表 09:30、彈性 5 分鐘，需在 09:36 以後測試

> ⚠️ **打卡時間由 Server 判定（台北時間），與手機裝置時間無關。**
> 調整手機時間不會影響系統判定結果，此測試案例**必須在實際時間 09:36 之後**執行。

**操作步驟：**

1. 確認當前 Server 台北時間已超過 09:36
2. 以 EMP001 登入，進行上班打卡

**預期結果：**

- 打卡成功
- 頁面狀態顯示：**遲到**
- 遲到分鐘從 09:30 起算，基數 = ceil(分鐘/30)
- Admin 後台出勤紀錄中出現遲到異常記號

---

### TC-APP-CLOCK-04：外勤打卡（GPS 圍欄外 + 相機）

**前置條件：**

- 手機 Wi-Fi **未連接** TP-LINK_BE64（或不在公司 SSID）
- GPS 位置在公司圍欄 200m **以外**

**操作步驟：**

1. 進入打卡頁
2. 確認位置狀態列顯示非在公司範圍
3. 點擊「上班打卡」
4. 系統彈出「您目前不在公司範圍，是否進行外勤打卡？」對話框
5. 點擊「外勤打卡」
6. 相機開啟 → 拍照 → 確認

**預期結果：**

- 打卡成功
- 頁面顯示：打卡方式 = 外勤、`isRemote: true`
- Admin 後台該筆出勤標記外勤（含照片）

---

### TC-APP-CLOCK-05：Wi-Fi 未開啟提示

**前置條件：** 手機 Wi-Fi 功能**關閉**

**操作步驟：**

1. 進入打卡頁

**預期結果：**

- Wi-Fi 狀態欄顯示警告（橘/紅色）
- 提示文字引導使用者開啟 Wi-Fi 或改用外勤打卡

---

### TC-APP-CLOCK-06：GPS 權限不足

**前置條件：** 手機設定中，此 APP 的位置權限設為「拒絕」

**操作步驟：**

1. 進入打卡頁
2. 嘗試打卡

**預期結果：**

- 提示「需要位置權限才能打卡」
- 提供「前往設定」按鈕，點擊後跳轉至手機 App 設定頁

---

### TC-APP-CLOCK-07：防誤按（取消確認對話框）

**操作步驟：**

1. 點擊「上班打卡」
2. 確認對話框出現
3. 點擊「取消」

**預期結果：**

- 打卡**未執行**
- 返回打卡頁面，按鈕狀態不變

---

### TC-APP-CLOCK-08：重複上班打卡防護

**前置條件：** 今日已上班打卡

**操作步驟：**

1. 進入打卡頁觀察

**預期結果：**

- 只顯示「下班打卡」按鈕，無法重複上班打卡
- 已顯示上班時間與狀態

---

### TC-APP-CLOCK-09：假日打卡

**前置條件：** 測試日期為週六、週日或國定假日

**操作步驟：**

1. 進入打卡頁正常打卡

**預期結果：**

- 可正常打卡（假日加班 / 值班用途）
- 系統**不判定**遲到或早退

---

### TC-APP-CLOCK-10：打卡頁下拉重新整理

**操作步驟：**

1. 在打卡頁面向下拉動

**預期結果：**

- 重新載入今日打卡狀態
- GPS 位置與 Wi-Fi 狀態即時更新

---

## 二、LINE 登入與綁定（需實機 LINE App）

### TC-APP-LOGIN-05：LINE 登入（帳號未綁定）

**前置條件：** EMP001 尚未綁定 LINE 帳號

**操作步驟：**

1. 在登入頁點擊「LINE 登入」按鈕
2. 自動跳出 LINE App 或 LINE 授權頁面
3. 在 LINE 中同意授權

**預期結果：**

- 回到 APP 後跳轉至 LINE 綁定頁面 `/line-bind`
- 顯示員工編號與驗證碼輸入欄位

---

### TC-APP-LOGIN-06：LINE 綁定完整流程

**前置條件：**

- 已進入 LINE 綁定頁 `/line-bind`（上一步驟後）
- Admin 後台已為 EMP001 產生綁定碼（例如：`192837`）

**操作步驟：**

1. 員工編號輸入：`EMP001`
2. 驗證碼輸入：`192837`
3. 點擊「完成綁定」

**預期結果：**

- 綁定成功提示
- 自動登入，跳轉至打卡首頁
- 之後使用「LINE 登入」可直接登入，無需再次綁定

---

### TC-APP-LOGIN-07：Token 持久化（App 重啟）

**前置條件：** 已登入 EMP001

**操作步驟：**

1. 完全關閉 APP（從系統多工切換畫面滑掉）
2. 重新開啟 APP

**預期結果：**

- 無需重新登入，直接進入打卡頁
- Secure Storage 中 Token 持久存在

---

### TC-APP-PROF-04：個人頁 LINE 綁定入口

**前置條件：** EMP001 尚未綁定 LINE

**操作步驟：**

1. 切換至「個人」Tab
2. 看到「立即綁定」按鈕，點擊

**預期結果：**

- 啟動 LINE App 進行 OAuth 授權
- 授權完成後回到 APP 並進入綁定頁

---

## 三、推播通知（FCM / APNs）

### TC-APP-NTF-01：核准通知推播（前景）

**前置條件：**

- EMP001 已登入，APP 在前景（畫面亮著）
- 由 ADMIN001 或 MGR001 在 Admin 後台核准 EMP001 的某筆申請

**操作步驟：**

1. 保持 APP 在前景
2. 請管理員在 Admin 後台核准 EMP001 申請單

**預期結果：**

- APP 內彈出 Local Notification 提示（前景）
- 底部導覽「通知」Tab 出現紅色 Badge 數字

---

### TC-APP-EDGE-03：背景推播與點擊回跳

**前置條件：** EMP001 已登入

**操作步驟：**

1. 將 APP 切到背景（按 Home 鍵）
2. 請管理員在 Admin 後台核准 EMP001 申請單
3. 手機頂部出現系統推播通知後，點擊通知

**預期結果：**

- APP 被喚起並回到前景
- 自動導航至對應申請單詳情頁

---

## 四、跨模組端對端（含真實打卡鏈路）

### TC-APP-MOB-E2E-01：完整打卡 → 月曆異常 → 補卡修復鏈路

> 此流程結合真實裝置打卡行為，純 Web 無法重現。

**操作步驟：**

1. **EMP001（實機）**：工作日上班打卡但**忘記下班打卡**（只打上班卡）
2. **隔天 EMP001（實機）**：切換至「出勤紀錄」Tab
   - 月曆中昨日出現 ⚠ 圖示（缺下班卡）
3. 點擊該異常日 → 點擊「申請補卡」
   - 日期自動帶入昨日、類型自動選「補下班卡」
4. 補卡時間輸入：`17:30`，送出
5. **MGR001（Admin 後台）**：簽核中心核准此補卡
6. **EMP001（實機）**：
   - 月曆昨日 ⚠ 圖示消失
   - 下班時間顯示：`17:30（手動）`

**預期結果：** 整條鏈路從真實缺卡 → 月曆異常 → 補卡申請 → 核准 → 記錄修復，全程正確。

---

### TC-APP-MOB-E2E-02：LINE 登入 → 打卡 → 推播完整鏈路

**操作步驟：**

1. **EMP001（實機）**：使用 LINE 登入（完整 OAuth 流程）
2. 進入打卡頁，完成上班打卡（Wi-Fi 模式）
3. **MGR001（Admin）**：在後台核准 EMP001 的某筆請假
4. **EMP001（實機）**：
   - 收到推播通知
   - 點擊通知跳轉至申請單詳情
   - 確認狀態已更新

**預期結果：** LINE 登入、GPS/Wi-Fi 打卡、推播回跳全部正常。

---

## 五、邊界情況

### TC-APP-EDGE-01：網路斷線

**操作步驟：**

1. 關閉手機行動數據與 Wi-Fi
2. 進入打卡頁，嘗試打卡

**預期結果：**

- 顯示網路錯誤提示（SnackBar 或 Dialog）
- APP 不 crash
- 恢復網路後可正常操作

---

### TC-APP-EDGE-02：防重複提交（慢網路）

**操作步驟：**

1. 在網路較慢的環境點擊「送出申請」

**預期結果：**

- 顯示載入指示器
- 按鈕立即禁用，防止重複點擊
- API 回應後按鈕恢復或成功跳頁

---

## 測試紀錄表

| TC ID             | 案例名稱               | iOS 結果 | Android 結果 | 測試日期 | 備註 |
| ----------------- | ---------------------- | -------- | ------------ | -------- | ---- |
| TC-APP-CLOCK-01   | Wi-Fi 上班打卡         |          |              |          |      |
| TC-APP-CLOCK-02   | 下班打卡               |          |              |          |      |
| TC-APP-CLOCK-03   | 遲到打卡               |          |              |          |      |
| TC-APP-CLOCK-04   | 外勤打卡（GPS + 相機） |          |              |          |      |
| TC-APP-CLOCK-05   | Wi-Fi 未開啟提示       |          |              |          |      |
| TC-APP-CLOCK-06   | GPS 權限不足           |          |              |          |      |
| TC-APP-CLOCK-07   | 防誤按取消             |          |              |          |      |
| TC-APP-CLOCK-08   | 重複打卡防護           |          |              |          |      |
| TC-APP-CLOCK-09   | 假日打卡               |          |              |          |      |
| TC-APP-CLOCK-10   | 打卡頁下拉重整         |          |              |          |      |
| TC-APP-LOGIN-05   | LINE 登入（未綁定）    |          |              |          |      |
| TC-APP-LOGIN-06   | LINE 綁定流程          |          |              |          |      |
| TC-APP-LOGIN-07   | Token 持久化（重啟）   |          |              |          |      |
| TC-APP-PROF-04    | 個人頁 LINE 綁定入口   |          |              |          |      |
| TC-APP-NTF-01     | 前景推播接收           |          |              |          |      |
| TC-APP-EDGE-03    | 背景推播與點擊回跳     |          |              |          |      |
| TC-APP-MOB-E2E-01 | 打卡→異常→補卡鏈路     |          |              |          |      |
| TC-APP-MOB-E2E-02 | LINE登入→打卡→推播鏈路 |          |              |          |      |
| TC-APP-EDGE-01    | 網路斷線               |          |              |          |      |
| TC-APP-EDGE-02    | 防重複提交             |          |              |          |      |

> 結果填寫：✅ PASS / ❌ FAIL / ⚠️ PARTIAL / — 未測試
