/**
 * 種子資料：EMP001/EMP002 2026年3月差勤紀錄
 *
 * 執行方式：
 *   DATABASE_URL='postgres://...' node scripts/seed-march-2026.mjs
 *
 * 涵蓋情境：
 *   EMP001（王小明）
 *     - 正常出勤（含幾天 08:31~09:35 抵達）
 *     - 遲到 2 天（09:40、09:55 打卡）
 *     - 特休 全天（3/6，上下班皆無打卡紀錄）  ← emp001 特殊情境
 *     - 公假 下午半天（3/11，下午 13:05 離開）
 *     - 生理假 全天（3/19，無打卡紀錄，需先建假期額度）
 *     - 加班 2h（3/20，20:30 下班）
 *     - 補刷下班卡（3/25，補刷核准後 attendance 填入 18:05）
 *
 *   EMP002（陳小華）
 *     - 正常出勤
 *     - 遲到 2 天
 *     - 缺勤 1 天（3/9，無打卡、無補刷、無請假）  ← emp002 特殊情境 A
 *     - 補刷下班卡（3/17，補刷核准後 attendance 填入 18:10）  ← emp002 特殊情境 B
 *     - 特休 全天（3/13，無打卡紀錄）
 *     - 加班 2h（3/20，20:30 下班）
 */

import pg from 'pg';
import { randomUUID } from 'crypto';

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

// ─── 已知 ID ──────────────────────────────────────────────
const EMP001 = 'bf9a6322-34bc-44b7-9b70-06e4e62641ab';
const EMP002 = 'ad1eea8e-cb9a-4e9a-a6b1-fe20026a1d8d';
const MGR001 = '17cf0295-e36e-4cc5-bd18-3e21c3b5f798'; // 林經理

const LT_ANNUAL = '5462399d-a8b4-4e29-aa24-a93d1a1b7e8d'; // 特休
const LT_MENSTRUAL = '5ce00a56-f3af-48ee-b8ea-db7d5d6365d3'; // 生理假
const LT_OFFICIAL = '1643afa8-48e0-462d-9384-875831655f7c'; // 公假

// ─── 時間工具 ─────────────────────────────────────────────
/** 台灣時間 → UTC ISO 字串 */
const tw = (dateStr, timeStr) => `${dateStr}T${timeStr}+08:00`;
/** 核准時間：請假日前 2 天 09:00 */
const approvedAt = (dateStr) => {
  const d = new Date(dateStr + 'T09:00:00+08:00');
  d.setDate(d.getDate() - 2);
  return d.toISOString();
};

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // ── 1. 建立 08:30-18:00 固定班 ────────────────────────
    const shiftId = randomUUID();
    await client.query(
      `INSERT INTO shifts (id, name, shift_type, start_time, end_time, flex_minutes, is_default, created_at, updated_at)
       VALUES ($1,'標準全天班（08:30-18:00）','fixed','08:30:00','18:00:00',66,false,NOW(),NOW())
       ON CONFLICT DO NOTHING`,
      [shiftId],
    );

    // 取得真實 shiftId（可能已存在）
    const {
      rows: [shift],
    } = await client.query(
      `SELECT id FROM shifts WHERE name = '標準全天班（08:30-18:00）' LIMIT 1`,
    );
    const SHIFT_0830 = shift.id;

    // ── 2. 更新員工：月薪 + 班別 ──────────────────────────
    await client.query(`UPDATE employees SET monthly_salary=55000, shift_id=$2 WHERE id=$1`, [
      EMP001,
      SHIFT_0830,
    ]);
    await client.query(`UPDATE employees SET monthly_salary=42000, shift_id=$2 WHERE id=$1`, [
      EMP002,
      SHIFT_0830,
    ]);

    // ── 3. 假期額度 ───────────────────────────────────────
    // EMP001 特休 7天（已用 1 天）
    await client.query(
      `INSERT INTO leave_balances (id, employee_id, leave_type_id, year, total_days, used_days, created_at, updated_at)
       VALUES ($1,$2,$3,2026,7,1,NOW(),NOW())
       ON CONFLICT (employee_id, leave_type_id, year) DO UPDATE SET total_days=7, used_days=1, updated_at=NOW()`,
      [randomUUID(), EMP001, LT_ANNUAL],
    );
    // EMP001 生理假 1天（已用 1 天）
    await client.query(
      `INSERT INTO leave_balances (id, employee_id, leave_type_id, year, total_days, used_days, created_at, updated_at)
       VALUES ($1,$2,$3,2026,1,1,NOW(),NOW())
       ON CONFLICT (employee_id, leave_type_id, year) DO UPDATE SET total_days=1, used_days=1, updated_at=NOW()`,
      [randomUUID(), EMP001, LT_MENSTRUAL],
    );
    // EMP002 特休 5天（已用 1 天）
    await client.query(
      `INSERT INTO leave_balances (id, employee_id, leave_type_id, year, total_days, used_days, created_at, updated_at)
       VALUES ($1,$2,$3,2026,5,1,NOW(),NOW())
       ON CONFLICT (employee_id, leave_type_id, year) DO UPDATE SET total_days=5, used_days=1, updated_at=NOW()`,
      [randomUUID(), EMP002, LT_ANNUAL],
    );

    // ── 4. 請假申請（已核准）─────────────────────────────

    // EMP001 特休 3/6 全天
    const lr_emp001_annual = randomUUID();
    await client.query(
      `INSERT INTO leave_requests
         (id, employee_id, leave_type_id, start_date, end_date, unit, hours,
          reason, overall_status, step1_approver_id, step1_status, step1_at, created_at, updated_at)
       VALUES ($1,$2,$3,'2026-03-06','2026-03-06','day',8,
          '特休休假','approved',$4,'approved',$5,$5,$5)`,
      [lr_emp001_annual, EMP001, LT_ANNUAL, MGR001, approvedAt('2026-03-06')],
    );

    // EMP001 公假 3/11 下午半天
    const lr_emp001_official = randomUUID();
    await client.query(
      `INSERT INTO leave_requests
         (id, employee_id, leave_type_id, start_date, end_date, unit, hours,
          start_time, end_time, reason, overall_status,
          step1_approver_id, step1_status, step1_at, created_at, updated_at)
       VALUES ($1,$2,$3,'2026-03-11','2026-03-11','half_day',4,
          '13:00:00','18:00:00',
          '業務公務外出','approved',$4,'approved',$5,$5,$5)`,
      [lr_emp001_official, EMP001, LT_OFFICIAL, MGR001, approvedAt('2026-03-11')],
    );

    // EMP001 生理假 3/19 全天
    const lr_emp001_menstrual = randomUUID();
    await client.query(
      `INSERT INTO leave_requests
         (id, employee_id, leave_type_id, start_date, end_date, unit, hours,
          reason, overall_status, step1_approver_id, step1_status, step1_at, created_at, updated_at)
       VALUES ($1,$2,$3,'2026-03-19','2026-03-19','day',8,
          '生理不適','approved',$4,'approved',$5,$5,$5)`,
      [lr_emp001_menstrual, EMP001, LT_MENSTRUAL, MGR001, approvedAt('2026-03-19')],
    );

    // EMP002 特休 3/13 全天
    const lr_emp002_annual = randomUUID();
    await client.query(
      `INSERT INTO leave_requests
         (id, employee_id, leave_type_id, start_date, end_date, unit, hours,
          reason, overall_status, step1_approver_id, step1_status, step1_at, created_at, updated_at)
       VALUES ($1,$2,$3,'2026-03-13','2026-03-13','day',8,
          '特休休假','approved',$4,'approved',$5,$5,$5)`,
      [lr_emp002_annual, EMP002, LT_ANNUAL, MGR001, approvedAt('2026-03-13')],
    );

    // ── 5. 加班申請（已核准）─────────────────────────────

    // EMP001 加班 3/20（平日，18:30-20:30，2h）
    const ot_emp001 = randomUUID();
    await client.query(
      `INSERT INTO overtime_requests
         (id, employee_id, date, start_time, end_time, hours, reason, overtime_type,
          overall_status, step1_approver_id, step1_status, step1_at, created_at, updated_at)
       VALUES ($1,$2,'2026-03-20','18:30:00','20:30:00',2,
          '專案上線前最後收尾','weekday',
          'approved',$3,'approved',$4,$4,$4)`,
      [ot_emp001, EMP001, MGR001, approvedAt('2026-03-20')],
    );

    // EMP002 加班 3/20（平日，18:30-20:30，2h）
    const ot_emp002 = randomUUID();
    await client.query(
      `INSERT INTO overtime_requests
         (id, employee_id, date, start_time, end_time, hours, reason, overtime_type,
          overall_status, step1_approver_id, step1_status, step1_at, created_at, updated_at)
       VALUES ($1,$2,'2026-03-20','18:30:00','20:30:00',2,
          '協助 EMP001 專案收尾','weekday',
          'approved',$3,'approved',$4,$4,$4)`,
      [ot_emp002, EMP002, MGR001, approvedAt('2026-03-20')],
    );

    // ── 6. 補刷卡申請（已核准）──────────────────────────

    // EMP001 3/25 補下班卡（18:05 下班）
    const mk_emp001 = randomUUID();
    await client.query(
      `INSERT INTO makeup_requests
         (id, employee_id, date, makeup_time, type, reason,
          overall_status, step1_approver_id, step1_status, step1_at, created_at, updated_at)
       VALUES ($1,$2,'2026-03-25','18:05:00','clock_out',
          '離開時忘記打下班卡',
          'approved',$3,'approved',$4,$4,$4)`,
      [mk_emp001, EMP001, MGR001, approvedAt('2026-03-25')],
    );

    // EMP002 3/17 補下班卡（18:10 下班）
    const mk_emp002 = randomUUID();
    await client.query(
      `INSERT INTO makeup_requests
         (id, employee_id, date, makeup_time, type, reason,
          overall_status, step1_approver_id, step1_status, step1_at, created_at, updated_at)
       VALUES ($1,$2,'2026-03-17','18:10:00','clock_out',
          '手機沒電，無法打下班卡',
          'approved',$3,'approved',$4,$4,$4)`,
      [mk_emp002, EMP002, MGR001, approvedAt('2026-03-17')],
    );

    // ── 7. 打卡紀錄 ───────────────────────────────────────
    // 說明：
    //   班別 08:30-18:00
    //   Late 閾值：cap=09:30, threshold=09:36, lateMinutes 從 09:30 起算
    //   overtime_start = ceilToNextHalfHour(18:00) + 30min = 18:00 + 30min = 18:30
    //   2h加班下班打卡：20:30 → overtimeMinutes=120, overtimeHours=2, mealAllowance=200
    //
    //   3/6 EMP001 全天特休  → 無 attendance 記錄
    //   3/19 EMP001 全天生理假 → 無 attendance 記錄
    //   3/13 EMP002 全天特休  → 無 attendance 記錄
    //   3/9  EMP002 缺勤     → attendance 記錄 status='absent'，無 clock-in/out

    const attRows = [
      // ── EMP001 ──────────────────────────────────────────
      // 3/2 正常
      [
        EMP001,
        '2026-03-02',
        tw('2026-03-02', '08:15:00'),
        tw('2026-03-02', '18:10:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/3 正常
      [
        EMP001,
        '2026-03-03',
        tw('2026-03-03', '08:05:00'),
        tw('2026-03-03', '18:25:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/4 正常（稍晚到，08:50，仍在 threshold 前）
      [
        EMP001,
        '2026-03-04',
        tw('2026-03-04', '08:50:00'),
        tw('2026-03-04', '18:05:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/5 遲到：09:40 → lateMinutes=10（09:40-09:30）
      [
        EMP001,
        '2026-03-05',
        tw('2026-03-05', '09:40:00'),
        tw('2026-03-05', '18:30:00'),
        'late',
        10,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/6 全天特休 → 略過

      // 3/9 正常
      [
        EMP001,
        '2026-03-09',
        tw('2026-03-09', '08:10:00'),
        tw('2026-03-09', '18:15:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/10 正常（稍晚到，09:10，仍在 threshold 前）
      [
        EMP001,
        '2026-03-10',
        tw('2026-03-10', '09:10:00'),
        tw('2026-03-10', '18:00:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/11 公假下午半天：正常上班，13:05 離開（下午請假，不算早退）
      [
        EMP001,
        '2026-03-11',
        tw('2026-03-11', '08:20:00'),
        tw('2026-03-11', '13:05:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/12 遲到：09:55 → lateMinutes=25（09:55-09:30）
      [
        EMP001,
        '2026-03-12',
        tw('2026-03-12', '09:55:00'),
        tw('2026-03-12', '18:45:00'),
        'late',
        25,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/13 正常
      [
        EMP001,
        '2026-03-13',
        tw('2026-03-13', '08:10:00'),
        tw('2026-03-13', '18:05:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],

      // 3/16 正常
      [
        EMP001,
        '2026-03-16',
        tw('2026-03-16', '08:00:00'),
        tw('2026-03-16', '18:20:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/17 正常（稍晚到，08:45）
      [
        EMP001,
        '2026-03-17',
        tw('2026-03-17', '08:45:00'),
        tw('2026-03-17', '18:10:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/18 正常
      [
        EMP001,
        '2026-03-18',
        tw('2026-03-18', '08:15:00'),
        tw('2026-03-18', '18:00:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/19 全天生理假 → 略過

      // 3/20 加班 2h：下班打卡 20:30，overtimeHours=2，mealAllowance=200
      [
        EMP001,
        '2026-03-20',
        tw('2026-03-20', '08:20:00'),
        tw('2026-03-20', '20:30:00'),
        'normal',
        0,
        0,
        2,
        200,
        'wifi',
        null,
      ],

      // 3/23 正常
      [
        EMP001,
        '2026-03-23',
        tw('2026-03-23', '08:20:00'),
        tw('2026-03-23', '18:10:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/24 正常
      [
        EMP001,
        '2026-03-24',
        tw('2026-03-24', '08:15:00'),
        tw('2026-03-24', '18:05:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/25 補刷下班卡：有上班打卡，下班卡由補刷核准後補入 18:05
      [
        EMP001,
        '2026-03-25',
        tw('2026-03-25', '08:10:00'),
        tw('2026-03-25', '18:05:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        'manual',
      ],
      // 3/26 正常
      [
        EMP001,
        '2026-03-26',
        tw('2026-03-26', '08:25:00'),
        tw('2026-03-26', '18:15:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/27 正常
      [
        EMP001,
        '2026-03-27',
        tw('2026-03-27', '08:20:00'),
        tw('2026-03-27', '18:10:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/30 正常
      [
        EMP001,
        '2026-03-30',
        tw('2026-03-30', '08:10:00'),
        tw('2026-03-30', '18:20:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/31 正常
      [
        EMP001,
        '2026-03-31',
        tw('2026-03-31', '08:05:00'),
        tw('2026-03-31', '18:15:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],

      // ── EMP002 ──────────────────────────────────────────
      // 3/2 正常
      [
        EMP002,
        '2026-03-02',
        tw('2026-03-02', '08:10:00'),
        tw('2026-03-02', '18:15:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/3 正常（稍晚，09:20）
      [
        EMP002,
        '2026-03-03',
        tw('2026-03-03', '09:20:00'),
        tw('2026-03-03', '18:05:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/4 遲到：09:40 → lateMinutes=10
      [
        EMP002,
        '2026-03-04',
        tw('2026-03-04', '09:40:00'),
        tw('2026-03-04', '18:30:00'),
        'late',
        10,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/5 正常
      [
        EMP002,
        '2026-03-05',
        tw('2026-03-05', '08:15:00'),
        tw('2026-03-05', '18:10:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/6 正常（稍晚，08:55）
      [
        EMP002,
        '2026-03-06',
        tw('2026-03-06', '08:55:00'),
        tw('2026-03-06', '18:05:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],

      // 3/9 缺勤：無上下班打卡，無請假，無補刷  ← EMP002 特殊情境 A
      [EMP002, '2026-03-09', null, null, 'absent', 0, 0, 0, 0, null, null],

      // 3/10 正常
      [
        EMP002,
        '2026-03-10',
        tw('2026-03-10', '08:05:00'),
        tw('2026-03-10', '18:20:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/11 正常
      [
        EMP002,
        '2026-03-11',
        tw('2026-03-11', '08:20:00'),
        tw('2026-03-11', '18:10:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/12 遲到：09:55 → lateMinutes=25
      [
        EMP002,
        '2026-03-12',
        tw('2026-03-12', '09:55:00'),
        tw('2026-03-12', '18:45:00'),
        'late',
        25,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/13 全天特休 → 略過

      // 3/16 正常
      [
        EMP002,
        '2026-03-16',
        tw('2026-03-16', '08:10:00'),
        tw('2026-03-16', '18:15:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/17 補刷下班卡：有上班打卡，無下班，補刷後填入 18:10  ← EMP002 特殊情境 B
      [
        EMP002,
        '2026-03-17',
        tw('2026-03-17', '08:15:00'),
        tw('2026-03-17', '18:10:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        'manual',
      ],
      // 3/18 正常
      [
        EMP002,
        '2026-03-18',
        tw('2026-03-18', '08:25:00'),
        tw('2026-03-18', '18:05:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/19 正常（稍晚，09:00）
      [
        EMP002,
        '2026-03-19',
        tw('2026-03-19', '09:00:00'),
        tw('2026-03-19', '18:20:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/20 加班 2h：下班打卡 20:30
      [
        EMP002,
        '2026-03-20',
        tw('2026-03-20', '08:20:00'),
        tw('2026-03-20', '20:30:00'),
        'normal',
        0,
        0,
        2,
        200,
        'wifi',
        null,
      ],
      // 3/23 正常
      [
        EMP002,
        '2026-03-23',
        tw('2026-03-23', '08:05:00'),
        tw('2026-03-23', '18:15:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/24 正常
      [
        EMP002,
        '2026-03-24',
        tw('2026-03-24', '08:20:00'),
        tw('2026-03-24', '18:00:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/25 正常
      [
        EMP002,
        '2026-03-25',
        tw('2026-03-25', '08:15:00'),
        tw('2026-03-25', '18:10:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/26 正常
      [
        EMP002,
        '2026-03-26',
        tw('2026-03-26', '08:10:00'),
        tw('2026-03-26', '18:20:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/27 正常
      [
        EMP002,
        '2026-03-27',
        tw('2026-03-27', '08:25:00'),
        tw('2026-03-27', '18:05:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/30 正常
      [
        EMP002,
        '2026-03-30',
        tw('2026-03-30', '08:10:00'),
        tw('2026-03-30', '18:20:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
      // 3/31 正常
      [
        EMP002,
        '2026-03-31',
        tw('2026-03-31', '08:20:00'),
        tw('2026-03-31', '18:10:00'),
        'normal',
        0,
        0,
        0,
        0,
        'wifi',
        null,
      ],
    ];

    // attRows: [empId, date, clockIn, clockOut, status, lateMin, earlyMin, otHours, mealAllowance, method, clockOutMethod]
    for (const [
      empId,
      date,
      clockIn,
      clockOut,
      status,
      lateMin,
      earlyMin,
      otHours,
      meal,
      ciMethod,
      coMethod,
    ] of attRows) {
      await client.query(
        `INSERT INTO attendance
           (id, employee_id, date, clock_in, clock_out, status,
            late_minutes, early_leave_minutes, overtime_hours, meal_allowance,
            clock_in_method, clock_out_method, is_remote, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,false,NOW(),NOW())
         ON CONFLICT (employee_id, date) DO UPDATE
           SET clock_in=$4, clock_out=$5, status=$6,
               late_minutes=$7, early_leave_minutes=$8,
               overtime_hours=$9, meal_allowance=$10,
               clock_in_method=$11, clock_out_method=$12, updated_at=NOW()`,
        [
          randomUUID(),
          empId,
          date,
          clockIn,
          clockOut,
          status,
          lateMin,
          earlyMin,
          otHours,
          meal,
          clockIn ? ciMethod : null,
          clockOut ? coMethod : null,
        ],
      );
    }

    await client.query('COMMIT');
    console.log('✓ 完成！資料已寫入');
    console.log('\n=== 摘要 ===');
    console.log('EMP001（王小明）月薪 55,000');
    console.log('  班別：標準全天班（08:30-18:00）');
    console.log('  特休 7天額度，生理假 1天額度');
    console.log('  3/5、3/12 遲到；3/6 特休全天（無打卡）；3/11 公假下午半天');
    console.log('  3/19 生理假全天（無打卡）；3/20 加班 2h；3/25 補刷下班卡');
    console.log('\nEMP002（陳小華）月薪 42,000');
    console.log('  班別：標準全天班（08:30-18:00）');
    console.log('  特休 5天額度');
    console.log('  3/4、3/12 遲到；3/9 缺勤（無打卡無請假）；3/13 特休全天（無打卡）');
    console.log('  3/17 補刷下班卡；3/20 加班 2h');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('✗ 失敗，已 ROLLBACK：', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
