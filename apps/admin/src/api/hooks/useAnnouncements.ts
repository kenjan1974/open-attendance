import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../client";
import type { Announcement, AnnouncementPayload, ApiResponse } from "../types";

export function usePublishedAnnouncements() {
  return useQuery({
    queryKey: ["announcements", "published"],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<Announcement[]>>("/announcements");
      return data.data;
    },
  });
}

export function useManageAnnouncements(enabled: boolean) {
  return useQuery({
    queryKey: ["announcements", "manage"],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<Announcement[]>>("/announcements/manage");
      return data.data;
    },
    enabled,
  });
}

export function useCreateAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: AnnouncementPayload) => {
      const { data } = await apiClient.post<ApiResponse<Announcement>>("/announcements", payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["announcements"] }),
  });
}

export function useUpdateAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: AnnouncementPayload & { id: string }) => {
      const { data } = await apiClient.patch<ApiResponse<Announcement>>(`/announcements/${id}`, payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["announcements"] }),
  });
}

export function useDeleteAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/announcements/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["announcements"] }),
  });
}
