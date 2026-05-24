import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

class RemotePhotoService {
  const RemotePhotoService({ImagePicker? picker}) : _picker = picker;

  final ImagePicker? _picker;

  Future<RemotePhotoResult> takePhoto() async {
    final photo = await (_picker ?? ImagePicker()).pickImage(
      source: ImageSource.camera,
      imageQuality: 70,
      maxWidth: 1280,
      maxHeight: 1280,
    );

    if (photo == null) {
      return const RemotePhotoResult.cancelled();
    }
    if (!File(photo.path).existsSync()) {
      return const RemotePhotoResult.failed('照片讀取失敗，請重試');
    }
    return RemotePhotoResult.success(photo.path);
  }
}

class RemotePhotoResult {
  const RemotePhotoResult._({
    required this.isSuccess,
    this.path,
    this.errorMessage,
  });

  const RemotePhotoResult.success(String path)
    : this._(isSuccess: true, path: path);

  const RemotePhotoResult.cancelled()
    : this._(isSuccess: false, errorMessage: '已取消拍照，外勤打卡取消');

  const RemotePhotoResult.failed(String message)
    : this._(isSuccess: false, errorMessage: message);

  final bool isSuccess;
  final String? path;
  final String? errorMessage;
}

final remotePhotoServiceProvider = Provider<RemotePhotoService>(
  (ref) => const RemotePhotoService(),
);
