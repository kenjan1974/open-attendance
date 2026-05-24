/**
 * 歷史資料 Seed 腳本
 *
 * 產生 2026-01-01 ~ 2026-03-20 的出勤、請假、加班、補卡、異常等資料
 * 依據 docs/specs/attendance-rules.md 與 docs/specs/請假與補刷卡辦法_草案.md
 *
 * 用法：cd api && node scripts/seed-history-data.mjs
 */

import pg from 'pg';
const { Pool } = pg;

// ====== 資料庫連線 ======
const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgresql://postgres.rawsrcrvoeapnmkrovse:eP6*8Ipxpgn0t%26z%5Eiveb@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres',
  ssl: { rejectUnauthorized: false },
});

// ====== 常數 ======
const SEED_START = '2026-01-01';
const SEED_END = '2026-03-20';
const SHIFT_ID = 'c308c07c-70f6-4284-b69b-2e1f336af943'; // 標準全天班

// 部門 IDs
const DEPT = {
  DEV1: 'c886ec34-2ddd-4f5c-8f12-72bc055bc208', // 開發一室
  DEV2: '8da8e5f2-5387-4a70-96a4-adc693da56ca', // 開發二室
  HR: 'd8a626cf-b2a5-4d28-b8c6-6509b826d276', // 人事室
  ACC: 'eb63326c-8030-4a55-b876-58b53eadda14', // 會計室
};

// 假別 IDs (leave_types)
const LT = {
  ANNUAL: '5462399d-a8b4-4e29-aa24-a93d1a1b7e8d', // 特休
  PERSONAL: 'ffaafca8-ff81-4b37-80ff-b2d0552fd8fd', // 事假
  SICK: '1aaf8452-761c-425f-a14b-8c55ebc2e3e8', // 病假
  MENSTRUAL: '5ce00a56-f3af-48ee-b8ea-db7d5d6365d3', // 生理假
  FAMILY: 'a7a48039-1fff-4b29-a7e0-8ae77e70da66', // 家庭照顧假
  MARRIAGE: 'cbec7a0d-da2a-473d-8bb5-72601ac7c21e', // 婚假
  OFFICIAL: '1643afa8-48e0-462d-9384-875831655f7c', // 公假
};

// 2026 假日 (national_holiday / company_holiday)
const HOLIDAYS_2026 = new Set([
  '2026-01-01', // 中華民國開國紀念日
  '2026-01-27',
  '2026-01-28',
  '2026-01-29',
  '2026-01-30', // 春節
  '2026-02-28', // 和平紀念日
]);
// 補班日 (雖然是週六但要上班)
const MAKEUP_WORKDAYS = new Set(['2026-02-07']);

// ====== 工具函數 ======
function fmt(d) {
  return d.toISOString().slice(0, 10);
}
function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function isWeekend(d) {
  const day = d.getDay();
  return day === 0 || day === 6;
}

function isWorkday(dateStr) {
  if (MAKEUP_WORKDAYS.has(dateStr)) return true;
  const d = new Date(dateStr + 'T00:00:00+08:00');
  if (isWeekend(d)) return false;
  if (HOLIDAYS_2026.has(dateStr)) return false;
  return true;
}

function isHoliday(dateStr) {
  return HOLIDAYS_2026.has(dateStr);
}

function isSatOrSun(dateStr) {
  const d = new Date(dateStr + 'T00:00:00+08:00');
  return isWeekend(d);
}

/** 生成 dateRange 陣列 */
function dateRange(start, end) {
  const result = [];
  const d = new Date(start + 'T00:00:00+08:00');
  const e = new Date(end + 'T00:00:00+08:00');
  while (d <= e) {
    result.push(fmt(d));
    d.setDate(d.getDate() + 1);
  }
  return result;
}

/** 建立 timestamp 字串 (Asia/Taipei) */
function ts(dateStr, hour, min = 0, sec = 0) {
  return `${dateStr}T${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}+08:00`;
}

/** 隨機整數 [min, max] */
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** 隨機選擇 */
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * 根據 clock-in 算出勤狀態
 * 回傳 { status, lateMinutes, expectedClockOut, overtimeStart }
 */
function calcClockIn(dateStr, hour, min) {
  const clockInMins = hour * 60 + min; // 分鐘數
  let status = 'normal';
  let lateMinutes = 0;
  let expectedClockOutH, expectedClockOutM;

  // 下午半天班: 12:00 ~ (任何 >= 12:00)
  if (hour >= 12) {
    expectedClockOutH = 17;
    expectedClockOutM = 30;
    if (clockInMins > 13 * 60 + 30) {
      status = 'late';
      lateMinutes = clockInMins - (13 * 60 + 30);
    }
    return { status, lateMinutes, expectedClockOutH, expectedClockOutM, isAfternoon: true };
  }

  // 全天班
  if (clockInMins < 9 * 60 + 30) {
    // 提早上班 → 下班 = clock_in + 9.5h
    const totalMin = clockInMins + 570; // 9.5h = 570min
    expectedClockOutH = Math.floor(totalMin / 60);
    expectedClockOutM = totalMin % 60;
  } else {
    expectedClockOutH = 19;
    expectedClockOutM = 0;
    // 檢查遲到 (> 09:35 算遲到)
    if (clockInMins > 9 * 60 + 35) {
      status = 'late';
      lateMinutes = clockInMins - (9 * 60 + 30);
    }
  }
  return { status, lateMinutes, expectedClockOutH, expectedClockOutM, isAfternoon: false };
}

/**
 * 計算加班和早退
 */
function calcClockOut(dateStr, outH, outM, expectedH, expectedM, isAfternoon) {
  const outMins = outH * 60 + outM;
  const expectedMins = expectedH * 60 + expectedM;
  let earlyLeaveMinutes = 0;
  let overtimeHours = 0;
  let mealAllowance = 0;

  if (outMins < expectedMins) {
    earlyLeaveMinutes = expectedMins - outMins;
  }

  // 加班: 下班時間 > 預計下班 + 30min
  const overtimeStartMins = expectedMins + 30;
  if (outMins > overtimeStartMins) {
    overtimeHours = Math.floor((outMins - overtimeStartMins) / 60);
    if (overtimeHours >= 2) mealAllowance = 200;
  }

  return { earlyLeaveMinutes, overtimeHours, mealAllowance };
}

// ====== 新增員工 ======
async function createNewEmployees(client) {
  const newEmps = [
    { empNo: 'HR001', name: '張小美', deptId: DEPT.HR, hireDate: '2023-06-01', role: 2 },
    { empNo: 'HR002', name: '劉小芳', deptId: DEPT.HR, hireDate: '2025-03-15', role: 2 },
    { empNo: 'ACC001', name: '吳小敏', deptId: DEPT.ACC, hireDate: '2022-09-01', role: 2 },
    { empNo: 'ACC002', name: '黃小玲', deptId: DEPT.ACC, hireDate: '2024-07-01', role: 2 },
    { empNo: 'DEV201', name: '趙小傑', deptId: DEPT.DEV2, hireDate: '2024-02-15', role: 2 },
    { empNo: 'DEV202', name: '周小龍', deptId: DEPT.DEV2, hireDate: '2023-11-01', role: 2 },
  ];

  const ids = {};
  for (const emp of newEmps) {
    // 檢查是否已存在
    const existing = await client.query('SELECT id FROM employees WHERE emp_no = $1', [emp.empNo]);
    if (existing.rows.length > 0) {
      ids[emp.empNo] = existing.rows[0].id;
      console.log(`  員工 ${emp.empNo} 已存在: ${ids[emp.empNo]}`);
    } else {
      const id = uuid();
      await client.query(
        `
        INSERT INTO employees (id, emp_no, name, department_id, hire_date, role, status, shift_id, password_hash)
        VALUES ($1, $2, $3, $4, $5, $6, 'active', $7, '$2b$10$dummyhashforseeding000000000000000000000000000')
      `,
        [id, emp.empNo, emp.name, emp.deptId, emp.hireDate, emp.role, SHIFT_ID],
      );
      ids[emp.empNo] = id;
      console.log(`  建立員工 ${emp.empNo} (${emp.name}): ${id}`);
    }
  }
  return ids;
}

// ====== 取得既有員工 ID ======
async function getExistingEmployees(client) {
  const result = await client.query(
    "SELECT id, emp_no FROM employees WHERE emp_no IN ('BOSS001','MGR001','EMP001','EMP002','ADMIN001')",
  );
  const map = {};
  for (const row of result.rows) map[row.emp_no] = row.id;
  return map;
}

// ====== 建立 leave_balances ======
async function seedLeaveBalances(client, empMap) {
  console.log('\n建立 2026 年假期餘額...');
  const allEmps = Object.entries(empMap);

  // 特休天數依年資
  const annualDays = {
    BOSS001: 20,
    MGR001: 15,
    EMP001: 10,
    EMP002: 14,
    ADMIN001: 0,
    HR001: 14,
    HR002: 3,
    ACC001: 15,
    ACC002: 7,
    DEV201: 7,
    DEV202: 10,
  };

  for (const [empNo, empId] of allEmps) {
    const balances = [
      { ltId: LT.ANNUAL, total: annualDays[empNo] || 7 },
      { ltId: LT.PERSONAL, total: 14 },
      { ltId: LT.SICK, total: 30 },
    ];
    for (const b of balances) {
      await client.query(
        `
        INSERT INTO leave_balances (id, employee_id, leave_type_id, year, total_days, used_days)
        VALUES ($1, $2, $3, 2026, $4, 0)
        ON CONFLICT (employee_id, leave_type_id, year) DO NOTHING
      `,
        [uuid(), empId, b.ltId, b.total],
      );
    }
  }
}

// ====== 主要 Seed 函數 ======
async function seedAttendanceData(client, empMap) {
  console.log('\n產生出勤資料...');
  const allDates = dateRange(SEED_START, SEED_END);
  const workdays = allDates.filter(isWorkday);
  console.log(`  工作日數: ${workdays.length}`);

  // 清除既有 seed 資料
  const empIds = Object.values(empMap);
  const empIdsStr = empIds.map((id) => `'${id}'`).join(',');

  console.log('  清除舊的 seed 出勤資料...');
  await client.query(
    `DELETE FROM anomaly_records WHERE employee_id IN (${empIdsStr}) AND date >= '2026-01-01' AND date <= '2026-03-20'`,
  );
  await client.query(
    `DELETE FROM attendance WHERE employee_id IN (${empIdsStr}) AND date >= '2026-01-01' AND date <= '2026-03-20'`,
  );

  // 每位員工的出勤排程
  const schedules = buildSchedules(empMap, workdays);

  let attendanceCount = 0;
  let anomalyCount = 0;

  for (const [empNo, schedule] of Object.entries(schedules)) {
    const empId = empMap[empNo];

    for (const day of schedule) {
      if (day.type === 'absent' || day.type === 'leave_full') continue; // 全天請假/缺勤不打卡

      const {
        date,
        clockInH,
        clockInM,
        clockOutH,
        clockOutM,
        isAfternoon,
        isOvernight,
        isRemote,
        status: forceStatus,
      } = day;

      const clockInfo = calcClockIn(date, clockInH, clockInM);
      const clockOutInfo = calcClockOut(
        date,
        clockOutH,
        clockOutM,
        clockInfo.expectedClockOutH,
        clockInfo.expectedClockOutM,
        clockInfo.isAfternoon,
      );

      let status = forceStatus || clockInfo.status;
      if (clockOutInfo.earlyLeaveMinutes > 0 && status === 'normal') {
        status = 'early_leave';
      }
      if (clockOutInfo.earlyLeaveMinutes > 0 && clockInfo.status === 'late') {
        status = 'late'; // 遲到優先
      }

      // clock_out timestamp
      let clockOutDate = date;
      if (isOvernight) {
        // 隔日下班
        const d = new Date(date + 'T00:00:00+08:00');
        d.setDate(d.getDate() + 1);
        clockOutDate = fmt(d);
      }

      const clockInTs = ts(date, clockInH, clockInM, randInt(0, 59));
      const clockOutTs = ts(clockOutDate, clockOutH, clockOutM, randInt(0, 59));
      const expectedClockOutTs = ts(date, clockInfo.expectedClockOutH, clockInfo.expectedClockOutM);

      const attendanceId = uuid();
      await client.query(
        `
        INSERT INTO attendance (
          id, employee_id, shift_id, date, clock_in, clock_out,
          clock_in_method, clock_out_method, is_remote, status, remark,
          expected_clock_out, late_minutes, early_leave_minutes,
          overtime_hours, meal_allowance, is_overnight
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
      `,
        [
          attendanceId,
          empId,
          SHIFT_ID,
          date,
          clockInTs,
          clockOutTs,
          isRemote ? 'remote' : 'wifi',
          isRemote ? 'remote' : 'wifi',
          isRemote || false,
          status,
          day.remark || null,
          expectedClockOutTs,
          clockInfo.lateMinutes,
          clockOutInfo.earlyLeaveMinutes,
          clockOutInfo.overtimeHours,
          clockOutInfo.mealAllowance,
          isOvernight || false,
        ],
      );
      attendanceCount++;

      // 建立異常紀錄
      if (clockInfo.lateMinutes > 0) {
        const units = Math.ceil(clockInfo.lateMinutes / 30);
        await client.query(
          `
          INSERT INTO anomaly_records (id, employee_id, date, anomaly_type, severity, description, status)
          VALUES ($1,$2,$3,'late',$4,$5,'pending')
        `,
          [
            uuid(),
            empId,
            date,
            units >= 4 ? 'critical' : 'warning',
            `遲到 ${clockInfo.lateMinutes} 分鐘（${units} 基數）`,
          ],
        );
        anomalyCount++;
      }
      if (clockOutInfo.earlyLeaveMinutes > 0) {
        const units = Math.ceil(clockOutInfo.earlyLeaveMinutes / 30);
        await client.query(
          `
          INSERT INTO anomaly_records (id, employee_id, date, anomaly_type, severity, description, status)
          VALUES ($1,$2,$3,'early_leave',$4,$5,'pending')
        `,
          [
            uuid(),
            empId,
            date,
            units >= 4 ? 'critical' : 'warning',
            `早退 ${clockOutInfo.earlyLeaveMinutes} 分鐘（${units} 基數）`,
          ],
        );
        anomalyCount++;
      }
    }
  }

  console.log(`  出勤紀錄: ${attendanceCount} 筆`);
  console.log(`  異常紀錄: ${anomalyCount} 筆`);
}

// ====== 建立出勤排程 ======
function buildSchedules(empMap, workdays) {
  const schedules = {};

  for (const empNo of Object.keys(empMap)) {
    schedules[empNo] = [];
  }

  // --- BOSS001 李老闆：大多準時，偶爾早到，偶爾加班 ---
  for (const date of workdays) {
    const r = Math.random();
    if (r < 0.05) {
      // 5% 不上班（出差等）
      schedules['BOSS001'].push({ date, type: 'absent' });
    } else if (r < 0.15) {
      // 10% 早到
      schedules['BOSS001'].push({
        date,
        type: 'work',
        clockInH: randInt(8, 8),
        clockInM: randInt(0, 59),
        clockOutH: 19,
        clockOutM: randInt(0, 30),
      });
    } else if (r < 0.25) {
      // 10% 加班到 21~22 點
      const outH = randInt(21, 22);
      schedules['BOSS001'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(25, 35),
        clockOutH: outH,
        clockOutM: randInt(0, 59),
      });
    } else {
      // 正常
      schedules['BOSS001'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(20, 34),
        clockOutH: 19,
        clockOutM: randInt(0, 20),
      });
    }
  }

  // --- MGR001 林經理：大多準時，偶爾加班，2月請事假3天 ---
  const mgrLeaveDates = new Set(['2026-02-09', '2026-02-10', '2026-02-11']);
  for (const date of workdays) {
    if (mgrLeaveDates.has(date)) {
      schedules['MGR001'].push({ date, type: 'leave_full' });
      continue;
    }
    const r = Math.random();
    if (r < 0.15) {
      // 加班
      schedules['MGR001'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(25, 35),
        clockOutH: randInt(20, 22),
        clockOutM: randInt(0, 59),
      });
    } else if (r < 0.2) {
      // 偶爾遲到
      schedules['MGR001'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(40, 55),
        clockOutH: 19,
        clockOutM: randInt(5, 30),
      });
    } else {
      schedules['MGR001'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(20, 35),
        clockOutH: 19,
        clockOutM: randInt(0, 15),
      });
    }
  }

  // --- EMP001 王小明：有些遲到，偶爾早退，1次隔夜加班，2天特休 ---
  const emp1LeaveDates = new Set(['2026-01-22', '2026-01-23']);
  const emp1OvernightDate = '2026-02-25'; // 隔夜加班
  for (const date of workdays) {
    if (emp1LeaveDates.has(date)) {
      schedules['EMP001'].push({ date, type: 'leave_full' });
      continue;
    }
    if (date === emp1OvernightDate) {
      // 隔夜加班: 09:30 上班 → 隔日 01:30 下班
      schedules['EMP001'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: 30,
        clockOutH: 1,
        clockOutM: 30,
        isOvernight: true,
        remark: '專案趕工加班至隔日凌晨',
      });
      continue;
    }
    const r = Math.random();
    if (r < 0.1) {
      // 10% 遲到
      schedules['EMP001'].push({
        date,
        type: 'work',
        clockInH: randInt(9, 10),
        clockInM: randInt(36, 59),
        clockOutH: 19,
        clockOutM: randInt(5, 30),
      });
    } else if (r < 0.14) {
      // 4% 早退
      schedules['EMP001'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(25, 35),
        clockOutH: 18,
        clockOutM: randInt(0, 30),
      });
    } else if (r < 0.22) {
      // 8% 加班
      schedules['EMP001'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(25, 35),
        clockOutH: randInt(20, 22),
        clockOutM: randInt(0, 59),
      });
    } else {
      // 正常
      schedules['EMP001'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(20, 35),
        clockOutH: 19,
        clockOutM: randInt(0, 15),
      });
    }
  }

  // --- EMP002 陳小華：偶爾早到，偶爾遲到，有加班，請過2天病假 ---
  const emp2SickDates = new Set(['2026-02-16', '2026-02-17']);
  for (const date of workdays) {
    if (emp2SickDates.has(date)) {
      schedules['EMP002'].push({ date, type: 'leave_full' });
      continue;
    }
    const r = Math.random();
    if (r < 0.12) {
      // 早到
      schedules['EMP002'].push({
        date,
        type: 'work',
        clockInH: randInt(8, 8),
        clockInM: randInt(0, 59),
        clockOutH: 19,
        clockOutM: randInt(0, 30),
      });
    } else if (r < 0.18) {
      // 遲到
      schedules['EMP002'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(40, 59),
        clockOutH: 19,
        clockOutM: randInt(5, 20),
      });
    } else if (r < 0.3) {
      // 加班
      schedules['EMP002'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(25, 35),
        clockOutH: randInt(21, 23),
        clockOutM: randInt(0, 59),
      });
    } else {
      schedules['EMP002'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(25, 35),
        clockOutH: 19,
        clockOutM: randInt(0, 15),
      });
    }
  }

  // --- ADMIN001 系統管理員：hire_date 2026-03-02，只有3月資料 ---
  for (const date of workdays) {
    if (date < '2026-03-02') continue;
    schedules['ADMIN001'].push({
      date,
      type: 'work',
      clockInH: 9,
      clockInM: randInt(25, 35),
      clockOutH: 19,
      clockOutM: randInt(0, 15),
    });
  }

  // --- HR001 張小美：非常準時，偶爾加班，3天特休，1次下午半天班 ---
  const hr1LeaveDates = new Set(['2026-03-02', '2026-03-03', '2026-03-04']);
  const hr1AfternoonDate = '2026-02-20'; // 下午半天班
  for (const date of workdays) {
    if (hr1LeaveDates.has(date)) {
      schedules['HR001'].push({ date, type: 'leave_full' });
      continue;
    }
    if (date === hr1AfternoonDate) {
      // 下午半天班 (上午請假)
      schedules['HR001'].push({
        date,
        type: 'work',
        clockInH: 12,
        clockInM: 30,
        clockOutH: 17,
        clockOutM: 35,
        isAfternoon: true,
        remark: '上午請特休半天',
      });
      continue;
    }
    const r = Math.random();
    if (r < 0.1) {
      // 加班
      schedules['HR001'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(25, 33),
        clockOutH: randInt(20, 21),
        clockOutM: randInt(0, 59),
      });
    } else {
      schedules['HR001'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(25, 34),
        clockOutH: 19,
        clockOutM: randInt(0, 10),
      });
    }
  }

  // --- HR002 劉小芳：偶爾遲到（新人），少量加班 ---
  for (const date of workdays) {
    const r = Math.random();
    if (r < 0.08) {
      // 遲到
      schedules['HR002'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(38, 50),
        clockOutH: 19,
        clockOutM: randInt(0, 20),
      });
    } else if (r < 0.12) {
      // 加班
      schedules['HR002'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(25, 35),
        clockOutH: randInt(20, 21),
        clockOutM: randInt(0, 59),
      });
    } else {
      schedules['HR002'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(26, 35),
        clockOutH: 19,
        clockOutM: randInt(0, 15),
      });
    }
  }

  // --- ACC001 吳小敏：準時，月底加班 ---
  for (const date of workdays) {
    const day = parseInt(date.slice(8));
    const r = Math.random();
    if (day >= 25 || day <= 5) {
      // 月初月底加班
      if (r < 0.6) {
        schedules['ACC001'].push({
          date,
          type: 'work',
          clockInH: 9,
          clockInM: randInt(25, 34),
          clockOutH: randInt(21, 22),
          clockOutM: randInt(0, 59),
          remark: '月結帳加班',
        });
        continue;
      }
    }
    if (r < 0.03) {
      // 偶爾事假
      schedules['ACC001'].push({ date, type: 'leave_full' });
    } else {
      schedules['ACC001'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(25, 34),
        clockOutH: 19,
        clockOutM: randInt(0, 10),
      });
    }
  }

  // --- ACC002 黃小玲：正常上班，1天事假 ---
  const acc2LeaveDates = new Set(['2026-01-16']);
  for (const date of workdays) {
    if (acc2LeaveDates.has(date)) {
      schedules['ACC002'].push({ date, type: 'leave_full' });
      continue;
    }
    const r = Math.random();
    if (r < 0.05) {
      schedules['ACC002'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(36, 45),
        clockOutH: 19,
        clockOutM: randInt(5, 20),
      });
    } else {
      schedules['ACC002'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(25, 35),
        clockOutH: 19,
        clockOutM: randInt(0, 15),
      });
    }
  }

  // --- DEV201 趙小傑：經常遲到（10+次），加班多，2次補卡 ---
  for (const date of workdays) {
    const r = Math.random();
    if (r < 0.2) {
      // 20% 遲到！
      const lateMins = randInt(36, 90); // 9:36 ~ 11:00
      const h = Math.floor((9 * 60 + lateMins) / 60);
      const m = (9 * 60 + lateMins) % 60;
      schedules['DEV201'].push({
        date,
        type: 'work',
        clockInH: h,
        clockInM: m,
        clockOutH: 19,
        clockOutM: randInt(5, 30),
      });
    } else if (r < 0.3) {
      // 加班
      schedules['DEV201'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(25, 35),
        clockOutH: randInt(21, 23),
        clockOutM: randInt(0, 59),
      });
    } else if (r < 0.35) {
      // 早退
      schedules['DEV201'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(25, 35),
        clockOutH: 18,
        clockOutM: randInt(0, 30),
      });
    } else {
      schedules['DEV201'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(25, 35),
        clockOutH: 19,
        clockOutM: randInt(0, 15),
      });
    }
  }

  // --- DEV202 周小龍：3月婚假3天，偶爾加班，1次隔夜加班 ---
  const dev202LeaveDates = new Set(['2026-03-16', '2026-03-17', '2026-03-18']);
  const dev202OvernightDate = '2026-01-15';
  for (const date of workdays) {
    if (dev202LeaveDates.has(date)) {
      schedules['DEV202'].push({ date, type: 'leave_full' });
      continue;
    }
    if (date === dev202OvernightDate) {
      schedules['DEV202'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: 28,
        clockOutH: 2,
        clockOutM: 15,
        isOvernight: true,
        remark: '系統上線加班至隔日凌晨',
      });
      continue;
    }
    const r = Math.random();
    if (r < 0.15) {
      // 加班
      schedules['DEV202'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(25, 35),
        clockOutH: randInt(20, 22),
        clockOutM: randInt(0, 59),
      });
    } else if (r < 0.2) {
      // 遲到
      schedules['DEV202'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(40, 55),
        clockOutH: 19,
        clockOutM: randInt(5, 20),
      });
    } else {
      schedules['DEV202'].push({
        date,
        type: 'work',
        clockInH: 9,
        clockInM: randInt(25, 35),
        clockOutH: 19,
        clockOutM: randInt(0, 15),
      });
    }
  }

  return schedules;
}

// ====== 建立假日加班紀錄 ======
async function seedHolidayOvertime(client, empMap) {
  console.log('\n產生假日加班紀錄...');
  let count = 0;

  // EMP002 週六加班 2 次
  const saturdayOTs = [
    {
      date: '2026-01-10',
      empNo: 'EMP002',
      inH: 9,
      inM: 30,
      outH: 18,
      outM: 0,
      remark: '週六趕專案',
    },
    {
      date: '2026-02-14',
      empNo: 'EMP002',
      inH: 10,
      inM: 0,
      outH: 17,
      outM: 0,
      remark: '週六測試部署',
    },
  ];

  // DEV201 週六加班 (非補班日)
  const dev201SatOT = {
    date: '2026-03-07',
    empNo: 'DEV201',
    inH: 10,
    inM: 0,
    outH: 18,
    outM: 0,
    remark: '週六趕進度',
  };

  // MGR001 一次假日出勤
  const mgrHolidayOT = {
    date: '2026-01-17',
    empNo: 'MGR001',
    inH: 10,
    inM: 0,
    outH: 16,
    outM: 0,
    remark: '週六客戶會議',
  };

  for (const ot of [...saturdayOTs, dev201SatOT, mgrHolidayOT]) {
    const empId = empMap[ot.empNo];
    const attendanceId = uuid();

    // 假日加班計算
    const rawMinutes = ot.outH * 60 + ot.outM - (ot.inH * 60 + ot.inM);
    const rawHours = Math.floor(rawMinutes / 60);
    const breakDeductions = Math.floor(rawHours / 4);
    const actualOT = rawHours - breakDeductions * 0.5;
    const mealAllowance = rawHours >= 11 ? 200 : 0;

    await client.query(
      `
      INSERT INTO attendance (
        id, employee_id, shift_id, date, clock_in, clock_out,
        clock_in_method, clock_out_method, is_remote, status, remark,
        expected_clock_out, late_minutes, early_leave_minutes,
        overtime_hours, meal_allowance, is_overnight
      ) VALUES ($1,$2,$3,$4,$5,$6,'wifi','wifi',false,'normal',$7,null,0,0,$8,$9,false)
    `,
      [
        attendanceId,
        empId,
        SHIFT_ID,
        ot.date,
        ts(ot.date, ot.inH, ot.inM),
        ts(ot.date, ot.outH, ot.outM),
        ot.remark,
        actualOT,
        mealAllowance,
      ],
    );
    count++;
  }

  console.log(`  假日出勤: ${count} 筆`);
}

// ====== 建立請假紀錄 ======
async function seedLeaveRequests(client, empMap) {
  console.log('\n產生請假紀錄...');

  // 取得 MGR001 和 BOSS001 的 ID 作為簽核者
  const mgrId = empMap['MGR001'];
  const bossId = empMap['BOSS001'];
  let count = 0;

  const leaveRequests = [
    // MGR001 事假 3 天 (2/9~2/11)
    {
      empNo: 'MGR001',
      ltId: LT.PERSONAL,
      startDate: '2026-02-09',
      endDate: '2026-02-11',
      hours: 24,
      unit: 'day',
      reason: '家中有事需處理',
      approverId: bossId,
      status: 'approved',
    },
    // EMP001 特休 2 天 (1/22~1/23)
    {
      empNo: 'EMP001',
      ltId: LT.ANNUAL,
      startDate: '2026-01-22',
      endDate: '2026-01-23',
      hours: 16,
      unit: 'day',
      reason: '出遊',
      approverId: mgrId,
      status: 'approved',
    },
    // EMP002 病假 2 天 (2/16~2/17)
    {
      empNo: 'EMP002',
      ltId: LT.SICK,
      startDate: '2026-02-16',
      endDate: '2026-02-17',
      hours: 16,
      unit: 'day',
      reason: '感冒不適',
      approverId: mgrId,
      status: 'approved',
    },
    // HR001 特休 3 天 (3/2~3/4)
    {
      empNo: 'HR001',
      ltId: LT.ANNUAL,
      startDate: '2026-03-02',
      endDate: '2026-03-04',
      hours: 24,
      unit: 'day',
      reason: '出國旅遊',
      approverId: bossId,
      status: 'approved',
    },
    // HR001 上午特休半天 (2/20)
    {
      empNo: 'HR001',
      ltId: LT.ANNUAL,
      startDate: '2026-02-20',
      endDate: '2026-02-20',
      hours: 4,
      unit: 'half_day',
      reason: '個人事務',
      startTime: '09:30:00',
      endTime: '12:00:00',
      approverId: bossId,
      status: 'approved',
    },
    // ACC002 事假 1 天 (1/16)
    {
      empNo: 'ACC002',
      ltId: LT.PERSONAL,
      startDate: '2026-01-16',
      endDate: '2026-01-16',
      hours: 8,
      unit: 'day',
      reason: '搬家',
      approverId: bossId,
      status: 'approved',
    },
    // DEV202 婚假 3 天 (3/16~3/18)
    {
      empNo: 'DEV202',
      ltId: LT.MARRIAGE,
      startDate: '2026-03-16',
      endDate: '2026-03-18',
      hours: 24,
      unit: 'day',
      reason: '結婚',
      approverId: mgrId,
      status: 'approved',
    },
    // EMP001 事假半天 (3/10 下午)
    {
      empNo: 'EMP001',
      ltId: LT.PERSONAL,
      startDate: '2026-03-10',
      endDate: '2026-03-10',
      hours: 4,
      unit: 'half_day',
      reason: '看牙醫',
      startTime: '14:00:00',
      endTime: '18:00:00',
      approverId: mgrId,
      status: 'approved',
    },
    // HR002 生理假 1 天 (2/12)
    {
      empNo: 'HR002',
      ltId: LT.MENSTRUAL,
      startDate: '2026-02-12',
      endDate: '2026-02-12',
      hours: 8,
      unit: 'half_day',
      reason: '',
      approverId: bossId,
      status: 'approved',
    },
    // EMP002 家庭照顧假 2 小時 (3/05)
    {
      empNo: 'EMP002',
      ltId: LT.FAMILY,
      startDate: '2026-03-05',
      endDate: '2026-03-05',
      hours: 2,
      unit: 'hour',
      reason: '帶小孩看醫生',
      startTime: '14:00:00',
      endTime: '16:00:00',
      approverId: mgrId,
      status: 'approved',
    },
    // DEV201 事假 (1/19) - 被駁回
    {
      empNo: 'DEV201',
      ltId: LT.PERSONAL,
      startDate: '2026-01-19',
      endDate: '2026-01-19',
      hours: 8,
      unit: 'day',
      reason: '個人事務',
      approverId: mgrId,
      status: 'rejected',
    },
    // EMP001 公假 1 天 (2/24)
    {
      empNo: 'EMP001',
      ltId: LT.OFFICIAL,
      startDate: '2026-02-24',
      endDate: '2026-02-24',
      hours: 8,
      unit: 'day',
      reason: '外訓課程',
      approverId: mgrId,
      status: 'approved',
    },
    // MGR001 病假 1 天 (3/12)
    {
      empNo: 'MGR001',
      ltId: LT.SICK,
      startDate: '2026-03-12',
      endDate: '2026-03-12',
      hours: 8,
      unit: 'day',
      reason: '身體不適',
      approverId: bossId,
      status: 'approved',
    },
  ];

  for (const lr of leaveRequests) {
    const empId = empMap[lr.empNo];
    const id = uuid();
    const isApproved = lr.status === 'approved';
    const approvedAt = isApproved ? ts(lr.startDate, 8, 0) : null;

    await client.query(
      `
      INSERT INTO leave_requests (
        id, employee_id, leave_type_id, start_date, end_date, hours,
        start_time, end_time, unit, reason,
        overall_status, step1_approver_id, step1_status, step1_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
    `,
      [
        id,
        empId,
        lr.ltId,
        lr.startDate,
        lr.endDate,
        lr.hours,
        lr.startTime || null,
        lr.endTime || null,
        lr.unit,
        lr.reason || null,
        lr.status,
        lr.approverId,
        lr.status === 'rejected' ? 'rejected' : 'approved',
        approvedAt,
      ],
    );

    // 更新 leave_balances used_days
    if (isApproved) {
      const usedDays = lr.hours / 8;
      await client.query(
        `
        UPDATE leave_balances SET used_days = used_days + $1
        WHERE employee_id = $2 AND leave_type_id = $3 AND year = 2026
      `,
        [usedDays, empId, lr.ltId],
      );
    }
    count++;
  }

  console.log(`  請假紀錄: ${count} 筆`);
}

// ====== 補卡紀錄 ======
async function seedMakeupRequests(client, empMap) {
  console.log('\n產生補卡紀錄...');
  const mgrId = empMap['MGR001'];
  const bossId = empMap['BOSS001'];
  let count = 0;

  const makeups = [
    // EMP001 忘記打上班卡 (1/14)
    {
      empNo: 'EMP001',
      date: '2026-01-14',
      makeupTime: '09:28:00',
      type: 'clock_in',
      reason: '忘記刷卡',
      approverId: mgrId,
      status: 'approved',
    },
    // EMP002 忘記打下班卡 (2/05)
    {
      empNo: 'EMP002',
      date: '2026-02-05',
      makeupTime: '19:05:00',
      type: 'clock_out',
      reason: '趕著接小孩忘記刷卡',
      approverId: mgrId,
      status: 'approved',
    },
    // DEV201 忘記打上班卡 (1/12)
    {
      empNo: 'DEV201',
      date: '2026-01-12',
      makeupTime: '09:32:00',
      type: 'clock_in',
      reason: '手機沒電忘記刷卡',
      approverId: mgrId,
      status: 'approved',
    },
    // DEV201 忘記打下班卡 (2/23)
    {
      empNo: 'DEV201',
      date: '2026-02-23',
      makeupTime: '19:15:00',
      type: 'clock_out',
      reason: '會議結束直接走忘記刷',
      approverId: mgrId,
      status: 'approved',
    },
    // HR002 忘記打上班卡 (3/09) - pending
    {
      empNo: 'HR002',
      date: '2026-03-09',
      makeupTime: '09:30:00',
      type: 'clock_in',
      reason: '忘記刷卡',
      approverId: bossId,
      status: 'pending',
    },
    // ACC001 忘記打下班卡 (1/30 - 但這天是春節假日不上班，改成1/26)
    {
      empNo: 'ACC001',
      date: '2026-01-26',
      makeupTime: '22:10:00',
      type: 'clock_out',
      reason: '月底加班太晚忘記刷卡',
      approverId: bossId,
      status: 'approved',
    },
  ];

  for (const mk of makeups) {
    const empId = empMap[mk.empNo];
    const id = uuid();
    const isApproved = mk.status === 'approved';

    await client.query(
      `
      INSERT INTO makeup_requests (
        id, employee_id, date, makeup_time, type, reason,
        overall_status, step1_approver_id, step1_status, step1_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    `,
      [
        id,
        empId,
        mk.date,
        mk.makeupTime,
        mk.type,
        mk.reason,
        mk.status,
        mk.approverId,
        isApproved ? 'approved' : 'pending',
        isApproved ? ts(mk.date, 10, 0) : null,
      ],
    );
    count++;
  }

  console.log(`  補卡紀錄: ${count} 筆`);
}

// ====== 加班申請 ======
async function seedOvertimeRequests(client, empMap) {
  console.log('\n產生加班申請...');
  const mgrId = empMap['MGR001'];
  const bossId = empMap['BOSS001'];
  let count = 0;

  const overtimeReqs = [
    // EMP001 隔夜加班
    {
      empNo: 'EMP001',
      date: '2026-02-25',
      startTime: '19:30:00',
      endTime: '01:30:00',
      hours: 6,
      overtimeType: 'weekday',
      reason: '專案趕工',
      approverId: mgrId,
      status: 'approved',
    },
    // EMP002 週六假日加班
    {
      empNo: 'EMP002',
      date: '2026-01-10',
      startTime: '09:30:00',
      endTime: '18:00:00',
      hours: 7,
      overtimeType: 'holiday',
      reason: '專案趕工',
      approverId: mgrId,
      status: 'approved',
    },
    // EMP002 第二次週六加班
    {
      empNo: 'EMP002',
      date: '2026-02-14',
      startTime: '10:00:00',
      endTime: '17:00:00',
      hours: 5.5,
      overtimeType: 'holiday',
      reason: '測試部署',
      approverId: mgrId,
      status: 'approved',
    },
    // DEV202 隔夜加班
    {
      empNo: 'DEV202',
      date: '2026-01-15',
      startTime: '19:30:00',
      endTime: '02:15:00',
      hours: 6,
      overtimeType: 'weekday',
      reason: '系統上線',
      approverId: mgrId,
      status: 'approved',
    },
    // DEV201 平日加班
    {
      empNo: 'DEV201',
      date: '2026-02-07',
      startTime: '19:30:00',
      endTime: '21:30:00',
      hours: 2,
      overtimeType: 'weekday',
      reason: '補班日加班處理',
      approverId: mgrId,
      status: 'approved',
    },
    // MGR001 假日加班
    {
      empNo: 'MGR001',
      date: '2026-01-17',
      startTime: '10:00:00',
      endTime: '16:00:00',
      hours: 5,
      overtimeType: 'holiday',
      reason: '客戶會議',
      approverId: bossId,
      status: 'approved',
    },
    // ACC001 平日加班 x 3 (月底)
    {
      empNo: 'ACC001',
      date: '2026-01-26',
      startTime: '19:30:00',
      endTime: '22:00:00',
      hours: 2,
      overtimeType: 'weekday',
      reason: '月結帳',
      approverId: bossId,
      status: 'approved',
    },
    {
      empNo: 'ACC001',
      date: '2026-02-26',
      startTime: '19:30:00',
      endTime: '21:30:00',
      hours: 2,
      overtimeType: 'weekday',
      reason: '二月結帳',
      approverId: bossId,
      status: 'approved',
    },
    // HR001 平日加班
    {
      empNo: 'HR001',
      date: '2026-01-09',
      startTime: '19:30:00',
      endTime: '21:00:00',
      hours: 1,
      overtimeType: 'weekday',
      reason: '年度報表整理',
      approverId: bossId,
      status: 'approved',
    },
    // DEV201 加班申請 - 待審核
    {
      empNo: 'DEV201',
      date: '2026-03-19',
      startTime: '19:30:00',
      endTime: '22:00:00',
      hours: 2,
      overtimeType: 'weekday',
      reason: 'Sprint 趕工',
      approverId: mgrId,
      status: 'pending',
    },
  ];

  for (const ot of overtimeReqs) {
    const empId = empMap[ot.empNo];
    const id = uuid();
    const isApproved = ot.status === 'approved';

    await client.query(
      `
      INSERT INTO overtime_requests (
        id, employee_id, date, start_time, end_time, hours,
        overtime_type, reason, overall_status,
        step1_approver_id, step1_status, step1_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
    `,
      [
        id,
        empId,
        ot.date,
        ot.startTime,
        ot.endTime,
        ot.hours,
        ot.overtimeType,
        ot.reason,
        ot.status,
        ot.approverId,
        isApproved ? 'approved' : 'pending',
        isApproved ? ts(ot.date, 8, 0) : null,
      ],
    );
    count++;
  }

  console.log(`  加班申請: ${count} 筆`);
}

// ====== 主程式 ======
async function main() {
  console.log('=== 歷史資料 Seed 開始 ===');
  console.log(`期間: ${SEED_START} ~ ${SEED_END}\n`);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 取得既有員工
    const existingEmps = await getExistingEmployees(client);
    console.log('既有員工:', Object.keys(existingEmps).join(', '));

    // 建立新員工
    console.log('\n建立新員工...');
    const newEmpIds = await createNewEmployees(client);

    // 合併所有員工 ID
    const empMap = { ...existingEmps, ...newEmpIds };
    console.log(`\n全部員工: ${Object.keys(empMap).length} 人`);

    // 建立 leave_balances
    await seedLeaveBalances(client, empMap);

    // 產生出勤資料
    await seedAttendanceData(client, empMap);

    // 假日加班
    await seedHolidayOvertime(client, empMap);

    // 請假
    await seedLeaveRequests(client, empMap);

    // 補卡
    await seedMakeupRequests(client, empMap);

    // 加班申請
    await seedOvertimeRequests(client, empMap);

    await client.query('COMMIT');
    console.log('\n=== Seed 完成 ===');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed 失敗，已 ROLLBACK:', err);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
