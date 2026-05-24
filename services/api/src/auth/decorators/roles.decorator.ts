import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/**
 * 標記路由所需角色。role 值：
 *   1  = 管理員
 *   2  = 員工／組長
 *   3  = 人事（可看報表，不可改設定）
 *   4  = 會計（可看報表，不可改設定）
 *   99 = 老闆
 * 範例：@Roles(1, 3, 4, 99) 代表除了一般員工外，管理員/人事/會計/老闆均可存取。
 */
export const Roles = (...roles: number[]) => SetMetadata(ROLES_KEY, roles);
