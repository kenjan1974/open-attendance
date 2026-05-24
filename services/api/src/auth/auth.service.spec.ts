import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash } from 'crypto';
import { Repository } from 'typeorm';
import appleSignin from 'apple-signin-auth';
import { OAuth2Client } from 'google-auth-library';
import { Employee } from '../employees/entities/employee.entity';
import { EmployeeDevice } from './entities/employee-device.entity';
import { LineBindingCode } from './entities/line-binding-code.entity';
import { LineLoginCode } from './entities/line-login-code.entity';
import { PasswordResetToken } from './entities/password-reset-token.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { AuthService } from './auth.service';
import { EmailChannel } from '../notifications/channels/email.channel';

jest.mock('apple-signin-auth', () => ({
  __esModule: true,
  default: {
    verifyIdToken: jest.fn(),
  },
}));

jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({
    verifyIdToken: jest.fn(),
  })),
}));

type MockRepo<T> = {
  readonly entity?: T;
  findOne: jest.Mock;
  findOneOrFail: jest.Mock;
  update: jest.Mock;
  save: jest.Mock;
  create: jest.Mock;
};

function createMockRepo<T>(): MockRepo<T> {
  return {
    findOne: jest.fn(),
    findOneOrFail: jest.fn(),
    update: jest.fn(),
    save: jest.fn(),
    create: jest.fn((value) => value),
  };
}

const hash = (value: string) => createHash('sha256').update(value).digest('hex');

describe('AuthService LINE binding code protection', () => {
  let employeeRepo: MockRepo<Employee>;
  let refreshTokenRepo: MockRepo<RefreshToken>;
  let lineBindingCodeRepo: MockRepo<LineBindingCode>;
  let lineLoginCodeRepo: MockRepo<LineLoginCode>;
  let passwordResetTokenRepo: MockRepo<PasswordResetToken>;
  let service: AuthService;

  const employee = {
    id: 'employee-001',
    empNo: 'A001',
    name: '王小明',
    role: 2,
    status: 'active',
    lineUserId: null,
  } as Employee;

  beforeEach(() => {
    employeeRepo = createMockRepo<Employee>();
    refreshTokenRepo = createMockRepo<RefreshToken>();
    lineBindingCodeRepo = createMockRepo<LineBindingCode>();
    lineLoginCodeRepo = createMockRepo<LineLoginCode>();
    passwordResetTokenRepo = createMockRepo<PasswordResetToken>();

    const jwtService = {
      verify: jest.fn().mockReturnValue({
        lineUserId: 'line-001',
        displayName: 'Line User',
        type: 'line_temp',
      }),
      sign: jest.fn((_payload, options?: { secret?: string }) =>
        options?.secret ? 'refresh-token' : 'access-token',
      ),
    };
    const configService = {
      get: jest.fn((key: string, fallback?: string) => fallback),
      getOrThrow: jest.fn(() => 'secret'),
    };

    employeeRepo.findOne.mockResolvedValue(employee);
    employeeRepo.findOneOrFail.mockResolvedValue({ ...employee, lineUserId: 'line-001' });
    refreshTokenRepo.save.mockResolvedValue({});
    lineBindingCodeRepo.update.mockResolvedValue({});

    service = new AuthService(
      employeeRepo as unknown as Repository<Employee>,
      refreshTokenRepo as unknown as Repository<RefreshToken>,
      lineBindingCodeRepo as unknown as Repository<LineBindingCode>,
      createMockRepo<EmployeeDevice>() as unknown as Repository<EmployeeDevice>,
      lineLoginCodeRepo as unknown as Repository<LineLoginCode>,
      passwordResetTokenRepo as unknown as Repository<PasswordResetToken>,
      jwtService as unknown as JwtService,
      configService as unknown as ConfigService,
      { send: jest.fn() } as unknown as EmailChannel,
    );
  });

  it('產生新綁定碼時會停用同員工既有未使用綁定碼', async () => {
    lineBindingCodeRepo.save.mockImplementation(async (value) => value);

    const result = await service.generateBindingCode(employee.id);

    expect(result.code).toMatch(/^\d{6}$/);
    expect(lineBindingCodeRepo.update).toHaveBeenCalledWith(
      expect.objectContaining({ employeeId: employee.id }),
      { usedAt: expect.any(Date) },
    );
    expect(lineBindingCodeRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        employeeId: employee.id,
        code: null,
        codeHash: hash(result.code),
        expiresAt: expect.any(Date),
      }),
    );
  });

  it('綁定碼錯誤達上限時會鎖定該碼', async () => {
    lineBindingCodeRepo.findOne.mockResolvedValue({
      id: 'code-001',
      employeeId: employee.id,
      code: null,
      codeHash: hash('123456'),
      failedAttempts: 4,
      lockedUntil: null,
      expiresAt: new Date(Date.now() + 60_000),
    } as LineBindingCode);

    await expect(service.bindLine(employee.empNo, '000000', 'temp-token')).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(lineBindingCodeRepo.update).toHaveBeenCalledWith('code-001', {
      failedAttempts: 5,
      lockedUntil: expect.any(Date),
    });
  });

  it('鎖定期間拒絕綁定且不增加錯誤次數', async () => {
    lineBindingCodeRepo.findOne.mockResolvedValue({
      id: 'code-001',
      employeeId: employee.id,
      code: null,
      codeHash: hash('123456'),
      failedAttempts: 5,
      lockedUntil: new Date(Date.now() + 60_000),
      expiresAt: new Date(Date.now() + 60_000),
    } as LineBindingCode);

    await expect(service.bindLine(employee.empNo, '123456', 'temp-token')).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(lineBindingCodeRepo.update).not.toHaveBeenCalledWith(
      'code-001',
      expect.objectContaining({ failedAttempts: expect.any(Number) }),
    );
  });

  it('綁定成功後會清除錯誤次數與鎖定狀態並標記使用', async () => {
    lineBindingCodeRepo.findOne.mockResolvedValue({
      id: 'code-001',
      employeeId: employee.id,
      code: null,
      codeHash: hash('123456'),
      failedAttempts: 2,
      lockedUntil: null,
      expiresAt: new Date(Date.now() + 60_000),
    } as LineBindingCode);

    await service.bindLine(employee.empNo, '123456', 'temp-token');

    expect(employeeRepo.update).toHaveBeenCalledWith(employee.id, {
      lineUserId: 'line-001',
      lineDisplayName: 'Line User',
      lineBindingAt: expect.any(Date),
    });
    expect(lineBindingCodeRepo.update).toHaveBeenCalledWith('code-001', {
      usedAt: expect.any(Date),
      failedAttempts: 0,
      lockedUntil: null,
    });
  });

  it('產生 LINE Web 登入授權 URL 時會回傳 state', () => {
    const result = service.createLineAuthRequest();

    expect(result.state).toMatch(/^[0-9a-f]{32}$/);
    expect(result.maxAgeMs).toBe(10 * 60 * 1000);
    expect(result.url).toContain(`state=${result.state}`);
  });

  it('以一次性 LINE Web loginCode 換發 JWT 後會標記使用', async () => {
    const loginCode = 'a'.repeat(64);
    lineLoginCodeRepo.findOne.mockResolvedValue({
      id: 'login-code-001',
      employeeId: employee.id,
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
    } as LineLoginCode);

    const result = await service.exchangeLineLoginCode(loginCode);

    expect(result).toMatchObject({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      employee: { id: employee.id },
    });
    expect(lineLoginCodeRepo.update).toHaveBeenCalledWith('login-code-001', {
      usedAt: expect.any(Date),
    });
  });
});

describe('AuthService Apple mobile login', () => {
  let employeeRepo: MockRepo<Employee>;
  let refreshTokenRepo: MockRepo<RefreshToken>;
  let lineBindingCodeRepo: MockRepo<LineBindingCode>;
  let lineLoginCodeRepo: MockRepo<LineLoginCode>;
  let jwtService: { verify: jest.Mock; sign: jest.Mock };
  let configService: { get: jest.Mock; getOrThrow: jest.Mock };
  let service: AuthService;

  const verifyIdTokenMock = jest.mocked(appleSignin.verifyIdToken);

  beforeEach(() => {
    employeeRepo = createMockRepo<Employee>();
    refreshTokenRepo = createMockRepo<RefreshToken>();
    lineBindingCodeRepo = createMockRepo<LineBindingCode>();
    lineLoginCodeRepo = createMockRepo<LineLoginCode>();
    jwtService = {
      verify: jest.fn(),
      sign: jest.fn((_payload, options?: { secret?: string }) =>
        options?.secret ? 'refresh-token' : 'signed-token',
      ),
    };
    configService = {
      get: jest.fn((_key: string, fallback?: string) => fallback),
      getOrThrow: jest.fn((key: string) =>
        key === 'APPLE_CLIENT_ID' ? 'com.sandyarchfirm.attendanceApp' : 'secret',
      ),
    };

    refreshTokenRepo.save.mockResolvedValue({});
    employeeRepo.findOne.mockResolvedValue(null);
    verifyIdTokenMock.mockReset();

    service = new AuthService(
      employeeRepo as unknown as Repository<Employee>,
      refreshTokenRepo as unknown as Repository<RefreshToken>,
      lineBindingCodeRepo as unknown as Repository<LineBindingCode>,
      createMockRepo<EmployeeDevice>() as unknown as Repository<EmployeeDevice>,
      lineLoginCodeRepo as unknown as Repository<LineLoginCode>,
      createMockRepo<PasswordResetToken>() as unknown as Repository<PasswordResetToken>,
      jwtService as unknown as JwtService,
      configService as unknown as ConfigService,
      { send: jest.fn() } as unknown as EmailChannel,
    );
  });

  it('Apple 未綁定帳號時會回傳 unbound 與 tempToken', async () => {
    verifyIdTokenMock.mockResolvedValue({
      sub: 'apple-user-001',
      email: 'first-login@example.com',
    } as never);

    const result = await service.appleMobileLogin('header.payload.signature');

    expect(result).toEqual({
      status: 'unbound',
      tempToken: 'signed-token',
    });
    expect(verifyIdTokenMock).toHaveBeenCalledWith('header.payload.signature', {
      audience: 'com.sandyarchfirm.attendanceApp',
      ignoreExpiration: false,
    });
    expect(jwtService.sign).toHaveBeenCalledWith(
      {
        appleId: 'apple-user-001',
        appleEmail: 'first-login@example.com',
        type: 'apple_temp',
      },
      { expiresIn: '15m' },
    );
  });

  it('Apple 已綁定帳號時會直接回傳系統 token', async () => {
    verifyIdTokenMock.mockResolvedValue({
      sub: 'apple-user-001',
      email: 'bound@example.com',
    } as never);
    employeeRepo.findOne.mockResolvedValue({
      id: 'employee-apple-001',
      empNo: 'A001',
      name: '王小美',
      role: 2,
      status: 'active',
      appleId: 'apple-user-001',
      appleEmail: 'bound@example.com',
      lineUserId: null,
      googleId: null,
      noClockRequired: false,
    } as Employee);

    const result = await service.appleMobileLogin('header.payload.signature');

    expect(result).toMatchObject({
      status: 'bound',
      accessToken: 'signed-token',
      refreshToken: 'refresh-token',
      employee: {
        id: 'employee-apple-001',
        appleId: 'apple-user-001',
      },
    });
  });
});

describe('AuthService Google mobile login', () => {
  let employeeRepo: MockRepo<Employee>;
  let refreshTokenRepo: MockRepo<RefreshToken>;
  let lineBindingCodeRepo: MockRepo<LineBindingCode>;
  let lineLoginCodeRepo: MockRepo<LineLoginCode>;
  let jwtService: { verify: jest.Mock; sign: jest.Mock };
  let configService: { get: jest.Mock; getOrThrow: jest.Mock };
  let service: AuthService;
  let verifyIdToken: jest.Mock;

  beforeEach(() => {
    employeeRepo = createMockRepo<Employee>();
    refreshTokenRepo = createMockRepo<RefreshToken>();
    lineBindingCodeRepo = createMockRepo<LineBindingCode>();
    lineLoginCodeRepo = createMockRepo<LineLoginCode>();
    verifyIdToken = jest.fn().mockResolvedValue({
      getPayload: () => ({
        sub: 'google-user-001',
        email: 'google@example.com',
      }),
    });
    jest.mocked(OAuth2Client).mockImplementation(
      () =>
        ({
          verifyIdToken,
        }) as unknown as OAuth2Client,
    );
    jwtService = {
      verify: jest.fn(),
      sign: jest.fn(() => 'google-temp-token'),
    };
    configService = {
      get: jest.fn((key: string, fallback?: string) =>
        key === 'GOOGLE_WEB_CLIENT_ID' ? 'web-client.apps.googleusercontent.com' : fallback,
      ),
      getOrThrow: jest.fn((key: string) => {
        if (key === 'GOOGLE_IOS_CLIENT_ID') return 'ios-client.apps.googleusercontent.com';
        if (key === 'GOOGLE_ANDROID_CLIENT_ID') return 'android-client.apps.googleusercontent.com';
        return 'secret';
      }),
    };

    refreshTokenRepo.save.mockResolvedValue({});
    employeeRepo.findOne.mockResolvedValue(null);

    service = new AuthService(
      employeeRepo as unknown as Repository<Employee>,
      refreshTokenRepo as unknown as Repository<RefreshToken>,
      lineBindingCodeRepo as unknown as Repository<LineBindingCode>,
      createMockRepo<EmployeeDevice>() as unknown as Repository<EmployeeDevice>,
      lineLoginCodeRepo as unknown as Repository<LineLoginCode>,
      createMockRepo<PasswordResetToken>() as unknown as Repository<PasswordResetToken>,
      jwtService as unknown as JwtService,
      configService as unknown as ConfigService,
      { send: jest.fn() } as unknown as EmailChannel,
    );
  });

  it('Google ID token 驗證會接受 iOS、Android 與 Web client audience', async () => {
    const result = await service.googleMobileLogin('google-id-token');

    expect(result).toEqual({
      status: 'unbound',
      tempToken: 'google-temp-token',
    });
    expect(verifyIdToken).toHaveBeenCalledWith({
      idToken: 'google-id-token',
      audience: [
        'ios-client.apps.googleusercontent.com',
        'android-client.apps.googleusercontent.com',
        'web-client.apps.googleusercontent.com',
      ],
    });
    expect(jwtService.sign).toHaveBeenCalledWith(
      {
        googleId: 'google-user-001',
        googleEmail: 'google@example.com',
        type: 'google_temp',
      },
      { expiresIn: '15m' },
    );
  });
});
