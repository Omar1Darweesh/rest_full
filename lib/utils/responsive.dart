import 'package:flutter/widgets.dart';

enum Breakpoint { mobile, tablet, desktop }

class Screen {
  static Breakpoint bp(BuildContext context) {
    final w = MediaQuery.sizeOf(context).width;
    if (w >= 1024) return Breakpoint.desktop;
    if (w >= 600) return Breakpoint.tablet;
    return Breakpoint.mobile;
  }

  /// مساحة padding أفقية تتغير حسب العرض
  static EdgeInsets pagePadding(BuildContext context) {
    switch (bp(context)) {
      case Breakpoint.desktop:
        return const EdgeInsets.symmetric(horizontal: 320, vertical: 24);
      case Breakpoint.tablet:
        return const EdgeInsets.symmetric(horizontal: 120, vertical: 24);
      case Breakpoint.mobile:
        return const EdgeInsets.symmetric(horizontal: 16, vertical: 16);
    }
  }

  /// عرض الكارت / الفورم في المنتصف على الشاشات الكبيرة
  static double maxFormWidth(BuildContext context) {
    switch (bp(context)) {
      case Breakpoint.desktop:
        return 520;
      case Breakpoint.tablet:
        return 520;
      case Breakpoint.mobile:
        return double.infinity;
    }
  }

  static double gap(BuildContext context) {
    switch (bp(context)) {
      case Breakpoint.desktop:
        return 24;
      case Breakpoint.tablet:
        return 20;
      case Breakpoint.mobile:
        return 16;
    }
  }
}
