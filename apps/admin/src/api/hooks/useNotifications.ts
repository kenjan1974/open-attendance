import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../client";
import type { ApiResponse, NotificationItem } from "../types";

export function useNotifications(limit = 50, offset = 0) {
  return useQuery({
    queryKey: ["notifications", limit, offset],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<NotificationItem[]>>(
        "/notifications",
        {
          params: { limit, offset },
        },
      );
      return data.data;
    },
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<{ count: number }>>(
        "/notifications/unread-count",
      );
      return data.data.count;
    },
    refetchInterval: 30000, // 每 30 秒輪詢
  });
}

export function useMarkAsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.put(`/notifications/${id}/read`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}
