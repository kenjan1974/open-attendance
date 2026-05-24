import { Repository } from 'typeorm';
import { CompanySettingsService } from './company-settings.service';
import { CompanySettings } from './entities/company-settings.entity';

describe('CompanySettingsService', () => {
  let repo: { findOne: jest.Mock; save: jest.Mock };
  let svc: CompanySettingsService;
  const settings = { id: 'cs-001', companyName: 'X' } as unknown as CompanySettings;

  beforeEach(() => {
    repo = { findOne: jest.fn().mockResolvedValue(settings), save: jest.fn() };
    svc = new CompanySettingsService(repo as unknown as Repository<CompanySettings>);
  });

  it('第一次 getSettings 會打 DB，第二次走 cache', async () => {
    await svc.getSettings();
    await svc.getSettings();
    expect(repo.findOne).toHaveBeenCalledTimes(1);
  });

  it('invalidate 後重新打 DB', async () => {
    await svc.getSettings();
    svc.invalidate();
    await svc.getSettings();
    expect(repo.findOne).toHaveBeenCalledTimes(2);
  });

  it('saveSettings 會寫回並 invalidate cache', async () => {
    repo.save.mockResolvedValue(settings);
    await svc.getSettings();
    await svc.saveSettings(settings);
    await svc.getSettings();
    expect(repo.findOne).toHaveBeenCalledTimes(2);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it('getSettings 設定不存在時拋 NotFoundException', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(svc.getSettings()).rejects.toThrow('公司設定不存在');
  });

  it('findSettings 設定不存在時回 null', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(svc.findSettings()).resolves.toBeNull();
  });
});
