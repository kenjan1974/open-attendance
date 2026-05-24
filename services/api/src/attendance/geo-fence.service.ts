import { Injectable } from '@nestjs/common';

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
   * 取得距離（公尺）
   */
  getDistanceToCompany(userLocation: Coordinate, companyLocation: Coordinate): number {
    return Math.round(this.calculateDistance(userLocation, companyLocation));
  }
}
