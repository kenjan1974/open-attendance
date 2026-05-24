import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import compression from 'compression';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const logger = new Logger('Bootstrap');
  const defaultCorsOrigins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://127.0.0.1:4173',
  ];
  const envCorsOrigins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const allowedCorsOrigins = [...new Set([...defaultCorsOrigins, ...envCorsOrigins])];

  // 安全性
  app.use(helmet());
  app.use(compression());

  // CORS
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin || allowedCorsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error(`CORS origin not allowed: ${origin}`), false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
  });

  // 全域路由前綴
  const apiPrefix = process.env.API_PREFIX || 'api/v1';
  app.setGlobalPrefix(apiPrefix);

  // 全域 Response 格式攔截器
  app.useGlobalInterceptors(new ResponseInterceptor());

  // 全域 Exception Filter
  app.useGlobalFilters(new HttpExceptionFilter());

  // 全域驗證管道
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // 自動移除未定義的屬性
      forbidNonWhitelisted: true, // 有未定義屬性時拋錯
      transform: true, // 自動型別轉換
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Swagger API 文件（僅在非 Production 啟用）
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('差勤管理系統 API')
      .setDescription(
        '中小企業差勤管理系統 RESTful API 文件\n\n請在 Authorize 設定 Bearer Token（JWT）進行認證',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .addTag('auth', '身分認證（含 LINE OAuth）')
      .addTag('employees', '員工管理')
      .addTag('departments', '部門管理')
      .addTag('attendance', '出勤打卡')
      .addTag('leaves', '請假管理')
      .addTag('overtime', '加班管理')
      .addTag('anomalies', '異常偵測與管理')
      .addTag('reports', '報表')
      .addTag('notifications', '通知')
      .addTag('settings', '系統設定')
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api-docs', app, document);
    logger.log(`Swagger 文件已啟用：http://localhost:${process.env.PORT || 3000}/api-docs`);
  }

  const port = process.env.PORT || 3000;
  await app.listen(port);
  logger.log(`應用程式已啟動：http://localhost:${port}/${apiPrefix}`);
}

void bootstrap();
