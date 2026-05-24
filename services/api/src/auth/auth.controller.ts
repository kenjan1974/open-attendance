import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { LineMobileLoginDto } from './dto/line-mobile-login.dto';
import { BindingCodeDto } from './dto/binding-code.dto';
import { BindLineDto } from './dto/bind-line.dto';
import { GoogleMobileLoginDto } from './dto/google-mobile-login.dto';
import { AppleMobileLoginDto } from './dto/apple-mobile-login.dto';
import { BindSocialDto } from './dto/bind-social.dto';
import { LineLoginExchangeDto } from './dto/line-login-exchange.dto';
import { LoginErrorDto } from './dto/login-error.dto';
import { RegisterDeviceDto } from './dto/register-device.dto';
import { DeregisterDeviceDto } from './dto/deregister-device.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { AdminResetPasswordDto } from './dto/admin-reset-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from './decorators/roles.decorator';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { Employee } from '../employees/entities/employee.entity';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // ─── 帳密登入 ──────────────────────────────────────

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('login')
  @ApiOperation({ summary: '帳密登入' })
  @ApiResponse({ status: 200, description: '登入成功，回傳 Access + Refresh Token' })
  @ApiResponse({ status: 401, description: '員工編號或密碼錯誤' })
  async login(@Body() dto: LoginDto) {
    const employee = await this.authService.validateEmployee(dto.empNo, dto.password);
    if (!employee) {
      throw new UnauthorizedException('員工編號或密碼錯誤');
    }
    return this.authService.login(employee);
  }

  // ─── Refresh Token ──────────────────────────────────

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('refresh')
  @ApiOperation({ summary: '用 Refresh Token 換新 Access Token' })
  @ApiResponse({ status: 200, description: '換發成功' })
  @ApiResponse({ status: 401, description: 'Refresh token 無效或已過期' })
  @ApiBearerAuth()
  async refresh(@Headers('authorization') authHeader: string) {
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('缺少 Refresh Token');
    }
    const refreshToken = authHeader.slice(7);
    return this.authService.refresh(refreshToken);
  }

  // ─── 登出 ──────────────────────────────────────

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @ApiBearerAuth()
  @ApiOperation({ summary: '登出（撤銷所有 Refresh Token）' })
  @ApiResponse({ status: 200, description: '登出成功' })
  @ApiResponse({ status: 401, description: '未登入' })
  async logout(@CurrentUser() user: Employee) {
    await this.authService.logout(user.id);
    return { message: '登出成功' };
  }

  // ─── 取得當前使用者 ──────────────────────────────────

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: '取得當前登入使用者資訊' })
  @ApiResponse({ status: 200, description: '成功回傳使用者資訊' })
  @ApiResponse({ status: 401, description: '未登入或 Token 無效' })
  getMe(@CurrentUser() user: Employee) {
    return this.authService.getMe(user.id);
  }

  // ─── LINE OAuth (Web) ──────────────────────────────

  @Public()
  @Get('line')
  @ApiOperation({ summary: '導向 LINE 授權頁（Web 管理後台用）' })
  @ApiResponse({ status: 302, description: '重導向至 LINE 授權頁' })
  lineAuth(@Res() res: Response) {
    const { url, state, maxAgeMs } = this.authService.createLineAuthRequest();
    res.cookie('line_oauth_state', state, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: maxAgeMs,
      path: '/',
    });
    res.redirect(url);
  }

  @Public()
  @Get('line/callback')
  @ApiOperation({ summary: 'LINE 授權回呼' })
  @ApiQuery({ name: 'code', required: true, description: 'LINE 授權碼' })
  @ApiQuery({ name: 'state', required: false, description: 'CSRF state' })
  @ApiResponse({ status: 302, description: '重導向至前端' })
  async lineCallback(
    @Query('code') code: string,
    @Query('state') state: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    if (!code) {
      throw new UnauthorizedException('缺少授權碼');
    }
    const expectedState = this.readCookie(req.headers.cookie, 'line_oauth_state');
    const result = await this.authService.handleLineCallback(code, state, expectedState);
    res.clearCookie('line_oauth_state', { path: '/' });
    res.redirect(result.redirectUrl);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('line/exchange')
  @ApiOperation({ summary: '以 LINE Web callback loginCode 換取 JWT' })
  @ApiResponse({ status: 200, description: '換發成功' })
  @ApiResponse({ status: 401, description: 'LINE 登入碼無效或已過期' })
  async exchangeLineLoginCode(@Body() dto: LineLoginExchangeDto) {
    return this.authService.exchangeLineLoginCode(dto.loginCode);
  }

  // ─── LINE OAuth (Mobile) ──────────────────────────

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('line/mobile')
  @ApiOperation({ summary: 'APP 端 LINE 登入' })
  @ApiResponse({ status: 200, description: '已綁定：回傳 JWT；未綁定：回傳 tempToken' })
  @ApiResponse({ status: 401, description: 'LINE access token 無效' })
  async lineMobileLogin(@Body() dto: LineMobileLoginDto) {
    return this.authService.lineMobileLogin(dto.lineAccessToken);
  }

  // ─── 綁定碼 ──────────────────────────────────────

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(1, 3, 4, 99)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Post('line/binding-code')
  @ApiBearerAuth()
  @ApiOperation({ summary: '管理員生成 LINE 綁定碼' })
  @ApiResponse({ status: 201, description: '回傳 6 位數綁定碼' })
  @ApiResponse({ status: 400, description: '員工不存在或已綁定' })
  @ApiResponse({ status: 403, description: '權限不足' })
  async generateBindingCode(@Body() dto: BindingCodeDto) {
    return this.authService.generateBindingCode(dto.employeeId);
  }

  // ─── LINE 綁定 ──────────────────────────────────────

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('line/bind')
  @ApiOperation({ summary: '員工完成 LINE 綁定' })
  @ApiResponse({ status: 200, description: '綁定成功，回傳 JWT' })
  @ApiResponse({ status: 400, description: '綁定碼無效/過期/員工不存在' })
  @ApiResponse({ status: 401, description: '臨時 token 無效' })
  async bindLine(@Body() dto: BindLineDto, @Headers('authorization') authHeader: string) {
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('缺少臨時 Token');
    }
    const tempToken = authHeader.slice(7);
    return this.authService.bindLine(dto.empNo, dto.bindingCode, tempToken);
  }

  // ─── 變更密碼 ──────────────────────────────────────

  @UseGuards(JwtAuthGuard)
  @Patch('password')
  @ApiBearerAuth()
  @ApiOperation({ summary: '變更密碼' })
  @ApiResponse({ status: 200, description: '密碼變更成功' })
  @ApiResponse({ status: 400, description: '目前密碼不正確或新密碼格式錯誤' })
  async changePassword(@CurrentUser() user: Employee, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(user.id, dto.currentPassword, dto.newPassword);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(1, 3)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('admin/reset-password-request')
  @ApiBearerAuth()
  @ApiOperation({ summary: '管理員寄送員工密碼重設信' })
  @ApiResponse({ status: 201, description: '重設信已寄出' })
  @ApiResponse({ status: 400, description: '員工不存在或未設定電子信箱' })
  @ApiResponse({ status: 403, description: '權限不足' })
  async requestPasswordResetByAdmin(
    @CurrentUser() user: Employee,
    @Body() dto: AdminResetPasswordDto,
  ) {
    return this.authService.requestPasswordResetByAdmin(user.id, dto.employeeId);
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Get('reset-password/verify')
  @ApiOperation({ summary: '驗證密碼重設連結' })
  @ApiQuery({ name: 'token', required: true, description: '密碼重設 token' })
  @ApiResponse({ status: 200, description: '回傳 token 是否有效' })
  async verifyPasswordResetToken(@Query('token') token: string) {
    return { valid: await this.authService.verifyPasswordResetToken(token) };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('reset-password')
  @ApiOperation({ summary: '使用重設連結設定新密碼' })
  @ApiResponse({ status: 201, description: '密碼已重設' })
  @ApiResponse({ status: 401, description: '重設連結已失效或已被使用' })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPasswordWithToken(dto.token, dto.newPassword);
  }

  // ─── 解除 LINE 綁定 ──────────────────────────────────

  @UseGuards(JwtAuthGuard)
  @Delete('line')
  @ApiBearerAuth()
  @ApiOperation({ summary: '解除 LINE 帳號綁定' })
  @ApiResponse({ status: 200, description: '解除綁定成功' })
  @ApiResponse({ status: 400, description: '此帳號尚未綁定 LINE' })
  async unlinkLine(@CurrentUser() user: Employee) {
    return this.authService.unlinkLine(user.id);
  }

  // ─── Google Sign-In (Mobile) ──────────────────────

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('google/mobile')
  @ApiOperation({ summary: 'Android App Google 登入' })
  @ApiResponse({ status: 200, description: '已綁定：回傳 JWT；未綁定：回傳 tempToken' })
  @ApiResponse({ status: 401, description: 'Google ID token 無效' })
  async googleMobileLogin(@Body() dto: GoogleMobileLoginDto) {
    return this.authService.googleMobileLogin(dto.idToken);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('google/bind')
  @ApiOperation({ summary: '綁定 Google 帳號到員工帳號' })
  @ApiResponse({ status: 200, description: '綁定成功，回傳 JWT' })
  @ApiResponse({ status: 400, description: '員工編號或密碼錯誤/已綁定' })
  @ApiResponse({ status: 401, description: '臨時 token 無效' })
  async bindGoogle(@Body() dto: BindSocialDto, @Headers('authorization') authHeader: string) {
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('缺少臨時 Token');
    }
    return this.authService.bindGoogle(dto.empNo, dto.password, authHeader.slice(7));
  }

  @UseGuards(JwtAuthGuard)
  @Delete('google')
  @ApiBearerAuth()
  @ApiOperation({ summary: '解除 Google 帳號綁定' })
  @ApiResponse({ status: 200, description: '解除綁定成功' })
  @ApiResponse({ status: 400, description: '此帳號尚未綁定 Google' })
  async unlinkGoogle(@CurrentUser() user: Employee) {
    return this.authService.unlinkGoogle(user.id);
  }

  // ─── Sign in with Apple (Mobile) ──────────────────

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('apple/mobile')
  @ApiOperation({ summary: 'iOS App Apple 登入' })
  @ApiResponse({ status: 200, description: '已綁定：回傳 JWT；未綁定：回傳 tempToken' })
  @ApiResponse({ status: 401, description: 'Apple identity token 無效' })
  async appleMobileLogin(@Body() dto: AppleMobileLoginDto) {
    return this.authService.appleMobileLogin(dto.identityToken);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('apple/bind')
  @ApiOperation({ summary: '綁定 Apple 帳號到員工帳號' })
  @ApiResponse({ status: 200, description: '綁定成功，回傳 JWT' })
  @ApiResponse({ status: 400, description: '員工編號或密碼錯誤/已綁定' })
  @ApiResponse({ status: 401, description: '臨時 token 無效' })
  async bindApple(@Body() dto: BindSocialDto, @Headers('authorization') authHeader: string) {
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('缺少臨時 Token');
    }
    return this.authService.bindApple(dto.empNo, dto.password, authHeader.slice(7));
  }

  @UseGuards(JwtAuthGuard)
  @Delete('apple')
  @ApiBearerAuth()
  @ApiOperation({ summary: '解除 Apple 帳號綁定' })
  @ApiResponse({ status: 200, description: '解除綁定成功' })
  @ApiResponse({ status: 400, description: '此帳號尚未綁定 Apple' })
  async unlinkApple(@CurrentUser() user: Employee) {
    return this.authService.unlinkApple(user.id);
  }

  // ─── 裝置註冊 ──────────────────────────────────────

  @UseGuards(JwtAuthGuard)
  @Post('device')
  @ApiBearerAuth()
  @ApiOperation({ summary: '註冊裝置 FCM Token' })
  @ApiResponse({ status: 201, description: '裝置已註冊' })
  @ApiResponse({ status: 401, description: '未登入' })
  async registerDevice(@CurrentUser() user: Employee, @Body() dto: RegisterDeviceDto) {
    return this.authService.registerDevice(user.id, dto.deviceToken, dto.platform, dto.deviceName);
  }

  // ─── 裝置登出（撤銷 FCM Token）──────────────────────
  @UseGuards(JwtAuthGuard)
  @Delete('device')
  @ApiBearerAuth()
  @ApiOperation({ summary: '登出時撤銷裝置 FCM Token' })
  @ApiResponse({ status: 200, description: '裝置已移除' })
  @ApiResponse({ status: 401, description: '未登入' })
  async deregisterDevice(@CurrentUser() user: Employee, @Body() dto: DeregisterDeviceDto) {
    await this.authService.deregisterDevice(user.id, dto.deviceToken);
    return { message: '裝置已移除' };
  }

  // ─── App 端登入錯誤回報 ──────────────────────────────
  // 無認證、純供 App 在 LINE/Google/Apple SDK 失敗時回傳診斷資訊
  // （客戶 Wi-Fi 擋 access-auto.line.me 時，請求根本到不了後端，
  //  Azure log 看不到，需要 App 主動回報才能診斷）
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @Post('login-error')
  @ApiOperation({ summary: 'App 端登入失敗診斷回報' })
  @ApiResponse({ status: 201, description: '已記錄' })
  recordLoginError(@Body() dto: LoginErrorDto, @Req() req: Request) {
    this.authService.recordLoginError({
      ...dto,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    return { recorded: true };
  }

  private readCookie(cookieHeader: string | undefined, name: string): string | undefined {
    if (!cookieHeader) return undefined;
    const cookies = cookieHeader.split(';').map((cookie) => cookie.trim());
    const prefix = `${name}=`;
    const match = cookies.find((cookie) => cookie.startsWith(prefix));
    if (!match) return undefined;
    return decodeURIComponent(match.slice(prefix.length));
  }
}
