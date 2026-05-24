import { Repository } from 'typeorm';
import { Employee } from '../employees/entities/employee.entity';
import { NotificationLog } from './entities/notification-log.entity';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  let employeeRepo: { find: jest.Mock; findOne: jest.Mock };
  let notificationLogRepo: { create: jest.Mock; save: jest.Mock };
  let fcmChannel: { sendBatchWithMeta: jest.Mock; sendWithMeta: jest.Mock };
  let service: NotificationsService;

  beforeEach(() => {
    employeeRepo = {
      find: jest.fn().mockResolvedValue([
        {
          id: 'emp-001',
          empNo: 'E001',
          email: 'a@example.com',
          lineUserId: null,
        },
        {
          id: 'emp-002',
          empNo: 'E002',
          email: null,
          lineUserId: null,
        },
      ]),
      findOne: jest.fn(),
    };
    notificationLogRepo = {
      create: jest.fn((value) => value),
      save: jest.fn().mockResolvedValue({}),
    };
    fcmChannel = {
      sendBatchWithMeta: jest.fn().mockResolvedValue(
        new Map([
          ['emp-001', { success: true, isOverride: false, overrideTarget: null }],
          ['emp-002', { success: false, isOverride: false, overrideTarget: null }],
        ]),
      ),
      sendWithMeta: jest.fn(),
    };

    service = new NotificationsService(
      notificationLogRepo as unknown as Repository<NotificationLog>,
      employeeRepo as unknown as Repository<Employee>,
      { isOverrideEnabled: false, sendWithMeta: jest.fn() } as never,
      fcmChannel as never,
      { send: jest.fn().mockResolvedValue(true) } as never,
    );
  });

  it('sendToMany 會批次查收件人並改用 FCM batch 發送', async () => {
    await service.sendToMany(
      ['emp-001', 'emp-001', 'emp-002'],
      {
        type: 'approval_request',
        requestType: 'leave',
        applicantName: '王小明',
        summary: '2026-04-27 特休',
      },
      'leave',
      '11111111-1111-4111-8111-111111111111',
    );

    expect(employeeRepo.find).toHaveBeenCalledTimes(1);
    expect(employeeRepo.findOne).not.toHaveBeenCalled();
    expect(fcmChannel.sendBatchWithMeta).toHaveBeenCalledWith(
      [
        { employeeId: 'emp-001', empNo: 'E001' },
        { employeeId: 'emp-002', empNo: 'E002' },
      ],
      '請假簽核通知',
      expect.stringContaining('王小明'),
      {
        referenceType: 'leave',
        referenceId: '11111111-1111-4111-8111-111111111111',
        messageType: 'approval_request',
      },
    );
    expect(notificationLogRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        employeeId: 'emp-001',
        channel: 'fcm',
        deliveryStatus: 'sent',
      }),
    );
  });
});
