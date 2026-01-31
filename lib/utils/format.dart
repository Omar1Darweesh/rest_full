String formatCurrency(num value, {String suffix = ' ج.م'}) {
  final s = value.toStringAsFixed(value % 1 == 0 ? 0 : 2);
  return '$s$suffix';
}
