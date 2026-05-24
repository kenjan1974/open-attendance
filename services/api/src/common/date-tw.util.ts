const TAIWAN_OFFSET_MS = 8 * 60 * 60 * 1000; // UTC+8

/**
 * 以台灣時間（UTC+8）解釋 hhmm，回傳對應的 UTC Date。
 * 例：baseDate = 2026-03-01T01:00:00Z（台灣 09:00），hhmm = '18:00'
 *    → 回傳 2026-03-01T10:00:00Z（台灣 18:00）
 *
 * 使用 setHours() 會依 server 本地時區，Render.com 為 UTC，
 * 導致 setHours(18,0) 被解釋成 18:00 UTC = 台灣凌晨 2:00（差 8 小時），
 * 此函式改用固定 UTC+8 偏移計算，不受 server 時區影響。
 */
export function timeOfDayTW(baseDate: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const localMs = baseDate.getTime() + TAIWAN_OFFSET_MS;
  const startOfLocalDay = Math.floor(localMs / 86400000) * 86400000;
  return new Date(startOfLocalDay + h * 3600000 + m * 60000 - TAIWAN_OFFSET_MS);
}
