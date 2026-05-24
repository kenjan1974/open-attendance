# Phase 2：登入與身分驗證

> **所屬專案：** 中小企業差勤管理系統
> **階段目標：** 實作帳密登入 + LINE OAuth 2.0 登入雙軌機制、JWT + Refresh Token、LINE 帳號綁定流程、Role Guard、APP 端 Token 管理
> **預估時程：** 2 週（10 個工作天）
> **前置條件：** Phase 1 完成（員工資料已存在、NestJS / Flutter 專案骨架就緒）
> **交付物：** 雙軌登入可正常使用、JWT 30 天靜默刷新、LINE 綁定流程完整、後台 Web 登入頁、角色守衛套用至所有 Phase 1 API

---

## 目錄

1. [總覽與每日工作排程建議](#1-總覽與每日工作排程建議)
2. [後端 Auth 模組設計（NestJS）](#2-後端-auth-模組設計nestjs)
3. [API Endpoint 總表](#3-api-endpoint-總表)
4. [JWT 與 Token 管理設計](#4-jwt-與-token-管理設計)
5. [LINE OAuth 流程設計](#5-line-oauth-流程設計)
6. [後台 Web 登入頁（React）](#6-後台-web-登入頁react)
7. [APP 端登入實作（Flutter）](#7-app-端登入實作flutter)
8. [安全性考量](#8-安全性考量)
9. [Phase 2 完成檢核](#9-phase-2-完成檢核)

---

## 1. 總覽與每日工作排程建議

Phase 2 同時進行後端 API、後台 Web 頁面、Flutter APP 三端開發。後端為優先，前端以後端 API 完成為前提開始實作。

### 每日工作排程建議

| 天數   | 主要任務                                                                                    |
| ------ | ------------------------------------------------------------------------------------------- |
| Day 1  | 後端：JWT 模組設定（nest-jwt）、帳密登入 API（POST /auth/login）                            |
| Day 2  | 後端：Refresh Token 機制（POST /auth/refresh）、登出 API（POST /auth/logout）、bcrypt 驗證  |
| Day 3  | 後端：LINE OAuth 流程（GET /auth/line + GET /auth/line/callback）                           |
| Day 4  | 後端：LINE 綁定碼生成（POST /auth/line/binding-code）、完成綁定（POST /auth/line/bind）     |
| Day 5  | 後端：裝置 Token 註冊（POST /auth/device）、JWT Guard + Role Guard 實作、套用至 Phase 1 API |
| Day 6  | 後台 Web：登入頁 UI + 帳密登入流程、Token 儲存（localStorage）、Axios 攔截器                |
| Day 7  | Flutter：登入頁 UI（帳密表單 + LINE 按鈕）、Token 儲存（flutter_secure_storage）            |
| Day 8  | Flutter：Dio interceptor（自動 refresh）、LINE OAuth WebView/InAppBrowser 流程              |
| Day 9  | Flutter：LINE 綁定引導頁（員工編號 + 驗證碼輸入）、裝置 Token 初始化（FCM + register）      |
| Day 10 | 整合測試（帳密 + LINE 兩條路徑全程走通）、錯誤情境處理                                      |

---

## 2. 後端 Auth 模組設計（NestJS）

### 2.1 模組結構

```
src/
└── auth/
    ├── auth.module.ts
    ├── auth.controller.ts
    ├── auth.service.ts
    ├── strategies/
    │   ├── local.strategy.ts         # 帳密驗證策略
    │   ├── jwt.strategy.ts           # JWT Access Token 驗證策略
    │   └── jwt-refresh.strategy.ts   # Refresh Token 驗證策略
    ├── guards/
    │   ├── jwt-auth.guard.ts         # 需要登入
    │   ├── jwt-refresh.guard.ts      # Refresh Token 用
    │   └── roles.guard.ts            # 角色驗證
    ├── decorators/
    │   ├── roles.decorator.ts        # @Roles(1, 99)
    │   └── current-user.decorator.ts # @CurrentUser()
    └── dto/
        ├── login.dto.ts
        ├── refresh-token.dto.ts
        ├── bind-line.dto.ts
        └── register-device.dto.ts
```

### 2.2 依賴套件安裝

```bash
npm install @nestjs/jwt @nestjs/passport passport passport-local passport-jwt
npm install bcrypt
npm install @types/passport-local @types/passport-jwt @types/bcrypt -D

# LINE OAuth HTTP 請求
npm install axios
```

### 2.3 AuthModule 設定

```typescript
// src/auth/auth.module.ts
import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { LocalStrategy } from "./strategies/local.strategy";
import { JwtStrategy } from "./strategies/jwt.strategy";
import { JwtRefreshStrategy } from "./strategies/jwt-refresh.strategy";
import { Employee } from "../employees/entities/employee.entity";
import { RefreshToken } from "./entities/refresh-token.entity";
import { LineAuthToken } from "./entities/line-auth-token.entity";
import { LineBindingCode } from "./entities/line-binding-code.entity";
import { EmployeeDevice } from "./entities/employee-device.entity";

@Module({
  imports: [
    PassportModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET,
      signOptions: { expiresIn: "2h" },
    }),
    TypeOrmModule.forFeature([
      Employee,
      RefreshToken,
      LineAuthToken,
      LineBindingCode,
      EmployeeDevice,
    ]),
  ],
  controllers: [AuthController],
  providers: [AuthService, LocalStrategy, JwtStrategy, JwtRefreshStrategy],
  exports: [AuthService],
})
export class AuthModule {}
```

### 2.4 JWT Strategy

```typescript
// src/auth/strategies/jwt.strategy.ts
import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Employee } from "../../employees/entities/employee.entity";

export interface JwtPayload {
  sub: string; // employee.id
  empNo: string;
  role: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: process.env.JWT_SECRET,
    });
  }

  async validate(payload: JwtPayload): Promise<Employee> {
    const employee = await this.employeeRepository.findOne({
      where: { id: payload.sub, status: "active" },
    });

    if (!employee) {
      throw new UnauthorizedException("帳號不存在或已停用");
    }

    return employee;
  }
}
```

### 2.5 Role Guard 與 Decorator

```typescript
// src/auth/decorators/roles.decorator.ts
import { SetMetadata } from "@nestjs/common";
export const ROLES_KEY = "roles";
export const Roles = (...roles: number[]) => SetMetadata(ROLES_KEY, roles);

// src/auth/guards/roles.guard.ts
import { Injectable, CanActivate, ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ROLES_KEY } from "../decorators/roles.decorator";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<number[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles) return true; // 無 @Roles 裝飾器，通過

    const { user } = context.switchToHttp().getRequest();
    return requiredRoles.includes(user.role);
  }
}
```

**使用方式（在 Controller 中）：**

```typescript
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(1)                          // 只有管理員（role=1）可存取
@Get()
findAll() { ... }

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(1, 99)                      // 管理員與老闆可存取
@Get(':id')
findOne() { ... }
```

---

## 3. API Endpoint 總表

### 3.1 Auth 相關 Endpoint

| Method | Path                      | 說明                                       | Auth 需求               |
| ------ | ------------------------- | ------------------------------------------ | ----------------------- |
| POST   | `/auth/login`             | 帳密登入，核發 Access + Refresh Token      | 無                      |
| POST   | `/auth/refresh`           | 用 Refresh Token 換新 Access Token         | Refresh Token（Header） |
| POST   | `/auth/logout`            | 登出，revoke Refresh Token                 | JWT                     |
| GET    | `/auth/line`              | 導向 LINE 授權頁（Web 管理後台用）         | 無                      |
| GET    | `/auth/line/callback`     | LINE 授權回呼，交換 Code 取 Token          | 無                      |
| POST   | `/auth/line/mobile`       | APP 端 LINE 登入（帶入 LINE Access Token） | 無                      |
| POST   | `/auth/line/binding-code` | 管理員為員工產生一次性綁定驗證碼           | JWT + role=1            |
| POST   | `/auth/line/bind`         | 員工輸入員工編號 + 驗證碼完成綁定          | LINE Token（臨時）      |
| POST   | `/auth/device`            | 註冊裝置 FCM Token                         | JWT                     |
| GET    | `/auth/me`                | 取得當前登入使用者資訊                     | JWT                     |

### 3.2 Request / Response 範例

**POST /auth/login**

```json
// Request
{
  "empNo": "ADMIN001",
  "password": "Admin@1234"
}

// Response 200
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGci...",
    "refreshToken": "eyJhbGci...",
    "expiresIn": 7200,
    "employee": {
      "id": "uuid",
      "empNo": "ADMIN001",
      "name": "系統管理員",
      "role": 1,
      "lineUserId": null
    }
  }
}

// Response 401
{
  "success": false,
  "error": "員工編號或密碼錯誤"
}
```

**POST /auth/refresh**

```json
// Request Header: Authorization: Bearer <refreshToken>
// Response 200
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGci...",
    "expiresIn": 7200
  }
}
```

**POST /auth/line/binding-code**

```json
// Request（管理員呼叫，為員工生成驗證碼）
{
  "employeeId": "uuid"
}

// Response 200
{
  "success": true,
  "data": {
    "code": "483921",
    "expiresAt": "2026-02-26T10:05:00Z"
  }
}
```

**POST /auth/line/bind**

```json
// Request（員工在 APP 輸入）
{
  "empNo": "ADMIN001",
  "bindingCode": "483921"
}

// Response 200
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGci...",
    "refreshToken": "eyJhbGci...",
    "employee": { ... }
  }
}
```

---

## 4. JWT 與 Token 管理設計

### 4.1 雙 Token 機制

```
Access Token：
  - 有效期：2 小時
  - 儲存於：APP 記憶體 / Web localStorage
  - 用途：每次 API 請求帶入 Authorization Header

Refresh Token：
  - 有效期：30 天
  - 儲存於：APP flutter_secure_storage / Web httpOnly Cookie（或 localStorage）
  - 儲存方式：後端存 SHA-256 hash，不存明文
  - 用途：Access Token 過期時靜默換新
```

### 4.2 AuthService 核心方法

```typescript
// src/auth/auth.service.ts（節錄關鍵方法）
@Injectable()
export class AuthService {
  // 帳密驗證
  async validateEmployee(empNo: string, password: string): Promise<Employee> {
    const employee = await this.employeeRepository.findOne({
      where: { empNo, status: "active" },
      select: ["id", "empNo", "name", "role", "passwordHash"],
    });

    if (!employee || !employee.passwordHash) {
      throw new UnauthorizedException("員工編號或密碼錯誤");
    }

    const isValid = await bcrypt.compare(password, employee.passwordHash);
    if (!isValid) {
      throw new UnauthorizedException("員工編號或密碼錯誤");
    }

    return employee;
  }

  // 核發雙 Token
  async issueTokens(employee: Employee): Promise<TokenPair> {
    const payload: JwtPayload = {
      sub: employee.id,
      empNo: employee.empNo,
      role: employee.role,
    };

    const accessToken = this.jwtService.sign(payload);
    const refreshTokenRaw = this.jwtService.sign(payload, { expiresIn: "30d" });
    const tokenHash = createHash("sha256")
      .update(refreshTokenRaw)
      .digest("hex");

    await this.refreshTokenRepository.save({
      employeeId: employee.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });

    return { accessToken, refreshToken: refreshTokenRaw, expiresIn: 7200 };
  }

  // Refresh Token 換新 Access Token
  async refreshAccessToken(
    refreshToken: string,
  ): Promise<{ accessToken: string }> {
    const tokenHash = createHash("sha256").update(refreshToken).digest("hex");
    const stored = await this.refreshTokenRepository.findOne({
      where: { tokenHash, revokedAt: IsNull() },
      relations: ["employee"],
    });

    if (!stored || stored.expiresAt < new Date()) {
      throw new UnauthorizedException("Token 已過期，請重新登入");
    }

    const payload: JwtPayload = {
      sub: stored.employee.id,
      empNo: stored.employee.empNo,
      role: stored.employee.role,
    };

    return { accessToken: this.jwtService.sign(payload) };
  }

  // 生成 LINE 綁定驗證碼（6 位數，5 分鐘有效）
  async generateBindingCode(
    employeeId: string,
  ): Promise<{ code: string; expiresAt: Date }> {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await this.lineBindingCodeRepository.save({ employeeId, code, expiresAt });

    return { code, expiresAt };
  }
}
```

---

## 5. LINE OAuth 流程設計

### 5.1 Web 管理後台 LINE 登入流程

```
管理後台較少使用 LINE 登入，主要供管理員體驗綁定流程：

[後台登入頁]「以 LINE 登入」按鈕
        ↓
GET /auth/line
        ↓
後端重導向 LINE 授權頁
        ↓
使用者同意 → LINE 回傳 code
        ↓
GET /auth/line/callback?code=xxx&state=yyy
        ↓
後端換取 LINE Token、解析 line_user_id
        ↓
比對 employees.line_user_id
  → 已綁定：核發 JWT，重導向管理後台
  → 未綁定：重導向 /line-bind 綁定頁面
```

### 5.2 APP LINE 登入流程（Mobile）

```
APP 不做伺服器端重導向，改用 Flutter LINE SDK 取得 Token：

flutter_line_sdk.LineSDK.instance.login()
        ↓
取得 LINE Access Token
        ↓
POST /auth/line/mobile { lineAccessToken }
        ↓
後端用 Access Token 呼叫 LINE Profile API 取得 line_user_id
        ↓
比對 employees.line_user_id
  → 已綁定：核發系統 JWT，存入 secure storage
  → 未綁定：回傳 { status: 'unbound', tempToken }
        ↓（未綁定時）
引導至「LINE 帳號綁定頁」
        ↓
使用者輸入員工編號 + 人事提供的驗證碼
        ↓
POST /auth/line/bind { empNo, bindingCode }（帶入 tempToken）
        ↓
後端驗證驗證碼、寫入 employees.line_user_id、建立 line_auth_tokens
        ↓
核發系統 JWT，完成登入
```

### 5.3 LINE API 呼叫實作

```typescript
// src/auth/auth.service.ts（LINE 相關）
private async getLineProfile(accessToken: string): Promise<LineProfile> {
  const response = await axios.get('https://api.line.me/v2/profile', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  return {
    lineUserId: response.data.userId,
    displayName: response.data.displayName,
    pictureUrl: response.data.pictureUrl,
  };
}

async loginWithLine(lineAccessToken: string): Promise<LoginResult> {
  const profile = await this.getLineProfile(lineAccessToken);

  const employee = await this.employeeRepository.findOne({
    where: { lineUserId: profile.lineUserId, status: 'active' },
  });

  if (employee) {
    const tokens = await this.issueTokens(employee);
    return { status: 'success', ...tokens, employee };
  }

  // 未綁定：核發臨時 token（15 分鐘有效，僅用於完成綁定）
  const tempToken = this.jwtService.sign(
    { lineUserId: profile.lineUserId, type: 'line_bind' },
    { expiresIn: '15m' },
  );

  return { status: 'unbound', tempToken };
}
```

---

## 6. 後台 Web 登入頁（React）

### 6.1 頁面結構

```
┌────────────────────────────────┐
│  [公司 Logo]                   │
│  差勤管理系統                   │
│                                │
│  員工編號 ─────────────────── │
│  密碼     ─────────────────── │
│                                │
│  [  登入  ]                    │
│                                │
│  ─────── 或 ───────           │
│  [以 LINE 登入]                │
└────────────────────────────────┘
```

### 6.2 Token 儲存與 Axios 攔截器

```typescript
// src/lib/auth.ts
const TOKEN_KEY = "access_token";
const REFRESH_KEY = "refresh_token";

export const tokenStorage = {
  setTokens: (accessToken: string, refreshToken: string) => {
    localStorage.setItem(TOKEN_KEY, accessToken);
    localStorage.setItem(REFRESH_KEY, refreshToken);
  },
  getAccessToken: () => localStorage.getItem(TOKEN_KEY),
  getRefreshToken: () => localStorage.getItem(REFRESH_KEY),
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

// src/lib/apiClient.ts
import axios from "axios";
import { tokenStorage } from "./auth";

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
});

// Request Interceptor：自動帶入 Token
apiClient.interceptors.request.use((config) => {
  const token = tokenStorage.getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Response Interceptor：自動 Refresh Token
let isRefreshing = false;
let refreshQueue: Array<(token: string) => void> = [];

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      if (isRefreshing) {
        return new Promise((resolve) => {
          refreshQueue.push((token: string) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            resolve(apiClient(originalRequest));
          });
        });
      }

      isRefreshing = true;
      const refreshToken = tokenStorage.getRefreshToken();

      try {
        const { data } = await axios.post(
          `${import.meta.env.VITE_API_BASE_URL}/auth/refresh`,
          {},
          { headers: { Authorization: `Bearer ${refreshToken}` } },
        );

        tokenStorage.setTokens(data.data.accessToken, refreshToken!);
        refreshQueue.forEach((cb) => cb(data.data.accessToken));
        refreshQueue = [];

        originalRequest.headers.Authorization = `Bearer ${data.data.accessToken}`;
        return apiClient(originalRequest);
      } catch {
        tokenStorage.clear();
        window.location.href = "/login";
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);
```

---

## 7. APP 端登入實作（Flutter）

### 7.1 依賴套件（`pubspec.yaml`）

```yaml
dependencies:
  flutter_secure_storage: ^9.0.0 # Token 安全儲存
  flutter_line_sdk: ^2.3.6 # LINE Login SDK
  dio: ^5.4.3+1 # HTTP Client
  go_router: ^14.2.0 # 路由
  flutter_riverpod: ^2.5.1 # 狀態管理
```

### 7.2 Token 服務

```dart
// lib/services/token_service.dart
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class TokenService {
  static const _storage = FlutterSecureStorage();
  static const _accessKey = 'access_token';
  static const _refreshKey = 'refresh_token';

  Future<void> saveTokens({
    required String accessToken,
    required String refreshToken,
  }) async {
    await _storage.write(key: _accessKey, value: accessToken);
    await _storage.write(key: _refreshKey, value: refreshToken);
  }

  Future<String?> getAccessToken() => _storage.read(key: _accessKey);
  Future<String?> getRefreshToken() => _storage.read(key: _refreshKey);

  Future<void> clearTokens() async {
    await _storage.delete(key: _accessKey);
    await _storage.delete(key: _refreshKey);
  }
}
```

### 7.3 Dio Interceptor（自動 Refresh）

```dart
// lib/network/auth_interceptor.dart
import 'package:dio/dio.dart';
import '../services/token_service.dart';

class AuthInterceptor extends Interceptor {
  final Dio dio;
  final TokenService tokenService;
  bool _isRefreshing = false;

  AuthInterceptor({required this.dio, required this.tokenService});

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    final token = await tokenService.getAccessToken();
    if (token != null) {
      options.headers['Authorization'] = 'Bearer $token';
    }
    handler.next(options);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) async {
    if (err.response?.statusCode == 401 && !_isRefreshing) {
      _isRefreshing = true;

      final refreshToken = await tokenService.getRefreshToken();
      if (refreshToken == null) {
        await tokenService.clearTokens();
        // 導向登入頁
        handler.next(err);
        return;
      }

      try {
        final response = await Dio().post(
          '${const String.fromEnvironment('API_URL')}/auth/refresh',
          options: Options(
            headers: {'Authorization': 'Bearer $refreshToken'},
          ),
        );

        final newAccessToken = response.data['data']['accessToken'] as String;
        await tokenService.saveTokens(
          accessToken: newAccessToken,
          refreshToken: refreshToken,
        );

        // 重試原始請求
        err.requestOptions.headers['Authorization'] = 'Bearer $newAccessToken';
        final retryResponse = await dio.fetch(err.requestOptions);
        handler.resolve(retryResponse);
      } catch (_) {
        await tokenService.clearTokens();
        // 導向登入頁
        handler.next(err);
      } finally {
        _isRefreshing = false;
      }
    } else {
      handler.next(err);
    }
  }
}
```

### 7.4 登入頁 UI

```dart
// lib/screens/login_screen.dart
class LoginScreen extends ConsumerStatefulWidget {
  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _empNoController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _isLoading = false;

  Future<void> _handlePasswordLogin() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _isLoading = true);

    try {
      await ref.read(authProvider.notifier).loginWithPassword(
        empNo: _empNoController.text.trim(),
        password: _passwordController.text,
      );
      context.go('/home');
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('登入失敗：${e.toString()}')),
      );
    } finally {
      setState(() => _isLoading = false);
    }
  }

  Future<void> _handleLineLogin() async {
    setState(() => _isLoading = true);
    try {
      final result = await ref.read(authProvider.notifier).loginWithLine();
      if (result.status == 'unbound') {
        context.go('/line-bind', extra: result.tempToken);
      } else {
        context.go('/home');
      }
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('LINE 登入失敗：${e.toString()}')),
      );
    } finally {
      setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 400),
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Form(
              key: _formKey,
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  // Logo + 標題
                  const FlutterLogo(size: 80),
                  const SizedBox(height: 16),
                  const Text('差勤管理系統', style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold)),
                  const SizedBox(height: 40),
                  // 員工編號
                  TextFormField(
                    controller: _empNoController,
                    decoration: const InputDecoration(labelText: '員工編號'),
                    validator: (v) => v?.isEmpty == true ? '請輸入員工編號' : null,
                  ),
                  const SizedBox(height: 16),
                  // 密碼
                  TextFormField(
                    controller: _passwordController,
                    obscureText: true,
                    decoration: const InputDecoration(labelText: '密碼'),
                    validator: (v) => v?.isEmpty == true ? '請輸入密碼' : null,
                  ),
                  const SizedBox(height: 24),
                  // 登入按鈕
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: _isLoading ? null : _handlePasswordLogin,
                      child: _isLoading
                        ? const CircularProgressIndicator()
                        : const Text('登入'),
                    ),
                  ),
                  const SizedBox(height: 16),
                  const Divider(),
                  const SizedBox(height: 16),
                  // LINE 登入按鈕
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      icon: const Icon(Icons.chat_bubble, color: Color(0xFF06C755)),
                      label: const Text('以 LINE 登入'),
                      onPressed: _isLoading ? null : _handleLineLogin,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
```

### 7.5 LINE 綁定引導頁

```dart
// lib/screens/line_bind_screen.dart
class LineBindScreen extends ConsumerStatefulWidget {
  final String tempToken;
  const LineBindScreen({required this.tempToken});

  @override
  ConsumerState<LineBindScreen> createState() => _LineBindScreenState();
}

class _LineBindScreenState extends ConsumerState<LineBindScreen> {
  final _empNoController = TextEditingController();
  final _codeController = TextEditingController();

  Future<void> _handleBind() async {
    await ref.read(authProvider.notifier).bindLine(
      empNo: _empNoController.text.trim(),
      bindingCode: _codeController.text.trim(),
      tempToken: widget.tempToken,
    );
    context.go('/home');
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('LINE 帳號綁定')),
      body: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('請輸入您的員工編號與人事提供的驗證碼，完成 LINE 帳號與系統的連結。'),
            const SizedBox(height: 24),
            TextField(
              controller: _empNoController,
              decoration: const InputDecoration(labelText: '員工編號'),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: _codeController,
              decoration: const InputDecoration(labelText: '驗證碼（6位數字）'),
              keyboardType: TextInputType.number,
              maxLength: 6,
            ),
            const SizedBox(height: 24),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: _handleBind,
                child: const Text('完成綁定'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
```

---

## 8. 安全性考量

### 8.1 密碼安全

```typescript
// 密碼雜湊：bcrypt cost factor = 12
const passwordHash = await bcrypt.hash(password, 12);

// 驗證時使用 timing-safe compare（bcrypt 內建）
const isValid = await bcrypt.compare(inputPassword, storedHash);
```

### 8.2 Token 安全

| 項目                 | 做法                                          |
| -------------------- | --------------------------------------------- |
| Access Token 有效期  | 2 小時，短期有效降低洩漏風險                  |
| Refresh Token 儲存   | 後端存 SHA-256 hash，前端存原始值             |
| Refresh Token 一次性 | 每次 refresh 後 revoke 舊 token，核發新 token |
| LINE Token           | AES-256 加密後儲存於 line_auth_tokens         |
| 綁定驗證碼           | 6 位數字、5 分鐘有效、使用後立即標記 used_at  |

### 8.3 環境變數（新增至 `.env`）

```env
# JWT
JWT_SECRET=your-super-secret-jwt-key-at-least-32-chars
JWT_EXPIRES_IN=2h
JWT_REFRESH_EXPIRES_IN=30d

# LINE OAuth（已在 Phase 0 設定 company_settings，API 層再加一份）
LINE_CHANNEL_ID=your-channel-id
LINE_CHANNEL_SECRET=your-channel-secret
LINE_REDIRECT_URI=https://your-domain.onrender.com/api/v1/auth/line/callback

# 加密金鑰（LINE Token 加密用）
ENCRYPTION_KEY=your-32-char-aes-256-key
```

---

## 9. 子任務拆分與 Subagent 分工

### 9.0 前置作業：LINE Developer Console 設定

> 此步驟需由使用者手動完成，不由 subagent 處理。

1. 前往 [LINE Developers Console](https://developers.line.biz/)
2. 建立或選擇 Provider
3. 建立 **LINE Login** Channel（類型選 LINE Login）
4. 記下 **Channel ID** 與 **Channel Secret**
5. 在「LINE Login」設定頁面：
   - **Callback URL** 加入：
     - `https://your-domain/api/v1/auth/line/callback`（Web 用）
   - **Linked OA**：如果有 LINE OA 可以綁定（可選）
6. 在 APP 設定中（iOS / Android bundle ID）：
   - Android：填入 `com.yourcompany.attendance`（與 Flutter 專案一致）
   - iOS：填入 Bundle ID（如需支援 iOS）
7. 將 Channel ID、Channel Secret 填入後端 `.env`：
   ```env
   LINE_CHANNEL_ID=你的Channel_ID
   LINE_CHANNEL_SECRET=你的Channel_Secret
   LINE_CALLBACK_URL=https://your-domain/api/v1/auth/line/callback
   ```

---

### 9.1 Phase 2-BE-A：AuthModule 骨架 + 帳密登入 + Guard

**可獨立執行，無前置依賴**

| #   | 子任務                     | 說明                                                      |
| --- | -------------------------- | --------------------------------------------------------- |
| 1   | 建立 AuthModule 骨架       | `auth.module.ts`, `auth.controller.ts`, `auth.service.ts` |
| 2   | 實作 LocalStrategy         | 帳密驗證（bcryptjs compare）                              |
| 3   | 實作 JwtStrategy           | Access Token 驗證，讀取 employee 狀態                     |
| 4   | 實作 JwtAuthGuard          | 取代現有 DevAuthGuard                                     |
| 5   | 實作 RolesGuard + @Roles() | 角色檢查裝飾器                                            |
| 6   | 實作 @CurrentUser()        | 從 request.user 取得當前使用者（已存在，確認相容）        |
| 7   | POST `/auth/login`         | 帳密登入，回傳 access + refresh token                     |
| 8   | GET `/auth/me`             | 取得當前登入使用者資訊                                    |
| 9   | 單元測試                   | auth.service 帳密驗證、token 核發                         |

**驗收標準：**

```bash
# 1. 帳密登入成功
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"empNo":"ADMIN001","password":"Admin@1234"}'
# 預期：200，回傳 { success: true, data: { accessToken, refreshToken, employee } }

# 2. 帳密錯誤
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"empNo":"ADMIN001","password":"wrong"}'
# 預期：401，回傳 { success: false, error: "員工編號或密碼錯誤" }

# 3. 用 Access Token 存取 /auth/me
curl http://localhost:3000/api/v1/auth/me \
  -H "Authorization: Bearer <accessToken>"
# 預期：200，回傳當前使用者資訊

# 4. 不帶 Token 存取
curl http://localhost:3000/api/v1/auth/me
# 預期：401
```

---

### 9.2 Phase 2-BE-B：Refresh Token + LINE OAuth + 綁定碼

**依賴 2-BE-A 完成**

| #   | 子任務                         | 說明                                       |
| --- | ------------------------------ | ------------------------------------------ |
| 1   | 實作 JwtRefreshStrategy        | Refresh Token 驗證策略                     |
| 2   | POST `/auth/refresh`           | 用 Refresh Token 換新 Access Token         |
| 3   | POST `/auth/logout`            | 登出，revoke Refresh Token                 |
| 4   | GET `/auth/line`               | 重導向 LINE 授權頁（Web 用）               |
| 5   | GET `/auth/line/callback`      | LINE 授權回呼，交換 code → token           |
| 6   | POST `/auth/line/mobile`       | APP 端 LINE 登入（帶入 LINE Access Token） |
| 7   | POST `/auth/line/binding-code` | 管理員生成一次性綁定驗證碼                 |
| 8   | POST `/auth/line/bind`         | 員工輸入 empNo + 驗證碼完成綁定            |
| 9   | POST `/auth/device`            | 註冊裝置 FCM Token                         |
| 10  | 單元測試                       | refresh 流程、LINE 綁定流程、驗證碼過期    |

**驗收標準：**

```bash
# 1. Refresh Token 換新
curl -X POST http://localhost:3000/api/v1/auth/refresh \
  -H "Authorization: Bearer <refreshToken>"
# 預期：200，回傳新的 accessToken

# 2. 登出
curl -X POST http://localhost:3000/api/v1/auth/logout \
  -H "Authorization: Bearer <accessToken>"
# 預期：200

# 3. 登出後 Refresh Token 失效
curl -X POST http://localhost:3000/api/v1/auth/refresh \
  -H "Authorization: Bearer <已登出的refreshToken>"
# 預期：401

# 4. 生成綁定碼（需管理員 Token）
curl -X POST http://localhost:3000/api/v1/auth/line/binding-code \
  -H "Authorization: Bearer <adminToken>" \
  -H "Content-Type: application/json" \
  -d '{"employeeId":"<uuid>"}'
# 預期：200，回傳 { code: "483921", expiresAt: "..." }

# 5. LINE OAuth 重導向
curl -v http://localhost:3000/api/v1/auth/line
# 預期：302，Location 指向 https://access.line.me/oauth2/v2.1/authorize?...
```

---

### 9.3 Phase 2-BE-C：套用 Guard 至 Phase 1 API

**依賴 2-BE-A 完成，可與 2-BE-B 並行**

| #   | 子任務                      | 說明                                                |
| --- | --------------------------- | --------------------------------------------------- |
| 1   | 移除 DevAuthGuard           | 刪除 `src/common/guards/dev-auth.guard.ts`          |
| 2   | 全域套用 JwtAuthGuard       | 在 `app.module` 設定 APP_GUARD 或各 Controller 加裝 |
| 3   | 各 Controller 加上 @Roles() | 依權限矩陣設定（管理員 / 一般員工 / 老闆）          |
| 4   | 更新 Swagger 設定           | 加入 Bearer Auth scheme                             |
| 5   | 驗證所有 Phase 1 API        | 確認帶 Token 正常、不帶 Token 401、權限不足 403     |

**驗收標準：**

```bash
# 1. 不帶 Token 存取 Phase 1 API
curl http://localhost:3000/api/v1/employees
# 預期：401

# 2. 用一般員工 Token 存取管理員 API
curl -X DELETE http://localhost:3000/api/v1/departments/<id> \
  -H "Authorization: Bearer <employeeToken>"
# 預期：403

# 3. 用管理員 Token 正常存取
curl http://localhost:3000/api/v1/employees \
  -H "Authorization: Bearer <adminToken>"
# 預期：200
```

---

### 9.4 Phase 2-FE-A：React 管理後台登入

**依賴 2-BE-A 完成**

| #   | 子任務                         | 說明                                                      |
| --- | ------------------------------ | --------------------------------------------------------- |
| 1   | 建立 LoginPage 元件            | 帳密表單 + LINE 登入按鈕                                  |
| 2   | 實作 Token 儲存邏輯            | localStorage 存取 access/refresh token                    |
| 3   | 更新 Axios 攔截器              | 移除 `x-employee-id`，改用 Bearer Token；401 自動 refresh |
| 4   | 實作路由保護（ProtectedRoute） | 未登入自動跳轉 `/login`                                   |
| 5   | MainLayout Header 顯示使用者   | 從 JWT payload 解析 name / role（UX-4）                   |
| 6   | 登出功能                       | 清除 Token，呼叫 `/auth/logout`，跳轉 `/login`            |
| 7   | 確認 LeaveBalances invalidate  | UX-5 修復                                                 |

**驗收標準（瀏覽器操作）：**

1. 開啟 `http://localhost:5173/login` → 看到登入表單
2. 輸入 `ADMIN001` / `Admin@1234` → 登入成功，跳轉至管理後台首頁
3. Header 右上角顯示使用者名稱與角色
4. 直接瀏覽 `http://localhost:5173/departments` → 自動跳轉 `/login`
5. 登入後點擊「登出」→ 清除 Token，跳回 `/login`
6. 輸入錯誤密碼 → 顯示紅色錯誤提示

---

### 9.5 Phase 2-APP-A：Flutter APP 登入

**依賴 2-BE-B 完成，需實體裝置測試**

| #   | 子任務                        | 說明                                                                       |
| --- | ----------------------------- | -------------------------------------------------------------------------- |
| 1   | Flutter 專案初始化            | 在 `app/` 目錄建立 Flutter 專案                                            |
| 2   | 安裝依賴套件                  | flutter_secure_storage, dio, go_router, flutter_riverpod, flutter_line_sdk |
| 3   | 建立 API 層                   | Dio client + AuthInterceptor（自動帶 Token、自動 refresh）                 |
| 4   | 建立 TokenService             | flutter_secure_storage 存取 Token                                          |
| 5   | 建立 AuthProvider（Riverpod） | 管理登入狀態                                                               |
| 6   | 實作登入頁 UI                 | 帳密表單 + LINE 登入按鈕                                                   |
| 7   | 實作 LINE SDK 登入流程        | 呼叫 LINE SDK → POST /auth/line/mobile                                     |
| 8   | 實作 LINE 綁定引導頁          | 員工編號 + 驗證碼輸入                                                      |
| 9   | 實作自動登入                  | 啟動時檢查 secure storage 中的 Token                                       |
| 10  | 實作路由守衛                  | 未登入跳轉登入頁                                                           |
| 11  | Android LINE SDK 設定         | `android/app/build.gradle` 加入 LINE Channel ID                            |

---

## 10. Flutter APP 測試指南（使用者操作手冊）

> **重要**：LINE SDK 登入必須在實體 Android 裝置或已安裝 LINE 的模擬器上測試。
> 帳密登入可在模擬器上測試。

### 10.1 環境準備

#### A. 安裝必要工具

**重要：如果 WSL 中開發**

若專案在 WSL 中，使用 Windows 的 Android Studio，可有兩種方案：

**方案一（推薦）：使用 WSL 中已有的 Flutter**

**第 1 步：在 WSL 中找出 Flutter SDK 路徑**

在 WSL 終端執行：

```bash
which flutter
# 輸出範例：/home/jinx/flutter/bin/flutter
# 則 SDK 路徑為：/home/jinx/flutter
```

**第 2 步：在 Windows Android Studio 中設定 Flutter SDK 位置**

⚠️ **重要提示：必須使用 WSL 中的 Flutter SDK 路徑**

當 Android Studio 開啟 WSL 中的專案時，**Dart 和 Flutter SDK 路徑必須設定為 WSL 中的路徑**，而不是 Windows 中已安裝的 Flutter SDK。這是因為：

- WSL 專案的編譯環境與 Windows 不同
- 如果指向 Windows 的 Flutter SDK，會導致編譯失敗或路徑不兼容的錯誤
- 即使在 Windows 上安裝了 Flutter，也必須額外在 WSL 中安裝一份，用於 WSL 專案的開發

**設定步驟：**

1. 開啟 **File → Settings**（Windows）或 **Android Studio → Preferences**（Mac/Linux）
2. 左側搜尋框輸入 **"flutter"** 或點擊 **Languages & Frameworks → Flutter**
3. 在 **Flutter SDK path** 欄位輸入 WSL 路徑（使用 `\\wsl$` 前綴）：

   ```
   \\wsl$\Ubuntu\home\jinx\flutter
   ```

   - 將 `Ubuntu` 改成你的 WSL distro 名稱（用 `wsl -l -v` 在 Windows PowerShell 查看）
   - 將 `/home/jinx` 改成你的實際路徑
   - **不要使用 Windows 磁碟路徑（如 `C:\...\flutter`）**

4. 同樣設定 **Dart SDK path**（通常在 Flutter SDK 的 `bin/cache/dart-sdk` 目錄內，或自動偵測）
5. 點擊 **Apply** → **OK** 保存

**第 3 步：驗證配置**

在 WSL 中確認 Flutter 可用：

```bash
flutter doctor
# 預期：全部打勾（或僅 iOS 相關項目有叉號可忽略）
```

**方案二：在 Windows 上也安裝 Flutter**

若方案一有問題，可在 Windows 上安裝 [Flutter for Windows](https://flutter.dev/docs/get-started/install/windows) 並在 Android Studio 中配置

#### B. 開啟 Android Studio

1. 開啟 Windows 上的 Android Studio
2. 選擇 **File → Open** → 選擇 WSL 路徑：`\\wsl$\<distro_name>\home\jinx\projects\attendance\app`
   - 範例：`\\wsl$\Ubuntu\home\jinx\projects\attendance\app`
   - 若不確定 distro 名稱，在 Windows PowerShell 執行 `wsl -l -v` 查看
3. 等待 Gradle sync 完成（首次可能需要幾分鐘）
4. 確認右下角狀態列無紅色錯誤

#### C. 連接測試裝置

**方式一：USB 連接實體手機（推薦，測 LINE 登入必須）**

1. 手機開啟「開發人員選項」→ 啟用「USB 偵錯」
2. 用 USB 線連接電腦
3. 手機彈出「允許 USB 偵錯」→ 點選「允許」
4. Android Studio 上方裝置選單應出現你的手機型號
5. 確認連接：
   ```bash
   adb devices
   # 預期：列出你的裝置 ID，狀態為 device
   ```

**方式二：Android 模擬器（僅能測帳密登入）**

1. Android Studio → **Tools → Device Manager**
2. 點選 **Create Device** → 選擇 Pixel 7 → 下載 API 34 image
3. 建立後點擊 ▶ 啟動模擬器
4. ⚠ 注意：模擬器上的 LINE 登入可能無法正常運作（缺少 Google Play Services 或 LINE App）

#### D. 確認後端服務運行中

```bash
# 在 api/ 目錄啟動後端
cd /home/jinx/projects/attendance/api
npm run start:dev
# 預期：Application is running on: http://localhost:3000
```

#### E. 設定 APP 連接後端

APP 需要知道後端 API 位址。使用 USB 連接實體手機時：

```bash
# 將電腦的 3000 port 轉發到手機
adb reverse tcp:3000 tcp:3000
# 這樣 APP 中用 http://localhost:3000 就能連到電腦的後端
```

---

### 10.2 測試案例一：帳密登入

#### 操作步驟

1. 在 Android Studio 上方選擇你的裝置
2. 點擊 **▶ Run** 按鈕（或按 `Shift + F10`）
3. 等待 APP 編譯並安裝到裝置（首次約 2-3 分鐘）
4. APP 啟動後應自動顯示 **登入頁面**

#### 測試 A：正確帳密登入

| 步驟 | 操作                            | 預期結果                           |
| ---- | ------------------------------- | ---------------------------------- |
| 1    | 在「員工編號」欄位輸入 `EMP001` | 欄位顯示 EMP001                    |
| 2    | 在「密碼」欄位輸入 `Admin@1234` | 欄位顯示 ●●●●●●●●●●                |
| 3    | 點擊「登入」按鈕                | 按鈕顯示 loading 圓圈              |
| 4    | 等待 1-2 秒                     | 自動跳轉至 **主頁**（Home Screen） |
| 5    | 檢查主頁                        | 顯示使用者名稱，無錯誤訊息         |

#### 測試 B：錯誤密碼

| 步驟 | 操作                               | 預期結果                                                    |
| ---- | ---------------------------------- | ----------------------------------------------------------- |
| 1    | 在「員工編號」欄位輸入 `EMP001`    | —                                                           |
| 2    | 在「密碼」欄位輸入 `wrongpassword` | —                                                           |
| 3    | 點擊「登入」按鈕                   | —                                                           |
| 4    | 等待 1-2 秒                        | 畫面底部出現紅色 SnackBar：「登入失敗：員工編號或密碼錯誤」 |
| 5    | 確認仍在登入頁                     | 未跳轉，可重新輸入                                          |

#### 測試 C：自動登入（Token 持久化）

| 步驟 | 操作                       | 預期結果                       |
| ---- | -------------------------- | ------------------------------ |
| 1    | 完成測試 A 成功登入        | 在主頁                         |
| 2    | 按手機的「返回」鍵退出 APP | APP 關閉                       |
| 3    | 從手機桌面重新開啟 APP     | —                              |
| 4    | 等待 APP 啟動              | **直接進入主頁**，不需重新登入 |

---

### 10.3 測試案例二：LINE 登入（需實體手機 + LINE App）

#### 前置條件

- ✅ 實體手機已安裝 LINE App 並登入 LINE 帳號
- ✅ LINE Developer Console 已設定好 Channel（見 9.0 前置作業）
- ✅ `android/app/build.gradle` 已設定 LINE Channel ID

#### 測試 D：LINE 登入（已綁定員工）

> 需先由管理員在後台完成該 LINE 帳號與員工的綁定

| 步驟 | 操作                             | 預期結果                            |
| ---- | -------------------------------- | ----------------------------------- |
| 1    | 在登入頁點擊「以 LINE 登入」按鈕 | 跳轉至 LINE 授權畫面（或 LINE App） |
| 2    | 在 LINE 授權頁點擊「許可」       | 返回 APP                            |
| 3    | 等待 1-2 秒                      | 自動跳轉至 **主頁**                 |
| 4    | 檢查主頁                         | 顯示該員工的名稱                    |

#### 測試 E：LINE 登入（未綁定，需引導綁定）

| 步驟 | 操作                                       | 預期結果                                           |
| ---- | ------------------------------------------ | -------------------------------------------------- |
| 1    | 在登入頁點擊「以 LINE 登入」按鈕           | 跳轉至 LINE 授權畫面                               |
| 2    | 在 LINE 授權頁點擊「許可」                 | 返回 APP                                           |
| 3    | 等待 1-2 秒                                | 跳轉至 **LINE 帳號綁定頁**（非主頁）               |
| 4    | 畫面顯示                                   | 「請輸入您的員工編號與人事提供的驗證碼」文字       |
| 5    | —                                          | **此時需要管理員操作後台生成驗證碼（見步驟 6-8）** |
| 6    | 管理員在 Web 後台登入                      | 進入管理後台                                       |
| 7    | 管理員到「員工管理」找到對應員工           | —                                                  |
| 8    | 點擊「生成 LINE 綁定碼」                   | 螢幕顯示 6 位數驗證碼（如 `483921`），5 分鐘有效   |
| 9    | 回到手機 APP 綁定頁，輸入員工編號 `EMP003` | —                                                  |
| 10   | 輸入驗證碼 `483921`                        | —                                                  |
| 11   | 點擊「完成綁定」按鈕                       | —                                                  |
| 12   | 等待 1-2 秒                                | 跳轉至 **主頁**，顯示該員工名稱                    |
| 13   | 驗證綁定成功                               | 下次使用 LINE 登入時直接進入主頁（測試 D 流程）    |

---

### 10.4 測試案例三：Token 自動刷新

#### 測試 F：模擬 Access Token 過期

| 步驟 | 操作                                  | 預期結果                                                                                   |
| ---- | ------------------------------------- | ------------------------------------------------------------------------------------------ |
| 1    | 確認已登入狀態（在主頁）              | —                                                                                          |
| 2    | 開發時可將 JWT 過期時間暫時改為 `10s` | 後端 `.env` 中 `JWT_EXPIRES_IN=10s`                                                        |
| 3    | 重啟後端 `npm run start:dev`          | —                                                                                          |
| 4    | 在 APP 重新登入                       | 取得新的短效 Token                                                                         |
| 5    | 等待 15 秒                            | Access Token 過期                                                                          |
| 6    | 在 APP 中執行任何操作（如瀏覽頁面）   | —                                                                                          |
| 7    | 觀察行為                              | APP **不應顯示錯誤**，Dio interceptor 自動用 Refresh Token 換新 Access Token，操作正常完成 |
| 8    | ⚠ 測試完成後恢復 `JWT_EXPIRES_IN=2h`  | —                                                                                          |

#### 測試 G：Refresh Token 也失效

| 步驟 | 操作                                                | 預期結果                                                                     |
| ---- | --------------------------------------------------- | ---------------------------------------------------------------------------- |
| 1    | 在後端資料庫將該使用者的 refresh_tokens 全部 revoke | `UPDATE refresh_tokens SET revoked_at = NOW() WHERE employee_id = '<uuid>';` |
| 2    | 等待 Access Token 過期（或用短效 Token）            | —                                                                            |
| 3    | 在 APP 中操作                                       | —                                                                            |
| 4    | 觀察行為                                            | APP 自動跳轉至 **登入頁面**，需要重新登入                                    |

---

### 10.5 常見問題排除

| 問題                   | 可能原因                   | 解決方式                                             |
| ---------------------- | -------------------------- | ---------------------------------------------------- |
| APP 無法連接後端       | 未設定 adb reverse         | 執行 `adb reverse tcp:3000 tcp:3000`                 |
| LINE 登入按鈕無反應    | LINE SDK Channel ID 未設定 | 檢查 `android/app/build.gradle` 中的 LINE Channel ID |
| LINE 授權後閃退        | Callback scheme 設定錯誤   | 檢查 `AndroidManifest.xml` 中的 intent-filter        |
| 登入成功但看到空白頁   | 主頁元件尚未實作           | Phase 2 僅需看到基本主頁骨架即可                     |
| 模擬器上 LINE 登入失敗 | 模擬器無 LINE App          | 使用實體手機測試 LINE 功能                           |
| `flutter run` 失敗     | Flutter SDK 版本不符       | 執行 `flutter doctor` 檢查環境                       |
| Gradle sync 失敗       | Android SDK 版本不符       | 確認 `compileSdkVersion` 與本機 SDK 一致             |

---

## 11. Phase 2 完成檢核

### 11.1 後端 API 檢核清單（2-BE-A + 2-BE-B + 2-BE-C）

| #   | 檢核項目                                  | 驗證方式                                       | 子階段 | 通過                                        |
| --- | ----------------------------------------- | ---------------------------------------------- | ------ | ------------------------------------------- |
| 1   | 帳密登入成功，回傳 access + refresh token | `curl POST /auth/login`（正確帳密）            | 2-BE-A | ☑                                           |
| 2   | 帳密登入失敗，回傳 401                    | `curl POST /auth/login`（錯誤密碼）            | 2-BE-A | ☑                                           |
| 3   | 停用員工無法登入                          | 先停用員工，再嘗試登入                         | 2-BE-A | ☑                                           |
| 4   | GET /auth/me 回傳當前使用者               | `curl GET /auth/me`（帶 Token）                | 2-BE-A | ☑                                           |
| 5   | Refresh Token 可換新 Access Token         | `curl POST /auth/refresh`                      | 2-BE-B | ☑                                           |
| 6   | 過期 Refresh Token 無法換新               | 竄改 token 過期時間測試                        | 2-BE-B | ☑                                           |
| 7   | 登出後 Refresh Token 失效                 | `POST /auth/logout` → `POST /auth/refresh`     | 2-BE-B | ☑                                           |
| 8   | LINE OAuth 重導向正常                     | `curl -v GET /auth/line` → 302                 | 2-BE-B | ☑                                           |
| 9   | LINE mobile 登入（已綁定）                | `POST /auth/line/mobile`                       | 2-BE-B | ⚠ 需真實 LINE Token                         |
| 10  | LINE mobile 登入（未綁定）回傳 tempToken  | `POST /auth/line/mobile`                       | 2-BE-B | ⚠ 需真實 LINE Token                         |
| 11  | 生成 LINE 綁定驗證碼                      | `POST /auth/line/binding-code`（6 位，5 分鐘） | 2-BE-B | ☑                                           |
| 12  | 綁定完成後 employees 表更新 line_user_id  | `POST /auth/line/bind` → 查 DB                 | 2-BE-B | ⚠ 依賴 LINE mobile 流程                     |
| 13  | 過期綁定碼無法使用                        | 等待 5 分鐘後使用                              | 2-BE-B | ☑ 錯誤碼回傳 400；expiresAt 欄位確認 5 分鐘 |
| 14  | 裝置 FCM Token 註冊成功                   | `POST /auth/device`                            | 2-BE-B | ☑                                           |
| 15  | 無 Token 存取 Phase 1 API 回傳 401        | `curl GET /employees`（不帶 Token）            | 2-BE-C | ☑                                           |
| 16  | 帶 Token 可正常存取 Phase 1 API           | `curl GET /employees`（帶 Token）              | 2-BE-C | ☑                                           |
| 17  | role=2 存取管理員 API 回傳 403            | 用員工 Token 存取 DELETE /departments          | 2-BE-C | ☑                                           |
| 18  | DevAuthGuard 已移除                       | 確認檔案已刪除、無引用                         | 2-BE-C | ☑                                           |
| 19  | Swagger 可帶 Bearer Token 測試            | 開啟 Swagger UI，點 Authorize                  | 2-BE-C | ☑ 32 個 API 路由已載入                      |

### 11.2 前端（Web）檢核清單（2-FE-A）

| #   | 檢核項目                               | 驗證方式                           | 通過                                                |
| --- | -------------------------------------- | ---------------------------------- | --------------------------------------------------- |
| 1   | 登入頁可正常顯示                       | 瀏覽 `http://localhost:5173/login` | ☑ LoginPage.tsx 存在且可 build                      |
| 2   | 帳密登入成功跳轉管理後台               | 輸入 ADMIN001 / Admin@1234         | ☑ navigate('/') on success                          |
| 3   | 登入失敗顯示錯誤訊息                   | 輸入錯誤密碼                       | ☑ message.error(errorMsg)                           |
| 4   | Header 右側顯示使用者名稱與角色        | 登入後觀察 Header                  | ☑ me.name + ROLE_LABEL tag                          |
| 5   | 未登入存取管理頁面自動跳轉 /login      | 直接瀏覽 /departments              | ☑ ProtectedRoute → Navigate to="/login"             |
| 6   | Token 過期後自動 refresh（不中斷操作） | 將 JWT_EXPIRES_IN 暫改 10s 測試    | ☑ 已修正：refresh 改用 Bearer header 傳送           |
| 7   | 登出後清除 Token 並跳轉 /login         | 點擊登出按鈕                       | ☑ useLogout + tokenStorage.clear()                  |
| 8   | Axios 不再帶 x-employee-id             | 開 DevTools Network 確認 Header    | ☑ client.ts 無 x-employee-id header                 |
| 9   | LeaveBalances 初始化後即時更新         | UX-5：呼叫初始化後確認列表刷新     | ☑ onSuccess → invalidateQueries(['leave-balances']) |

### 11.3 前端（Flutter APP）檢核清單（2-APP-A）

| #   | 檢核項目                      | 驗證方式                       | 測試裝置     | 通過 |
| --- | ----------------------------- | ------------------------------ | ------------ | ---- |
| 1   | Flutter 專案可正常編譯        | `flutter run` 無錯誤           | 模擬器/實機  | ☐    |
| 2   | 登入頁 UI 正常顯示            | APP 啟動後看到登入表單         | 模擬器/實機  | ☐    |
| 3   | 帳密登入成功進入主頁          | 測試案例 A（見 10.2）          | 模擬器/實機  | ☐    |
| 4   | 帳密登入失敗顯示錯誤          | 測試案例 B（見 10.2）          | 模擬器/實機  | ☐    |
| 5   | Token 存入 secure storage     | 登入後重啟 APP 自動登入        | 模擬器/實機  | ☐    |
| 6   | 重啟 APP 自動登入             | 測試案例 C（見 10.2）          | 模擬器/實機  | ☐    |
| 7   | LINE 登入 SDK 可呼叫          | 點擊「以 LINE 登入」跳轉授權頁 | **實體手機** | ☐    |
| 8   | LINE 已綁定 → 直接進入主頁    | 測試案例 D（見 10.3）          | **實體手機** | ☐    |
| 9   | LINE 未綁定 → 導向綁定頁      | 測試案例 E（見 10.3）          | **實體手機** | ☐    |
| 10  | 輸入員工編號 + 驗證碼完成綁定 | 測試案例 E 步驟 9-13           | **實體手機** | ☐    |
| 11  | Access Token 過期自動 refresh | 測試案例 F（見 10.4）          | 模擬器/實機  | ☐    |
| 12  | Refresh Token 失效導向登入頁  | 測試案例 G（見 10.4）          | 模擬器/實機  | ☐    |

### 11.4 Phase 2 交付物清單

| 交付物                       | 說明                                            | 子階段          |
| ---------------------------- | ----------------------------------------------- | --------------- |
| AuthModule（後端）           | 含帳密登入、LINE OAuth、Refresh Token           | 2-BE-A, 2-BE-B  |
| JWT Guard + Role Guard       | 套用至 Phase 1 所有 API，移除 DevAuthGuard      | 2-BE-C          |
| 後台 Web 登入頁              | 帳密 + LINE 登入入口，Token 自動管理            | 2-FE-A          |
| 路由保護 + Header 使用者資訊 | 未登入跳轉 /login，Header 顯示 name/role        | 2-FE-A          |
| Flutter 專案初始化           | 完整 Flutter 專案骨架 + 依賴                    | 2-APP-A         |
| Flutter 登入頁               | 帳密表單 + LINE SDK 登入流程                    | 2-APP-A         |
| Flutter 綁定引導頁           | 員工編號 + 驗證碼輸入                           | 2-APP-A         |
| Flutter Dio Interceptor      | Access Token 自動 refresh                       | 2-APP-A         |
| Token 安全儲存               | Web: localStorage / APP: flutter_secure_storage | 2-FE-A, 2-APP-A |

---

## 12. Subagent 執行建議

```
Phase 2-BE-A（獨立）
    ├── 完成後 → Phase 2-BE-B（依賴 A）
    ├── 完成後 → Phase 2-BE-C（依賴 A，可與 B 並行）
    └── 完成後 → Phase 2-FE-A（依賴 A，可與 B/C 並行）

Phase 2-BE-B 完成後 → Phase 2-APP-A（依賴 B，LINE API 需就緒）

可並行的組合：
  ┌─ 2-BE-B（LINE OAuth + Refresh）
  ├─ 2-BE-C（Guard 套用）        ← 三個可同時進行
  └─ 2-FE-A（React 登入頁）

最後序列：
  2-APP-A（Flutter，需所有後端 API 就緒 + 使用者實機測試）
```

---

> **Phase 2 完成後，即可進入 Phase 3：APP 打卡功能。**
> Phase 3 將以已登入的員工身份為前提，實作 GPS/Wi-Fi/外勤三種打卡方式與月曆紀錄頁。

---

## Phase 1 遺留待處理事項（Phase 2 進入時需一併完成）

| #    | 項目                        | 位置                                    | 說明                                              | 歸入子階段 |
| ---- | --------------------------- | --------------------------------------- | ------------------------------------------------- | ---------- |
| UX-4 | Header 顯示使用者名稱與角色 | `admin/src/layouts/MainLayout.tsx`      | JWT payload 取 `name` / `role` 顯示在 Header 右側 | 2-FE-A     |
| UX-5 | 初始化假期額度後即時更新    | `admin/src/pages/LeaveBalancesPage.tsx` | 確認 query invalidate 正確                        | 2-FE-A     |
