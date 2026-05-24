import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** 標記路由不需要身份驗證（跳過 JwtAuthGuard） */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
