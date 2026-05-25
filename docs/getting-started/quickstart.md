# Quickstart

這份文件用於開源前與開源後的首次啟動檢查。目標是在不依賴正式雲端服務的情況下啟動 PostgreSQL、API 與管理後台。

## 前置需求

- Docker Desktop 或相容的 Docker Compose 環境
- 本機 `3000`、`5173`、`5432` port 未被其他服務佔用
- Node.js 20（若選擇手動啟動）
- Flutter SDK（只在需要驗證 mobile app 時使用）

## 使用 Docker Compose 啟動

```bash
docker compose up postgres api admin
```

服務啟動後：

- Admin: http://localhost:5173
- API: http://localhost:3000/api/v1
- PostgreSQL: localhost:5432

API container 啟動時會自動執行 migration 與 seed。首次啟動會安裝 npm packages，因此需要較長時間。

若啟動時出現 port already allocated 或 bind failed，請先停止佔用 `3000`、`5173`、`5432` 的本機服務，或調整 `docker-compose.yml` 的 port 對應。

## 停止 Docker Compose 服務

停止 API、Admin 與 PostgreSQL container：

```bash
docker compose down
```

此指令會保留 PostgreSQL volume，下次啟動仍會使用既有 demo 資料。若需要清空本機 demo 資料並重新 seed，請改用：

```bash
docker compose down -v
```

## Demo 登入

seed 會建立一個管理員帳號：

```text
員工編號：ADMIN001
密碼：Admin@1234
```

這組帳密只用於本機 demo。部署到可被他人存取的環境前，必須改密碼或改用自己的 seed。

## 手動啟動

若不想透過 compose 執行 Node 服務，可只啟動資料庫：

```bash
docker compose up postgres
```

接著在另一個 terminal 執行：

```bash
cd services/api
cp .env.example .env
npm ci
npm run migration:run
npm run seed:run
npm run start:dev
```

再啟動管理後台：

```bash
cd apps/admin
cp .env.example .env
npm ci
npm run dev
```

手動模式請確認 API 的 `.env` 指向 `localhost:5432`，並使用 quickstart 內的本機 DB 帳密。

## 驗證指令

```bash
npm run typecheck:api
npm run test:api
npm run build:admin
npm run analyze:mobile
```

Flutter mobile 需要另外依平台準備 Firebase、Google、LINE 或 Apple 設定；開源 repo 只保留 placeholder 檔案。
