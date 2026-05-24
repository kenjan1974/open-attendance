import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../client";
import type {
  ApiResponse,
  LeaveRequest,
  CreateLeaveRequestPayload,
  LeaveRequestPreview,
  PreviewLeaveRequestPayload,
} from "../types";

interface QueryParams {
  status?: string;
  employeeId?: string;
  departmentId?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export function useLeaveRequests(params: QueryParams = {}) {
  return useQuery({
    queryKey: ["leave-requests", params],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        success: boolean;
        data: LeaveRequest[];
        meta: { total: number; page: number; limit: number };
      }>("/leave-requests", { params });
      return data;
    },
  });
}

export function useLeaveRequest(id: string) {
  return useQuery({
    queryKey: ["leave-requests", id],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<LeaveRequest>>(
        `/leave-requests/${id}`,
      );
      return data.data;
    },
    enabled: !!id,
  });
}

export function useCreateLeaveRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateLeaveRequestPayload) => {
      const { data } = await apiClient.post<ApiResponse<LeaveRequest>>(
        "/leave-requests",
        payload,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["leave-requests"] }),
  });
}

export function useLeaveRequestPreview(payload?: PreviewLeaveRequestPayload) {
  return useQuery({
    queryKey: ["leave-request-preview", payload],
    queryFn: async () => {
      const { data } = await apiClient.post<ApiResponse<LeaveRequestPreview>>(
        "/leave-requests/preview",
        payload,
      );
      return data.data;
    },
    enabled: Boolean(payload),
    retry: false,
  });
}

export function useCancelLeaveRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.put<ApiResponse<LeaveRequest>>(
        `/leave-requests/${id}/cancel`,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["leave-requests"] }),
  });
}

export function useApproveLeaveRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, note }: { id: string; note?: string }) => {
      const { data } = await apiClient.post<ApiResponse<LeaveRequest>>(
        `/leave-requests/${id}/approve`,
        { note },
      );
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leave-requests"] });
      qc.invalidateQueries({ queryKey: ["approvals"] });
    },
  });
}

export function useRejectLeaveRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, note }: { id: string; note?: string }) => {
      const { data } = await apiClient.post<ApiResponse<LeaveRequest>>(
        `/leave-requests/${id}/reject`,
        { note },
      );
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leave-requests"] });
      qc.invalidateQueries({ queryKey: ["approvals"] });
    },
  });
}
