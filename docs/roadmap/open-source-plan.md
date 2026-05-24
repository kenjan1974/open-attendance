# open-attendance 開源前總計畫

## 階段 1：遷移

建立私有 monorepo，將 `api`、`admin`、`app`、`docs` 以快照方式收斂到同一個 repo。此階段只修路徑、CI 與文件入口，不改功能。

## 階段 2：清理

移除正式服務識別、金鑰、客戶資料、商務文件與品牌資訊。公開 repo 只保留匿名化文件、範例設定與可重現的 demo 流程。

## 階段 3：採用能力

補齊 quickstart、docker-compose、demo seed、screenshots、功能矩陣與安全設定文件，讓外部使用者能從空 repo 啟動。

## 階段 4：功能增強

依序補強固定 IP 打卡、Dashboard、組織圖、資訊中心 MVP、排班 MVP。完整薪資、績效與 BPM 列長期 Roadmap。
