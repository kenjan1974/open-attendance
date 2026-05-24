import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../client";
import type {
  ApiResponse,
  MakeupRequest,
  CreateMakeupRequestPayload,
} from "../types";

interface QueryParams {
  status?: string;
  employeeId?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export function useMakeupRequests(params: QueryParams = {}) {
  return useQuery({
    queryKey: ["makeup-requests", params],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        success: boolean;
        data: MakeupRequest[];
        meta: { total: number; page: number; limit: number };
      }>("/makeup-requests", { params });
      return data;
    },
  });
}

export function useMakeupRequest(id: string) {
  return useQuery({
    queryKey: ["makeup-requests", id],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<MakeupRequest>>(
        `/makeup-requests/${id}`,
      );
      return data.data;
    },
    enabled: !!id,
  });
}

export function useCreateMakeupRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateMakeupRequestPayload) => {
      const { data } = await apiClient.post<ApiResponse<MakeupRequest>>(
        "/makeup-requests",
        payload,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["makeup-requests"] }),
  });
}

export function useCancelMakeupRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.put<ApiResponse<MakeupRequest>>(
        `/makeup-requests/${id}/cancel`,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["makeup-requests"] }),
  });
}

export function useApproveMakeupRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, note }: { id: string; note?: string }) => {
      const { data } = await apiClient.post<ApiResponse<MakeupRequest>>(
        `/makeup-requests/${id}/approve`,
        { note },
      );
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["makeup-requests"] });
      qc.invalidateQueries({ queryKey: ["approvals"] });
    },
  });
}

export function useRejectMakeupRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, note }: { id: string; note?: string }) => {
      const { data } = await apiClient.post<ApiResponse<MakeupRequest>>(
        `/makeup-requests/${id}/reject`,
        { note },
      );
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["makeup-requests"] });
      qc.invalidateQueries({ queryKey: ["approvals"] });
    },
  });
}
