import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../client";
import type {
  ApiResponse,
  CompanySettings,
  UpdateCompanySettingsPayload,
} from "../types";

export function useCompanySettings() {
  return useQuery({
    queryKey: ["company-settings"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<ApiResponse<CompanySettings>>("/company-settings");
      return data.data;
    },
  });
}

export function useUpdateCompanySettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpdateCompanySettingsPayload) => {
      const { data } = await apiClient.put<ApiResponse<CompanySettings>>(
        "/company-settings",
        payload,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["company-settings"] }),
  });
}
