import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../client";
import type {
  ApiResponse,
  LeaveSeniorityRule,
  CreateLeaveSeniorityRulePayload,
  UpdateLeaveSeniorityRulePayload,
} from "../types";

export function useLeaveSeniorityRules() {
  return useQuery({
    queryKey: ["leave-seniority-rules"],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<LeaveSeniorityRule[]>>(
        "/leave-seniority-rules",
      );
      return data.data;
    },
  });
}

export function useCreateLeaveSeniorityRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateLeaveSeniorityRulePayload) => {
      const { data } = await apiClient.post<ApiResponse<LeaveSeniorityRule>>(
        "/leave-seniority-rules",
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["leave-seniority-rules"] }),
  });
}

export function useUpdateLeaveSeniorityRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: UpdateLeaveSeniorityRulePayload & { id: string }) => {
      const { data } = await apiClient.patch<ApiResponse<LeaveSeniorityRule>>(
        `/leave-seniority-rules/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["leave-seniority-rules"] }),
  });
}

export function useDeleteLeaveSeniorityRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/leave-seniority-rules/${id}`);
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["leave-seniority-rules"] }),
  });
}

export function usePreviewSeniority() {
  return useMutation({
    mutationFn: async (months: number) => {
      const { data } = await apiClient.post<
        ApiResponse<{ daysEntitled: number }>
      >("/leave-seniority-rules/preview", { months });
      return data.data;
    },
  });
}
