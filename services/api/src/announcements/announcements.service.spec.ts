import { Repository } from 'typeorm';
import { AnnouncementsService } from './announcements.service';
import { Announcement } from './entities/announcement.entity';

describe('AnnouncementsService', () => {
  let repo: {
    find: jest.Mock;
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    delete: jest.Mock;
  };
  let service: AnnouncementsService;

  beforeEach(() => {
    repo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      create: jest.fn((value: Partial<Announcement>) => value),
      save: jest.fn(async (value: Partial<Announcement>) => ({ id: 'ann-1', ...value })),
      delete: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    service = new AnnouncementsService(repo as unknown as Repository<Announcement>);
  });

  it('建立已發布公告時自動補發布時間', async () => {
    await service.create({ title: '公告', content: '內容', isPublished: true });

    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: '公告',
        content: '內容',
        isPublished: true,
        publishedAt: expect.any(Date),
      }),
    );
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it('管理列表依建立時間倒序查詢', async () => {
    await service.findAllForManagement();

    expect(repo.find).toHaveBeenCalledWith({ order: { createdAt: 'DESC' } });
  });

  it('更新不存在公告時拋錯', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(service.update('missing', { title: '新標題' })).rejects.toThrow('公告不存在');
  });
});
