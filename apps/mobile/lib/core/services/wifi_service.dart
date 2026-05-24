import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:network_info_plus/network_info_plus.dart';

class WifiService {
  final NetworkInfo _networkInfo = NetworkInfo();

  /// 檢查 Wi-Fi 是否開啟（裝置已連接 Wi-Fi 網路）
  Future<bool> isWifiEnabled() async {
    final connectivity = await Connectivity().checkConnectivity();
    return connectivity.contains(ConnectivityResult.wifi);
  }

  /// 取得當前連接的 Wi-Fi SSID，移除 iOS 可能帶的外側引號
  Future<String?> getCurrentSsid() async {
    try {
      String? ssid = await _networkInfo.getWifiName();
      if (ssid != null && ssid.startsWith('"') && ssid.endsWith('"')) {
        ssid = ssid.substring(1, ssid.length - 1);
      }
      return ssid;
    } catch (_) {
      return null;
    }
  }
}
