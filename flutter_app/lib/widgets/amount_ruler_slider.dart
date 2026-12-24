import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

/// Interactive horizontal tick-mark ruler slider matching the video (00:14 - 00:15).
class AmountRulerSlider extends StatelessWidget {
  final double value;
  final double min;
  final double max;
  final double step;
  final ValueChanged<double> onChanged;

  const AmountRulerSlider({
    super.key,
    required this.value,
    this.min = 0,
    this.max = 2000000,
    this.step = 50000,
    required this.onChanged,
  });

  String _shortLabel(double v) {
    if (v <= 0) return 'Rp0';
    if (v >= 1000000) {
      final jt = v / 1000000;
      return 'Rp${jt.toStringAsFixed(jt % 1 == 0 ? 0 : 1)}jt';
    }
    return 'Rp${(v / 1000).round()}k';
  }

  @override
  Widget build(BuildContext context) {
    final leftLabel = (value - 200000).clamp(min, max);
    final rightLabel = (value + 200000).clamp(min, max);

    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onHorizontalDragUpdate: (details) {
        // Dragging right increases amount, left decreases amount
        final deltaSteps = (-details.delta.dx / 12) * step;
        final next = (value + deltaSteps).clamp(min, max);
        final snapped = (next / step).round() * step;
        if (snapped != value) {
          onChanged(snapped);
        }
      },
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  _shortLabel(leftLabel),
                  style: const TextStyle(
                    fontSize: 11,
                    color: AppColors.textMuted,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                Text(
                  _shortLabel(value),
                  style: const TextStyle(
                    fontSize: 11,
                    color: AppColors.primaryBlue,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                Text(
                  _shortLabel(rightLabel),
                  style: const TextStyle(
                    fontSize: 11,
                    color: AppColors.textMuted,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 6),
          SizedBox(
            height: 44,
            width: double.infinity,
            child: CustomPaint(
              painter: _RulerPainter(offsetRatio: (value % (step * 5)) / (step * 5)),
            ),
          ),
        ],
      ),
    );
  }
}

class _RulerPainter extends CustomPainter {
  final double offsetRatio;

  _RulerPainter({required this.offsetRatio});

  @override
  void paint(Canvas canvas, Size size) {
    final centerX = size.width / 2;
    const tickSpacing = 12.0;
    final shift = offsetRatio * tickSpacing * 5;

    final minorPaint = Paint()
      ..color = const Color(0xFFD5DAE6)
      ..strokeWidth = 1.4
      ..strokeCap = StrokeCap.round;

    final majorPaint = Paint()
      ..color = const Color(0xFFB4BCD0)
      ..strokeWidth = 1.8
      ..strokeCap = StrokeCap.round;

    final count = (size.width / tickSpacing).ceil() + 10;
    for (int i = -count ~/ 2; i <= count ~/ 2; i++) {
      final x = centerX + (i * tickSpacing) - shift;
      if (x < 8 || x > size.width - 8) continue;

      final isMajor = i % 5 == 0;
      final tickHeight = isMajor ? 22.0 : 12.0;
      final topY = (size.height - tickHeight) / 2;

      canvas.drawLine(
        Offset(x, topY),
        Offset(x, topY + tickHeight),
        isMajor ? majorPaint : minorPaint,
      );
    }

    // Center Royal Blue Indicator Needle (exact match to video)
    final needlePaint = Paint()
      ..color = AppColors.primaryBlue
      ..strokeWidth = 3.0
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(
      Offset(centerX, 2),
      Offset(centerX, size.height - 2),
      needlePaint,
    );
  }

  @override
  bool shouldRepaint(covariant _RulerPainter oldDelegate) =>
      oldDelegate.offsetRatio != offsetRatio;
}
