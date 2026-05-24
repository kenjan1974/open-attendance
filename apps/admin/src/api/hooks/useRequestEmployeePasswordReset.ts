import { useMutation } from "@tanstack/react-query";
import apiClient from "../client";
import type { ApiResponse } from "../types";

interface RequestEmployeePasswordResetPayload {
  employeeId: string;
}

interface RequestEmployeePasswordResetResult {
  message: string;
  email: string;
}

export function useRequestEmployeePasswordReset() {
  return useMutation({
    mutationFn: async (payload: RequestEmployeePasswordResetPayload) => {
      const { data } = await apiClient.post<
        ApiResponse<RequestEmployeePasswordResetResult>
      >("/auth/admin/reset-password-request", payload);
      return data.data;
    },
  });
}
