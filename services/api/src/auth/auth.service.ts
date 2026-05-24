import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { OAuth2Client } from 'google-auth-library';
import appleSignin from 'apple-signin-auth';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { JwtSignOptions } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, IsNull, MoreThan, Repository } from 'typeorm';
import { createHash, randomBytes, randomInt } from 'crypto';
import * as bcrypt from 'bcryptjs';
import axios from 'axios';
import { Employee } from '../employees/entities/employee.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { LineBindingCode } from './entities/line-binding-code.entity';
import { EmployeeDevice } from './entities/employee-device.entity';
import { LineLoginCode } from './entities/line-login-code.entity';
import { PasswordResetToken } from './entities/password-reset-token.entity';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { EmailChannel } from '../notifications/channels/email.channel';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

interface LineProfile {
  userId: string;
  displayName: string;
  pictureUrl?: string;
}

interface LineTokenResponse {
  access_token: string;
}

const LINE_BINDING_MAX_FAILED_ATTEMPTS = 5;
const LINE_BINDING_LOCK_MS = 15 * 60 * 1000;
const LINE_OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const LINE_LOGIN_CODE_TTL_MS = 60 * 1000;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly refreshExpiresIn: string;
  private readonly refreshExpiresMs: number;
  private readonly accessExpiresIn: string;

  constructor(
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
    @InjectRepository(LineBindingCode)
    private readonly lineBindingCodeRepository: Repository<LineBindingCode>,
    @InjectRepository(EmployeeDevice)
    private readonly employeeDeviceRepository: Repository<EmployeeDevice>,
    @InjectRepository(LineLoginCode)
    private readonly lineLoginCodeRepository: Repository<LineLoginCode>,
    @InjectRepository(PasswordResetToken)
    private readonly passwordResetTokenRepository: Repository<PasswordResetToken>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly emailChannel: EmailChannel,
  ) {
    this.accessExpiresIn = this.configService.get<string>('JWT_EXPIRES_IN', '2h');
    this.refreshExpiresIn = this.configService.get<string>('JWT_REFRESH_EXPIRES_IN', '30d');
    this.refreshExpiresMs = this.parseExpiry(this.refreshExpiresIn);
  }

  // ─── 帳密驗證 ──────────────────────────────────────

  /** 帳密驗證（constant-time：防止 timing attack 列舉帳號） */
  async validateEmployee(empNo: string, password: string): Promise<Employee | null> {
    const employee = await this.employeeRepository.findOne({
      where: { empNo: ILike(empNo), status: 'active' },
      select: ['id', 'empNo', 'name', 'role', 'passwordHash', 'status', 'googleId', 'appleId'],
    });

    // 即使帳號不存在也執行 bcrypt.compare，避免 timing attack
    const dummyHash = '$2a$12$000000000000000000000uGSHMjUjABCDEFGHIJKLMNOPQRSTUVW';
    const hashToCompare = employee?.passwordHash ?? dummyHash;
    const isValid = await bcrypt.compare(password, hashToCompare);

    if (!employee || !employee.passwordHash || !isValid) {
      return null;
    }

    const safeEmployee = { ...employee };
    delete (safeEmployee as Partial<Employee>).passwordHash;
    return safeEmployee as Employee;
  }

  /** 帳密登入 */
  async login(employee: Employee) {
    const tokens = await this.issueTokens(employee);

    // 重新查詢完整 employee（不含 passwordHash）
    const fullEmployee = await this.employeeRepository.findOneOrFail({
      where: { id: employee.id },
    });

    return {
      ...tokens,
      employee: {
        id: fullEmployee.id,
        empNo: fullEmployee.empNo,
        name: fullEmployee.name,
        role: fullEmployee.role,
        lineUserId: fullEmployee.lineUserId,
        googleId: fullEmployee.googleId,
        appleId: fullEmployee.appleId,
        noClockRequired: fullEmployee.noClockRequired,
      },
    };
  }

  // ─── Token 核發 ──────────────────────────────────────

  /** 核發 Access + Refresh Token */
  async issueTokens(employee: Employee): Promise<TokenPair> {
    const payload: JwtPayload = {
      sub: employee.id,
      empNo: employee.empNo,
      name: employee.name,
      role: employee.role,
    };

    const payloadObj = { ...payload } as Record<string, unknown>;
    const accessToken = this.jwtService.sign(payloadObj);

    const refreshTokenRaw = this.jwtService.sign(payloadObj, {
      secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      expiresIn: this.refreshExpiresIn as JwtSignOptions['expiresIn'],
    });

    const tokenHash = createHash('sha256').update(refreshTokenRaw).digest('hex');

    await this.refreshTokenRepository.save({
      employeeId: employee.id,
      tokenHash,
      expiresAt: new Date(Date.now() + this.refreshExpiresMs),
    });

    return {
      accessToken,
      refreshToken: refreshTokenRaw,
      expiresIn: this.parseExpiry(this.accessExpiresIn) / 1000,
    };
  }

  // ─── Refresh Token ──────────────────────────────────

  /** 用 Refresh Token 換新 Access Token */
  async refresh(refreshTokenRaw: string) {
    const tokenHash = createHash('sha256').update(refreshTokenRaw).digest('hex');

    const record = await this.refreshTokenRepository.findOne({
      where: { tokenHash, revokedAt: IsNull() },
    });

    if (!record) {
      throw new UnauthorizedException('Refresh token 無效或已撤銷');
    }

    if (record.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token 已過期');
    }

    const employee = await this.employeeRepository.findOne({
      where: { id: record.employeeId, status: 'active' },
    });

    if (!employee) {
      throw new UnauthorizedException('帳號不存在或已停用');
    }

    const payload: JwtPayload = {
      sub: employee.id,
      empNo: employee.empNo,
      name: employee.name,
      role: employee.role,
    };

    const payloadObj = { ...payload } as Record<string, unknown>;
    const accessToken = this.jwtService.sign(payloadObj);

    return {
      accessToken,
      expiresIn: this.parseExpiry(this.accessExpiresIn) / 1000,
    };
  }

  // ─── 登出 ──────────────────────────────────────

  /** 登出：撤銷該使用者的所有 refresh tokens */
  async logout(employeeId: string): Promise<void> {
    await this.refreshTokenRepository.update(
      { employeeId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  // ─── LINE OAuth (Web) ──────────────────────────────

  /** 組合 LINE 授權 URL 與 CSRF state */
  createLineAuthRequest(): { url: string; state: string; maxAgeMs: number } {
    const clientId = this.configService.getOrThrow<string>('LINE_CHANNEL_ID');
    const redirectUri = this.configService.getOrThrow<string>('LINE_CALLBACK_URL');
    const state = randomBytes(16).toString('hex');

    const url =
      'https://access.line.me/oauth2/v2.1/authorize' +
      `?response_type=code` +
      `&client_id=${clientId}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&state=${state}` +
      `&scope=profile%20openid`;

    return { url, state, maxAgeMs: LINE_OAUTH_STATE_TTL_MS };
  }

  /** LINE 授權回呼 */
  async handleLineCallback(
    code: string,
    state: string | undefined,
    expectedState: string | undefined,
  ): Promise<{ redirectUrl: string }> {
    if (!state || !expectedState || state !== expectedState) {
      throw new UnauthorizedException('LINE OAuth state 驗證失敗');
    }

    const clientId = this.configService.getOrThrow<string>('LINE_CHANNEL_ID');
    const clientSecret = this.configService.getOrThrow<string>('LINE_CHANNEL_SECRET');
    const redirectUri = this.configService.getOrThrow<string>('LINE_CALLBACK_URL');
    const frontendUrl = this.configService.get<string>('FRONTEND_URL', 'http://localhost:5173');

    // 1. 用 code 交換 LINE access token
    let tokenRes: Awaited<ReturnType<typeof axios.post<LineTokenResponse>>>;
    try {
      tokenRes = await axios.post<LineTokenResponse>(
        'https://api.line.me/oauth2/v2.1/token',
        new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
          client_id: clientId,
          client_secret: clientSecret,
        }).toString(),
        { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
      );
    } catch (err: unknown) {
      const body = (err as { response?: { data?: unknown } })?.response?.data;
      this.logger.error(
        `LINE token exchange 失敗 redirectUri=${redirectUri} body=${JSON.stringify(body)}`,
      );
      throw err;
    }

    const lineAccessToken = tokenRes.data.access_token;

    // 2. 取得 LINE profile
    const profile = await this.getLineProfile(lineAccessToken);

    // 3. 比對 employees.line_user_id
    const employee = await this.employeeRepository.findOne({
      where: { lineUserId: profile.userId, status: 'active' },
    });

    if (employee) {
      // 已綁定：核發一次性 loginCode，前端再以 POST /auth/line/exchange 換系統 JWT。
      const loginCode = await this.createLineLoginCode(employee.id);
      return {
        redirectUrl:
          `${frontendUrl}/auth/callback` +
          `?loginCode=${loginCode}` +
          `&expiresIn=${LINE_LOGIN_CODE_TTL_MS / 1000}`,
      };
    }

    // 未綁定：重導向前端綁定頁面
    return {
      redirectUrl:
        `${frontendUrl}/auth/line-binding` +
        `?lineUserId=${profile.userId}` +
        `&displayName=${encodeURIComponent(profile.displayName)}`,
    };
  }

  /** 以 LINE Web callback 的一次性 loginCode 換系統 JWT */
  async exchangeLineLoginCode(loginCode: string) {
    const codeHash = this.hashToken(loginCode);
    const record = await this.lineLoginCodeRepository.findOne({
      where: { codeHash, usedAt: IsNull() },
    });

    if (!record || record.expiresAt < new Date()) {
      throw new UnauthorizedException('LINE 登入碼無效或已過期');
    }

    await this.lineLoginCodeRepository.update(record.id, { usedAt: new Date() });

    const employee = await this.employeeRepository.findOne({
      where: { id: record.employeeId, status: 'active' },
    });
    if (!employee) {
      throw new UnauthorizedException('帳號不存在或已停用');
    }

    const tokens = await this.issueTokens(employee);
    return {
      ...tokens,
      employee: {
        id: employee.id,
        empNo: employee.empNo,
        name: employee.name,
        role: employee.role,
        lineUserId: employee.lineUserId,
        noClockRequired: employee.noClockRequired,
      },
    };
  }

  private async createLineLoginCode(employeeId: string): Promise<string> {
    const loginCode = randomBytes(32).toString('hex');
    await this.lineLoginCodeRepository.save({
      employeeId,
      codeHash: this.hashToken(loginCode),
      expiresAt: new Date(Date.now() + LINE_LOGIN_CODE_TTL_MS),
    });
    return loginCode;
  }

  // ─── LINE OAuth (Mobile) ──────────────────────────

  /** APP 端 LINE 登入 */
  async lineMobileLogin(lineAccessToken: string) {
    const profile = await this.getLineProfile(lineAccessToken);

    const employee = await this.employeeRepository.findOne({
      where: { lineUserId: profile.userId, status: 'active' },
    });

    if (employee) {
      const tokens = await this.issueTokens(employee);
      return {
        status: 'bound' as const,
        ...tokens,
        employee: {
          id: employee.id,
          empNo: employee.empNo,
          name: employee.name,
          role: employee.role,
          lineUserId: employee.lineUserId,
          noClockRequired: employee.noClockRequired,
        },
      };
    }

    // 未綁定：簽發 15 分鐘臨時 token
    const tempToken = this.jwtService.sign(
      { lineUserId: profile.userId, displayName: profile.displayName, type: 'line_temp' },
      { expiresIn: '15m' },
    );

    return {
      status: 'unbound' as const,
      tempToken,
    };
  }

  // ─── 綁定碼 ──────────────────────────────────────

  /** 管理員生成 6 位數綁定碼 */
  async generateBindingCode(employeeId: string) {
    // 確認員工存在
    const employee = await this.employeeRepository.findOne({
      where: { id: employeeId },
    });

    if (!employee) {
      throw new BadRequestException('員工不存在');
    }

    if (employee.lineUserId) {
      throw new BadRequestException('該員工已綁定 LINE 帳號');
    }

    // 每位員工同時間只保留一組可用綁定碼，避免舊碼繼續被猜測。
    await this.lineBindingCodeRepository.update(
      { employeeId, usedAt: IsNull() },
      { usedAt: new Date() },
    );

    // 生成 6 位數驗證碼
    const code = String(randomInt(100000, 999999));

    const bindingCode = this.lineBindingCodeRepository.create({
      employeeId,
      code: null,
      codeHash: this.hashToken(code),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5 分鐘有效
    });

    await this.lineBindingCodeRepository.save(bindingCode);

    return {
      code,
      expiresAt: bindingCode.expiresAt,
    };
  }

  // ─── LINE 綁定 ──────────────────────────────────────

  /** 員工完成 LINE 綁定 */
  async bindLine(empNo: string, bindingCode: string, tempToken: string) {
    // 1. 驗證 tempToken
    let lineUserId: string;
    let displayName: string;
    try {
      const decoded = this.jwtService.verify<{
        lineUserId: string;
        displayName: string;
        type: string;
      }>(tempToken);

      if (decoded.type !== 'line_temp') {
        throw new UnauthorizedException('無效的臨時 token');
      }

      lineUserId = decoded.lineUserId;
      displayName = decoded.displayName;
    } catch {
      throw new UnauthorizedException('臨時 token 無效或已過期');
    }

    // 2. 驗證員工（不區分大小寫）
    const employee = await this.employeeRepository.findOne({
      where: { empNo: ILike(empNo), status: 'active' },
    });

    if (!employee) {
      throw new BadRequestException('員工編號不存在或已停用');
    }

    if (employee.lineUserId) {
      throw new BadRequestException('該員工已綁定 LINE 帳號');
    }

    // 3. 驗證綁定碼
    const codeRecord = await this.lineBindingCodeRepository.findOne({
      where: { employeeId: employee.id, usedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });

    if (!codeRecord) {
      throw new BadRequestException('綁定碼無效或已使用');
    }

    if (codeRecord.lockedUntil && codeRecord.lockedUntil > new Date()) {
      throw new BadRequestException('綁定碼嘗試次數過多，請稍後再試');
    }

    if (codeRecord.expiresAt < new Date()) {
      throw new BadRequestException('綁定碼已過期');
    }

    if (codeRecord.codeHash !== this.hashToken(bindingCode)) {
      const failedAttempts = (codeRecord.failedAttempts ?? 0) + 1;
      const lockedUntil =
        failedAttempts >= LINE_BINDING_MAX_FAILED_ATTEMPTS
          ? new Date(Date.now() + LINE_BINDING_LOCK_MS)
          : null;

      await this.lineBindingCodeRepository.update(codeRecord.id, {
        failedAttempts,
        lockedUntil,
      });

      throw new BadRequestException('綁定碼無效或已使用');
    }

    // 4. 更新 employee
    await this.employeeRepository.update(employee.id, {
      lineUserId,
      lineDisplayName: displayName,
      lineBindingAt: new Date(),
    });

    // 5. 標記驗證碼已使用
    await this.lineBindingCodeRepository.update(codeRecord.id, {
      usedAt: new Date(),
      failedAttempts: 0,
      lockedUntil: null,
    });

    // 6. 核發系統 JWT
    const updatedEmployee = await this.employeeRepository.findOneOrFail({
      where: { id: employee.id },
    });

    const tokens = await this.issueTokens(updatedEmployee);

    return {
      ...tokens,
      employee: {
        id: updatedEmployee.id,
        empNo: updatedEmployee.empNo,
        name: updatedEmployee.name,
        role: updatedEmployee.role,
        lineUserId: updatedEmployee.lineUserId,
        noClockRequired: updatedEmployee.noClockRequired,
      },
    };
  }

  // ─── 裝置註冊 ──────────────────────────────────────

  /** 註冊裝置 FCM Token（upsert） */
  async registerDevice(
    employeeId: string,
    deviceToken: string,
    platform: 'ios' | 'android',
    deviceName?: string,
  ) {
    // 先停用其他人使用此 deviceToken 的記錄
    await this.employeeDeviceRepository.update({ deviceToken }, { isActive: false });

    // upsert：找到就更新，找不到就建立
    const existing = await this.employeeDeviceRepository.findOne({
      where: { employeeId, deviceToken },
    });

    if (existing) {
      await this.employeeDeviceRepository.update(existing.id, {
        platform,
        deviceName: deviceName ?? existing.deviceName,
        isActive: true,
        registeredAt: new Date(),
      });
    } else {
      await this.employeeDeviceRepository.save({
        employeeId,
        deviceToken,
        platform,
        deviceName: deviceName ?? null,
        isActive: true,
      });
    }

    return { message: '裝置已註冊' };
  }

  async deregisterDevice(employeeId: string, deviceToken: string): Promise<void> {
    await this.employeeDeviceRepository.update({ employeeId, deviceToken }, { isActive: false });
  }

  // ─── 取得當前使用者 ──────────────────────────────────

  /** 取得當前使用者資訊 */
  async getMe(employeeId: string) {
    const employee = await this.employeeRepository.findOne({
      where: { id: employeeId },
      relations: ['department', 'shift'],
    });

    if (!employee) {
      throw new UnauthorizedException('帳號不存在');
    }

    return {
      id: employee.id,
      empNo: employee.empNo,
      name: employee.name,
      email: employee.email,
      phone: employee.phone,
      role: employee.role,
      status: employee.status,
      departmentId: employee.departmentId,
      departmentName: employee.department?.name ?? null,
      shiftId: employee.shiftId,
      shiftName: employee.shift?.name ?? null,
      lineUserId: employee.lineUserId,
      lineDisplayName: employee.lineDisplayName,
      googleId: employee.googleId,
      appleId: employee.appleId,
      hireDate: employee.hireDate,
      noClockRequired: employee.noClockRequired,
    };
  }

  // ─── 變更密碼 ──────────────────────────────────────

  /** 變更密碼 */
  async changePassword(employeeId: string, currentPassword: string, newPassword: string) {
    const employee = await this.employeeRepository.findOne({
      where: { id: employeeId },
      select: ['id', 'passwordHash'],
    });

    if (!employee || !employee.passwordHash) {
      throw new BadRequestException('目前密碼不正確');
    }

    const isValid = await bcrypt.compare(currentPassword, employee.passwordHash);
    if (!isValid) {
      throw new BadRequestException('目前密碼不正確');
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await this.employeeRepository.update(employeeId, { passwordHash: newHash });

    // 撤銷所有 refresh tokens，強制重新登入
    await this.logout(employeeId);

    return { success: true };
  }

  // ─── 密碼重設 ──────────────────────────────────────

  async requestPasswordResetByAdmin(adminId: string, employeeId: string) {
    const employee = await this.employeeRepository.findOne({ where: { id: employeeId } });
    if (!employee) {
      throw new BadRequestException('員工不存在');
    }
    if (!employee.email) {
      throw new BadRequestException('該員工未設定電子信箱');
    }

    const now = new Date();
    await this.passwordResetTokenRepository.update(
      { employeeId, usedAt: IsNull(), expiresAt: MoreThan(now) },
      { usedAt: now },
    );

    const rawToken = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    const record = await this.passwordResetTokenRepository.save({
      employeeId,
      tokenHash: this.hashToken(rawToken),
      expiresAt,
      requestedByEmployeeId: adminId,
    });

    const publicUrl = this.configService.get<string>('APP_PUBLIC_URL', 'http://localhost:5173');
    const resetUrl = `${publicUrl.replace(/\/$/, '')}/reset-password?token=${rawToken}`;
    const subject = '差勤系統密碼重設連結';
    const body = [
      `${employee.name} 您好：`,
      '',
      '管理者已為您申請差勤系統密碼重設。請使用下方連結在瀏覽器設定新密碼：',
      resetUrl,
      '',
      '此連結 1 小時內有效，且只能使用一次。',
      '若您未請求重設密碼，請忽略此信。',
      '重設完成後，請使用「員工編號 + 新密碼」回 App 登入。',
    ].join('\n');

    const sent = await this.emailChannel.send(employee.email, subject, body);
    if (!sent) {
      await this.passwordResetTokenRepository.update(record.id, { usedAt: new Date() });
      throw new ServiceUnavailableException('SMTP 寄送失敗，請稍後再試');
    }

    return { message: '重設信已寄出', email: this.maskEmail(employee.email) };
  }

  async verifyPasswordResetToken(rawToken: string): Promise<boolean> {
    if (!rawToken) {
      return false;
    }
    const record = await this.passwordResetTokenRepository.findOne({
      where: {
        tokenHash: this.hashToken(rawToken),
        usedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
    });
    return Boolean(record);
  }

  async resetPasswordWithToken(rawToken: string, newPassword: string) {
    const record = await this.passwordResetTokenRepository.findOne({
      where: {
        tokenHash: this.hashToken(rawToken),
        usedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
    });

    if (!record) {
      throw new UnauthorizedException('重設連結已失效或已被使用');
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await this.employeeRepository.update(record.employeeId, { passwordHash: newHash });
    await this.passwordResetTokenRepository.update(record.id, { usedAt: new Date() });
    await this.logout(record.employeeId);

    return { message: '密碼已重設' };
  }

  // ─── 解除 LINE 綁定 ──────────────────────────────────

  /** 解除 LINE 帳號綁定 */
  async unlinkLine(employeeId: string) {
    const employee = await this.employeeRepository.findOne({
      where: { id: employeeId },
    });

    if (!employee) {
      throw new BadRequestException('員工不存在');
    }

    if (!employee.lineUserId) {
      throw new BadRequestException('此帳號尚未綁定 LINE');
    }

    await this.employeeRepository.update(employeeId, {
      lineUserId: null,
      lineDisplayName: null,
      lineBindingAt: null,
    });

    return { success: true };
  }

  // ─── Google Sign-In (Mobile) ──────────────────────

  async googleMobileLogin(idToken: string) {
    const client = new OAuth2Client();
    let googleId: string;
    let googleEmail: string | null;

    try {
      const ticket = await client.verifyIdToken({
        idToken,
        audience: this.getGoogleTokenAudiences(),
      });
      const payload = ticket.getPayload();
      if (!payload?.sub) {
        throw new Error('missing sub');
      }
      googleId = payload.sub;
      googleEmail = payload.email ?? null;
    } catch (error: unknown) {
      const diagnosticPayload = this.decodeGoogleIdTokenForDiagnostics(idToken);
      this.logger.warn(
        {
          error: error instanceof Error ? error.message : String(error),
          expectedAudiences: this.getGoogleTokenAudiences(),
          tokenAudience: diagnosticPayload?.aud,
          tokenIssuer: diagnosticPayload?.iss,
          tokenExpiresAt: diagnosticPayload?.exp,
        },
        'Google ID token 驗證失敗',
      );
      throw new UnauthorizedException('Google ID token 無效');
    }

    const employee = await this.employeeRepository.findOne({
      where: { googleId, status: 'active' },
    });

    if (employee) {
      const tokens = await this.issueTokens(employee);
      return { status: 'bound' as const, ...tokens, employee: this.formatSocialEmployee(employee) };
    }

    const tempToken = this.jwtService.sign(
      { googleId, googleEmail, type: 'google_temp' },
      { expiresIn: '15m' },
    );
    return { status: 'unbound' as const, tempToken };
  }

  async bindGoogle(empNo: string, password: string, tempToken: string) {
    let googleId: string;
    let googleEmail: string | null;

    try {
      const decoded = this.jwtService.verify<{
        googleId: string;
        googleEmail: string | null;
        type: string;
      }>(tempToken);
      if (decoded.type !== 'google_temp') {
        throw new Error('invalid token type');
      }
      googleId = decoded.googleId;
      googleEmail = decoded.googleEmail;
    } catch {
      throw new UnauthorizedException('臨時 token 無效或已過期');
    }

    const employee = await this.validateEmployee(empNo, password);
    if (!employee) {
      throw new BadRequestException('員工編號或密碼錯誤');
    }
    if (employee.googleId) {
      throw new BadRequestException('該員工已綁定 Google 帳號');
    }

    await this.employeeRepository.update(employee.id, {
      googleId,
      googleEmail,
      googleBindingAt: new Date(),
    });
    const updated = await this.employeeRepository.findOneOrFail({ where: { id: employee.id } });
    const tokens = await this.issueTokens(updated);
    return { ...tokens, employee: this.formatSocialEmployee(updated) };
  }

  async unlinkGoogle(employeeId: string) {
    const employee = await this.employeeRepository.findOne({ where: { id: employeeId } });
    if (!employee) {
      throw new BadRequestException('員工不存在');
    }
    if (!employee.googleId) {
      throw new BadRequestException('此帳號尚未綁定 Google');
    }

    await this.employeeRepository.update(employeeId, {
      googleId: null,
      googleEmail: null,
      googleBindingAt: null,
    });
    return { success: true };
  }

  private getGoogleTokenAudiences(): string[] {
    return [
      this.configService.getOrThrow<string>('GOOGLE_IOS_CLIENT_ID'),
      this.configService.getOrThrow<string>('GOOGLE_ANDROID_CLIENT_ID'),
      this.configService.get<string>('GOOGLE_WEB_CLIENT_ID'),
    ].filter((audience): audience is string => Boolean(audience));
  }

  private decodeGoogleIdTokenForDiagnostics(idToken: string): {
    aud?: unknown;
    iss?: unknown;
    exp?: unknown;
  } | null {
    try {
      const [, payload] = idToken.split('.');
      if (!payload) {
        return null;
      }
      const decoded = Buffer.from(payload, 'base64url').toString('utf8');
      const parsed = JSON.parse(decoded) as unknown;
      if (!parsed || typeof parsed !== 'object') {
        return null;
      }
      const payloadRecord = parsed as Record<string, unknown>;
      return {
        aud: payloadRecord.aud,
        iss: payloadRecord.iss,
        exp: payloadRecord.exp,
      };
    } catch {
      return null;
    }
  }

  // ─── Sign in with Apple (Mobile) ──────────────────

  async appleMobileLogin(identityToken: string) {
    let appleId: string;
    let appleEmail: string | null;

    try {
      const decoded = await appleSignin.verifyIdToken(identityToken, {
        audience: this.configService.getOrThrow<string>('APPLE_CLIENT_ID'),
        ignoreExpiration: false,
      });
      appleId = decoded.sub;
      appleEmail = decoded.email ?? null;
    } catch {
      throw new UnauthorizedException('Apple identity token 無效');
    }

    const employee = await this.employeeRepository.findOne({
      where: { appleId, status: 'active' },
    });

    if (employee) {
      if (appleEmail && appleEmail !== employee.appleEmail) {
        await this.employeeRepository.update(employee.id, { appleEmail });
      }
      const tokens = await this.issueTokens(employee);
      return { status: 'bound' as const, ...tokens, employee: this.formatSocialEmployee(employee) };
    }

    const tempToken = this.jwtService.sign(
      { appleId, appleEmail, type: 'apple_temp' },
      { expiresIn: '15m' },
    );
    return { status: 'unbound' as const, tempToken };
  }

  async bindApple(empNo: string, password: string, tempToken: string) {
    let appleId: string;
    let appleEmail: string | null;

    try {
      const decoded = this.jwtService.verify<{
        appleId: string;
        appleEmail: string | null;
        type: string;
      }>(tempToken);
      if (decoded.type !== 'apple_temp') {
        throw new Error('invalid token type');
      }
      appleId = decoded.appleId;
      appleEmail = decoded.appleEmail;
    } catch {
      throw new UnauthorizedException('臨時 token 無效或已過期');
    }

    const employee = await this.validateEmployee(empNo, password);
    if (!employee) {
      throw new BadRequestException('員工編號或密碼錯誤');
    }
    if (employee.appleId) {
      throw new BadRequestException('該員工已綁定 Apple 帳號');
    }

    await this.employeeRepository.update(employee.id, {
      appleId,
      appleEmail,
      appleBindingAt: new Date(),
    });
    const updated = await this.employeeRepository.findOneOrFail({ where: { id: employee.id } });
    const tokens = await this.issueTokens(updated);
    return { ...tokens, employee: this.formatSocialEmployee(updated) };
  }

  async unlinkApple(employeeId: string) {
    const employee = await this.employeeRepository.findOne({ where: { id: employeeId } });
    if (!employee) {
      throw new BadRequestException('員工不存在');
    }
    if (!employee.appleId) {
      throw new BadRequestException('此帳號尚未綁定 Apple');
    }

    await this.employeeRepository.update(employeeId, {
      appleId: null,
      appleEmail: null,
      appleBindingAt: null,
    });
    return { success: true };
  }

  // ─── App 端登入錯誤回報 ─────────────────────────────

  /**
   * 紀錄 App 端登入失敗訊息（無認證、純 logger）。
   *
   * 動機：當 LINE / Google / Apple SDK 在前端就失敗時（例如使用者
   * Wi-Fi 擋掉 access-auto.line.me），請求根本進不到後端，Azure log
   * 完全看不到。讓 App 主動把錯誤碼／訊息／環境資訊回報過來，再寫到
   * 標準輸出，Azure / Render console 就能蒐集到。
   */
  recordLoginError(payload: {
    provider: string;
    stage: string;
    message: string;
    code?: string;
    httpStatus?: number;
    platform?: string;
    osVersion?: string;
    appVersion?: string;
    deviceModel?: string;
    networkType?: string;
    wifiSsid?: string;
    occurredAt?: string;
    ip?: string;
    userAgent?: string;
  }): void {
    const summary = [
      `[${payload.provider}/${payload.stage}]`,
      payload.code ? `code=${payload.code}` : null,
      payload.httpStatus ? `http=${payload.httpStatus}` : null,
      payload.platform ? `platform=${payload.platform}` : null,
      payload.osVersion ? `os=${payload.osVersion}` : null,
      payload.appVersion ? `app=${payload.appVersion}` : null,
      payload.networkType ? `net=${payload.networkType}` : null,
      payload.wifiSsid ? `ssid=${payload.wifiSsid}` : null,
      payload.deviceModel ? `device=${payload.deviceModel}` : null,
      payload.ip ? `ip=${payload.ip}` : null,
    ]
      .filter(Boolean)
      .join(' ');

    this.logger.warn(`LoginError ${summary} :: ${payload.message}`);
  }

  // ─── 內部工具方法 ──────────────────────────────────

  private formatSocialEmployee(emp: Employee) {
    return {
      id: emp.id,
      empNo: emp.empNo,
      name: emp.name,
      role: emp.role,
      lineUserId: emp.lineUserId,
      googleId: emp.googleId,
      appleId: emp.appleId,
      noClockRequired: emp.noClockRequired,
    };
  }

  /** 呼叫 LINE API 取得使用者 profile */
  private async getLineProfile(accessToken: string): Promise<LineProfile> {
    try {
      const res = await axios.get<LineProfile>('https://api.line.me/v2/profile', {
        headers: { Authorization: `Bearer ${accessToken}` },
        timeout: 10000,
      });
      return res.data;
    } catch (error) {
      if (axios.isAxiosError(error) && error.code === 'ECONNABORTED') {
        this.logger.error('LINE profile API 逾時（10s）');
        throw new UnauthorizedException('LINE API 連線逾時，請稍後再試');
      }
      this.logger.error('LINE profile API 呼叫失敗', error);
      throw new UnauthorizedException('LINE access token 無效');
    }
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private maskEmail(email: string): string {
    const [localPart, domain] = email.split('@');
    if (!domain) {
      return email;
    }
    const visible = localPart.slice(0, 2);
    return `${visible}${'*'.repeat(Math.max(localPart.length - visible.length, 3))}@${domain}`;
  }

  /** 將 '2h', '30d', '7d' 等格式轉為毫秒 */
  private parseExpiry(expiry: string): number {
    const match = expiry.match(/^(\d+)(s|m|h|d)$/);
    if (!match) {
      throw new Error(`Invalid expiry format: "${expiry}". Expected: <number><s|m|h|d>`);
    }

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
      case 's':
        return value * 1000;
      case 'm':
        return value * 60 * 1000;
      case 'h':
        return value * 60 * 60 * 1000;
      case 'd':
        return value * 24 * 60 * 60 * 1000;
      default:
        return 2 * 60 * 60 * 1000;
    }
  }
}
