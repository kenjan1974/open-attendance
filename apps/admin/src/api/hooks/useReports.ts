import { useQuery } from "@tanstack/react-query";
import apiClient from "../client";
import type {
  DailyOverviewResponse,
  MonthlyReportResponse,
  PayrollReportResponse,
  AnnualStatsResponse,
  CustomRangeReportResponse,
  AnnualLeaveRemainingResponse,
} from "../types";

// ─── 每日出勤總覽 ─────────────────────────────────────────────────────────

export function useDailyOverview(date?: string) {
  return useQuery<DailyOverviewResponse>({
    queryKey: ["reports", "daily", date],
    queryFn: async () => {
      const params = date ? { date } : {};
      const res = await apiClient.get("/reports/daily-overview", { params });
      return res.data.data ?? res.data;
    },
  });
}

// ─── 月出勤報表 ───────────────────────────────────────────────────────────

export function useMonthlyReport(
  year: number,
  month: number,
  departmentId?: string,
) {
  return useQuery<MonthlyReportResponse>({
    queryKey: ["reports", "monthly", year, month, departmentId],
    queryFn: async () => {
      const params: Record<string, unknown> = { year, month };
      if (departmentId) params.departmentId = departmentId;
      const res = await apiClient.get("/reports/monthly", { params });
      return res.data.data ?? res.data;
    },
    enabled: !!year && !!month,
  });
}

// ─── 薪資輔助報表 ─────────────────────────────────────────────────────────

export function usePayrollReport(year: number, month: number) {
  return useQuery<PayrollReportResponse>({
    queryKey: ["reports", "payroll", year, month],
    queryFn: async () => {
      const res = await apiClient.get("/reports/payroll", {
        params: { year, month },
      });
      return res.data.data ?? res.data;
    },
    enabled: !!year && !!month,
  });
}

// ─── Excel 匯出工具函式 ───────────────────────────────────────────────────

export async function downloadMonthlyExport(year: number, month: number) {
  const res = await apiClient.get("/reports/monthly/export", {
    params: { year, month },
    responseType: "blob",
  });
  triggerDownload(res.data, `月出勤報表_${year}年${month}月.xlsx`);
}

export async function downloadPayrollExport(year: number, month: number) {
  const res = await apiClient.get("/reports/payroll/export", {
    params: { year, month },
    responseType: "blob",
  });
  triggerDownload(res.data, `薪資輔助報表_${year}年${month}月.xlsx`);
}

export async function downloadAnnualLeaveRemainingExport(year: number) {
  const res = await apiClient.get("/reports/annual-leave-remaining/export", {
    params: { year },
    responseType: "blob",
  });
  triggerDownload(res.data, `年度剩餘特休總表_${year}年.xlsx`);
}

// ─── 年度剩餘特休總表 ───────────────────────────────────────────────────

export function useAnnualLeaveRemaining(year: number) {
  return useQuery<AnnualLeaveRemainingResponse>({
    queryKey: ["reports", "annual-leave-remaining", year],
    queryFn: async () => {
      const res = await apiClient.get("/reports/annual-leave-remaining", {
        params: { year },
      });
      return res.data.data ?? res.data;
    },
    enabled: !!year,
  });
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── 年度統計 ─────────────────────────────────────────────────────────────

export function useAnnualStats(year: number) {
  return useQuery<AnnualStatsResponse>({
    queryKey: ["reports", "annual", year],
    queryFn: async () => {
      const res = await apiClient.get("/reports/annual", {
        params: { year },
      });
      return res.data.data ?? res.data;
    },
    enabled: !!year,
  });
}

// ─── 自訂區間報表 ───────────────────────────────────────────────────────────

export function useCustomRangeReport(
  startDate?: string,
  endDate?: string,
  departmentId?: string,
) {
  return useQuery<CustomRangeReportResponse>({
    queryKey: ["reports", "custom-range", startDate, endDate, departmentId],
    queryFn: async () => {
      const params: Record<string, unknown> = { startDate, endDate };
      if (departmentId) params.departmentId = departmentId;
      const res = await apiClient.get("/reports/custom-range", { params });
      return res.data.data ?? res.data;
    },
    enabled: !!startDate && !!endDate,
  });
}
