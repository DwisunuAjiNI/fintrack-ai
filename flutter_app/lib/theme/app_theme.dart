import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class AppColors {
  AppColors._();

  // Apple Liquid Glass Palette (Images 5-7: #A88DFC Lavender + #FFFFFF + #1C1C1C)
  static const Color primaryBlue = Color(0xFFA88DFC);
  static const Color primaryBlueDark = Color(0xFF7C5CFA);
  static const Color primaryBlueLight = Color(0xFFC4B0FF);
  static const Color deepNavy = Color(0xFF0E0E12);
  static const Color midNavy = Color(0xFF1C1C24);

  // Light Neutrals
  static const Color background = Color(0xFFFFFFFF);
  static const Color surface = Color(0xFFF6F7FB);
  static const Color surfaceAlt = Color(0xFFF1F3F9);
  static const Color border = Color(0xFFE7EAF2);
  static const Color textPrimary = Color(0xFF111322);
  static const Color textSecondary = Color(0xFF7B8197);
  static const Color textMuted = Color(0xFFA0A6BA);

  // Dark Neutrals (OLED-friendly for FinTrack AI Dark Mode)
  static const Color darkBackground = Color(0xFF0B0D17);
  static const Color darkSurface = Color(0xFF151828);
  static const Color darkBorder = Color(0xFF252940);

  // Semantic
  static const Color positive = Color(0xFF16A34A);
  static const Color negative = Color(0xFFE53935);
  static const Color warning = Color(0xFFF59E0B);
  static const Color purple = Color(0xFF8B5CF6);
  static const Color starYellow = Color(0xFFFACC15);

  // Bank Brand Colors (matching FinTrack AI DashboardView)
  static const List<Color> jagoGradient = [Color(0xFFF59E0B), Color(0xFFD97706)];
  static const List<Color> livinGradient = [Color(0xFF003D79), Color(0xFF0066CC)];
  static const List<Color> bcaGradient = [Color(0xFF00529C), Color(0xFF0077D4)];
  static const List<Color> bniGradient = [Color(0xFFF15A23), Color(0xFFFF7B3A)];
  static const List<Color> bsiGradient = [Color(0xFF00A39D), Color(0xFF00C4B4)];
  static const List<Color> cashGradient = [Color(0xFF16A34A), Color(0xFF10B981)];

  // Header Gradient matching Apple Liquid Glass Obsidian -> Lavender aura (Images 5-7)
  static const LinearGradient homeHeaderGradient = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [
      Color(0xFF0E0E12),
      Color(0xFF1E1930),
      Color(0xFF5D48B8),
      Color(0xFFA88DFC),
    ],
    stops: [0.0, 0.36, 0.78, 1.0],
  );
}

class AppTheme {
  AppTheme._();

  static ThemeData get lightTheme {
    final baseTextTheme = GoogleFonts.plusJakartaSansTextTheme();

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      scaffoldBackgroundColor: AppColors.background,
      colorScheme: const ColorScheme.light(
        primary: AppColors.primaryBlue,
        secondary: AppColors.primaryBlueLight,
        surface: AppColors.background,
        onPrimary: Colors.white,
        onSurface: AppColors.textPrimary,
      ),
      textTheme: baseTextTheme.apply(
        bodyColor: AppColors.textPrimary,
        displayColor: AppColors.textPrimary,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: true,
        foregroundColor: AppColors.textPrimary,
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: AppColors.primaryBlue,
          foregroundColor: Colors.white,
          elevation: 0,
          minimumSize: const Size(double.infinity, 54),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(28),
          ),
          textStyle: GoogleFonts.plusJakartaSans(
            fontSize: 15,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AppColors.surface,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: AppColors.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: AppColors.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: AppColors.primaryBlue, width: 1.5),
        ),
      ),
    );
  }

  static ThemeData get darkTheme {
    final baseTextTheme = GoogleFonts.plusJakartaSansTextTheme(
      ThemeData.dark().textTheme,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      scaffoldBackgroundColor: AppColors.darkBackground,
      colorScheme: const ColorScheme.dark(
        primary: AppColors.primaryBlueLight,
        secondary: AppColors.primaryBlue,
        surface: AppColors.darkSurface,
        onPrimary: Colors.white,
        onSurface: Colors.white,
      ),
      textTheme: baseTextTheme.apply(
        bodyColor: Colors.white,
        displayColor: Colors.white,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: true,
        foregroundColor: Colors.white,
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: AppColors.primaryBlue,
          foregroundColor: Colors.white,
          elevation: 0,
          minimumSize: const Size(double.infinity, 54),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(28),
          ),
          textStyle: GoogleFonts.plusJakartaSans(
            fontSize: 15,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AppColors.darkSurface,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: AppColors.darkBorder),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: AppColors.darkBorder),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: AppColors.primaryBlueLight, width: 1.5),
        ),
      ),
    );
  }
}
