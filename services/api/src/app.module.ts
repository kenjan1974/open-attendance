import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { HealthController } from './health/health.controller';
import { CommonModule } from './common/common.module';
import { CompanyModule } from './company/company.module';
import { DepartmentsModule } from './departments/departments.module';
import { EmployeesModule } from './employees/employees.module';
import { ShiftsModule } from './shifts/shifts.module';
import { LeaveTypesModule } from './leave-types/leave-types.module';
import { LeaveSeniorityModule } from './leave-seniority/leave-seniority.module';
import { LeaveBalancesModule } from './leave-balances/leave-balances.module';
import { HolidaysModule } from './holidays/holidays.module';
import { AuthModule } from './auth/auth.module';
import { AttendanceModule } from './attendance/attendance.module';
import { ApprovalModule } from './approval/approval.module';
import { NotificationsModule } from './notifications/notifications.module';
import { LeaveRequestsModule } from './leaves/leave-requests.module';
import { OvertimeRequestsModule } from './overtime/overtime-requests.module';
import { MakeupRequestsModule } from './makeup/makeup-requests.module';
import { ReportsModule } from './reports/reports.module';
import { AnomalyModule } from './anomaly/anomaly.module';
import { AnnouncementsModule } from './announcements/announcements.module';
import { SchedulesModule } from './schedules/schedules.module';

@Module({
  imports: [
    // 環境變數
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: `.env.${process.env.NODE_ENV || 'development'}`,
    }),

    // Rate Limiting
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 60 秒
        limit: 100, // 每 60 秒最多 100 次請求
      },
    ]),

    // 排程模組
    ScheduleModule.forRoot(),

    // 資料庫連線（僅建立連線，不建立 Schema）
    // 優先使用 DATABASE_URL（Supabase Pooler 完整連線字串），
    // 否則退回 DB_HOST / DB_PORT / ... 個別環境變數
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const databaseUrl = config.get<string>('DATABASE_URL');
        const base = {
          type: 'postgres' as const,
          autoLoadEntities: true,
          synchronize: false,
          logging: config.get<string>('NODE_ENV') === 'development',
          extra: { family: 4 },
        };
        if (databaseUrl) {
          return {
            ...base,
            url: databaseUrl,
            ssl: { rejectUnauthorized: false },
          };
        }
        return {
          ...base,
          host: config.get<string>('DB_HOST'),
          port: config.get<number>('DB_PORT', 5432),
          username: config.get<string>('DB_USERNAME'),
          password: config.get<string>('DB_PASSWORD'),
          database: config.get<string>('DB_NAME'),
          ssl: config.get<string>('DB_SSL') === 'true' ? { rejectUnauthorized: false } : false,
        };
      },
    }),

    CommonModule,
    AuthModule,
    CompanyModule,
    DepartmentsModule,
    EmployeesModule,
    ShiftsModule,
    LeaveTypesModule,
    LeaveSeniorityModule,
    LeaveBalancesModule,
    HolidaysModule,
    AttendanceModule,
    ApprovalModule,
    NotificationsModule,
    LeaveRequestsModule,
    OvertimeRequestsModule,
    MakeupRequestsModule,
    ReportsModule,
    AnomalyModule,
    AnnouncementsModule,
    SchedulesModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
