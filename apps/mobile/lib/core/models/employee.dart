// lib/core/models/employee.dart
class Employee {
  final String id;
  final String empNo;
  final String name;
  final int role; // 1=管理員, 2=一般員工, 99=老闆
  final String? lineUserId;
  final String? googleId;
  final String? appleId;
  final bool noClockRequired;

  const Employee({
    required this.id,
    required this.empNo,
    required this.name,
    required this.role,
    this.lineUserId,
    this.googleId,
    this.appleId,
    this.noClockRequired = false,
  });

  bool get isClockExempt => role == 99 || noClockRequired;

  factory Employee.fromJson(Map<String, dynamic> json) => Employee(
    id: json['id'] as String,
    empNo: json['empNo'] as String,
    name: json['name'] as String,
    role: json['role'] as int,
    lineUserId: json['lineUserId'] as String?,
    googleId: json['googleId'] as String?,
    appleId: json['appleId'] as String?,
    noClockRequired: json['noClockRequired'] as bool? ?? false,
  );
}
