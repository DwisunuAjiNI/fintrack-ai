import 'dart:math' as math;
import 'package:flutter/material.dart';

/// Stylized 3D-like Earth globe with soft clouds matching the onboarding hero in the video.
class GlobeIllustration extends StatelessWidget {
  final double size;

  const GlobeIllustration({super.key, this.size = 290});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: size,
      height: size,
      child: CustomPaint(
        painter: _GlobePainter(),
      ),
    );
  }
}

class _GlobePainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width * 0.56, size.height * 0.48);
    final radius = size.width * 0.44;

    // Outer atmosphere glow
    final glowPaint = Paint()
      ..shader = RadialGradient(
        colors: [
          const Color(0xFF60A5FA).withOpacity(0.55),
          const Color(0xFF2563EB).withOpacity(0.18),
          Colors.transparent,
        ],
        stops: const [0.65, 0.85, 1.0],
      ).createShader(Rect.fromCircle(center: center, radius: radius * 1.25));
    canvas.drawCircle(center, radius * 1.25, glowPaint);

    // Clip to sphere
    canvas.save();
    canvas.clipPath(
      Path()..addOval(Rect.fromCircle(center: center, radius: radius)),
    );

    // Ocean base radial gradient (3D sphere lighting)
    final oceanPaint = Paint()
      ..shader = RadialGradient(
        center: const Alignment(-0.35, -0.35),
        radius: 0.95,
        colors: const [
          Color(0xFF7DD3FC),
          Color(0xFF38BDF8),
          Color(0xFF0284C7),
          Color(0xFF1D4ED8),
        ],
        stops: const [0.0, 0.35, 0.72, 1.0],
      ).createShader(Rect.fromCircle(center: center, radius: radius));
    canvas.drawCircle(center, radius, oceanPaint);

    // Stylized green continents (warm lime -> emerald gradient)
    final landPaint = Paint()
      ..shader = const LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [
          Color(0xFFBEF264),
          Color(0xFF4ADE80),
          Color(0xFF16A34A),
        ],
      ).createShader(Rect.fromCircle(center: center, radius: radius));

    final continent1 = Path()
      ..moveTo(center.dx - radius * 0.65, center.dy - radius * 0.55)
      ..quadraticBezierTo(
        center.dx - radius * 0.15,
        center.dy - radius * 0.85,
        center.dx + radius * 0.25,
        center.dy - radius * 0.45,
      )
      ..quadraticBezierTo(
        center.dx + radius * 0.15,
        center.dy - radius * 0.05,
        center.dx - radius * 0.12,
        center.dy + radius * 0.02,
      )
      ..quadraticBezierTo(
        center.dx - radius * 0.55,
        center.dy - radius * 0.08,
        center.dx - radius * 0.65,
        center.dy - radius * 0.55,
      )
      ..close();
    canvas.drawPath(continent1, landPaint);

    final continent2 = Path()
      ..moveTo(center.dx - radius * 0.15, center.dy + radius * 0.18)
      ..quadraticBezierTo(
        center.dx + radius * 0.45,
        center.dy + radius * 0.05,
        center.dx + radius * 0.68,
        center.dy + radius * 0.45,
      )
      ..quadraticBezierTo(
        center.dx + radius * 0.35,
        center.dy + radius * 0.88,
        center.dx - radius * 0.22,
        center.dy + radius * 0.72,
      )
      ..quadraticBezierTo(
        center.dx - radius * 0.35,
        center.dy + radius * 0.40,
        center.dx - radius * 0.15,
        center.dy + radius * 0.18,
      )
      ..close();
    canvas.drawPath(continent2, landPaint);

    // Subtle specular highlight
    final specPaint = Paint()
      ..shader = RadialGradient(
        center: const Alignment(-0.45, -0.45),
        radius: 0.45,
        colors: [
          Colors.white.withOpacity(0.42),
          Colors.white.withOpacity(0.0),
        ],
      ).createShader(Rect.fromCircle(center: center, radius: radius));
    canvas.drawCircle(center, radius, specPaint);

    canvas.restore();

    // Rim highlight arc
    final rimPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.0
      ..color = Colors.white.withOpacity(0.32);
    canvas.drawArc(
      Rect.fromCircle(center: center, radius: radius - 1),
      math.pi * 0.85,
      math.pi * 0.75,
      false,
      rimPaint,
    );

    // Floating puffy 3D clouds
    _drawCloud(canvas, Offset(center.dx - radius * 0.85, center.dy + radius * 0.18), 26);
    _drawCloud(canvas, Offset(center.dx - radius * 0.38, center.dy - radius * 0.72), 18);
    _drawCloud(canvas, Offset(center.dx + radius * 0.12, center.dy + radius * 0.78), 22);
  }

  void _drawCloud(Canvas canvas, Offset origin, double scale) {
    final shadowPaint = Paint()..color = const Color(0xFF1E3A8A).withOpacity(0.18);
    final cloudPaint = Paint()..color = Colors.white.withOpacity(0.92);

    canvas.drawCircle(origin.translate(0, 4), scale * 0.65, shadowPaint);
    canvas.drawCircle(origin, scale * 0.65, cloudPaint);
    canvas.drawCircle(origin.translate(scale * 0.55, scale * 0.15), scale * 0.48, cloudPaint);
    canvas.drawCircle(origin.translate(-scale * 0.52, scale * 0.18), scale * 0.44, cloudPaint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
