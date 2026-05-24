import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../client";
import type {
  ApiResponse,
  LeaveType,
  CreateLeaveTypePayload,
  UpdateLeaveTypePayload,
} from "../types";

export function useLeaveTypes() {
  return useQuery({
    queryKey: ["leave-types"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<ApiResponse<LeaveType[]>>("/leave-types");
      return data.data;
    },
  });
}

export function useCreateLeaveType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateLeaveTypePayload) => {
      const { data } = await apiClient.post<ApiResponse<LeaveType>>(
        "/leave-types",
        payload,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["leave-types"] }),
  });
}

export function useUpdateLeaveType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: UpdateLeaveTypePayload & { id: string }) => {
      const { data } = await apiClient.patch<ApiResponse<LeaveType>>(
        `/leave-types/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["leave-types"] }),
  });
}

export function useToggleLeaveType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch<ApiResponse<LeaveType>>(
        `/leave-types/${id}/toggle`,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["leave-types"] }),
  });
}
