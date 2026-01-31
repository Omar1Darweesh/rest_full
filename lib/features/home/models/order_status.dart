import 'package:flutter/material.dart';
import '../../../theme/app_colors.dart';

/// حالات الأوردر التي يتحرك بينها السائق
enum OrderStatus {
  pending, // لسه متعيّن ومابدأش
  toStore, // في الطريق للفرع
  toCustomer, // في الطريق للعميل
  delivered, // تم التسليم
}

extension OrderStatusX on OrderStatus {
  /// النص العربي اللي يظهر في الواجهة
  String get label {
    switch (this) {
      case OrderStatus.pending:
        return 'قيد الانتظار';
      case OrderStatus.toStore:
        return 'ذهاب للفرع';
      case OrderStatus.toCustomer:
        return 'ذهاب للعميل';
      case OrderStatus.delivered:
        return 'تم التسليم';
    }
  }

  /// اللون المصاحب لكل حالة
  Color get color {
    switch (this) {
      case OrderStatus.pending:
        return AppColors.primary; // أصفر/عنبر
      case OrderStatus.toStore:
        return const Color(0xFF3B82F6); // أزرق
      case OrderStatus.toCustomer:
        return const Color(0xFFFFA500); // برتقالي
      case OrderStatus.delivered:
        return AppColors.success; // أخضر
    }
  }
}
