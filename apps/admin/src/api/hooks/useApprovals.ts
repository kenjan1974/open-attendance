import { useQuery } from "@tanstack/react-query";
import apiClient from "../client";
import type {
  ApiResponse,
  PageResponse,
  PendingApprovalItem,
  ApprovalHistoryItem,
  ApprovalHistoryApplicant,
} from "../types";

export interface ApprovalHistoryParams {
  year?: number;
  requestType?: "leave" | "overtime" | "makeup";
  applicantId?: string;
  page?: number;
  limit?: number;
}

export function usePendingApprovals() {
  return useQuery({
    queryKey: ["approvals", "pending"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<ApiResponse<PendingApprovalItem[]>>(
          "/approvals/pending",
        );
      return data.data;
    },
  });
}

export function useApprovalHistory(params?: ApprovalHistoryParams) {
  return useQuery({
    queryKey: ["approvals", "history", params ?? {}],
    queryFn: async () => {
      const { data } = await apiClient.get<PageResponse<ApprovalHistoryItem>>(
        "/approvals/history",
        { params },
      );
      return data;
    },
  });
}

export function useApprovalHistoryApplicants(params?: {
  year?: number;
  requestType?: "leave" | "overtime" | "makeup";
}) {
  return useQuery({
    queryKey: ["approvals", "history", "applicants", params ?? {}],
    queryFn: async () => {
      const { data } = await apiClient.get<
        ApiResponse<ApprovalHistoryApplicant[]>
      >("/approvals/history/applicants", { params });
      return data.data;
    },
  });
}
