class Validators {
  static String? requiredField(String? v, {String fieldName = 'الحقل'}) {
    if (v == null || v.trim().isEmpty) {
      return '$fieldName مطلوب';
    }
    return null;
  }

  /// مثال بسيط لرقم مصري 11 رقم يبدأ بـ 01 (عدّله حسب بلدك)
  static String? phoneEg(String? v) {
    if (v == null || v.trim().isEmpty) return 'رقم الموبايل مطلوب';
    final s = v.replaceAll(' ', '');
    final regex = RegExp(r'^01[0-2,5]\d{8}$');
    if (!regex.hasMatch(s)) return 'رقم الموبايل غير صحيح';
    return null;
  }

  static String? password(String? v, {int min = 6}) {
    if (v == null || v.isEmpty) return 'كلمة المرور مطلوبة';
    if (v.length < min) return 'كلمة المرور يجب ألا تقل عن $min أحرف';
    return null;
  }
}
