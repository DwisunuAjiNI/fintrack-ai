import 'package:flutter/material.dart';
import '../models/finance_models.dart';
import '../theme/app_theme.dart';
import '../widgets/globe_illustration.dart';
import 'main_shell_screen.dart';

class OnboardingScreen extends StatefulWidget {
  final FinTrackStore store;

  const OnboardingScreen({super.key, required this.store});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  int _activeSlide = 0;

  static const _slides = [
    (
      title: 'Smart Finance\nfor Everyday\nLife.',
      subtitle:
          "Auto-track notifikasi Gmail Bank Jago & Livin' by Mandiri dengan AI Agent.",
    ),
    (
      title: 'Alokasi Dana\n50 / 30 / 20\nOtomatis.',
      subtitle:
          'Pantau Kebutuhan Pokok, Gaya Hidup, dan Tabungan secara real-time.',
    ),
    (
      title: 'Catat 2 Detik\nvia AI Agent\n& Notifikasi HP.',
      subtitle:
          'Tanya kondisi keuanganmu atau ketik santai untuk langsung mencatat transaksi.',
    ),
  ];

  void _enterApp({required bool asGoogle}) {
    widget.store.toggleGoogleConnected(asGoogle);
    Navigator.of(context).pushReplacement(
      PageRouteBuilder(
        transitionDuration: const Duration(milliseconds: 450),
        pageBuilder: (_, __, ___) => MainShellScreen(store: widget.store),
        transitionsBuilder: (_, animation, __, child) {
          return FadeTransition(opacity: animation, child: child);
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final slide = _slides[_activeSlide];

    return Scaffold(
      backgroundColor: AppColors.primaryBlue,
      body: Stack(
        children: [
          Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    const Color(0xFF1A28E2),
                    AppColors.primaryBlue,
                    const Color(0xFF121DB4),
                  ],
                ),
              ),
            ),
          ),

          // Hero 3D Globe (matching video 00:00 & 00:04)
          Positioned(
            top: 48,
            right: -72,
            child: GestureDetector(
              onTap: () {
                setState(() {
                  _activeSlide = (_activeSlide + 1) % _slides.length;
                });
              },
              child: const GlobeIllustration(size: 320),
            ),
          ),

          SafeArea(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Text(
                        'FinTrack',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 20,
                          fontWeight: FontWeight.w800,
                          letterSpacing: -0.4,
                        ),
                      ),
                      const SizedBox(width: 4),
                      Text(
                        'AI',
                        style: TextStyle(
                          color: Colors.white.withOpacity(0.85),
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                  const Spacer(),

                  // Slide Indicator Pills
                  Row(
                    children: List.generate(_slides.length, (i) {
                      final active = i == _activeSlide;
                      return GestureDetector(
                        onTap: () => setState(() => _activeSlide = i),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 250),
                          margin: const EdgeInsets.only(right: 6),
                          height: 4,
                          width: active ? 24 : 8,
                          decoration: BoxDecoration(
                            color: active
                                ? Colors.white
                                : Colors.white.withOpacity(0.35),
                            borderRadius: BorderRadius.circular(4),
                          ),
                        ),
                      );
                    }),
                  ),
                  const SizedBox(height: 18),

                  AnimatedSwitcher(
                    duration: const Duration(milliseconds: 260),
                    child: Column(
                      key: ValueKey(_activeSlide),
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          slide.title,
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 38,
                            height: 1.12,
                            fontWeight: FontWeight.w700,
                            letterSpacing: -1.0,
                          ),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          slide.subtitle,
                          style: TextStyle(
                            color: Colors.white.withOpacity(0.80),
                            fontSize: 14,
                            height: 1.45,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 28),

                  // Mode Demo & Masuk Akun side-by-side pills (matching video)
                  Row(
                    children: [
                      Expanded(
                        child: ElevatedButton(
                          onPressed: () => _enterApp(asGoogle: false),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: Colors.white,
                            foregroundColor: AppColors.primaryBlue,
                            minimumSize: const Size(0, 52),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(28),
                            ),
                          ),
                          child: const Text(
                            'Mode Demo',
                            style: TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 15,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: OutlinedButton(
                          onPressed: () => _enterApp(asGoogle: true),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: Colors.white,
                            backgroundColor: Colors.white.withOpacity(0.14),
                            side: BorderSide(
                              color: Colors.white.withOpacity(0.45),
                            ),
                            minimumSize: const Size(0, 52),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(28),
                            ),
                          ),
                          child: const Text(
                            'Gmail IMAP',
                            style: TextStyle(
                              fontWeight: FontWeight.w600,
                              fontSize: 15,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),

                  // Sign in with Google (FinTrack AI OAuth)
                  OutlinedButton.icon(
                    onPressed: () => _enterApp(asGoogle: true),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: Colors.white,
                      side: BorderSide(color: Colors.white.withOpacity(0.4)),
                      minimumSize: const Size(double.infinity, 52),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(28),
                      ),
                    ),
                    icon: const Icon(Icons.g_mobiledata_rounded, size: 28),
                    label: const Text(
                      'Sign in with Google (Auto-Track Gmail)',
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14,
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
