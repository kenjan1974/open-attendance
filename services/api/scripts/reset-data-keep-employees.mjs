/**
 * 資料重置腳本（2026-04 規則改版後使用）
 *
 * 用途：
 *   系統邏輯改完後，清空舊規則產生的打卡／申請／異常／通知資料；
 *   員工、部門、班別、假別、年資規則、行事曆、公司設定、假期餘額設定都保留。
 *
 * 使用方式：
 *   DATABASE_URL='postgres://...' node scripts/reset-data-keep-employees.mjs --confirm
 *
 * 若不帶 --confirm 只會列出將被清空的資料筆數（dry-run）。
 */

import pg from 'pg';
const { Pool } = pg;

const TABLES_TO_TRUNCATE = [
  'attendance',
  'leave_requests',
  'overtime_requests',
  'makeup_requests',
  'anomaly_records',
  'notification_log',
  'line_binding_codes',
  'refresh_tokens',
];

const isConfirmed = process.argv.includes('--confirm');

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('✗ 請設定 DATABASE_URL 環境變數');
    process.exit(1);
  }

  const pool = new Pool({ connectionString, ssl: { rejectUnauthorized: false } });
  const client = await pool.connect();

  try {
    console.log(isConfirmed ? '=== 執行清空 ===' : '=== Dry-run（預覽筆數） ===');

    // 預覽筆數
    for (const t of TABLES_TO_TRUNCATE) {
      const { rows } = await client.query(`SELECT COUNT(*)::int AS n FROM ${t}`);
      console.log(`  ${t.padEnd(22)} ${rows[0].n} 筆`);
    }
    const balance = await client.query(
      `SELECT COUNT(*)::int AS n, SUM(used_days)::float AS used FROM leave_balances`,
    );
    console.log(
      `  leave_balances         ${balance.rows[0].n} 筆（已用 ${balance.rows[0].used ?? 0} 天 → 將歸零）`,
    );

    if (!isConfirmed) {
      console.log('\n✗ 未帶 --confirm，僅預覽，未實際清空。');
      console.log('  若確認要清空，請執行：node scripts/reset-data-keep-employees.mjs --confirm');
      return;
    }

    await client.query('BEGIN');

    // TRUNCATE 所有要清空的表（RESTART IDENTITY 把 sequence 歸零；CASCADE 處理外鍵）
    const tables = TABLES_TO_TRUNCATE.join(', ');
    await client.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
    console.log(`\n✓ 已清空：${TABLES_TO_TRUNCATE.join(', ')}`);

    // 重置假期餘額的已用天數（保留 total_days 設定）
    await client.query(`UPDATE leave_balances SET used_days = 0`);
    console.log('✓ leave_balances used_days 已歸零');

    await client.query('COMMIT');
    console.log('\n=== 完成 ===');
    console.log(
      '保留：employees、departments、shifts、leave_types、leave_seniority_rules、holidays、company_settings、leave_balances（額度）',
    );
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('\n✗ 失敗，已 ROLLBACK：', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
