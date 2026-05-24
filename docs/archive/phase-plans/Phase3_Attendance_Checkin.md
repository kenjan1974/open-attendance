# Phase 3：APP 打卡功能

> **所屬專案：** 中小企業差勤管理系統
> **階段目標：** 實作 GPS 定位打卡、Wi-Fi SSID 輔助驗證、外勤打卡（附照片）、即時異常偵測寫入、月曆打卡紀錄頁
> **預估時程：** 2 週（10 個工作天）
> **前置條件：** Phase 2 完成（員工可正常登入、JWT 驗證機制就緒）
> **交付物：** GPS/Wi-Fi/外勤三路徑打卡可正常運作、即時異常寫入 anomaly_records、APP 月曆紀錄可查

---

## 目錄

1. [總覽與每日工作排程建議](#1-總覽與每日工作排程建議)
2. [後端 API 設計（NestJS）](#2-後端-api-設計nestjs)
3. [API Endpoint 總表](#3-api-endpoint-總表)
4. [GPS 圍欄驗證邏輯](#4-gps-圍欄驗證邏輯)
5. [即時異常偵測邏輯](#5-即時異常偵測邏輯)
6. [APP 打卡頁設計（Flutter）](#6-app-打卡頁設計flutter)
7. [APP 月曆紀錄頁設計](#7-app-月曆紀錄頁設計)
8. [邊界情境與防呆設計](#8-邊界情境與防呆設計)
9. [Phase 3 完成檢核](#9-phase-3-完成檢核)

---

## 1. 總覽與每日工作排程建議

Phase 3 是員工最常使用的核心功能。打卡流程涉及設備感測器（GPS、Wi-Fi）、相機（外勤拍照）、即時運算（圍欄判斷、異常偵測），需細心處理各種邊界情境（無 GPS 權限、GPS 精度不足、重複打卡等）。

### 每日工作排程建議

| 天數   | 主要任務                                                                        |
| ------ | ------------------------------------------------------------------------------- |
| Day 1  | 後端：clock-in / clock-out API 骨架、GPS 圍欄驗證邏輯                           |
| Day 2  | 後端：Wi-Fi SSID 驗證、外勤打卡（photo_url 接收）、重複打卡防呆                 |
| Day 3  | 後端：即時異常偵測邏輯（固定班遲到/早退）、anomaly_records 寫入、today 查詢 API |
| Day 4  | 後端：monthly 查詢 API（月曆資料）、測試三種打卡路徑                            |
| Day 5  | Flutter：GPS 定位服務（geolocator）、Wi-Fi SSID 偵測（network_info_plus）       |
| Day 6  | Flutter：主打卡頁 UI（大圓形按鈕）+ 打卡狀態顯示（在圍欄內/外）                 |
| Day 7  | Flutter：外勤打卡流程（詢問 → 拍照 → 上傳 → 打卡）                              |
| Day 8  | Flutter：月曆頁（table_calendar）+ 打卡紀錄顏色標示                             |
| Day 9  | 整合測試（GPS / Wi-Fi / 外勤三路徑完整流程）                                    |
| Day 10 | 邊界處理（無 GPS 權限、無網路、重複打卡、GPS 精度不足）                         |

---

## 2. 後端 API 設計（NestJS）

### 2.1 模組結構

```
src/
└── attendance/
    ├── attendance.module.ts
    ├── attendance.controller.ts
    ├── attendance.service.ts
    ├── anomaly-detection.service.ts    # 即時異常偵測邏輯
    ├── geo-fence.service.ts            # GPS 圍欄計算
    ├── entities/
    │   └── attendance.entity.ts
    └── dto/
        ├── clock-in.dto.ts
        ├── clock-out.dto.ts
        └── attendance-query.dto.ts
```

### 2.2 ClockIn DTO

```typescript
// src/attendance/dto/clock-in.dto.ts
import {
  IsNumber,
  IsOptional,
  IsString,
  IsBoolean,
  IsIn,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class ClockInDto {
  @ApiProperty({ description: "打卡方式", enum: ["gps", "wifi", "remote"] })
  @IsIn(["gps", "wifi", "remote"])
  method: "gps" | "wifi" | "remote";

  @ApiPropertyOptional({ description: "緯度（GPS 打卡必填）" })
  @IsNumber()
  @IsOptional()
  lat?: number;

  @ApiPropertyOptional({ description: "經度（GPS 打卡必填）" })
  @IsNumber()
  @IsOptional()
  lng?: number;

  @ApiPropertyOptional({ description: "Wi-Fi SSID" })
  @IsString()
  @IsOptional()
  wifiSsid?: string;

  @ApiPropertyOptional({ description: "是否外勤打卡" })
  @IsBoolean()
  @IsOptional()
  isRemote?: boolean;

  @ApiPropertyOptional({ description: "外勤照片 URL（Supabase Storage）" })
  @IsString()
  @IsOptional()
  photoUrl?: string;
}
```

### 2.3 AttendanceService 核心邏輯

```typescript
// src/attendance/attendance.service.ts（節錄）
@Injectable()
export class AttendanceService {
  constructor(
    @InjectRepository(Attendance)
    private readonly attendanceRepository: Repository<Attendance>,
    @InjectRepository(CompanySettings)
    private readonly companySettingsRepository: Repository<CompanySettings>,
    private readonly geoFenceService: GeoFenceService,
    private readonly anomalyDetectionService: AnomalyDetectionService,
  ) {}

  async clockIn(employeeId: string, dto: ClockInDto): Promise<Attendance> {
    const today = new Date().toISOString().split("T")[0]; // 'YYYY-MM-DD'

    // 防重複打卡
    const existing = await this.attendanceRepository.findOne({
      where: { employeeId, date: today },
    });
    if (existing?.clockIn) {
      throw new ConflictException("今日已打上班卡");
    }

    // GPS 圍欄驗證（method=gps 且非外勤時）
    if (dto.method === "gps" && !dto.isRemote) {
      const settings = await this.companySettingsRepository.findOne({
        where: {},
        order: { createdAt: "DESC" },
      });

      if (settings?.lat && settings?.lng && dto.lat && dto.lng) {
        const isInFence = this.geoFenceService.isInsideFence(
          { lat: dto.lat, lng: dto.lng },
          { lat: settings.lat, lng: settings.lng },
          settings.geoFenceRadius,
        );

        if (!isInFence) {
          throw new BadRequestException(
            "您不在公司範圍內，請確認位置後重試，或選擇外勤打卡",
          );
        }
      }
    }

    // Wi-Fi SSID 驗證（method=wifi 且非外勤時）
    if (dto.method === "wifi" && !dto.isRemote) {
      const settings = await this.companySettingsRepository.findOne({
        where: {},
        order: { createdAt: "DESC" },
      });

      if (settings?.wifiSsid && dto.wifiSsid !== settings.wifiSsid) {
        throw new BadRequestException("Wi-Fi 不符合，請連接公司網路後重試");
      }
    }

    // 取得員工班別
    const employee = await this.employeeRepository.findOne({
      where: { id: employeeId },
      relations: ["shift"],
    });

    // 建立或更新打卡記錄
    const clockInTime = new Date();
    let attendance =
      existing ??
      this.attendanceRepository.create({
        employeeId,
        date: today,
        shiftId: employee?.shiftId,
      });

    attendance.clockIn = clockInTime;
    attendance.clockInLat = dto.lat ?? null;
    attendance.clockInLng = dto.lng ?? null;
    attendance.clockInMethod = dto.method;
    attendance.isRemote = dto.isRemote ?? false;
    attendance.photoUrl = dto.photoUrl ?? null;

    const saved = await this.attendanceRepository.save(attendance);

    // 即時異常偵測（上班打卡後）
    await this.anomalyDetectionService.detectOnClockIn(
      saved,
      employee?.shift ?? null,
    );

    return saved;
  }

  async clockOut(employeeId: string, dto: ClockOutDto): Promise<Attendance> {
    const today = new Date().toISOString().split("T")[0];

    const attendance = await this.attendanceRepository.findOne({
      where: { employeeId, date: today },
    });

    if (!attendance) {
      throw new BadRequestException("尚未打上班卡，無法打下班卡");
    }
    if (attendance.clockOut) {
      throw new ConflictException("今日已打下班卡");
    }

    // GPS 圍欄 / Wi-Fi 驗證（同 clockIn 邏輯）
    // ... （略，與 clockIn 相同驗證邏輯）

    attendance.clockOut = new Date();
    attendance.clockOutLat = dto.lat ?? null;
    attendance.clockOutLng = dto.lng ?? null;
    attendance.clockOutMethod = dto.method;

    const saved = await this.attendanceRepository.save(attendance);

    // 即時異常偵測（下班打卡後）
    const employee = await this.employeeRepository.findOne({
      where: { id: employeeId },
      relations: ["shift"],
    });
    await this.anomalyDetectionService.detectOnClockOut(
      saved,
      employee?.shift ?? null,
    );

    return saved;
  }

  async getToday(employeeId: string): Promise<TodayAttendanceResponse> {
    const today = new Date().toISOString().split("T")[0];
    const attendance = await this.attendanceRepository.findOne({
      where: { employeeId, date: today },
      relations: ["shift"],
    });

    return {
      date: today,
      clockIn: attendance?.clockIn ?? null,
      clockOut: attendance?.clockOut ?? null,
      clockInMethod: attendance?.clockInMethod ?? null,
      clockOutMethod: attendance?.clockOutMethod ?? null,
      isRemote: attendance?.isRemote ?? false,
      status: attendance?.status ?? "not_clocked",
    };
  }

  async getMonthly(
    employeeId: string,
    year: number,
    month: number,
  ): Promise<MonthlyAttendanceResponse> {
    const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
    const endDate = new Date(year, month, 0).toISOString().split("T")[0];

    const records = await this.attendanceRepository.find({
      where: {
        employeeId,
        date: Between(startDate, endDate),
      },
      order: { date: "ASC" },
    });

    return {
      year,
      month,
      records: records.map((r) => ({
        date: r.date,
        clockIn: r.clockIn,
        clockOut: r.clockOut,
        status: r.status,
        isRemote: r.isRemote,
      })),
    };
  }
}
```

---

## 3. API Endpoint 總表

| Method | Path                    | 說明                                   | Auth 需求   |
| ------ | ----------------------- | -------------------------------------- | ----------- |
| POST   | `/attendance/clock-in`  | 上班打卡                               | JWT（員工） |
| POST   | `/attendance/clock-out` | 下班打卡                               | JWT（員工） |
| GET    | `/attendance/today`     | 查詢當日打卡狀態                       | JWT（員工） |
| GET    | `/attendance/monthly`   | 查詢當月打卡列表（?year=2026&month=2） | JWT（員工） |

### Request / Response 範例

**POST /attendance/clock-in**

```json
// Request（GPS 打卡）
{
  "method": "gps",
  "lat": 25.0478,
  "lng": 121.5319
}

// Request（Wi-Fi 打卡）
{
  "method": "wifi",
  "wifiSsid": "CompanyWifi"
}

// Request（外勤打卡）
{
  "method": "gps",
  "lat": 25.1234,
  "lng": 121.4567,
  "isRemote": true,
  "photoUrl": "https://xxx.supabase.co/storage/v1/object/public/remote-photos/xxx.jpg"
}

// Response 200（成功）
{
  "success": true,
  "data": {
    "id": "uuid",
    "date": "2026-02-26",
    "clockIn": "2026-02-26T09:02:00Z",
    "clockInMethod": "gps",
    "isRemote": false,
    "status": "normal"
  }
}

// Response 400（不在圍欄內）
{
  "success": false,
  "error": "您不在公司範圍內，請確認位置後重試，或選擇外勤打卡"
}

// Response 409（重複打卡）
{
  "success": false,
  "error": "今日已打上班卡"
}
```

**GET /attendance/today**

```json
// Response 200
{
  "success": true,
  "data": {
    "date": "2026-02-26",
    "clockIn": "2026-02-26T09:02:00Z",
    "clockOut": null,
    "clockInMethod": "gps",
    "clockOutMethod": null,
    "isRemote": false,
    "status": "normal"
  }
}
```

**GET /attendance/monthly?year=2026&month=2**

```json
// Response 200
{
  "success": true,
  "data": {
    "year": 2026,
    "month": 2,
    "records": [
      {
        "date": "2026-02-01",
        "clockIn": "2026-02-01T09:00:00Z",
        "clockOut": "2026-02-01T18:05:00Z",
        "status": "normal",
        "isRemote": false
      },
      {
        "date": "2026-02-25",
        "clockIn": "2026-02-25T09:18:00Z",
        "clockOut": "2026-02-25T18:02:00Z",
        "status": "late",
        "isRemote": false
      }
    ]
  }
}
```

---

## 4. GPS 圍欄驗證邏輯

### 4.1 Haversine 距離計算

```typescript
// src/attendance/geo-fence.service.ts
import { Injectable } from "@nestjs/common";

interface Coordinate {
  lat: number;
  lng: number;
}

@Injectable()
export class GeoFenceService {
  /**
   * 計算兩點間 GPS 距離（Haversine 公式，單位：公尺）
   */
  private calculateDistance(point1: Coordinate, point2: Coordinate): number {
    const R = 6371000; // 地球半徑（公尺）
    const dLat = this.toRad(point2.lat - point1.lat);
    const dLng = this.toRad(point2.lng - point1.lng);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(point1.lat)) *
        Math.cos(this.toRad(point2.lat)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private toRad(degrees: number): number {
    return (degrees * Math.PI) / 180;
  }

  /**
   * 判斷是否在公司圍欄內
   * @param userLocation 使用者目前位置
   * @param companyLocation 公司位置
   * @param radiusMeters 圍欄半徑（公尺），預設 100m
   */
  isInsideFence(
    userLocation: Coordinate,
    companyLocation: Coordinate,
    radiusMeters: number = 100,
  ): boolean {
    const distance = this.calculateDistance(userLocation, companyLocation);
    return distance <= radiusMeters;
  }

  /**
   * 取得距離（供前端顯示「距公司 XXX 公尺」）
   */
  getDistanceToCompany(
    userLocation: Coordinate,
    companyLocation: Coordinate,
  ): number {
    return Math.round(this.calculateDistance(userLocation, companyLocation));
  }
}
```

---

## 5. 即時異常偵測邏輯

> 完整規則定義見：`docs/specs/attendance-rules.md`

### 5.1 異常偵測規則說明

| 班別類型 | 打卡動作  | 偵測邏輯                                                                      | 異常類型                     |
| -------- | --------- | ----------------------------------------------------------------------------- | ---------------------------- |
| fixed    | clock-in  | `clockIn > startTime + flexMinutes`（flexMinutes 為彈性容許分鐘，全天班設 5） | `late`                       |
| fixed    | clock-in  | `clockIn < startTime`（提早到班）                                             | 計算彈性應下班時間，不算異常 |
| fixed    | clock-out | `clockOut < 應下班時間`                                                       | `early_leave`                |
| fixed    | clock-out | `clockOut > 19:00:00`                                                         | `overtime`（加班）           |
| flexible | clock-out | `(clockOut - clockIn) < minHours * 3600`                                      | `insufficient_hours`         |

**應下班時間計算（固定班）：**

- `clockIn < startTime`（提早）→ 應下班 = `clockIn + 9.5 小時`
- `clockIn >= startTime`（準時或遲到）→ 應下班 = `shift.endTime`（固定）

**異常基數計算：**

- 遲到基數 = `ceil((clockIn - startTime) / 30 分鐘)`（以 startTime 為基準，非 startTime + flexMinutes）
- 早退基數 = `ceil((應下班時間 - clockOut) / 30 分鐘)`
- 單日上限：16 基數

### 5.2 AnomalyDetectionService 實作

```typescript
// src/attendance/anomaly-detection.service.ts
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { AnomalyRecord } from "../anomaly/entities/anomaly-record.entity";
import { Attendance } from "./entities/attendance.entity";
import { Shift } from "../shifts/entities/shift.entity";

const WORK_SESSION_HOURS = 9.5; // 8 小時班 + 1.5 小時午休
const OVERTIME_START_HOUR = 19; // 19:00 後才算加班
const OVERTIME_MAX_HOURS = 4;
const MEAL_ALLOWANCE_MIN_HOURS = 2; // 加班 >= 2h 給誤餐費
const ANOMALY_UNIT_MINUTES = 30; // 每 30 分鐘 1 基數

@Injectable()
export class AnomalyDetectionService {
  constructor(
    @InjectRepository(AnomalyRecord)
    private readonly anomalyRepository: Repository<AnomalyRecord>,
  ) {}

  /**
   * 上班打卡後的即時偵測：
   * 1. 遲到判斷（超過 startTime + flexMinutes）
   * 2. 計算並快取應下班時間（提早到班時為 clockIn + 9.5h）
   */
  async detectOnClockIn(
    attendance: Attendance,
    shift: Shift | null,
  ): Promise<void> {
    if (!shift || shift.shiftType !== "fixed") return;
    if (!shift.startTime || attendance.clockIn === null) return;

    const clockInTime = attendance.clockIn;
    const [startHour, startMin] = shift.startTime.split(":").map(Number);

    // 標準上班時間（用於基數計算基準）
    const standardStart = new Date(clockInTime);
    standardStart.setHours(startHour, startMin, 0, 0);

    // 容許上班時間（含彈性分鐘，用於判斷是否遲到）
    const allowedStart = new Date(standardStart);
    allowedStart.setMinutes(
      allowedStart.getMinutes() + (shift.flexMinutes ?? 0),
    );

    if (clockInTime > allowedStart) {
      // 遲到，基數從 standardStart 起算（非 allowedStart）
      const lateMinutes = Math.ceil(
        (clockInTime.getTime() - standardStart.getTime()) / 60000,
      );
      const units = Math.ceil(lateMinutes / ANOMALY_UNIT_MINUTES);

      await this.anomalyRepository.save({
        employeeId: attendance.employeeId,
        date: attendance.date,
        anomalyType: "late",
        severity: units >= 2 ? "critical" : "warning",
        description: `遲到 ${units} 基數（${lateMinutes} 分鐘）（應到：${shift.startTime}，實到：${this.formatTime(clockInTime)}）`,
        detectedAt: new Date(),
        status: "pending",
      });
    }

    // 計算並回存應下班時間（供 detectOnClockOut 使用）
    // 提早到班：clockIn + 9.5h；準時/遲到：endTime
    const requiredClockOut =
      clockInTime < standardStart
        ? new Date(clockInTime.getTime() + WORK_SESSION_HOURS * 3600 * 1000)
        : null; // null 代表使用 shift.endTime

    // 將應下班時間回存至 attendance 的 remark 或額外欄位（實作時視 Entity 設計決定）
    // attendance.requiredClockOut = requiredClockOut ?? shift.endTime;
  }

  /**
   * 下班打卡後的即時偵測：
   * 1. 早退判斷
   * 2. 加班判斷（>19:00）
   */
  async detectOnClockOut(
    attendance: Attendance,
    shift: Shift | null,
  ): Promise<void> {
    if (!shift) return;

    if (shift.shiftType === "fixed") {
      if (!shift.endTime || !attendance.clockOut || !attendance.clockIn) return;

      const clockOutTime = attendance.clockOut;
      const clockInTime = attendance.clockIn;
      const [startHour, startMin] = shift.startTime!.split(":").map(Number);
      const [endHour, endMin] = shift.endTime.split(":").map(Number);

      // 計算應下班時間
      const standardStart = new Date(clockInTime);
      standardStart.setHours(startHour, startMin, 0, 0);

      let requiredClockOut: Date;
      if (clockInTime < standardStart) {
        // 提早到班：應下班 = 刷卡時間 + 9.5 小時
        requiredClockOut = new Date(
          clockInTime.getTime() + WORK_SESSION_HOURS * 3600 * 1000,
        );
      } else {
        // 準時或遲到：應下班 = shift.endTime
        requiredClockOut = new Date(clockOutTime);
        requiredClockOut.setHours(endHour, endMin, 0, 0);
      }

      // 早退偵測
      if (clockOutTime < requiredClockOut) {
        const earlyMinutes = Math.ceil(
          (requiredClockOut.getTime() - clockOutTime.getTime()) / 60000,
        );
        const units = Math.ceil(earlyMinutes / ANOMALY_UNIT_MINUTES);

        await this.anomalyRepository.save({
          employeeId: attendance.employeeId,
          date: attendance.date,
          anomalyType: "early_leave",
          severity: units >= 2 ? "critical" : "warning",
          description: `早退 ${units} 基數（${earlyMinutes} 分鐘）（應離：${this.formatTime(requiredClockOut)}，實離：${this.formatTime(clockOutTime)}）`,
          detectedAt: new Date(),
          status: "pending",
        });
      }

      // 加班偵測（>19:00）
      const overtimeStart = new Date(clockOutTime);
      overtimeStart.setHours(OVERTIME_START_HOUR, 0, 0, 0);

      if (clockOutTime > overtimeStart) {
        const overtimeMinutes =
          (clockOutTime.getTime() - overtimeStart.getTime()) / 60000;
        const overtimeHours = Math.min(
          OVERTIME_MAX_HOURS,
          Math.floor(overtimeMinutes / 60),
        );

        if (overtimeHours >= 1) {
          const mealAllowance =
            overtimeHours >= MEAL_ALLOWANCE_MIN_HOURS ? 200 : 0;
          await this.anomalyRepository.save({
            employeeId: attendance.employeeId,
            date: attendance.date,
            anomalyType: "overtime",
            severity: "warning",
            description: `加班 ${overtimeHours} 小時${mealAllowance > 0 ? `，誤餐費 $${mealAllowance}` : ""}（下班：${this.formatTime(clockOutTime)}）`,
            detectedAt: new Date(),
            status: "pending",
          });
        }
      }
    }

    if (shift.shiftType === "flexible") {
      if (!shift.minHours || !attendance.clockIn || !attendance.clockOut)
        return;

      const workedMs =
        attendance.clockOut.getTime() - attendance.clockIn.getTime();
      const workedHours = workedMs / (1000 * 60 * 60);

      if (workedHours < shift.minHours) {
        const shortMinutes = Math.round((shift.minHours - workedHours) * 60);
        await this.anomalyRepository.save({
          employeeId: attendance.employeeId,
          date: attendance.date,
          anomalyType: "insufficient_hours",
          severity: "warning",
          description: `工時不足 ${shortMinutes} 分鐘（最低工時 ${shift.minHours}h，實際 ${workedHours.toFixed(2)}h）`,
          detectedAt: new Date(),
          status: "pending",
        });
      }
    }
  }

  private formatTime(date: Date): string {
    return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  }
}
```

---

## 6. APP 打卡頁設計（Flutter）

### 6.1 依賴套件安裝

```bash
# 在 pubspec.yaml 加入（Phase 0 已有部分）
geolocator: ^12.0.0           # GPS 定位
network_info_plus: ^6.0.0     # Wi-Fi SSID 取得
image_picker: ^1.1.2          # 相機拍照
permission_handler: ^11.3.1   # 權限請求（Phase 0 已有）
```

```yaml
# android/app/src/main/AndroidManifest.xml 需加入：
# <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
# <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
# <uses-permission android:name="android.permission.CAMERA" />

# ios/Runner/Info.plist 需加入：
# NSLocationWhenInUseUsageDescription
# NSCameraUsageDescription
```

### 6.2 打卡服務（LocationService）

```dart
// lib/services/location_service.dart
import 'package:geolocator/geolocator.dart';

class LocationService {
  Future<Position?> getCurrentPosition() async {
    final serviceEnabled = await Geolocator.isLocationServiceEnabled();
    if (!serviceEnabled) return null;

    LocationPermission permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
      if (permission == LocationPermission.denied) return null;
    }

    if (permission == LocationPermission.deniedForever) return null;

    return Geolocator.getCurrentPosition(
      locationSettings: const LocationSettings(
        accuracy: LocationAccuracy.high,
        timeLimit: Duration(seconds: 10),
      ),
    );
  }

  /// 計算兩點距離（公尺）
  double calculateDistance(
    double lat1, double lng1,
    double lat2, double lng2,
  ) {
    return Geolocator.distanceBetween(lat1, lng1, lat2, lng2);
  }
}
```

### 6.3 主打卡頁 UI

```dart
// lib/screens/checkin_screen.dart
class CheckinScreen extends ConsumerStatefulWidget {
  @override
  ConsumerState<CheckinScreen> createState() => _CheckinScreenState();
}

class _CheckinScreenState extends ConsumerState<CheckinScreen>
    with SingleTickerProviderStateMixin {
  late AnimationController _pulseController;
  Position? _currentPosition;
  String? _wifiSsid;
  bool _isInFence = false;
  bool _isLoading = false;
  double? _distanceToCompany;

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 2),
    )..repeat(reverse: true);
    _initLocationAndWifi();
  }

  Future<void> _initLocationAndWifi() async {
    final locationService = ref.read(locationServiceProvider);
    final wifiService = ref.read(wifiServiceProvider);
    final companySettings = ref.read(companySettingsProvider);

    final position = await locationService.getCurrentPosition();
    final ssid = await wifiService.getCurrentSsid();

    if (mounted) {
      setState(() {
        _currentPosition = position;
        _wifiSsid = ssid;
      });

      if (position != null && companySettings != null) {
        final distance = locationService.calculateDistance(
          position.latitude, position.longitude,
          companySettings.lat, companySettings.lng,
        );
        setState(() {
          _distanceToCompany = distance;
          _isInFence = distance <= (companySettings.geoFenceRadius ?? 100);
        });
      }

      // Wi-Fi 也可判斷圍欄
      if (companySettings?.wifiSsid != null && ssid == companySettings!.wifiSsid) {
        setState(() => _isInFence = true);
      }
    }
  }

  Future<void> _handleClockin() async {
    final todayStatus = ref.read(todayAttendanceProvider);
    final isRemote = !_isInFence;

    if (isRemote) {
      // 外勤打卡流程
      final confirmed = await _showRemoteCheckInDialog();
      if (!confirmed) return;
    }

    setState(() => _isLoading = true);

    try {
      final method = _wifiSsid != null && _isInFence ? 'wifi' : 'gps';

      await ref.read(attendanceServiceProvider).clockIn(
        method: method,
        lat: _currentPosition?.latitude,
        lng: _currentPosition?.longitude,
        wifiSsid: _wifiSsid,
        isRemote: isRemote,
      );

      _showSuccessAnimation('上班打卡成功！');
      ref.invalidate(todayAttendanceProvider);
    } on AttendanceException catch (e) {
      _showErrorMessage(e.message);
    } finally {
      setState(() => _isLoading = false);
    }
  }

  Future<bool> _showRemoteCheckInDialog() async {
    return await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('外勤打卡'),
        content: const Text('目前不在公司範圍內，確定要進行外勤打卡嗎？\n外勤打卡需拍照確認。'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('取消'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('外勤打卡'),
          ),
        ],
      ),
    ) ?? false;
  }

  void _showSuccessAnimation(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            const Icon(Icons.check_circle, color: Colors.white),
            const SizedBox(width: 8),
            Text(message),
          ],
        ),
        backgroundColor: Colors.green,
        duration: const Duration(seconds: 3),
      ),
    );
  }

  void _showErrorMessage(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: Colors.red,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final todayStatus = ref.watch(todayAttendanceProvider);
    final hasClockedIn = todayStatus?.clockIn != null;
    final hasClockedOut = todayStatus?.clockOut != null;

    return Scaffold(
      appBar: AppBar(title: const Text('打卡')),
      body: Column(
        children: [
          // GPS 狀態指示器
          _buildLocationStatus(),
          const Spacer(),
          // 主打卡按鈕
          Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                // 狀態文字
                Text(
                  hasClockedIn && hasClockedOut
                    ? '今日已完成打卡'
                    : hasClockedIn
                      ? '已打上班卡，點擊打下班卡'
                      : '點擊上班打卡',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const SizedBox(height: 24),
                // 大圓形按鈕
                AnimatedBuilder(
                  animation: _pulseController,
                  builder: (context, child) {
                    final scale = _isInFence
                      ? 1.0 + (_pulseController.value * 0.05)
                      : 1.0;
                    return Transform.scale(
                      scale: scale,
                      child: child,
                    );
                  },
                  child: GestureDetector(
                    onTap: _isLoading || hasClockedOut
                      ? null
                      : (hasClockedIn ? _handleClockout : _handleClockin),
                    child: Container(
                      width: 160,
                      height: 160,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: hasClockedOut
                          ? Colors.grey
                          : (hasClockedIn ? Colors.orange : Colors.green),
                        boxShadow: [
                          BoxShadow(
                            color: (hasClockedIn ? Colors.orange : Colors.green)
                              .withOpacity(0.4),
                            blurRadius: 20,
                            spreadRadius: 5,
                          ),
                        ],
                      ),
                      child: Center(
                        child: _isLoading
                          ? const CircularProgressIndicator(color: Colors.white)
                          : Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(
                                  hasClockedOut
                                    ? Icons.check
                                    : (hasClockedIn
                                      ? Icons.logout
                                      : Icons.login),
                                  color: Colors.white,
                                  size: 48,
                                ),
                                Text(
                                  hasClockedOut
                                    ? '完成'
                                    : (hasClockedIn ? '下班' : '上班'),
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 20,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ],
                            ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const Spacer(),
          // 今日打卡時間顯示
          _buildTodayStatus(todayStatus),
          const SizedBox(height: 32),
        ],
      ),
    );
  }

  Widget _buildLocationStatus() {
    return Container(
      padding: const EdgeInsets.all(16),
      color: _isInFence ? Colors.green.shade50 : Colors.orange.shade50,
      child: Row(
        children: [
          Icon(
            _isInFence ? Icons.location_on : Icons.location_off,
            color: _isInFence ? Colors.green : Colors.orange,
          ),
          const SizedBox(width: 8),
          Text(
            _isInFence
              ? '在公司範圍內 ✓'
              : _distanceToCompany != null
                ? '距公司 ${_distanceToCompany!.toStringAsFixed(0)} 公尺（外勤模式）'
                : '正在定位...',
            style: TextStyle(
              color: _isInFence ? Colors.green.shade700 : Colors.orange.shade700,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTodayStatus(TodayAttendance? status) {
    if (status == null) return const SizedBox.shrink();

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceAround,
        children: [
          _buildTimeCard(
            '上班',
            status.clockIn != null
              ? TimeOfDay.fromDateTime(status.clockIn!).format(context)
              : '--:--',
            Icons.login,
          ),
          _buildTimeCard(
            '下班',
            status.clockOut != null
              ? TimeOfDay.fromDateTime(status.clockOut!).format(context)
              : '--:--',
            Icons.logout,
          ),
        ],
      ),
    );
  }

  Widget _buildTimeCard(String label, String time, IconData icon) {
    return Column(
      children: [
        Icon(icon, color: Colors.grey),
        const SizedBox(height: 4),
        Text(label, style: const TextStyle(color: Colors.grey, fontSize: 12)),
        Text(time, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
      ],
    );
  }

  @override
  void dispose() {
    _pulseController.dispose();
    super.dispose();
  }
}
```

### 6.4 外勤打卡（拍照 + 上傳）

```dart
// lib/services/remote_checkin_service.dart
import 'package:image_picker/image_picker.dart';
import 'dart:io';

class RemoteCheckinService {
  final ImagePicker _picker = ImagePicker();
  final AttendanceApiService _api;
  final SupabaseStorageService _storage;

  RemoteCheckinService(this._api, this._storage);

  Future<void> performRemoteCheckin({
    required String method,
    required double? lat,
    required double? lng,
    required bool isClockIn,
  }) async {
    // 1. 拍照
    final photo = await _picker.pickImage(
      source: ImageSource.camera,
      imageQuality: 70,  // 壓縮品質
    );

    if (photo == null) throw Exception('已取消拍照');

    // 2. 上傳至 Supabase Storage
    final photoUrl = await _storage.uploadAttendancePhoto(
      file: File(photo.path),
      employeeId: 'current',  // 由服務層填入
    );

    // 3. 打卡
    if (isClockIn) {
      await _api.clockIn(
        method: method,
        lat: lat,
        lng: lng,
        isRemote: true,
        photoUrl: photoUrl,
      );
    } else {
      await _api.clockOut(
        method: method,
        lat: lat,
        lng: lng,
        photoUrl: photoUrl,
      );
    }
  }
}
```

---

## 7. APP 月曆紀錄頁設計

### 7.1 依賴套件

```yaml
table_calendar: ^3.1.2 # 月曆元件
```

### 7.2 打卡狀態顏色標示

| 狀態                 | 顏色   | 說明     |
| -------------------- | ------ | -------- |
| `normal`             | 綠色   | 正常出勤 |
| `late`               | 黃色   | 遲到     |
| `early_leave`        | 橙色   | 早退     |
| `absent`             | 紅色   | 缺席     |
| `insufficient_hours` | 橙色   | 時數不足 |
| 假日 / 休假          | 灰色   | 不需打卡 |
| 未來日期             | 無標記 | 尚未到來 |

### 7.3 月曆頁實作

```dart
// lib/screens/attendance_calendar_screen.dart
class AttendanceCalendarScreen extends ConsumerStatefulWidget {
  @override
  ConsumerState<AttendanceCalendarScreen> createState() =>
      _AttendanceCalendarScreenState();
}

class _AttendanceCalendarScreenState
    extends ConsumerState<AttendanceCalendarScreen> {
  DateTime _focusedDay = DateTime.now();
  DateTime? _selectedDay;

  Color _getStatusColor(String? status) {
    switch (status) {
      case 'normal':            return Colors.green;
      case 'late':              return Colors.yellow.shade700;
      case 'early_leave':       return Colors.orange;
      case 'absent':            return Colors.red;
      case 'insufficient_hours': return Colors.orange;
      default:                  return Colors.grey.shade300;
    }
  }

  @override
  Widget build(BuildContext context) {
    final monthlyData = ref.watch(
      monthlyAttendanceProvider(_focusedDay.year, _focusedDay.month),
    );

    return Scaffold(
      appBar: AppBar(title: const Text('出勤紀錄')),
      body: Column(
        children: [
          TableCalendar(
            firstDay: DateTime(2024),
            lastDay: DateTime.now().add(const Duration(days: 30)),
            focusedDay: _focusedDay,
            selectedDayPredicate: (day) => isSameDay(_selectedDay, day),
            onDaySelected: (selectedDay, focusedDay) {
              setState(() {
                _selectedDay = selectedDay;
                _focusedDay = focusedDay;
              });
            },
            onPageChanged: (focusedDay) {
              setState(() => _focusedDay = focusedDay);
            },
            calendarBuilders: CalendarBuilders(
              markerBuilder: (context, date, events) {
                final dateStr = '${date.year}-'
                  '${String(date.month).padStart(2, '0')}-'
                  '${String(date.day).padStart(2, '0')}';

                final record = monthlyData.value?.records
                    .where((r) => r.date == dateStr)
                    .firstOrNull;

                if (record == null || date.isAfter(DateTime.now())) {
                  return null;
                }

                return Positioned(
                  bottom: 1,
                  child: Container(
                    width: 8,
                    height: 8,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: _getStatusColor(record.status),
                    ),
                  ),
                );
              },
            ),
          ),
          // 選中日期的詳細資訊
          if (_selectedDay != null) _buildSelectedDayDetail(monthlyData),
        ],
      ),
    );
  }

  Widget _buildSelectedDayDetail(AsyncValue<MonthlyAttendance?> monthlyData) {
    final dateStr = '${_selectedDay!.year}-'
      '${String(_selectedDay!.month).padStart(2, '0')}-'
      '${String(_selectedDay!.day).padStart(2, '0')}';

    final record = monthlyData.value?.records
        .where((r) => r.date == dateStr)
        .firstOrNull;

    return Card(
      margin: const EdgeInsets.all(16),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              '${_selectedDay!.year}/${_selectedDay!.month}/${_selectedDay!.day}',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const Divider(),
            if (record != null) ...[
              ListTile(
                leading: const Icon(Icons.login, color: Colors.green),
                title: const Text('上班時間'),
                trailing: Text(
                  record.clockIn != null
                    ? TimeOfDay.fromDateTime(record.clockIn!).format(context)
                    : '無記錄',
                ),
              ),
              ListTile(
                leading: const Icon(Icons.logout, color: Colors.orange),
                title: const Text('下班時間'),
                trailing: Text(
                  record.clockOut != null
                    ? TimeOfDay.fromDateTime(record.clockOut!).format(context)
                    : '無記錄',
                ),
              ),
              if (record.isRemote)
                const ListTile(
                  leading: Icon(Icons.work_off, color: Colors.blue),
                  title: Text('外勤打卡'),
                ),
            ] else
              const Center(child: Text('本日無打卡紀錄')),
          ],
        ),
      ),
    );
  }
}
```

---

## 8. 邊界情境與防呆設計

### 8.1 無 GPS 權限

```dart
// 在打卡前檢查權限
final permission = await Geolocator.checkPermission();
if (permission == LocationPermission.denied ||
    permission == LocationPermission.deniedForever) {
  _showPermissionDialog();
  return;
}

// 顯示引導對話框
void _showPermissionDialog() {
  showDialog(
    context: context,
    builder: (ctx) => AlertDialog(
      title: const Text('需要位置權限'),
      content: const Text('打卡需要存取您的位置，請在設定中允許。'),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(ctx),
          child: const Text('取消'),
        ),
        ElevatedButton(
          onPressed: () {
            Navigator.pop(ctx);
            Geolocator.openAppSettings();
          },
          child: const Text('前往設定'),
        ),
      ],
    ),
  );
}
```

### 8.2 GPS 精度不足

```dart
// 取得 GPS 時加入精度判斷
final position = await Geolocator.getCurrentPosition(
  locationSettings: const LocationSettings(
    accuracy: LocationAccuracy.high,
  ),
);

if (position.accuracy > 50) {  // 精度 > 50 公尺視為不足
  _showWarning('GPS 精度不足（誤差 ${position.accuracy.toInt()} 公尺），建議移至空曠處重試');
  // 允許繼續打卡，但 log accuracy 值（後端可用於審計）
}
```

### 8.3 無網路處理

```dart
// 打卡前檢查網路
final connectivity = await Connectivity().checkConnectivity();
if (connectivity == ConnectivityResult.none) {
  _showErrorMessage('無網路連線，請確認網路後重試');
  return;
}
```

### 8.4 後端防呆清單

| 情境                     | 後端處理                                        |
| ------------------------ | ----------------------------------------------- |
| 重複打上班卡             | 回傳 409 Conflict `今日已打上班卡`              |
| 先打下班卡（無上班卡）   | 回傳 400 Bad Request `尚未打上班卡`             |
| 下班時間早於上班時間     | 回傳 400 Bad Request `下班時間不得早於上班時間` |
| 跨日打卡（超過 00:00）   | 依 date 欄位判斷，僅允許當天日期                |
| GPS 座標異常（超範圍值） | dto 驗證：lat -90~90, lng -180~180              |

---

## 9. Phase 3 完成檢核

### 9.1 後端 API 檢核清單

| #   | 檢核項目                                        | 驗證方式                                  | 通過 |
| --- | ----------------------------------------------- | ----------------------------------------- | ---- |
| 1   | GPS 打卡（在圍欄內）成功                        | 傳入公司座標範圍內的 lat/lng              | ☐    |
| 2   | GPS 打卡（圍欄外）被拒絕                        | 傳入遠離公司的 lat/lng                    | ☐    |
| 3   | Wi-Fi 打卡（SSID 符合）成功                     | 傳入正確 SSID                             | ☐    |
| 4   | Wi-Fi 打卡（SSID 不符）被拒絕                   | 傳入錯誤 SSID                             | ☐    |
| 5   | 外勤打卡（isRemote=true）跳過圍欄驗證           | 傳入任意座標 + isRemote=true              | ☐    |
| 6   | 重複打上班卡回傳 409                            | 連打兩次 clock-in                         | ☐    |
| 7   | 無上班卡打下班卡回傳 400                        | 直接 clock-out                            | ☐    |
| 8   | 09:35:00 打卡 → 不算遲到（5 分鐘彈性內）        | flexMinutes=5 的班別                      | ☐    |
| 9   | 09:35:01 打卡 → 遲到 1 基數（基準 09:30）       | flexMinutes=5 的班別                      | ☐    |
| 10  | 08:00 打卡 → 應下班時間為 17:30（+9.5h）        | 提早到班情境                              | ☐    |
| 11  | 09:30 打卡，17:30 下班 → 早退 2 基數            | 應下班 18:30，早 60 分鐘                  | ☐    |
| 12  | 21:30 下班 → 加班 2 小時，anomaly overtime 記錄 | 超過 19:00 且足 2 小時                    | ☐    |
| 13  | 19:30 下班 → 不算加班（不足 1 小時）            | 19:00~20:00 不足 1 小時                   | ☐    |
| 14  | 早退後 anomaly_records 有新記錄                 | 傳入應下班時間前的打卡                    | ☐    |
| 15  | flexible 班時數不足後有 anomaly 記錄            | 工作時數低於 min_hours                    | ☐    |
| 11  | 月曆查詢回傳當月所有記錄                        | GET /attendance/monthly?year=2026&month=2 | ☐    |
| 12  | 今日查詢回傳正確狀態                            | GET /attendance/today                     | ☐    |

### 9.2 Flutter APP 檢核清單

| #   | 檢核項目                                   | 驗證方式              | 通過 |
| --- | ------------------------------------------ | --------------------- | ---- |
| 1   | APP 啟動後顯示 GPS 定位狀態（在/不在圍欄） | 實機測試              | ☐    |
| 2   | 在圍欄內打卡成功，按鈕顯示動畫             | 公司 Wi-Fi 環境測試   | ☐    |
| 3   | 在圍欄外按下打卡，出現外勤確認對話框       | 離開公司後測試        | ☐    |
| 4   | 外勤流程：確認 → 拍照 → 上傳 → 打卡成功    | 完整外勤流程          | ☐    |
| 5   | 打卡成功後畫面即時更新（顯示打卡時間）     | 打卡後觀察            | ☐    |
| 6   | 已打過的按鈕顯示對應狀態（灰色/完成）      | 打兩次卡後觀察        | ☐    |
| 7   | 月曆頁顯示當月所有打卡紀錄點               | 瀏覽月曆頁            | ☐    |
| 8   | 月曆點擊日期顯示詳細資訊                   | 點擊有記錄的日期      | ☐    |
| 9   | 無 GPS 權限時顯示引導對話框                | 拒絕位置權限後打卡    | ☐    |
| 10  | 無網路時顯示錯誤訊息                       | 關閉 Wi-Fi + 行動數據 | ☐    |
| 11  | 打卡後若有異常（遲到），顯示警示訊息       | 模擬遲到打卡          | ☐    |

### 9.3 Phase 3 交付物清單

| 交付物                   | 說明                                           |
| ------------------------ | ---------------------------------------------- |
| AttendanceModule（後端） | clock-in, clock-out, today, monthly 四支 API   |
| GeoFenceService          | Haversine 公式圍欄計算                         |
| AnomalyDetectionService  | fixed 班遲到/早退、flexible 班時數不足即時偵測 |
| Flutter 主打卡頁         | 大圓形按鈕、GPS 狀態指示、今日打卡時間顯示     |
| Flutter 外勤打卡流程     | 拍照 + 上傳 + 打卡完整流程                     |
| Flutter 月曆紀錄頁       | table_calendar 顏色標示 + 日期詳情             |
| 邊界防呆處理             | 無權限、無網路、重複打卡防呆                   |

---

> **Phase 3 完成後，即可進入 Phase 4：申請與簽核模組。**
> Phase 4 將實作請假、加班、補卡申請的 APP + 後台雙端介面，以及基於 Phase 0.1 設計的兩階段簽核流程。
