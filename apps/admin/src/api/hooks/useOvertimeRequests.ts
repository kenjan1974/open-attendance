import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../client";
import type {
  ApiResponse,
  OvertimeRequest,
  CreateOvertimeRequestPayload,
} from "../types";

interface QueryParams {
  status?: string;
  employeeId?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export function useOvertimeRequests(params: QueryParams = {}) {
  return useQuery({
    queryKey: ["overtime-requests", params],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        success: boolean;
        data: OvertimeRequest[];
        meta: { total: number; page: number; limit: number };
      }>("/overtime-requests", { params });
      return data;
    },
  });
}

export function useOvertimeRequest(id: string) {
  return useQuery({
    queryKey: ["overtime-requests", id],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<OvertimeRequest>>(
        `/overtime-requests/${id}`,
      );
      return data.data;
    },
    enabled: !!id,
  });
}

export function useCreateOvertimeRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateOvertimeRequestPayload) => {
      const { data } = await apiClient.post<ApiResponse<OvertimeRequest>>(
        "/overtime-requests",
        payload,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["overtime-requests"] }),
  });
}

export function useCancelOvertimeRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.put<ApiResponse<OvertimeRequest>>(
        `/overtime-requests/${id}/cancel`,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["overtime-requests"] }),
  });
}

export function useApproveOvertimeRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, note }: { id: string; note?: string }) => {
      const { data } = await apiClient.post<ApiResponse<OvertimeRequest>>(
        `/overtime-requests/${id}/approve`,
        { note },
      );
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["overtime-requests"] });
      qc.invalidateQueries({ queryKey: ["approvals"] });
    },
  });
}

export function useRejectOvertimeRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, note }: { id: string; note?: string }) => {
      const { data } = await apiClient.post<ApiResponse<OvertimeRequest>>(
        `/overtime-requests/${id}/reject`,
        { note },
      );
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["overtime-requests"] });
      qc.invalidateQueries({ queryKey: ["approvals"] });
    },
  });
}
