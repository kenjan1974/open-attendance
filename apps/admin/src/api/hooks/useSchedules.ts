import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../client";
import type { ApiResponse, ScheduleAssignment, SchedulePayload } from "../types";

export function useSchedules(year: number, month: number, departmentId?: string) {
  return useQuery({
    queryKey: ["schedules", year, month, departmentId],
    queryFn: async () => {
      const params: Record<string, unknown> = { year, month };
      if (departmentId) params.departmentId = departmentId;
      const { data } = await apiClient.get<ApiResponse<ScheduleAssignment[]>>("/schedules", { params });
      return data.data;
    },
    enabled: !!year && !!month,
  });
}

export function useUpsertSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: SchedulePayload) => {
      const { data } = await apiClient.put<ApiResponse<ScheduleAssignment>>("/schedules", payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["schedules"] }),
  });
}

export function useDeleteSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/schedules/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["schedules"] }),
  });
}
