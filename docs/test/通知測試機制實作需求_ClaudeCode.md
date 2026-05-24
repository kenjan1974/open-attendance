# 通知測試機制實作需求（交給 Claude Code）

## 背景說明

本專案後端為 NestJS（attendance-api），通知功能包含：

- LINE Messaging API（推播給 LINE 使用者）
- FCM（Firebase Cloud Messaging，推播給 Flutter APP）

開發/測試階段無法準備多支手機和多個帳號，需要實作「通知 Override 機制」：

- 所有通知統一導向測試 LINE 群組（取代原本的收件人）
- 僅在非 production 環境啟用，production 完全不受影響

---

## 一、環境變數

請在 `.env.development` 和 `.env.example` 加入以下變數：

```env
# ===== 通知 Override（僅開發/測試環境）=====
# 設為 true 時，所有通知改寄到測試群組，不寄給原始收件人
NOTIFICATION_OVERRIDE_ENABLED=true

# LINE 測試群組 ID（C 開頭）或個人 ID（U 開頭）
# 取得方式：把官方帳號加入 LINE 群組後，在群組發訊息，從 webhook log 找 source.groupId
NOTIFICATION_OVERRIDE_LINE_TARGET=（待填入）

# 測試裝置的 FCM Token
# 取得方式：Flutter APP 啟動時 print(await FirebaseMessaging.instance.getToken())
NOTIFICATION_OVERRIDE_FCM_TOKEN=（待填入）
```

---

## 二、Webhook Log Helper（用於取得 LINE ID）

請在 LINE Webhook handler 加入暫時性的 log，方便取得 userId 和 groupId：

位置：`src/notifications/line-webhook.controller.ts`（或現有的 webhook handler）

```typescript
@Post('line/webhook')
async handleWebhook(@Body() body: any) {
  // 開發環境：印出完整 event 供取得 userId/groupId 使用
  if (process.env.NODE_ENV !== 'production') {
    for (const event of body.events) {
      console.log('[LINE Webhook Event]', JSON.stringify(event, null, 2));
    }
  }
  // ... 原本的處理邏輯
}
```

---

## 三、通知 Override 服務

請實作或修改 `NotificationService`，加入 override 邏輯：

### LINE 通知

```typescript
async sendLineMessage(targetId: string, message: string): Promise<void> {
  const isOverride =
    process.env.NODE_ENV !== 'production' &&
    this.configService.get('NOTIFICATION_OVERRIDE_ENABLED') === 'true';

  const actualTarget = isOverride
    ? this.configService.get('NOTIFICATION_OVERRIDE_LINE_TARGET')
    : targetId;

  const finalMessage = isOverride
    ? `[TEST 通知]\n原收件人 ID：${targetId}\n${'─'.repeat(20)}\n${message}`
    : message;

  if (!actualTarget) {
    this.logger.warn(`LINE 通知目標為空，略過發送。原 targetId: ${targetId}`);
    return;
  }

  try {
    await this.lineClient.pushMessage(actualTarget, {
      type: 'text',
      text: finalMessage,
    });
    this.logger.log(`LINE 通知已發送 → ${actualTarget}${isOverride ? ' [OVERRIDE]' : ''}`);
  } catch (error) {
    this.logger.error(`LINE 通知發送失敗：${error.message}`, error.stack);
  }
}
```

### FCM 通知

```typescript
async sendFcmNotification(
  targetToken: string,
  title: string,
  body: string,
  data?: Record<string, string>,
): Promise<void> {
  const isOverride =
    process.env.NODE_ENV !== 'production' &&
    this.configService.get('NOTIFICATION_OVERRIDE_ENABLED') === 'true';

  const actualToken = isOverride
    ? this.configService.get('NOTIFICATION_OVERRIDE_FCM_TOKEN')
    : targetToken;

  const finalTitle = isOverride ? `[TEST] ${title}` : title;
  const finalBody = isOverride ? `原Token末4碼：...${targetToken.slice(-4)}\n${body}` : body;

  if (!actualToken) {
    this.logger.warn(`FCM Token 為空，略過發送。原 targetToken 末4碼: ...${targetToken.slice(-4)}`);
    return;
  }

  try {
    await this.firebaseAdmin.messaging().send({
      token: actualToken,
      notification: { title: finalTitle, body: finalBody },
      data: data ?? {},
    });
    this.logger.log(`FCM 通知已發送${isOverride ? ' [OVERRIDE]' : ''}`);
  } catch (error) {
    this.logger.error(`FCM 通知發送失敗：${error.message}`, error.stack);
  }
}
```

---

## 四、通知記錄（notification_log）

所有通知發送（不論成功或失敗）都要寫入 `notification_log` 資料表，欄位如下：

```typescript
// notification_log entity
{
  id: uuid (PK)
  recipient_employee_id: uuid (FK → employees)  // 原始收件人
  channel: 'LINE' | 'FCM' | 'BOTH'              // 通知管道
  event_type: string                              // 例：'LEAVE_REQUEST', 'MAKEUP_APPROVED'
  title: string                                   // FCM 標題 / LINE 訊息摘要
  message: string                                 // 完整訊息內容
  status: 'SENT' | 'FAILED' | 'SKIPPED'         // 發送結果
  is_override: boolean                            // 是否為 override 模式
  override_target: string | null                  // override 目標 ID（如有）
  error_message: string | null                    // 失敗原因
  sent_at: timestamp                              // 發送時間
  created_at: timestamp
}
```

---

## 五、Flutter APP — 取得 FCM Token

請在 `attendance-app` 的 `main.dart` 加入以下程式碼，讓 FCM token 在 APP 啟動時印出：

```dart
import 'package:firebase_messaging/firebase_messaging.dart';

Future<void> initFcm() async {
  final messaging = FirebaseMessaging.instance;

  // 要求通知權限（iOS）
  await messaging.requestPermission();

  // 取得並印出 FCM token（開發用）
  final token = await messaging.getToken();
  debugPrint('===== FCM TOKEN =====');
  debugPrint(token ?? 'FCM Token 取得失敗');
  debugPrint('=====================');

  // Token 更新時重新印出
  messaging.onTokenRefresh.listen((newToken) {
    debugPrint('===== FCM TOKEN REFRESHED =====');
    debugPrint(newToken);
    debugPrint('================================');
  });
}
```

在 `main()` 裡呼叫：

```dart
void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp();
  await initFcm();  // 加這行
  runApp(MyApp());
}
```

---

## 六、本地開發環境設定（ngrok）

> 以下是操作說明，Claude Code 不需要實作，供人工操作參考。

### 步驟一：啟動後端與 ngrok

```bash
# terminal 1
cd attendance/api
npm run start:dev

# terminal 2
ngrok http 3000
# 取得 Forwarding URL，例如：https://xxxx-xx-xx.ngrok-free.app
```

### 步驟二：更新 `.env.development`

```env
LINE_CALLBACK_URL=https://xxxx-xx-xx.ngrok-free.app/api/v1/auth/line/callback
```

更新後重啟後端。

### 步驟三：LINE Developers Console 設定兩個地方

| Channel           | 設定項目     | 填入值                                                        |
| ----------------- | ------------ | ------------------------------------------------------------- |
| **Messaging API** | Webhook URL  | `https://xxxx-xx-xx.ngrok-free.app/api/v1/line/webhook`       |
| **Messaging API** | Use webhook  | 開啟                                                          |
| **LINE Login**    | Callback URL | `https://xxxx-xx-xx.ngrok-free.app/api/v1/auth/line/callback` |

設定後點「Verify」確認回傳 200。

> **注意**：ngrok 免費版每次重啟 URL 會變，需同步更新 `.env.development` 和 LINE Console 兩處。

---

## 七、取得 LINE 測試 ID 的完整步驟

> 以下是操作說明，Claude Code 不需要實作，供人工操作參考。

### 取得個人 LINE User ID

1. 後端加入上述 Webhook log（第二章）
2. 手機 LINE 加官方帳號為好友
3. 對官方帳號傳送任意訊息（例如「test」）
4. 查看後端 terminal console，找到：
   ```json
   "source": { "type": "user", "userId": "Uxxxxxxxxxx" }
   ```
5. `userId` 就是你的 LINE_USER_ID

### 取得群組 LINE Group ID

1. 手機 LINE 建立群組，命名「差勤測試通知」
2. 邀請官方帳號（差勤管理系統測試）加入群組
3. 在群組內傳送任意訊息
4. 查看後端 terminal console，找到：
   ```json
   "source": { "type": "group", "groupId": "Cxxxxxxxxxx" }
   ```
5. `groupId` 就是群組 ID，設定到 `NOTIFICATION_OVERRIDE_LINE_TARGET`

---

## 八、實作踩坑紀錄

### 問題一：Migration 執行失敗（column already exists）

**現象**：`npm run migration:run` 報錯 `column "clock_in_wifi_ssid" of relation "attendance" already exists`

**原因**：`1700000020000-AddWifiSsidToAttendance.ts` 與另一個 migration 使用相同 timestamp，TypeORM 只記錄了其中一個，導致欄位已存在但 migration 未被標記為已執行。

**解法**：在 `ALTER TABLE ... ADD COLUMN` 加上 `IF NOT EXISTS`：

```sql
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS clock_in_wifi_ssid VARCHAR(100);
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS clock_out_wifi_ssid VARCHAR(100);
```

**migration 執行位置**：在 `attendance/api` 目錄下執行 `npm run migration:run`。

---

### 問題二：LINE Webhook Verify 回傳 401 Unauthorized

**現象**：在 LINE Developers Console 設定 Webhook URL 後按 Verify，回傳 401。

**原因**：專案有全域 `JwtAuthGuard`，所有路由預設需要 JWT 驗證，LINE 平台打來的 webhook 沒有帶 Token。

**解法**：在 `LineWebhookController` 的 handler 加上 `@Public()` 裝飾器跳過驗證：

```typescript
import { Public } from '../common/decorators/public.decorator';

@Public()
@Post('line/webhook')
async handleWebhook(@Body() body: any) { ... }
```

---

### 問題三：iOS Flutter APP 無法取得 FCM Token（APNS token not set）

**現象**：實體 iPhone 啟動 APP 後，`getToken()` 一直拋出：

```
[firebase_messaging/apns-token-not-set] APNS token has not been received on the device yet.
```

**原因分析**：需同時確認三件事：

1. **Xcode Push Notifications capability 未加入**
   - Xcode → Target `Runner` → Signing & Capabilities → 加入 **Push Notifications**

2. **Firebase Console 未上傳 APNs 金鑰**
   - Firebase Console → Project Settings → Cloud Messaging → Apple app configuration
   - 選 **APN 驗證金鑰**（`.p8` 格式，非舊式 `.p12` 憑證）
   - 填入 Key ID 和 Team ID

3. **APNS token 需時間向 Apple 系統註冊**，`requestPermission()` 後不能立刻呼叫 `getToken()`

**建立 APNs 金鑰步驟**（Apple Developer Console）：

1. Certificates, Identifiers & Profiles → **Keys** → 點 **＋**
2. Key Name：填任意名稱（例如 `AttendanceAPNs`）
3. Key Usage Description：選填，備忘用途
4. 勾選 **Apple Push Notifications service (APNs)**，點 Configure
   - Environment：選 **Sandbox & Production**（一把 key 同時涵蓋開發與正式）
   - Key Restriction：選 **Team Scoped（All Topics）**
5. Save → Continue → Register → **立即下載 `.p8`**（只能下載一次）
6. 記下 **Key ID** 與右上角的 **Team ID**

> 上傳到 Firebase 的 `.p8` 同時適用開發與正式環境，**不需要分開上傳兩份**。

**程式碼解法**：`getToken()` 加重試機制，每 2 秒重試一次，最多嘗試 5 次：

```dart
for (var i = 1; i <= 5; i++) {
  await Future.delayed(const Duration(seconds: 2));
  try {
    final token = await messaging.getToken();
    debugPrint('===== FCM TOKEN =====');
    debugPrint(token ?? 'FCM Token 取得失敗');
    debugPrint('=====================');
    return;
  } catch (e) {
    debugPrint('[FCM] 第 $i 次取得 Token 失敗，繼續等待...');
  }
}
```

> **注意**：修改 Xcode capability 或上傳 APNs 金鑰後，必須完整重新 build（`flutter run`），不能只 hot restart。

---

### 問題四：TypeScript 編譯錯誤（Express.Multer.File）

**現象**：`tsc --watch` 持續報 `Namespace 'global.Express' has no exported member 'Multer'`

**原因**：`@types/multer` 未安裝。

**解法**：

```bash
cd attendance/api
npm install --save-dev @types/multer
```

---

## 九、安全性確認事項

請確認以下兩點：

1. **Production 保護**：`NOTIFICATION_OVERRIDE_ENABLED` 在 Render 正式環境變數中必須設為 `false` 或不存在
2. **雙重保護**：程式碼內有 `process.env.NODE_ENV !== 'production'` 的檢查，即使環境變數誤設也不啟用

---

## 實作完成後的驗證方式

1. 本機啟動後端：`npm run start:dev`
2. 用 Postman 或 Flutter APP 觸發一個會發通知的動作（例如送出請假申請）
3. 確認：
   - [ ] 測試 LINE 群組收到通知，訊息開頭有 `[TEST 通知]` 和原收件人 ID
   - [ ] 手機 Flutter APP 收到 FCM 推播，標題有 `[TEST]` 前綴
   - [ ] `notification_log` 資料表有一筆新記錄，`is_override = true`
   - [ ] 後端 terminal 有 `[OVERRIDE]` log 輸出

---

## ⚠️ 上線前必做：Messaging API Webhook URL 改回正式位址

本地開發時 Webhook URL 設為 ngrok 暫時網址。**部署到 Render 正式環境前，必須將 Webhook URL 改回正式位址**：

| 設定位置                                              | 正式值                                                         |
| ----------------------------------------------------- | -------------------------------------------------------------- |
| LINE Developers Console → Messaging API → Webhook URL | `https://attendance-api-prod.onrender.com/api/v1/line/webhook` |
| `.env.development` → `LINE_CALLBACK_URL`              | 不影響正式環境（Render 有獨立環境變數）                        |

Render 正式環境變數需確認：

- `LINE_CALLBACK_URL=https://attendance-api-prod.onrender.com/api/v1/auth/line/callback`
- `NOTIFICATION_OVERRIDE_ENABLED=false`（或直接不設定）
