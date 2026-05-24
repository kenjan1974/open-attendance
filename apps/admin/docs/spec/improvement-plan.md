# Admin 後台改善計劃

> 依據 2026-04-26 架構師審查報告，整理各優先級問題與對應修正方案。
> 整體健康度原始評分：3 / 10。

---

## 進度總覽

| #   | 優先級    | 類別          | 摘要                                                                          | 狀態               |
| --- | --------- | ------------- | ----------------------------------------------------------------------------- | ------------------ |
| I1  | 🔴 High   | 依賴安全      | 修復 7 個 npm audit 漏洞                                                      | ✅ 完成（af53303） |
| I2  | 🔴 High   | 安全性        | apiClient 改用記憶體存 access token，refresh token 留 localStorage 但縮短壽命 | ✅ 完成（PR-1）    |
| I3  | 🔴 High   | 安全性 / 品質 | apiClient refresh 流程強化：型別、mutex、失敗處理                             | ✅ 完成（PR-1）    |
| I4  | 🔴 High   | 架構          | 建立 app skeleton：Router、providers、auth store、layout、protected route     | ✅ 完成（PR-2）    |
| I5  | 🟡 Medium | 效能          | 配置 QueryClient stale / cache / retry policy                                 | ✅ 完成（PR-2）    |
| I6  | 🟡 Medium | 可維護性      | 補 Prettier scripts 並統一程式碼風格                                          | ✅ 完成（PR-3）    |
| I7  | 🟡 Medium | 可維護性      | 補 Vitest 測試：apiClient 401/refresh/logout 流程                             | ✅ 完成（PR-3）    |
| I8  | 🟡 Medium | CI            | CI 加 npm audit --audit-level=high、test                                      | ✅ 完成（PR-3）    |
| I9  | 🟢 Low    | 文件          | 更新 README（移除 Vite template）、PROGRESS.md（Router v6→v7）                | ✅ 完成（PR-3）    |

---

## 詳細說明

### I1 — 修復 npm audit 漏洞（🔴 High）

**問題確認**

```
7 vulnerabilities (4 moderate, 3 high)
- axios:         SSRF via NO_PROXY bypass、Header Injection (moderate)
- vite:          Path Traversal, fs.deny bypass, Arbitrary File Read (high)
- flatted:       DoS / Prototype Pollution (high)
- brace-expansion: ReDoS (moderate)
- follow-redirects: Header leak (moderate)
- postcss:       XSS via stringify (moderate)
```

**修正方案**

```bash
npm audit fix
# 驗證：npm audit --audit-level=high 應回報 0 個 high/critical
```

**注意**：`npm audit fix --force` 可能升大版本，需先評估 breaking change。

---

### I2 — Token 儲存策略（🔴 High）

**問題確認**

- `client.ts:11`：access token 與 refresh token 皆存 `localStorage`，任何 XSS 可讀取

**約束條件**

- API `/auth/refresh` 接受 `Authorization: Bearer <refreshToken>`（Bearer header）
- API 無 HttpOnly cookie 端點，改 cookie 需同時修改 API

**修正方案（不動 API）**

1. **Access token** → 改存 Zustand in-memory store（頁面重整後重新 login 或靜默 refresh）
2. **Refresh token** → 繼續存 localStorage，但：
   - 存入前加前綴 key（`att_rt`），logout 時只刪 auth 相關 key
   - 評估搭配 `sameSite`；若未來 API 支援 cookie 則遷移

**中長期**（需 API 配合）

- API 新增 `POST /auth/refresh-cookie` endpoint 以 HttpOnly Secure SameSite=Strict cookie 傳遞 refresh token
- Admin 前端改用 cookie 流程，完全移除 localStorage refresh token

---

### I3 — apiClient refresh 流程強化（🔴 High）

**問題確認**

- `client.ts:21`：`error`、`originalRequest._retry`、`data.accessToken` 無型別
- `client.ts:28`：refresh URL 用 `import.meta.env.VITE_API_BASE_URL` 而非 `apiClient.defaults.baseURL`
- `client.ts:35`：`localStorage.clear()` 清掉所有 key；`window.location.href` 與 router 耦合
- 無 mutex：並發 401 會觸發多次 refresh 競態（refresh storm）

**修正方案**

```typescript
// 型別補充
interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

// refresh URL 沿用 baseURL
const baseURL = apiClient.defaults.baseURL ?? '';
await axios.post(`${baseURL}/auth/refresh`, ...);

// mutex 防競態
let refreshPromise: Promise<string> | null = null;

// logout 只清 auth keys
['att_rt', 'att_at'].forEach(k => localStorage.removeItem(k));

// 不直接 navigate，改 dispatch event 讓 router 處理
window.dispatchEvent(new CustomEvent('auth:logout'));
```

---

### I4 — App Skeleton（🔴 High）

**問題確認**

- `App.tsx`：仍是 Vite counter 範本，無 Router / QueryClientProvider / AntD ConfigProvider / auth boundary
- `src/` 只有 `api/`、`App.tsx`、`main.tsx`、CSS — 無 pages / stores / services / components

**修正方案**
依照 CLAUDE.md 規劃的結構建立骨架：

```
src/
├── api/client.ts          # (已有，需修正 I2/I3)
├── components/
│   └── AppLayout/         # Sider + Header + Content
├── pages/
│   ├── Login/             # 登入頁
│   └── Dashboard/         # 儀表板（空頁佔位）
├── router/
│   └── index.tsx          # createBrowserRouter，含 ProtectedRoute
├── stores/
│   └── auth.ts            # Zustand：user, accessToken, login(), logout()
├── services/
│   └── auth.service.ts    # 呼叫 API /auth/login, /auth/refresh, /auth/logout
├── types/
│   └── auth.ts            # LoginResponse, User 型別
└── main.tsx               # QueryClientProvider + ConfigProvider + RouterProvider
```

**ProtectedRoute 邏輯**

- 未登入 → redirect `/login`
- 已登入但角色不符 → redirect `/403`（未來擴充）

---

### I5 — QueryClient 配置（🟡 Medium）

**問題確認**

- 已安裝 TanStack Query 但 `main.tsx` 未掛載 `QueryClientProvider`
- 無全域 `staleTime` / `gcTime` / `retry` 設定

**修正方案**

```typescript
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // 30 秒內不重取
      gcTime: 5 * 60_000, // 5 分鐘後 GC
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
```

---

### I6 — Prettier scripts（🟡 Medium）

**問題確認**

- 已安裝 `prettier` 套件但 `package.json` 無 `format` script
- 現有檔案分號風格混用（`client.ts` 有分號，`App.tsx` 無）

**修正方案**

```json
"scripts": {
  "format": "prettier --write \"src/**/*.{ts,tsx}\"",
  "format:check": "prettier --check \"src/**/*.{ts,tsx}\""
}
```

並統一 `.prettierrc` 設定（建議 `semi: true, singleQuote: true`）。

---

### I7 — 補 Vitest 測試（🟡 Medium）

**問題確認**

- 無測試 script / Vitest / Playwright；CI 只跑 lint + build

**修正方案**
安裝 `vitest`、`@testing-library/react`，至少覆蓋：

- apiClient：401 → refresh 成功 → 重試原請求
- apiClient：401 → refresh 失敗 → dispatches `auth:logout`
- apiClient：無 token → 不帶 Authorization header
- auth store：login / logout 狀態轉換

---

### I8 — CI 強化（🟡 Medium）

**問題確認**

- `.github/workflows/ci.yml` 只跑 lint + build，無 audit / test

**修正方案**

```yaml
- name: Security audit
  run: npm audit --audit-level=high

- name: Run tests
  run: npm run test -- --run
```

---

### I9 — 文件更新（🟢 Low）

- `README.md`：移除 Vite template 內容，補實際開發指令與專案說明
- `docs/PROGRESS.md`：Phase 0 React Router 參考從 v6 改 v7

---

## 執行順序建議

```
I1 (audit fix)  →  I3 (apiClient 修正)  →  I2 (token 策略)
                →  I4 (app skeleton)    →  I5 (QueryClient)
                →  I6 (Prettier)        →  I7 (tests)        →  I8 (CI)
                →  I9 (文件)
```

I1 最快（一行指令），I4 工程量最大，建議分 PR：

- PR-1：I1 + I3 + I2（安全修正）
- PR-2：I4 + I5（架構骨架）
- PR-3：I6 + I7 + I8 + I9（品質 / CI）

## 後續建議（不在本輪審查範圍）

- Bundle 過大警告：dist 856 kB（gzip 281 kB），未來進入 Phase 5 時做 lazy loading + manualChunks（已在 PROGRESS.md 規劃）
- 長期 token 策略：若日後 API 新增 HttpOnly cookie endpoint，可從 localStorage 遷移（已在 I2 章節記錄）
