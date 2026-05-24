import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationLog } from './entities/notification-log.entity';
import { Employee } from '../employees/entities/employee.entity';
import { EmployeeDevice } from '../auth/entities/employee-device.entity';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { LineWebhookController } from './line-webhook.controller';
import { LineChannel } from './channels/line.channel';
import { FcmChannel } from './channels/fcm.channel';
import { EmailChannel } from './channels/email.channel';

@Module({
  imports: [TypeOrmModule.forFeature([NotificationLog, Employee, EmployeeDevice])],
  controllers: [NotificationsController, LineWebhookController],
  providers: [NotificationsService, LineChannel, FcmChannel, EmailChannel],
  exports: [NotificationsService, EmailChannel],
})
export class NotificationsModule {}
