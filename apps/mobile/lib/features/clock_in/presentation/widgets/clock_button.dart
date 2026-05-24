import 'package:flutter/material.dart';

class ClockButton extends StatelessWidget {
  const ClockButton({
    super.key,
    required this.isLoading,
    required this.isDisabled,
    required this.hasClockedIn,
    required this.hasClockedOut,
    required this.shouldPulse,
    required this.animation,
    required this.onPressed,
  });

  final bool isLoading;
  final bool isDisabled;
  final bool hasClockedIn;
  final bool hasClockedOut;
  final bool shouldPulse;
  final Animation<double> animation;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final buttonColor = _buttonColor;

    return AnimatedBuilder(
      animation: animation,
      builder: (context, child) {
        final scale = shouldPulse ? 1.0 + (animation.value * 0.05) : 1.0;
        return Transform.scale(scale: scale, child: child);
      },
      child: GestureDetector(
        onTap: isDisabled ? null : onPressed,
        child: Container(
          width: 160,
          height: 160,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: buttonColor,
            boxShadow: [
              BoxShadow(
                color: buttonColor.withValues(alpha: 0.4),
                blurRadius: 20,
                spreadRadius: 5,
              ),
            ],
          ),
          child: Center(
            child: isLoading
                ? const CircularProgressIndicator(color: Colors.white)
                : Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(_icon, color: Colors.white, size: 48),
                      Text(
                        _text,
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
    );
  }

  Color get _buttonColor {
    if (hasClockedOut) return Colors.grey;
    if (hasClockedIn) return Colors.orange;
    return Colors.green;
  }

  IconData get _icon {
    if (hasClockedOut) return Icons.check;
    if (hasClockedIn) return Icons.logout;
    return Icons.login;
  }

  String get _text {
    if (hasClockedOut) return '完成';
    if (hasClockedIn) return '下班';
    return '上班';
  }
}
