// lib/core/network/api_helpers.dart
import 'package:dio/dio.dart';

List<Map<String, dynamic>> extractListData(Response<dynamic> response) {
  final payload = response.data['data'];
  final rawList = switch (payload) {
    List<dynamic> _ => payload,
    Map<String, dynamic> _ => payload['data'] as List<dynamic>? ?? const [],
    _ => const <dynamic>[],
  };
  return rawList.whereType<Map<String, dynamic>>().toList(growable: false);
}
