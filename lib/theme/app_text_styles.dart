import 'package:flutter/material.dart';
import 'app_colors.dart';

class AppTextStyles {
  static const h1 = TextStyle(
    fontSize: 24,
    fontWeight: FontWeight.w700,
    color: AppColors.background,
  );

  static const body = TextStyle(fontSize: 14, color: AppColors.textOnDark);

  static const caption = TextStyle(fontSize: 12, color: AppColors.textMuted);

  static const button = TextStyle(
    fontSize: 16,
    fontWeight: FontWeight.w600,
    color: Colors.white,
  );

  static const cardTitle = TextStyle(
    fontSize: 16,
    fontWeight: FontWeight.w600,
    color: Colors.white,
  );

  static const small = TextStyle(fontSize: 11, color: AppColors.textMuted);
}
