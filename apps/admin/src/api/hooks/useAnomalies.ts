import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../client";
import type { AnomalyListResponse, AnomalyStats } from "../types";

interface AnomalyQueryParams {
  employeeId?: string;
  startDate?: string;
  endDate?: string;
  anomalyType?: string;
  status?: string;
  severity?: string;
  page?: number;
  limit?: number;
}

export function useAnomalies(params: AnomalyQueryParams) {
  return useQuery<AnomalyListResponse>({
    queryKey: ["anomalies", params],
    queryFn: async () => {
      const res = await apiClient.get("/anomalies", { params });
      return { data: res.data.data, meta: res.data.meta };
    },
  });
}

export function useAnomalyStats(startDate?: string, endDate?: string) {
  return useQuery<AnomalyStats>({
    queryKey: ["anomalies", "stats", startDate, endDate],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      const res = await apiClient.get("/anomalies/stats", { params });
      return res.data.data ?? res.data;
    },
  });
}

export function useResolveAnomaly() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      resolutionType,
      note,
    }: {
      id: string;
      resolutionType: string;
      note?: string;
    }) => {
      const res = await apiClient.patch(`/anomalies/${id}/resolve`, {
        resolutionType,
        note,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["anomalies"] });
    },
  });
}
