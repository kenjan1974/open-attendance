import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Employee } from '../../employees/entities/employee.entity';

/** 從 request.user 取出當前登入員工 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): Employee => {
    const request = ctx.switchToHttp().getRequest<{ user: Employee }>();
    return request.user;
  },
);
