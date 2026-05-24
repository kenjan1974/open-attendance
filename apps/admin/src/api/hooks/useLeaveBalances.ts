import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../client";
import type { ApiResponse, LeaveBalance } from "../types";

interface QueryParams {
  year: number;
  employeeId?: string;
  leaveTypeId?: string;
}

export function useMyLeaveBalances(year: number) {
  return useQuery({
    queryKey: ["leave-balances", "me", year],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<LeaveBalance[]>>(
        "/leave-balances/me",
        { params: { year } },
      );
      return data.data;
    },
    enabled: !!year,
  });
}

export function useLeaveBalances(params: QueryParams) {
  return useQuery({
    queryKey: ["leave-balances", params],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<LeaveBalance[]>>(
        "/leave-balances",
        { params },
      );
      return data.data;
    },
    enabled: !!params.year,
  });
}

export function useUpdateLeaveBalance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      totalDays,
    }: {
      id: string;
      totalDays: number;
    }) => {
      const { data } = await apiClient.put<ApiResponse<LeaveBalance>>(
        `/leave-balances/${id}`,
        { totalDays },
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["leave-balances"] }),
  });
}

export function useInitializeLeaveBalances() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (year: number) => {
      const { data } = await apiClient.post<
        ApiResponse<{ initialized: number }>
      >("/leave-balances/initialize", { year });
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["leave-balances"] }),
  });
}
