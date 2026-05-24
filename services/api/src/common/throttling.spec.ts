import { MODULE_METADATA } from '@nestjs/common/constants';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthController } from '../auth/auth.controller';
import { AttendanceController } from '../attendance/attendance.controller';
import { LeaveUploadController } from '../leaves/leave-upload.controller';
import { CommonModule } from './common.module';

const THROTTLER_LIMIT_DEFAULT = 'THROTTLER:LIMITdefault';
const THROTTLER_TTL_DEFAULT = 'THROTTLER:TTLdefault';

const throttleOf = (controller: object, methodName: string) => {
  const handler = controller.constructor.prototype[methodName];
  return {
    limit: Reflect.getMetadata(THROTTLER_LIMIT_DEFAULT, handler),
    ttl: Reflect.getMetadata(THROTTLER_TTL_DEFAULT, handler),
  };
};

describe('throttling', () => {
  it('CommonModule 會註冊 ThrottlerGuard 為全域守衛', () => {
    const providers = Reflect.getMetadata(MODULE_METADATA.PROVIDERS, CommonModule);

    expect(providers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          provide: APP_GUARD,
          useClass: ThrottlerGuard,
        }),
      ]),
    );
  });

  it('高風險 auth endpoints 有較嚴格限流設定', () => {
    const controller = Object.create(AuthController.prototype) as AuthController;

    expect(throttleOf(controller, 'login')).toEqual({ limit: 5, ttl: 60000 });
    expect(throttleOf(controller, 'refresh')).toEqual({ limit: 10, ttl: 60000 });
    expect(throttleOf(controller, 'exchangeLineLoginCode')).toEqual({ limit: 10, ttl: 60000 });
    expect(throttleOf(controller, 'lineMobileLogin')).toEqual({ limit: 10, ttl: 60000 });
    expect(throttleOf(controller, 'generateBindingCode')).toEqual({ limit: 20, ttl: 60000 });
    expect(throttleOf(controller, 'bindLine')).toEqual({ limit: 5, ttl: 60000 });
  });

  it('檔案上傳 endpoints 有較嚴格限流設定', () => {
    const attendanceController = Object.create(
      AttendanceController.prototype,
    ) as AttendanceController;
    const leaveUploadController = Object.create(
      LeaveUploadController.prototype,
    ) as LeaveUploadController;

    expect(throttleOf(attendanceController, 'uploadPhoto')).toEqual({ limit: 10, ttl: 60000 });
    expect(throttleOf(leaveUploadController, 'uploadAttachment')).toEqual({
      limit: 10,
      ttl: 60000,
    });
  });
});
