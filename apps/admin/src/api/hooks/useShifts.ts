import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../client";
import type {
  ApiResponse,
  Shift,
  CreateShiftPayload,
  UpdateShiftPayload,
} from "../types";

export function useShifts() {
  return useQuery({
    queryKey: ["shifts"],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<Shift[]>>("/shifts");
      return data.data;
    },
  });
}

export function useCreateShift() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateShiftPayload) => {
      const { data } = await apiClient.post<ApiResponse<Shift>>(
        "/shifts",
        payload,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shifts"] }),
  });
}

export function useUpdateShift() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: UpdateShiftPayload & { id: string }) => {
      const { data } = await apiClient.patch<ApiResponse<Shift>>(
        `/shifts/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shifts"] }),
  });
}

export function useDeleteShift() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/shifts/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shifts"] }),
  });
}
