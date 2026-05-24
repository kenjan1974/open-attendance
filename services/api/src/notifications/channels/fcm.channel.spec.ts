import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';

import { FcmChannel, normalizeFirebasePrivateKey } from './fcm.channel';
import type { EmployeeDevice } from '../../auth/entities/employee-device.entity';

describe('normalizeFirebasePrivateKey', () => {
  const pem = '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n';

  it('會將環境變數中的字面換行轉成 PEM 換行', () => {
    expect(
      normalizeFirebasePrivateKey(
        '"-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----\\n"',
      ),
    ).toBe(pem);
  });

  it('支援 Azure App Settings 較穩定的 base64 PEM 格式', () => {
    const encoded = Buffer.from(pem, 'utf8').toString('base64');

    expect(normalizeFirebasePrivateKey(encoded)).toBe(pem.trim());
  });
});

describe('FcmChannel - 失效 token 自動停用', () => {
  let channel: FcmChannel;
  let deviceRepo: {
    find: jest.Mock;
    update: jest.Mock;
  };
  let messagingSendSpy: jest.SpyInstance;

  const ORIGINAL_NODE_ENV = process.env.NODE_ENV;

  const buildFirebaseError = (code: string, message: string): Error => {
    const err = new Error(message) as Error & {
      errorInfo: { code: string; message: string };
      codePrefix: string;
    };
    err.errorInfo = { code, message };
    err.codePrefix = 'messaging';
    return err;
  };

  beforeEach(() => {
    process.env.NODE_ENV = 'production';

    deviceRepo = {
      find: jest.fn(),
      update: jest.fn().mockResolvedValue(undefined),
    };
    const config = {
      get: jest.fn().mockReturnValue(undefined),
    } as unknown as ConfigService;

    channel = new FcmChannel(deviceRepo as never, config);
    // 略過 onModuleInit，直接標記為已初始化
    (channel as unknown as { firebaseReady: boolean }).firebaseReady = true;

    messagingSendSpy = jest
      .spyOn(admin, 'messaging')
      // @ts-expect-error - 測試只需要 send 方法
      .mockReturnValue({ send: jest.fn() });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    process.env.NODE_ENV = ORIGINAL_NODE_ENV;
  });

  const mockSendOnce = (impl: () => Promise<unknown>) => {
    (admin.messaging() as unknown as { send: jest.Mock }).send.mockImplementationOnce(impl);
  };

  it('收到 registration-token-not-registered 時，將該裝置 isActive 設為 false', async () => {
    const device = {
      id: 'device-1',
      employeeId: 'emp-1',
      deviceToken: 'tok-stale-sdNY',
      isActive: true,
    } as EmployeeDevice;
    deviceRepo.find.mockResolvedValueOnce([device]);

    mockSendOnce(() =>
      Promise.reject(
        buildFirebaseError(
          'messaging/registration-token-not-registered',
          'Requested entity was not found.',
        ),
      ),
    );

    const result = await channel.sendWithMeta('emp-1', 'title', 'body');

    expect(result.success).toBe(false);
    expect(deviceRepo.update).toHaveBeenCalledWith('device-1', { isActive: false });
  });

  it('收到 invalid-argument 時，也會停用該裝置', async () => {
    const device = {
      id: 'device-2',
      employeeId: 'emp-2',
      deviceToken: 'tok-invalid-_abc',
      isActive: true,
    } as EmployeeDevice;
    deviceRepo.find.mockResolvedValueOnce([device]);

    mockSendOnce(() =>
      Promise.reject(
        buildFirebaseError(
          'messaging/invalid-argument',
          'The registration token is not a valid FCM registration token',
        ),
      ),
    );

    await channel.sendWithMeta('emp-2', 'title', 'body');

    expect(deviceRepo.update).toHaveBeenCalledWith('device-2', { isActive: false });
  });

  it('遇到非永久性錯誤（如網路）不會停用裝置', async () => {
    const device = {
      id: 'device-3',
      employeeId: 'emp-3',
      deviceToken: 'tok-temp-xxxx',
      isActive: true,
    } as EmployeeDevice;
    deviceRepo.find.mockResolvedValueOnce([device]);

    mockSendOnce(() =>
      Promise.reject(buildFirebaseError('messaging/internal-error', 'Internal server error')),
    );

    await channel.sendWithMeta('emp-3', 'title', 'body');

    expect(deviceRepo.update).not.toHaveBeenCalled();
  });

  it('避免 messagingSendSpy 因未使用而被 TS 編譯器移除', () => {
    expect(messagingSendSpy).toBeDefined();
  });
});
