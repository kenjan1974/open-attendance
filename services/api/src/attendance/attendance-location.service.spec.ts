import { BusinessException } from '../common/exceptions/business.exception';
import { CompanySettingsService } from '../settings/company-settings.service';
import { CompanySettings } from '../settings/entities/company-settings.entity';
import { GeoFenceService } from './geo-fence.service';
import { AttendanceLocationService } from './attendance-location.service';

describe('AttendanceLocationService 固定 IP 打卡', () => {
  const settings = {
    clockIpAllowlist: '203.0.113.10\n198.51.100.0/24',
    wifiSsid: null,
    lat: null,
    lng: null,
    geoFenceRadius: 100,
  } as CompanySettings;

  function createService(overrides: Partial<CompanySettings> = {}) {
    const companySettings = {
      findSettings: jest.fn().mockResolvedValue({ ...settings, ...overrides }),
    } as unknown as CompanySettingsService;

    const geoFence = {
      isInsideFence: jest.fn().mockReturnValue(true),
      getDistanceToCompany: jest.fn().mockReturnValue(0),
    } as unknown as GeoFenceService;

    return new AttendanceLocationService(geoFence, companySettings);
  }

  it('允許符合清單的固定 IP', async () => {
    const service = createService();

    await expect(
      service.validateLocationAndWifi(
        { method: 'gps', lat: 25, lng: 121, deviceId: 'device-1' },
        '203.0.113.10',
      ),
    ).resolves.toEqual({ method: 'gps' });
  });

  it('允許符合 IPv4 CIDR 的來源 IP', async () => {
    const service = createService();

    await expect(
      service.validateLocationAndWifi(
        { method: 'gps', lat: 25, lng: 121, deviceId: 'device-1' },
        '198.51.100.42',
      ),
    ).resolves.toEqual({ method: 'gps' });
  });

  it('拒絕不在固定 IP 清單內的辦公室打卡', async () => {
    const service = createService();

    await expect(
      service.validateLocationAndWifi(
        { method: 'gps', lat: 25, lng: 121, deviceId: 'device-1' },
        '192.0.2.10',
      ),
    ).rejects.toMatchObject<Partial<BusinessException>>({ code: 'CLOCK_IP_NOT_ALLOWED' });
  });

  it('外勤打卡不套用固定 IP 限制', async () => {
    const service = createService();

    await expect(
      service.validateLocationAndWifi(
        { method: 'remote', isRemote: true, deviceId: 'device-1' },
        '192.0.2.10',
      ),
    ).resolves.toEqual({ method: 'remote' });
  });
});
