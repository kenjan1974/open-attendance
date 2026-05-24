import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../client";
import type {
  ApiResponse,
  PageResponse,
  Employee,
  CreateEmployeePayload,
  UpdateEmployeePayload,
  QueryEmployeesParams,
} from "../types";

export function useEmployees(params: QueryEmployeesParams = {}) {
  return useQuery({
    queryKey: ["employees", params],
    queryFn: async () => {
      const { data } = await apiClient.get<PageResponse<Employee>>(
        "/employees",
        { params },
      );
      return data;
    },
  });
}

export function useEmployee(id: string) {
  return useQuery({
    queryKey: ["employees", id],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<Employee>>(
        `/employees/${id}`,
      );
      return data.data;
    },
    enabled: !!id,
  });
}

export function useCreateEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateEmployeePayload) => {
      const { data } = await apiClient.post<ApiResponse<Employee>>(
        "/employees",
        payload,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["employees"] }),
  });
}

export function useUpdateEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: UpdateEmployeePayload & { id: string }) => {
      const { data } = await apiClient.patch<ApiResponse<Employee>>(
        `/employees/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["employees"] }),
  });
}

export function useDeactivateEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch<ApiResponse<Employee>>(
        `/employees/${id}/deactivate`,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["employees"] }),
  });
}

export function useReactivateEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch<ApiResponse<Employee>>(
        `/employees/${id}/activate`,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["employees"] }),
  });
}

export function useSetDeputy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, deputyId }: { id: string; deputyId: string }) => {
      const { data } = await apiClient.put<ApiResponse<Employee>>(
        `/employees/${id}/deputy`,
        { deputyId },
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["employees"] }),
  });
}

export function useRemoveDeputy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<ApiResponse<Employee>>(
        `/employees/${id}/deputy`,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["employees"] }),
  });
}
