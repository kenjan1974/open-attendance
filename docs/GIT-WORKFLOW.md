# Git 工作流程指引

目前工作區包含四個獨立 Git 倉庫，統一採用 `dev -> main` 的分支策略：

| 路徑     | Repository         | 說明            |
| -------- | ------------------ | --------------- |
| `api/`   | `attendance-api`   | NestJS 後端 API |
| `admin/` | `attendance-admin` | React 管理後台  |
| `app/`   | `attendance-app`   | Flutter App     |
| `docs/`  | `attendance-docs`  | 文件與規格      |

## 分支原則

- `dev`：日常開發分支。
- `main`：穩定版與部署基準。
- `feature/*`：大型功能可選用，完成後合回 `dev`。

## 日常流程

### 1. 先確認分支

```bash
for dir in api admin app docs; do
  echo "$dir: $(git -C ~/projects/attendance/$dir branch --show-current)"
done
```

### 2. 在對應倉庫提交

```bash
git add <files>
git commit -m "feat: 功能描述"
git push origin dev
```

Commit message 使用 Conventional Commits，`type` 用英文、描述用繁體中文。

| type       | 用途       |
| ---------- | ---------- |
| `feat`     | 新功能     |
| `fix`      | 修正錯誤   |
| `refactor` | 重構       |
| `docs`     | 文件更新   |
| `test`     | 測試相關   |
| `chore`    | 設定或雜項 |
| `perf`     | 效能優化   |

## 發版流程（單一倉庫）

```bash
git checkout dev
git pull origin dev

git checkout main
git pull origin main
git merge dev --no-ff -m "merge: merge dev into main"
git push origin main

git checkout dev
```

## 批次檢查或操作多個倉庫

```bash
for dir in api admin app docs; do
  echo "=== $dir ==="
  git -C ~/projects/attendance/$dir branch --show-current
done
```

若要批次發版，請逐一確認每個倉庫都已完成測試與文件更新，不建議在未確認狀態下一鍵批次 merge。

## Hotfix 同步

若在 `main` 做緊急修正，需同步回 `dev`：

```bash
git checkout main
git add <files>
git commit -m "fix: 緊急修正描述"
git push origin main

git checkout dev
git merge main --no-ff -m "merge: sync main hotfix into dev"
git push origin dev
```

## 注意事項

- 不要直接在 `main` 做日常開發。
- 發版前先確認對應倉庫測試通過。
- `docs/` 也是獨立倉庫，文件整理需要單獨提交。
- `app/` 雖然是 Flutter 專案，但目前同樣位於同一工作區內，不再視為外部專案。
