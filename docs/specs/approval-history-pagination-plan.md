# 簽核中心已簽核分頁與篩選規劃

建立日期：2026-04-27

## 背景

簽核中心的待簽核資料通常會每日處理，累積量有限，現階段不需要優先調整。已簽核紀錄會隨時間持續累積，若一次載入所有歷史資料，App、Web 與 API 都會有逐步惡化的效能風險。

目前 API `/approvals/history` 會針對請假、加班、補卡各自查詢最多 100 筆後在記憶體合併排序；App 已簽核頁籤直接呼叫此端點，沒有年度、表單種類、申請人篩選，也沒有真正分頁。Admin Web 目前只有審核中心選單，尚未實作頁面。

## 目標

- 已簽核列表改為 server-side pagination。
- 預設顯示目前年度資料，並提供年度切換。
- 可依表單種類篩選：全部、請假、加班、補卡。
- 可依申請人篩選，但候選清單只包含目前使用者曾簽核過的人員。
- API contract 同時支援 App、Flutter Web 與 Admin Web。

## API 設計

### 已簽核列表

`GET /approvals/history`

Query：

| 參數          | 型別                            | 預設             | 說明                                 |
| ------------- | ------------------------------- | ---------------- | ------------------------------------ |
| `year`        | number                          | 台北時區目前年度 | 以簽核動作時間篩選年度               |
| `requestType` | `leave` / `overtime` / `makeup` | 全部             | 表單種類                             |
| `applicantId` | UUID                            | 全部             | 申請人，僅能查目前使用者曾簽核過的人 |
| `page`        | number                          | 1                | 頁碼                                 |
| `limit`       | number                          | 20               | 每頁筆數，最多 100                   |

Response：

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "requestType": "leave",
      "employeeId": "uuid",
      "employeeName": "王小明",
      "currentStep": 1,
      "approvalStatus": "approved",
      "actedAt": "2026-04-27T02:30:00.000Z",
      "createdAt": "2026-04-26T09:00:00.000Z",
      "summary": "特休 2026-04-28~2026-04-28"
    }
  ],
  "meta": {
    "total": 42,
    "page": 1,
    "limit": 20
  }
}
```

### 已簽核申請人候選

`GET /approvals/history/applicants`

Query：

| 參數          | 型別                            | 預設             | 說明                   |
| ------------- | ------------------------------- | ---------------- | ---------------------- |
| `year`        | number                          | 台北時區目前年度 | 以簽核動作時間篩選年度 |
| `requestType` | `leave` / `overtime` / `makeup` | 全部             | 表單種類               |

Response：

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "employeeNo": "EMP001",
      "name": "王小明"
    }
  ]
}
```

## API 實作策略

- 已簽核判斷以 `step1_at` / `step2_at` 為準，不使用申請建立日，也不依賴 `updated_at`。
- 查詢來源使用 `UNION ALL` 合併六種簽核步驟：
  - `leave_requests` step1 / step2
  - `overtime_requests` step1 / step2
  - `makeup_requests` step1 / step2
- 狀態限定 `approved`、`rejected`。
- 排序使用 `acted_at DESC, id DESC`，避免同秒資料順序不穩定。
- 分頁在資料庫層處理，不在記憶體切頁。
- 申請人候選清單同樣從簽核歷史查詢彙整，只回傳目前使用者曾簽核過的人員。

## 索引規劃

新增 partial indexes：

- `leave_requests(step1_approver_id, step1_at DESC, employee_id) WHERE step1_status IN ('approved', 'rejected')`
- `leave_requests(step2_approver_id, step2_at DESC, employee_id) WHERE step2_status IN ('approved', 'rejected')`
- `overtime_requests` step1 / step2 同上。
- `makeup_requests` step1 / step2 同上。

## App 實作階段

1. 新增已簽核查詢 state：年度、表單種類、申請人、頁碼。
2. `approvalHistoryProvider` 改為分頁資料來源。
3. 已簽核頁籤加入年度切換、表單種類篩選與申請人篩選。
4. 下拉刷新重抓第一頁，捲到底載入下一頁。
5. Flutter Web 共用同一份功能，寬版可將篩選列水平排列。

## Admin Web 實作階段

1. 新增 `/approvals` route 與頁面。
2. 頁面分為待審核、已審核 tabs。
3. 待審核先沿用 `/approvals/pending`。
4. 已審核使用新版 `/approvals/history`，Ant Design Table 採 server-side pagination。
5. 已審核篩選包含年度、表單種類、申請人候選。

## 開發切分

### Phase 1：API 分頁與查詢基礎

- 建立 query DTO 與 response type。
- `/approvals/history` 改為年度預設、表單種類篩選與 server-side pagination。
- 新增 partial index migration。
- 補 service 單元測試。

### Phase 2：申請人候選與篩選

- 新增 `/approvals/history/applicants`。
- `/approvals/history` 加入 `applicantId` 篩選。
- 確認候選清單只包含目前使用者曾簽核過的人員。
- 補申請人候選與 applicant filter 測試。

### Phase 3：App / Flutter Web

- 已簽核頁籤分頁化。
- 加入年度、表單種類、申請人篩選。
- 手機與 Web 響應式調整。

### Phase 4：Admin Web

- 建立 Admin 審核中心頁面。
- 串接待審核與已審核列表。
- 完成已審核分頁與篩選。

### Phase 5：整合驗證與文件

- API test / typecheck。
- App analyze / smoke test。
- Admin build / test。
- 更新 TODO 與系統文件。

完成紀錄（2026-04-27）：

- API：`npm run typecheck`、`npm test` 通過。
- App：`flutter analyze`、`flutter test` 通過。
- Admin：`npm run build`、`npm test` 通過；build 僅保留 Vite chunk size warning。
- 文件：已更新 `api/TODO.md`、`docs/current-state.md`、`docs/system-overview.md` 與 Admin 測試案例。
