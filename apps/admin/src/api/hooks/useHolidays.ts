import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../client";
import type { ApiResponse, Holiday, CreateHolidayPayload } from "../types";

export function useHolidays(year: number) {
  return useQuery({
    queryKey: ["holidays", year],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<Holiday[]>>(
        "/holidays",
        { params: { year } },
      );
      return data.data;
    },
    enabled: !!year,
  });
}

export function useCreateHoliday() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateHolidayPayload) => {
      const { data } = await apiClient.post<ApiResponse<Holiday>>(
        "/holidays",
        payload,
      );
      return data.data;
    },
    onSuccess: (_, vars) => {
      const year = new Date(vars.date).getFullYear();
      qc.invalidateQueries({ queryKey: ["holidays", year] });
    },
  });
}

export function useUpdateHoliday() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: Partial<CreateHolidayPayload> & { id: string }) => {
      const { data } = await apiClient.patch<ApiResponse<Holiday>>(
        `/holidays/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["holidays"] }),
  });
}

export function useDeleteHoliday() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/holidays/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["holidays"] }),
  });
}

export function useImportHolidays() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      year: number;
      holidays: CreateHolidayPayload[];
    }) => {
      const { data } = await apiClient.post<ApiResponse<{ imported: number }>>(
        "/holidays/import",
        payload,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["holidays"] }),
  });
}

/** 初始化指定年度國定假日（先刪除該年 national_holiday 再新增） */
export function useInitNationalHolidays() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      year: number;
      holidays: CreateHolidayPayload[];
    }) => {
      const { data } = await apiClient.post<ApiResponse<{ imported: number }>>(
        "/holidays/import",
        { ...payload, replace: true },
      );
      return data.data;
    },
    onSuccess: (_result, vars) => {
      qc.invalidateQueries({ queryKey: ["holidays", vars.year] });
    },
  });
}
