import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LeaveSeniorityRule } from '../leaves/entities/leave-seniority-rule.entity';
import { LeaveSeniorityService } from './leave-seniority.service';
import { LeaveSeniorityController } from './leave-seniority.controller';

@Module({
  imports: [TypeOrmModule.forFeature([LeaveSeniorityRule])],
  controllers: [LeaveSeniorityController],
  providers: [LeaveSeniorityService],
  exports: [LeaveSeniorityService],
})
export class LeaveSeniorityModule {}
