# Configuration And Secret Hygiene

開源版本不應包含正式服務識別、正式網域、私有金鑰、正式 OAuth client id 或內部商務文件。

## 公開 repo 可保留

- `.env.example` 與 `.example` 檔案
- placeholder 設定，例如 `YOUR_GOOGLE_WEB_CLIENT_ID.apps.googleusercontent.com`
- 本機 quickstart 用的開發密碼
- 不連向正式環境的示範網域，例如 `api.example.com`

## 不可提交

- `.env`、`.env.development`、`.env.production`
- Firebase `google-services.json`
- Firebase `GoogleService-Info.plist`
- Android keystore、`key.properties`
- Supabase service role key
- LINE、Google、Apple、SMTP 正式憑證
- 客戶名稱、正式公司名稱、正式 API/Admin/App 網域
- 報價、合約、內部交接與商務決策文件

## 清理檢查

提交前執行：

```bash
./scripts/check-open-source-clean.sh
```

這個腳本只檢查已知正式識別與高風險檔名；仍需人工 review 新增文件是否包含內部資訊。

## 私有文件保存

已移出的內部文件放在本機 private archive，不納入開源 repo。索引請見：

```text
docs/roadmap/private-archive.md
```
