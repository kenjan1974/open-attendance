# 通知系統規格說明

> 最後更新：2026-04-22（含 FCM / Email 實作完成、出勤異常通知補強）

---

## 一、通知管道

每次通知同時嘗試透過所有可用管道發送，三個管道**互相獨立**，任一管道失敗或未設定不影響其他管道。

| 管道                          | 狀態        | 正式環境啟用條件                                                         |
| ----------------------------- | ----------- | ------------------------------------------------------------------------ |
| **LINE Bot**（Messaging API） | ✅ 完整實作 | 員工帳號已綁定 LINE（`lineUserId` 有值）                                 |
| **FCM**（Firebase 推播）      | ✅ 完整實作 | Firebase 憑證已設定，且員工 App 曾登入（`employee_device` 有有效 Token） |
| **Email**                     | ✅ 完整實作 | `SMTP_HOST` 已設定，且員工帳號有填 Email                                 |

> **正式環境行為**：員工只有「已綁定 LINE」才收到 LINE 訊息；只有「有裝 App 且登入過」才收到 FCM 推播。兩者互不依賴，有哪個通哪個。

### 環境變數設定

```env
# LINE Bot
LINE_MESSAGING_CHANNEL_ACCESS_TOKEN=你的_Channel_Access_Token

# FCM（Firebase Admin SDK）— 使用個別欄位，不用 JSON 檔案路徑
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxx@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n
# Azure App Settings 若換行或引號被改寫，可改用 PEM base64，與 FIREBASE_PRIVATE_KEY 擇一設定
FIREBASE_PRIVATE_KEY_BASE64=

# Email（SMTP）— 未設定時靜默跳過，不影響 LINE / FCM
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=noreply@example.com
SMTP_PASSWORD=你的密碼
SMTP_FROM=差勤系統 <noreply@example.com>   # 選填，預設同 SMTP_USER

# 測試模式（非 production 環境）
NOTIFICATION_OVERRIDE_ENABLED=true
NOTIFICATION_OVERRIDE_LINE_TARGET=測試用_LINE_User_ID   # U 開頭個人 ID 或 C 開頭群組 ID
NOTIFICATION_OVERRIDE_FCM_TOKEN=測試裝置的_FCM_Token
```

> **測試模式說明**：`NODE_ENV != production` 且 `NOTIFICATION_OVERRIDE_ENABLED=true` 時，所有通知改發至指定測試目標，訊息加上 `[TEST]` 前綴並標示原始收件人，日誌記錄 `isOverride=true`。LINE 和 FCM 各自導向不同的 override 目標，互不干擾。

### SMTP 推薦免費方案（Resend）

目前 `.env.development` 未設定 SMTP，Email 管道會靜默停用。Demo 現場 LINE + FCM 已足夠，若日後要補 Email：

```env
SMTP_HOST=smtp.resend.com
SMTP_PORT=465
SMTP_USER=resend
SMTP_PASSWORD=re_你的API_KEY      # 到 resend.com 申請，免費 3,000 封/月
SMTP_FROM=差勤系統 <onboarding@resend.dev>
```

### iOS FCM 注意事項

FCM 推播至 iOS 需在 **Firebase Console → Project Settings → Cloud Messaging → Apple app configuration** 上傳 APNs Authentication Key（`.p8`）。未設定時 Android 正常推播，iOS 靜默失敗。APNs 設定完成後 iOS 與 Android 行為一致，無需額外程式碼。

### FCM Token 管理

員工 App 登入後，Flutter 端自動向 API 註冊裝置 Token：

```
App 啟動 → FirebaseMessaging.instance.getToken()
        → POST /auth/device { fcmToken }
        → 存入 employee_device 表

Token 刷新時（換手機、重裝等）→ onTokenRefresh 自動重新註冊
```

Token 全程由 App 自動維護，後端無需介入。

---

## 二、通知觸發情境

### 2-A 申請流程（請假 / 加班 / 補卡）

三種申請類型共用相同的簽核通知邏輯。

| 事件                       | 通知對象                   | 訊息標題         | 訊息內容                                               |
| -------------------------- | -------------------------- | ---------------- | ------------------------------------------------------ |
| **申請送出**（有簽核人）   | 第一關簽核人               | `{類型}簽核通知` | `{申請人} 提交了{類型}申請，請審核。\n{日期/時段摘要}` |
| **第一關核准**（有第二關） | 第二關簽核人               | `{類型}簽核通知` | 同上                                                   |
| **最終核准**               | 申請人 ＋ 老闆 ＋ 人事主管 | `{類型}已核准`   | `您的{類型}申請已核准。\n{日期/時段摘要}`              |
| **任一關駁回**             | 申請人                     | `{類型}已駁回`   | `您的{類型}申請已被駁回。\n{日期/時段摘要}`            |
| **申請人撤銷**（待審中）   | 當前簽核人                 | `{類型}已撤銷`   | `{申請人} 已撤銷{類型}申請。\n{日期/時段摘要}`         |
| **免簽核直接核准**         | 申請人 ＋ 老闆 ＋ 人事主管 | `{類型}已核准`   | 同最終核准                                             |

`{類型}` 替換為「請假」、「加班」或「補卡」。

#### 簽核鏈判定規則

```
請假申請
  老闆請假           → 免簽核，直接核准
  部門主管 / 人事主管 → Step1 = 老闆
  一般員工            → Step1 = 直屬主管
                       Step2 = 老闆（請假 ≥ 3 天時）

加班申請
  老闆加班           → 免簽核
  部門主管           → Step1 = 老闆
  一般員工           → Step1 = 直屬主管

補卡申請
  老闆補卡           → 免簽核
  部門主管           → Step1 = 老闆
  一般員工           → Step1 = 直屬主管
```

核准完成通知對象：申請人、老闆、人事主管（去重後發送）。

---

### 2-B 打卡通知

| 事件             | 通知對象                   | 訊息標題       | 訊息內容                              |
| ---------------- | -------------------------- | -------------- | ------------------------------------- |
| **員工外勤打卡** | 員工所屬部門的**部門主管** | `外勤打卡通知` | `{員工姓名} 進行了外勤打卡，請留意。` |

> 一般 GPS 或 Wi-Fi 打卡**不觸發**通知，只有選擇「外勤」模式才通知主管。

---

### 2-C 出勤異常通知

異常由系統在打卡當下或每日 23:30 自動偵測，通知對象均為**本人**。

| 觸發時機               | 異常類型       | 訊息標題       | 訊息內容（detail 欄位）                                                     |
| ---------------------- | -------------- | -------------- | --------------------------------------------------------------------------- |
| **上班打卡後（即時）** | 遲到           | `出勤異常通知` | `遲到 N 基數（M 分鐘）（應到：HH:MM，實到：HH:MM）`                         |
| **上班打卡後（即時）** | 下午半天班遲到 | `出勤異常通知` | `下午半天班遲到 N 基數（M 分鐘）（應到：13:30，實到：HH:MM）`               |
| **上班打卡後（即時）** | Wi-Fi 異常     | `出勤異常通知` | `上班打卡 Wi-Fi 異常（預期：SSID，實際：SSID 或無）`                        |
| **下班打卡後（即時）** | 早退           | `出勤異常通知` | `早退 N 基數（M 分鐘）（應離：HH:MM，實離：HH:MM）`                         |
| **下班打卡後（即時）** | 加班           | `出勤異常通知` | `加班 N 小時[，誤餐費 $200]（下班：HH:MM，加班起算：HH:MM）`                |
| **下班打卡後（即時）** | 彈性工時不足   | `出勤異常通知` | `工時不足 M 分鐘（最低工時 Nh，實際 N.NNh）`                                |
| **下班打卡後（即時）** | Wi-Fi 異常     | `出勤異常通知` | `下班打卡 Wi-Fi 異常（預期：SSID，實際：SSID 或無）`                        |
| **每日 23:30**         | 未打下班卡     | `出勤異常通知` | `系統偵測您今日未打下班卡，出勤紀錄已標記為異常，請至 App 確認或申請補卡。` |

> 老闆（role = 99）不跑異常偵測，不會收到出勤異常通知。  
> 若同一打卡事件同時觸發多項異常（如遲到 ＋ Wi-Fi 異常），訊息內容以換行連接合併發送，不拆成多則。

---

### 2-D 定時提醒

| 時間      | 週期     | 觸發條件               | 通知對象               | 訊息標題       | 訊息內容                           |
| --------- | -------- | ---------------------- | ---------------------- | -------------- | ---------------------------------- |
| **08:30** | 週一～五 | 當日尚未打上班卡       | 所有符合條件的在職員工 | `上班打卡提醒` | `您今天尚未打上班卡，請記得打卡。` |
| **18:00** | 週一～五 | 已打上班卡但未打下班卡 | 所有符合條件的在職員工 | `下班打卡提醒` | `您今天尚未打下班卡，請記得打卡。` |

---

## 三、通知發送順序

同一事件，三個管道**循序**執行（LINE → FCM → Email），實際送達時間差距可忽略（均在 1 秒內完成）。

```
對每位收件人：
  1. 若 lineUserId 有值   → await LINE.send()
  2.                       → await FCM.send()   （不等 LINE 結果）
  3. 若 email 有值         → await Email.send()
```

---

## 四、通知中心（App 端）

- 所有通知記錄至資料庫 `notification_log` 表，可在 App「通知中心」查閱
- 支援分頁查詢（`GET /api/v1/notifications?limit=50&offset=0`）
- 未讀數量顯示為紅色徽章（badge），於簽核中心入口即時更新
- 點擊通知可依 `referenceType` 跳轉至對應申請單詳情頁
- FCM：App 在**前景**顯示本地通知彈窗；App 在**背景或關閉**時由 Firebase 系統推播

---

## 五、通知日誌欄位

| 欄位             | 說明                                                                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `employeeId`     | 接收者                                                                                                                                        |
| `channel`        | `line` / `fcm` / `email`                                                                                                                      |
| `messageType`    | `approval_request` / `approved` / `rejected` / `cancelled` / `remote_clock_in` / `clock_in_reminder` / `clock_out_reminder` / `anomaly_alert` |
| `contentSummary` | 訊息摘要（最長 500 字元）                                                                                                                     |
| `referenceType`  | `leave` / `overtime` / `makeup` / `attendance` / `reminder`                                                                                   |
| `referenceId`    | 對應申請單或出勤紀錄的 UUID                                                                                                                   |
| `isRead`         | 已讀狀態                                                                                                                                      |
| `deliveryStatus` | `sent` / `failed`                                                                                                                             |
| `isOverride`     | 是否為測試模式發送                                                                                                                            |
| `overrideTarget` | 測試模式的實際收件人                                                                                                                          |
| `sentAt`         | 發送時間                                                                                                                                      |

---

## 六、相關程式碼位置

| 檔案                                                        | 用途                                                                                  |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `api/src/notifications/notifications.service.ts`            | 核心發送邏輯（`sendToMany` / `sendReminderToMany` / `sendRemoteClockInNotification`） |
| `api/src/notifications/notifications.controller.ts`         | API 端點（列表 / 未讀數 / 標記已讀）                                                  |
| `api/src/notifications/channels/line.channel.ts`            | LINE Messaging API 實作                                                               |
| `api/src/notifications/channels/fcm.channel.ts`             | Firebase Admin SDK 實作                                                               |
| `api/src/notifications/channels/email.channel.ts`           | nodemailer 實作                                                                       |
| `api/src/notifications/templates/notification.templates.ts` | 訊息標題 / 內容樣板                                                                   |
| `api/src/notifications/entities/notification-log.entity.ts` | 通知日誌資料表                                                                        |
| `api/src/leaves/leave-requests.service.ts`                  | 請假申請通知觸發                                                                      |
| `api/src/overtime/overtime-requests.service.ts`             | 加班申請通知觸發                                                                      |
| `api/src/makeup/makeup-requests.service.ts`                 | 補卡申請通知觸發                                                                      |
| `api/src/attendance/attendance.service.ts`                  | 外勤打卡通知 ＋ 即時異常通知觸發                                                      |
| `api/src/attendance/anomaly-detection.service.ts`           | 異常偵測（回傳描述清單）                                                              |
| `api/src/attendance/attendance-cron.service.ts`             | 定時提醒 ＋ 23:30 缺卡異常通知                                                        |
| `app/lib/core/services/fcm_service.dart`                    | Flutter FCM 初始化與 Token 註冊                                                       |
