import { useQuery } from "@tanstack/react-query";
import apiClient from "../client";
import type { ApiResponse, MonthlyAttendance, TodayAttendance } from "../types";

export function useTodayAttendance() {
  return useQuery({
    queryKey: ["attendance", "today"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<ApiResponse<TodayAttendance>>("/attendance/today");
      return data.data;
    },
  });
}

export function useMonthlyAttendance(year: number, month: number) {
  return useQuery({
    queryKey: ["attendance", "monthly", year, month],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<MonthlyAttendance>>(
        "/attendance/monthly",
        {
          params: { year, month },
        },
      );
      return data.data;
    },
    enabled: !!year && !!month,
  });
}
