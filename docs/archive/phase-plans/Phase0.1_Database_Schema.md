# Phase 0.1：資料庫 Schema 建置

> **所屬專案：** 中小企業差勤管理系統
> **階段目標：** 建立全部 19 張資料表的 Migration 檔、設定 TypeORM Entity 與關聯、建立 Seed 初始資料
> **預估時程：** 0.5 週（2.5 個工作天）
> **前置條件：** Phase 0 完成（Supabase PostgreSQL 連線就緒、TypeORM 套件已安裝、NestJS 專案骨架存在）
> **交付物：** 所有 Migration 執行成功、Seed 可正常運行、資料庫 ERD 圖（簡版）

---

## 目錄

1. [總覽與每日工作排程建議](#1-總覽與每日工作排程建議)
2. [資料表清單與分類](#2-資料表清單與分類)
3. [Migration 建立流程](#3-migration-建立流程)
4. [資料表定義（SQL DDL）](#4-資料表定義sql-ddl)
5. [TypeORM Entity 設定](#5-typeorm-entity-設定)
6. [Seed 初始資料](#6-seed-初始資料)
7. [資料庫 ERD 簡圖](#7-資料庫-erd-簡圖)
8. [Phase 0.1 完成檢核](#8-phase-01-完成檢核)

---

## 1. 總覽與每日工作排程建議

Phase 0.1 的核心目標是將設計文件中的 19 張資料表落地為可執行的 Migration，並建立足夠的 Seed 資料讓 Phase 1 的後端 API 開發可立即上手驗證。

### 每日工作排程建議

| 天數          | 主要任務                                                                                                                   |
| ------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Day 1（上午） | 建立核心業務資料表 Migration：departments, employees, shifts, attendance                                                   |
| Day 1（下午） | 建立假別相關資料表 Migration：leave_types, leave_balances, leave_seniority_rules, leave_requests                           |
| Day 2（上午） | 建立申請單、行事曆、系統資料表：overtime_requests, makeup_requests, holidays, company_settings, anomaly_records, audit_log |
| Day 2（下午） | 建立認證與通知資料表：employee_devices, line_binding_codes, refresh_tokens, line_auth_tokens, notification_log             |
| Day 3（上午） | 撰寫對應 TypeORM Entity（含關聯、索引）                                                                                    |
| Day 3（下午） | 建立 Seed 檔案並執行、驗證所有 Migration 與 Seed 成功、補繪 ERD 簡圖                                                       |

---

## 2. 資料表清單與分類

| 分類       | 資料表名稱              | 說明                                   |
| ---------- | ----------------------- | -------------------------------------- |
| 核心業務   | `departments`           | 部門管理                               |
| 核心業務   | `employees`             | 員工資料（含角色、班別、LINE 綁定）    |
| 核心業務   | `shifts`                | 班別設定（fixed / flexible）           |
| 核心業務   | `attendance`            | 出勤打卡紀錄                           |
| 假別與餘額 | `leave_types`           | 假別設定（特休、事假等）               |
| 假別與餘額 | `leave_balances`        | 員工假期餘額（按年度）                 |
| 假別與餘額 | `leave_seniority_rules` | 年資特休規則（依勞基法設定）           |
| 假別與餘額 | `leave_requests`        | 請假單                                 |
| 申請單     | `overtime_requests`     | 加班申請單                             |
| 申請單     | `makeup_requests`       | 補卡申請單                             |
| 行事曆     | `holidays`              | 國定假日 / 公司假日 / 補班日           |
| 系統       | `company_settings`      | 公司設定（GPS 圍欄、Wi-Fi、LINE 設定） |
| 系統       | `anomaly_records`       | 出勤異常紀錄                           |
| 系統       | `audit_log`             | 操作稽核紀錄                           |
| 認證       | `employee_devices`      | 員工裝置綁定                           |
| 認證       | `line_binding_codes`    | LINE 綁定驗證碼（一次性）              |
| 認證       | `refresh_tokens`        | 系統 JWT Refresh Token                 |
| 認證       | `line_auth_tokens`      | LINE OAuth Token                       |
| 通知       | `notification_log`      | 通知發送紀錄                           |

---

## 3. Migration 建立流程

### 3.1 目錄結構

```
attendance-api/
└── src/
    └── database/
        ├── migrations/
        │   ├── 1700000001000-CreateDepartments.ts
        │   ├── 1700000002000-CreateShifts.ts
        │   ├── 1700000003000-CreateEmployees.ts
        │   ├── 1700000004000-CreateAttendance.ts
        │   ├── 1700000005000-CreateLeaveTypes.ts
        │   ├── 1700000006000-CreateLeaveSeniorityRules.ts
        │   ├── 1700000007000-CreateLeaveBalances.ts
        │   ├── 1700000008000-CreateLeaveRequests.ts
        │   ├── 1700000009000-CreateOvertimeRequests.ts
        │   ├── 1700000010000-CreateMakeupRequests.ts
        │   ├── 1700000011000-CreateHolidays.ts
        │   ├── 1700000012000-CreateCompanySettings.ts
        │   ├── 1700000013000-CreateAnomalyRecords.ts
        │   ├── 1700000014000-CreateAuditLog.ts
        │   ├── 1700000015000-CreateEmployeeDevices.ts
        │   ├── 1700000016000-CreateLineBindingCodes.ts
        │   ├── 1700000017000-CreateRefreshTokens.ts
        │   ├── 1700000018000-CreateLineAuthTokens.ts
        │   └── 1700000019000-CreateNotificationLog.ts
        └── seeds/
            ├── 01-company-settings.seed.ts
            ├── 02-shifts.seed.ts
            ├── 03-leave-types.seed.ts
            ├── 04-leave-seniority-rules.seed.ts
            ├── 05-holidays.seed.ts
            └── 06-admin-user.seed.ts
```

### 3.2 TypeORM 資料來源設定（`data-source.ts`）

```typescript
// src/database/data-source.ts
import { DataSource } from "typeorm";
import * as dotenv from "dotenv";

dotenv.config();

export const AppDataSource = new DataSource({
  type: "postgres",
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || "5432"),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl:
    process.env.NODE_ENV === "production"
      ? { rejectUnauthorized: false }
      : false,
  entities: ["src/**/*.entity.ts"],
  migrations: ["src/database/migrations/*.ts"],
  synchronize: false, // 永遠不要在 production 開啟
  logging: process.env.NODE_ENV === "development",
});
```

### 3.3 執行 Migration 指令

```bash
# 執行所有 Migration
npm run migration:run

# 復原最後一次 Migration
npm run migration:revert

# 查看 Migration 狀態
npm run migration:show

# 執行 Seed（若使用自訂 Seed 腳本）
npm run seed:run
```

在 `package.json` 中加入對應 script：

```json
{
  "scripts": {
    "migration:run": "typeorm-ts-node-commonjs -d src/database/data-source.ts migration:run",
    "migration:revert": "typeorm-ts-node-commonjs -d src/database/data-source.ts migration:revert",
    "migration:show": "typeorm-ts-node-commonjs -d src/database/data-source.ts migration:show",
    "migration:generate": "typeorm-ts-node-commonjs -d src/database/data-source.ts migration:generate",
    "seed:run": "ts-node src/database/seeds/index.ts"
  }
}
```

---

## 4. 資料表定義（SQL DDL）

> **通用設計原則：**
>
> - 所有資料表皆包含 `created_at`、`updated_at` 時戳欄位
> - 員工刪除採「軟刪除」，以 `status = 'inactive'` 標記，保留歷史資料完整性
> - UUID 主鍵（`gen_random_uuid()`），避免 ID 枚舉攻擊
> - LINE Token 與 Refresh Token 採雜湊儲存，不存明文

### 4.1 departments（部門）

```sql
CREATE TABLE departments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(100)  NOT NULL,
  manager_id  UUID,                           -- FK → employees.id（循環參考，建立後再加 FK）
  is_active   BOOLEAN       NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_departments_manager ON departments(manager_id);
```

### 4.2 shifts（班別）

```sql
CREATE TABLE shifts (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         VARCHAR(100)  NOT NULL,
  shift_type   VARCHAR(10)   NOT NULL CHECK (shift_type IN ('fixed', 'flexible')),
  -- fixed 班專用欄位
  start_time   TIME,                 -- e.g. '09:00:00'
  end_time     TIME,                 -- e.g. '18:00:00'
  flex_minutes INTEGER,              -- 彈性分鐘數（遲到容忍），e.g. 0
  -- flexible 班專用欄位
  min_hours    NUMERIC(4,2),         -- 最低工時，e.g. 9.5
  is_default   BOOLEAN       NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
```

### 4.3 employees（員工）

```sql
CREATE TABLE employees (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  emp_no              VARCHAR(20)   NOT NULL UNIQUE,    -- 員工編號
  name                VARCHAR(50)   NOT NULL,
  email               VARCHAR(255)  UNIQUE,
  phone               VARCHAR(20),
  department_id       UUID          REFERENCES departments(id),
  position            VARCHAR(100),
  hire_date           DATE          NOT NULL,
  shift_id            UUID          REFERENCES shifts(id),
  role                SMALLINT      NOT NULL DEFAULT 2 CHECK (role IN (1, 2, 99)),
    -- 1=管理員, 2=員工/組長, 99=老闆
  status              VARCHAR(20)   NOT NULL DEFAULT 'active'
                        CHECK (status IN ('active', 'inactive')),
  password_hash       VARCHAR(255),
  line_user_id        VARCHAR(100)  UNIQUE,
  line_display_name   VARCHAR(100),
  line_binding_at     TIMESTAMPTZ,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_employees_department ON employees(department_id);
CREATE INDEX idx_employees_shift ON employees(shift_id);
CREATE INDEX idx_employees_role ON employees(role);
CREATE INDEX idx_employees_status ON employees(status);
CREATE INDEX idx_employees_line_user ON employees(line_user_id);

-- 部門 manager_id 外鍵（employees 建立後才能加）
ALTER TABLE departments
  ADD CONSTRAINT fk_departments_manager
  FOREIGN KEY (manager_id) REFERENCES employees(id);
```

### 4.4 attendance（出勤打卡）

```sql
CREATE TABLE attendance (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID          NOT NULL REFERENCES employees(id),
  shift_id          UUID          REFERENCES shifts(id),   -- 當日實際套用班別
  date              DATE          NOT NULL,
  clock_in          TIMESTAMPTZ,
  clock_out         TIMESTAMPTZ,
  clock_in_lat      NUMERIC(10,7),
  clock_in_lng      NUMERIC(10,7),
  clock_in_method   VARCHAR(20)   CHECK (clock_in_method IN ('gps','wifi','manual','remote')),
  clock_out_lat     NUMERIC(10,7),
  clock_out_lng     NUMERIC(10,7),
  clock_out_method  VARCHAR(20)   CHECK (clock_out_method IN ('gps','wifi','manual','remote')),
  is_remote         BOOLEAN       NOT NULL DEFAULT false,
  photo_url         VARCHAR(500),
  status            VARCHAR(30)   NOT NULL DEFAULT 'normal'
                      CHECK (status IN ('normal','late','early_leave','absent','insufficient_hours')),
  remark            TEXT,
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  UNIQUE (employee_id, date)      -- 每人每天只能有一筆打卡記錄
);

CREATE INDEX idx_attendance_employee_date ON attendance(employee_id, date);
CREATE INDEX idx_attendance_date ON attendance(date);
CREATE INDEX idx_attendance_status ON attendance(status);
```

### 4.5 leave_types（假別）

```sql
CREATE TABLE leave_types (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                VARCHAR(50)  NOT NULL,
  max_days            NUMERIC(5,1),            -- NULL 表示無上限（如特休依年資）
  requires_attachment BOOLEAN      NOT NULL DEFAULT false,
  is_paid             BOOLEAN      NOT NULL DEFAULT true,
  is_active           BOOLEAN      NOT NULL DEFAULT true,
  approval_level      SMALLINT     NOT NULL DEFAULT 1
                        CHECK (approval_level IN (1, 2)),
    -- 1=只需部門主管, 2=主管+老闆
  created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
```

### 4.6 leave_seniority_rules（年資特休規則）

```sql
CREATE TABLE leave_seniority_rules (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seniority_months_from INTEGER      NOT NULL,   -- 年資起始月數（含）
  seniority_months_to   INTEGER,                 -- 年資結束月數（不含），NULL 表示無上限
  days_entitled         NUMERIC(5,1) NOT NULL,   -- 可享特休天數
  created_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_seniority_rules_range ON leave_seniority_rules(seniority_months_from, seniority_months_to);
```

### 4.7 leave_balances（假期餘額）

```sql
CREATE TABLE leave_balances (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id   UUID         NOT NULL REFERENCES employees(id),
  leave_type_id UUID         NOT NULL REFERENCES leave_types(id),
  year          SMALLINT     NOT NULL,
  total_days    NUMERIC(5,1) NOT NULL DEFAULT 0,
  used_days     NUMERIC(5,1) NOT NULL DEFAULT 0,
  remaining_days NUMERIC(5,1) GENERATED ALWAYS AS (total_days - used_days) STORED,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  UNIQUE (employee_id, leave_type_id, year)
);

CREATE INDEX idx_leave_balances_employee_year ON leave_balances(employee_id, year);
```

### 4.8 leave_requests（請假單）

```sql
CREATE TABLE leave_requests (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID         NOT NULL REFERENCES employees(id),
  leave_type_id     UUID         NOT NULL REFERENCES leave_types(id),
  start_date        DATE         NOT NULL,
  end_date          DATE         NOT NULL,
  hours             NUMERIC(5,1) NOT NULL,
  reason            TEXT,
  attachment_url    VARCHAR(500),
  overall_status    VARCHAR(20)  NOT NULL DEFAULT 'pending'
                      CHECK (overall_status IN ('pending','approved','rejected')),
  -- 兩階段簽核
  step1_approver_id UUID         REFERENCES employees(id),
  step1_status      VARCHAR(20)  CHECK (step1_status IN ('pending','approved','rejected')),
  step1_at          TIMESTAMPTZ,
  step1_note        TEXT,
  step2_approver_id UUID         REFERENCES employees(id),
  step2_status      VARCHAR(20)  CHECK (step2_status IN ('pending','approved','rejected')),
  step2_at          TIMESTAMPTZ,
  step2_note        TEXT,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_leave_requests_employee ON leave_requests(employee_id);
CREATE INDEX idx_leave_requests_status ON leave_requests(overall_status);
CREATE INDEX idx_leave_requests_step1_approver ON leave_requests(step1_approver_id);
CREATE INDEX idx_leave_requests_step2_approver ON leave_requests(step2_approver_id);
```

### 4.9 overtime_requests（加班申請單）

```sql
CREATE TABLE overtime_requests (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID         NOT NULL REFERENCES employees(id),
  date              DATE         NOT NULL,
  start_time        TIME         NOT NULL,
  end_time          TIME         NOT NULL,
  hours             NUMERIC(4,2) NOT NULL,
  reason            TEXT,
  overtime_type     VARCHAR(20)  NOT NULL
                      CHECK (overtime_type IN ('weekday','weekend','holiday')),
  overall_status    VARCHAR(20)  NOT NULL DEFAULT 'pending'
                      CHECK (overall_status IN ('pending','approved','rejected')),
  step1_approver_id UUID         REFERENCES employees(id),
  step1_status      VARCHAR(20)  CHECK (step1_status IN ('pending','approved','rejected')),
  step1_at          TIMESTAMPTZ,
  step1_note        TEXT,
  step2_approver_id UUID         REFERENCES employees(id),
  step2_status      VARCHAR(20)  CHECK (step2_status IN ('pending','approved','rejected')),
  step2_at          TIMESTAMPTZ,
  step2_note        TEXT,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_overtime_requests_employee ON overtime_requests(employee_id);
CREATE INDEX idx_overtime_requests_status ON overtime_requests(overall_status);
```

### 4.10 makeup_requests（補卡申請單）

```sql
CREATE TABLE makeup_requests (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID        NOT NULL REFERENCES employees(id),
  date              DATE        NOT NULL,
  makeup_time       TIME        NOT NULL,
  type              VARCHAR(15) NOT NULL CHECK (type IN ('clock_in','clock_out')),
  reason            TEXT,
  overall_status    VARCHAR(20) NOT NULL DEFAULT 'pending'
                      CHECK (overall_status IN ('pending','approved','rejected')),
  step1_approver_id UUID        REFERENCES employees(id),
  step1_status      VARCHAR(20) CHECK (step1_status IN ('pending','approved','rejected')),
  step1_at          TIMESTAMPTZ,
  step1_note        TEXT,
  step2_approver_id UUID        REFERENCES employees(id),
  step2_status      VARCHAR(20) CHECK (step2_status IN ('pending','approved','rejected')),
  step2_at          TIMESTAMPTZ,
  step2_note        TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_makeup_requests_employee ON makeup_requests(employee_id);
CREATE INDEX idx_makeup_requests_status ON makeup_requests(overall_status);
```

### 4.11 holidays（行事曆）

```sql
CREATE TABLE holidays (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date       DATE         NOT NULL,
  name       VARCHAR(100) NOT NULL,
  type       VARCHAR(30)  NOT NULL
               CHECK (type IN ('national_holiday','company_holiday','makeup_workday')),
  year       SMALLINT     NOT NULL,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  UNIQUE (date, type)
);

CREATE INDEX idx_holidays_year ON holidays(year);
CREATE INDEX idx_holidays_date ON holidays(date);
```

### 4.12 company_settings（公司設定）

```sql
CREATE TABLE company_settings (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name         VARCHAR(200) NOT NULL,
  address              VARCHAR(500),
  lat                  NUMERIC(10,7),          -- 公司 GPS 座標（緯度）
  lng                  NUMERIC(10,7),          -- 公司 GPS 座標（經度）
  geo_fence_radius     INTEGER DEFAULT 100,    -- 打卡圍欄半徑（公尺）
  wifi_ssid            VARCHAR(100),           -- 公司 Wi-Fi SSID
  overtime_rules_json  JSONB,                  -- 加班規則（彈性設定）
  line_channel_id      VARCHAR(100),
  line_channel_secret  VARCHAR(200),           -- 加密儲存
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 公司設定通常只有一筆，但不限制（支援未來多公司擴充）
```

### 4.13 anomaly_records（出勤異常紀錄）

```sql
CREATE TABLE anomaly_records (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id      UUID        NOT NULL REFERENCES employees(id),
  date             DATE        NOT NULL,
  anomaly_type     VARCHAR(30) NOT NULL
                     CHECK (anomaly_type IN (
                       'late','early_leave','missing_clock_in',
                       'missing_clock_out','absent','gps_anomaly','insufficient_hours'
                     )),
  severity         VARCHAR(10) NOT NULL CHECK (severity IN ('warning','critical')),
  description      TEXT,
  detected_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status           VARCHAR(20) NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending','explained','approved','dismissed')),
  resolved_by      UUID        REFERENCES employees(id),
  resolved_at      TIMESTAMPTZ,
  resolution_type  VARCHAR(20)
                     CHECK (resolution_type IN ('makeup','leave','confirmed','waived')),
  resolution_note  TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_anomaly_employee_date ON anomaly_records(employee_id, date);
CREATE INDEX idx_anomaly_status ON anomaly_records(status);
CREATE INDEX idx_anomaly_type ON anomaly_records(anomaly_type);
```

### 4.14 audit_log（稽核紀錄）

```sql
CREATE TABLE audit_log (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id      UUID        REFERENCES employees(id),
  action           VARCHAR(50) NOT NULL,        -- e.g. 'CREATE', 'UPDATE', 'DELETE'
  target_table     VARCHAR(50) NOT NULL,
  target_id        UUID,
  old_value_json   JSONB,
  new_value_json   JSONB,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
  -- audit_log 不需要 updated_at（稽核紀錄不可修改）
);

CREATE INDEX idx_audit_log_operator ON audit_log(operator_id);
CREATE INDEX idx_audit_log_target ON audit_log(target_table, target_id);
CREATE INDEX idx_audit_log_created ON audit_log(created_at);
```

### 4.15 employee_devices（員工裝置綁定）

```sql
CREATE TABLE employee_devices (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id   UUID        NOT NULL REFERENCES employees(id),
  device_token  VARCHAR(500) NOT NULL,         -- FCM Device Token
  device_name   VARCHAR(100),
  platform      VARCHAR(10) NOT NULL CHECK (platform IN ('ios','android')),
  is_active     BOOLEAN     NOT NULL DEFAULT true,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_employee_devices_employee ON employee_devices(employee_id);
CREATE INDEX idx_employee_devices_active ON employee_devices(is_active);
```

### 4.16 line_binding_codes（LINE 綁定驗證碼）

```sql
CREATE TABLE line_binding_codes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID        NOT NULL REFERENCES employees(id),
  code        VARCHAR(20) NOT NULL UNIQUE,     -- 一次性驗證碼（6 位數字）
  expires_at  TIMESTAMPTZ NOT NULL,            -- 有效期 5 分鐘
  used_at     TIMESTAMPTZ,                     -- NULL 表示尚未使用
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_binding_codes_employee ON line_binding_codes(employee_id);
CREATE INDEX idx_binding_codes_code ON line_binding_codes(code);
```

### 4.17 refresh_tokens（JWT Refresh Token）

```sql
CREATE TABLE refresh_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID        NOT NULL REFERENCES employees(id),
  token_hash  VARCHAR(255) NOT NULL UNIQUE,    -- SHA-256 雜湊，不存明文
  expires_at  TIMESTAMPTZ NOT NULL,            -- 30 天後過期
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at  TIMESTAMPTZ                      -- NULL 表示仍有效
);

CREATE INDEX idx_refresh_tokens_employee ON refresh_tokens(employee_id);
CREATE INDEX idx_refresh_tokens_hash ON refresh_tokens(token_hash);
```

### 4.18 line_auth_tokens（LINE OAuth Token）

```sql
CREATE TABLE line_auth_tokens (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id      UUID        NOT NULL REFERENCES employees(id) UNIQUE,
  line_user_id     VARCHAR(100) NOT NULL UNIQUE,
  access_token     TEXT        NOT NULL,       -- 加密儲存（AES-256）
  refresh_token    TEXT,                       -- LINE Refresh Token（加密）
  token_expires_at TIMESTAMPTZ NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_line_auth_tokens_line_user ON line_auth_tokens(line_user_id);
```

### 4.19 notification_log（通知紀錄）

```sql
CREATE TABLE notification_log (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id      UUID        NOT NULL REFERENCES employees(id),
  channel          VARCHAR(10) NOT NULL CHECK (channel IN ('line','fcm')),
  message_type     VARCHAR(50) NOT NULL,       -- e.g. 'clock_reminder', 'anomaly_alert'
  content_summary  VARCHAR(500),
  sent_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  delivery_status  VARCHAR(10) NOT NULL DEFAULT 'sent'
                     CHECK (delivery_status IN ('sent','delivered','failed')),
  retry_count      SMALLINT    NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notification_log_employee ON notification_log(employee_id);
CREATE INDEX idx_notification_log_sent ON notification_log(sent_at);
CREATE INDEX idx_notification_log_status ON notification_log(delivery_status);
```

---

## 5. TypeORM Entity 設定

> 以下為代表性 Entity 範例，其餘 Entity 依相同模式撰寫。

### 5.1 Employee Entity（含關聯）

```typescript
// src/employees/entities/employee.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from "typeorm";
import { Department } from "../../departments/entities/department.entity";
import { Shift } from "../../shifts/entities/shift.entity";

@Entity("employees")
export class Employee {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "emp_no", length: 20, unique: true })
  empNo: string;

  @Column({ length: 50 })
  name: string;

  @Column({ length: 255, unique: true, nullable: true })
  email: string | null;

  @Column({ length: 20, nullable: true })
  phone: string | null;

  @Column({ name: "department_id", nullable: true })
  departmentId: string | null;

  @ManyToOne(() => Department, { nullable: true })
  @JoinColumn({ name: "department_id" })
  department: Department | null;

  @Column({ length: 100, nullable: true })
  position: string | null;

  @Column({ name: "hire_date", type: "date" })
  hireDate: string;

  @Column({ name: "shift_id", nullable: true })
  shiftId: string | null;

  @ManyToOne(() => Shift, { nullable: true })
  @JoinColumn({ name: "shift_id" })
  shift: Shift | null;

  @Column({ type: "smallint", default: 2 })
  role: number;

  @Column({ length: 20, default: "active" })
  status: string;

  @Column({ name: "password_hash", length: 255, nullable: true, select: false })
  passwordHash: string | null;

  @Column({ name: "line_user_id", length: 100, unique: true, nullable: true })
  @Index()
  lineUserId: string | null;

  @Column({ name: "line_display_name", length: 100, nullable: true })
  lineDisplayName: string | null;

  @Column({ name: "line_binding_at", type: "timestamptz", nullable: true })
  lineBindingAt: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
```

### 5.2 Attendance Entity

```typescript
// src/attendance/entities/attendance.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
  Index,
} from "typeorm";
import { Employee } from "../../employees/entities/employee.entity";
import { Shift } from "../../shifts/entities/shift.entity";

@Entity("attendance")
@Unique(["employeeId", "date"])
export class Attendance {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "employee_id" })
  @Index()
  employeeId: string;

  @ManyToOne(() => Employee)
  @JoinColumn({ name: "employee_id" })
  employee: Employee;

  @Column({ name: "shift_id", nullable: true })
  shiftId: string | null;

  @ManyToOne(() => Shift, { nullable: true })
  @JoinColumn({ name: "shift_id" })
  shift: Shift | null;

  @Column({ type: "date" })
  @Index()
  date: string;

  @Column({ name: "clock_in", type: "timestamptz", nullable: true })
  clockIn: Date | null;

  @Column({ name: "clock_out", type: "timestamptz", nullable: true })
  clockOut: Date | null;

  @Column({
    name: "clock_in_lat",
    type: "numeric",
    precision: 10,
    scale: 7,
    nullable: true,
  })
  clockInLat: number | null;

  @Column({
    name: "clock_in_lng",
    type: "numeric",
    precision: 10,
    scale: 7,
    nullable: true,
  })
  clockInLng: number | null;

  @Column({ name: "clock_in_method", length: 20, nullable: true })
  clockInMethod: string | null;

  @Column({
    name: "clock_out_lat",
    type: "numeric",
    precision: 10,
    scale: 7,
    nullable: true,
  })
  clockOutLat: number | null;

  @Column({
    name: "clock_out_lng",
    type: "numeric",
    precision: 10,
    scale: 7,
    nullable: true,
  })
  clockOutLng: number | null;

  @Column({ name: "clock_out_method", length: 20, nullable: true })
  clockOutMethod: string | null;

  @Column({ name: "is_remote", default: false })
  isRemote: boolean;

  @Column({ name: "photo_url", length: 500, nullable: true })
  photoUrl: string | null;

  @Column({ length: 30, default: "normal" })
  status: string;

  @Column({ type: "text", nullable: true })
  remark: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
```

---

## 6. Seed 初始資料

### 6.1 Seed 執行順序

```typescript
// src/database/seeds/index.ts
import { AppDataSource } from "../data-source";
import { seedCompanySettings } from "./01-company-settings.seed";
import { seedShifts } from "./02-shifts.seed";
import { seedLeaveTypes } from "./03-leave-types.seed";
import { seedLeaveSeniorityRules } from "./04-leave-seniority-rules.seed";
import { seedHolidays } from "./05-holidays.seed";
import { seedAdminUser } from "./06-admin-user.seed";

async function runSeeds(): Promise<void> {
  await AppDataSource.initialize();
  console.log("Database connected, running seeds...");

  await seedCompanySettings(AppDataSource);
  await seedShifts(AppDataSource);
  await seedLeaveTypes(AppDataSource);
  await seedLeaveSeniorityRules(AppDataSource);
  await seedHolidays(AppDataSource);
  await seedAdminUser(AppDataSource);

  console.log("All seeds completed.");
  await AppDataSource.destroy();
}

runSeeds().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
```

### 6.2 公司設定 Seed

```typescript
// src/database/seeds/01-company-settings.seed.ts
import { DataSource } from "typeorm";

export async function seedCompanySettings(
  dataSource: DataSource,
): Promise<void> {
  await dataSource.query(`
    INSERT INTO company_settings (company_name, geo_fence_radius)
    VALUES ('我的公司', 100)
    ON CONFLICT DO NOTHING;
  `);
  console.log("Company settings seeded.");
}
```

### 6.3 班別 Seed

```typescript
// src/database/seeds/02-shifts.seed.ts
import { DataSource } from "typeorm";

export async function seedShifts(dataSource: DataSource): Promise<void> {
  await dataSource.query(`
    INSERT INTO shifts (name, shift_type, start_time, end_time, flex_minutes, is_default)
    VALUES
      ('固定班（09:00-18:00）', 'fixed', '09:00:00', '18:00:00', 0, true)
    ON CONFLICT DO NOTHING;

    INSERT INTO shifts (name, shift_type, min_hours)
    VALUES
      ('彈性班（9.5h）', 'flexible', 9.5)
    ON CONFLICT DO NOTHING;
  `);
  console.log("Shifts seeded.");
}
```

### 6.4 假別 Seed

```typescript
// src/database/seeds/03-leave-types.seed.ts
import { DataSource } from "typeorm";

export async function seedLeaveTypes(dataSource: DataSource): Promise<void> {
  await dataSource.query(`
    INSERT INTO leave_types (name, max_days, requires_attachment, is_paid, approval_level)
    VALUES
      ('特休',    NULL,  false, true,  1),
      ('事假',    14,    false, false, 1),
      ('病假',    30,    false, true,  1),
      ('婚假',    8,     false, true,  2),
      ('喪假',    8,     false, true,  2),
      ('公假',    NULL,  false, true,  2)
    ON CONFLICT DO NOTHING;
  `);
  console.log("Leave types seeded.");
}
```

### 6.5 年資特休規則 Seed（依勞基法）

```typescript
// src/database/seeds/04-leave-seniority-rules.seed.ts
import { DataSource } from "typeorm";

export async function seedLeaveSeniorityRules(
  dataSource: DataSource,
): Promise<void> {
  // 勞基法第 38 條規定
  await dataSource.query(`
    INSERT INTO leave_seniority_rules
      (seniority_months_from, seniority_months_to, days_entitled)
    VALUES
      (6,   12,   3),     -- 滿 6 個月未滿 1 年：3 天
      (12,  24,   7),     -- 滿 1 年未滿 2 年：7 天
      (24,  36,   10),    -- 滿 2 年未滿 3 年：10 天
      (36,  60,   14),    -- 滿 3 年未滿 5 年：14 天
      (60,  120,  15),    -- 滿 5 年未滿 10 年：15 天
      (120, NULL, 30)     -- 滿 10 年以上：30 天（上限）
    ON CONFLICT DO NOTHING;
  `);
  console.log("Leave seniority rules seeded.");
}
```

### 6.6 當年度國定假日 Seed

```typescript
// src/database/seeds/05-holidays.seed.ts
import { DataSource } from "typeorm";

export async function seedHolidays(dataSource: DataSource): Promise<void> {
  const year = new Date().getFullYear();

  // 2026 年台灣國定假日（依行政院人事行政總處公告）
  const holidays = [
    { date: `${year}-01-01`, name: "中華民國開國紀念日" },
    { date: `${year}-01-27`, name: "春節" },
    { date: `${year}-01-28`, name: "春節" },
    { date: `${year}-01-29`, name: "春節" },
    { date: `${year}-01-30`, name: "春節" },
    { date: `${year}-02-28`, name: "和平紀念日" },
    { date: `${year}-04-03`, name: "兒童節" },
    { date: `${year}-04-04`, name: "清明節" },
    { date: `${year}-05-01`, name: "勞動節" },
    { date: `${year}-06-19`, name: "端午節" },
    { date: `${year}-09-26`, name: "中秋節" },
    { date: `${year}-10-10`, name: "國慶日" },
  ];

  for (const h of holidays) {
    await dataSource.query(
      `
      INSERT INTO holidays (date, name, type, year)
      VALUES ($1, $2, 'national_holiday', $3)
      ON CONFLICT (date, type) DO NOTHING;
    `,
      [h.date, h.name, year],
    );
  }
  console.log(`Holidays seeded for ${year}.`);
}
```

### 6.7 預設管理員帳號 Seed

```typescript
// src/database/seeds/06-admin-user.seed.ts
import { DataSource } from "typeorm";
import * as bcrypt from "bcrypt";

export async function seedAdminUser(dataSource: DataSource): Promise<void> {
  const passwordHash = await bcrypt.hash("Admin@1234", 12);

  await dataSource.query(
    `
    INSERT INTO employees
      (emp_no, name, email, hire_date, role, status, password_hash)
    VALUES
      ('ADMIN001', '系統管理員', 'admin@company.com', NOW(), 1, 'active', $1)
    ON CONFLICT (emp_no) DO NOTHING;
  `,
    [passwordHash],
  );

  console.log("Admin user seeded (emp_no: ADMIN001, password: Admin@1234).");
  console.log("IMPORTANT: Change the admin password after first login!");
}
```

---

## 7. 資料庫 ERD 簡圖

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           核心業務關聯                                    │
│                                                                          │
│  company_settings      shifts (班別)                                     │
│                           │                                              │
│  departments ──────────── employees ─────────────────────────────────── │
│       │                      │                                           │
│       │ (manager_id)    ┌────┼────────────────────┐                     │
│       │                 │    │                     │                     │
│                    attendance           leave_balances                   │
│                    (打卡紀錄)           (假期餘額)                        │
│                                              │                           │
│                                         leave_types ── leave_seniority_rules
│                                                                          │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                         申請單系列                                │   │
│  │   leave_requests  /  overtime_requests  /  makeup_requests       │   │
│  │   (step1_approver_id, step2_approver_id → employees)             │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                                                                          │
│  holidays  ·  anomaly_records  ·  audit_log                             │
│                                                                          │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                         認證相關                                  │   │
│  │   employee_devices  /  line_binding_codes  /  refresh_tokens     │   │
│  │   line_auth_tokens                                                │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                                                                          │
│  notification_log                                                        │
└─────────────────────────────────────────────────────────────────────────┘

主要 FK 關係：
  employees.department_id  → departments.id
  employees.shift_id       → shifts.id
  departments.manager_id   → employees.id
  attendance.employee_id   → employees.id
  attendance.shift_id      → shifts.id
  leave_balances.employee_id  → employees.id
  leave_balances.leave_type_id → leave_types.id
  leave_requests.employee_id  → employees.id
  anomaly_records.employee_id → employees.id
  （其餘 FK 依此類推）
```

---

## 8. Phase 0.1 完成檢核

### 8.1 Migration 檢核清單

| #   | 檢核項目                                     | 驗證方式                                  | 通過 |
| --- | -------------------------------------------- | ----------------------------------------- | ---- |
| 1   | 19 張資料表全部建立成功                      | `npm run migration:show` 顯示全部 Applied | ☐    |
| 2   | 所有主鍵為 UUID                              | Supabase Dashboard 確認欄位型別           | ☐    |
| 3   | 所有 FK 關聯正確                             | `\d+ employees` 顯示 FK 清單              | ☐    |
| 4   | 唯一約束正確（attendance: employee_id+date） | 嘗試插入重複資料，應報錯                  | ☐    |
| 5   | CHECK constraint 正確（role, status 等）     | 插入非法值，應報錯                        | ☐    |
| 6   | 索引已建立                                   | Supabase Dashboard 或 `\di` 確認          | ☐    |
| 7   | `leave_balances.remaining_days` 計算欄位正確 | 插入資料後查詢，驗算結果                  | ☐    |

### 8.2 Seed 檢核清單

| #   | 檢核項目                         | 驗證方式                                                                    | 通過 |
| --- | -------------------------------- | --------------------------------------------------------------------------- | ---- |
| 1   | 公司設定 1 筆存在                | `SELECT * FROM company_settings;`                                           | ☐    |
| 2   | 班別 2 筆存在（固定班 + 彈性班） | `SELECT * FROM shifts;`                                                     | ☐    |
| 3   | 假別 6 筆存在                    | `SELECT * FROM leave_types;`                                                | ☐    |
| 4   | 年資特休規則 6 筆存在            | `SELECT * FROM leave_seniority_rules;`                                      | ☐    |
| 5   | 當年度國定假日存在               | `SELECT COUNT(*) FROM holidays WHERE year = EXTRACT(YEAR FROM NOW())::int;` | ☐    |
| 6   | 管理員帳號存在（role=1）         | `SELECT emp_no, role FROM employees WHERE role = 1;`                        | ☐    |
| 7   | Seed 可重複執行（冪等）          | 執行兩次 `npm run seed:run`，不報錯、不重複新增                             | ☐    |

### 8.3 Phase 0.1 交付物清單

| 交付物               | 說明                                              |
| -------------------- | ------------------------------------------------- |
| 19 個 Migration 檔   | 全部可正常執行與回滾                              |
| 19 個 TypeORM Entity | 含關聯、索引、欄位對應                            |
| 6 個 Seed 檔案       | 含管理員帳號、班別、假別、年資規則、國定假日      |
| `data-source.ts`     | TypeORM 獨立資料來源設定（供 Migration CLI 使用） |
| ERD 簡圖             | 主要資料表關聯示意                                |

---

> **Phase 0.1 完成後，即可進入 Phase 1：後台基本資料管理。**
> Phase 1 的後端 API 開發將以本階段建立的 TypeORM Entity 為基礎，直接開始撰寫 Service / Controller 層。
