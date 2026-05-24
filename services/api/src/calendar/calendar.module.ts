import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Holiday } from '../holidays/entities/holiday.entity';
import { WorkCalendarService } from './work-calendar.service';

/**
 * 工作日曆模組
 * 統一處理工作日 / 假日 / 補班日 / 日期分類等規則。
 * 出勤、報表、異常等模組共用同一服務，避免邏輯散落。
 */
@Module({
  imports: [TypeOrmModule.forFeature([Holiday])],
  providers: [WorkCalendarService],
  exports: [WorkCalendarService],
})
export class CalendarModule {}
