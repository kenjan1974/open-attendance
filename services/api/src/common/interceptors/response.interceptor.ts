import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface PageMeta {
  total: number;
  page: number;
  limit: number;
}

export interface ApiResponse<T> {
  success: true;
  data: T;
  meta?: PageMeta;
}

export interface PagedResult<T> {
  data: T[];
  meta: PageMeta;
}

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((value: unknown) => {
        // 分頁回應：controller 回傳 { data: [], meta: {} }
        if (
          value !== null &&
          value !== undefined &&
          typeof value === 'object' &&
          'data' in value &&
          'meta' in value
        ) {
          const paged = value as PagedResult<unknown>;
          return { success: true, data: paged.data, meta: paged.meta };
        }
        // 一般回應（單筆、陣列、null）
        return { success: true, data: value ?? null };
      }),
    );
  }
}
