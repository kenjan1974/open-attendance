import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../client";
import { tokenStorage } from "../../lib/auth";
import type { ApiResponse, LoginResponse, MeResponse } from "../types";

export function useLogin() {
  return useMutation({
    mutationFn: async (data: { empNo: string; password: string }) => {
      const { data: res } = await apiClient.post<ApiResponse<LoginResponse>>(
        "/auth/login",
        data,
      );
      return res.data;
    },
  });
}

export function useMe() {
  return useQuery({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<MeResponse>>("/auth/me");
      return data.data;
    },
    enabled: !!tokenStorage.getAccessToken(),
    staleTime: 5 * 60 * 1000,
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await apiClient.post("/auth/logout");
    },
    onSettled: () => {
      tokenStorage.clear();
      qc.clear();
      window.location.href = "/login";
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: async (data: {
      currentPassword: string;
      newPassword: string;
    }) => {
      const { data: res } = await apiClient.patch("/auth/password", data);
      return res;
    },
  });
}
