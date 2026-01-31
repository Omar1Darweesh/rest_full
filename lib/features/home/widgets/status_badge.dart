import 'package:flutter/material.dart';
import '../../../theme/app_colors.dart';
import '../models/order_status.dart';
import 'status_picker.dart';

class StatusBadge extends StatelessWidget {
  final OrderStatus status;
  final ValueChanged<OrderStatus>? onChanged;

  const StatusBadge({super.key, required this.status, this.onChanged});

  Future<void> _handleTap(BuildContext context) async {
    final selected = await showStatusPicker(context, status);
    if (selected != null && onChanged != null) onChanged!(selected);
  }

  @override
  Widget build(BuildContext context) {
    final bool clickable = onChanged != null;

    final content = Padding(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 10,
            height: 10,
            decoration: BoxDecoration(
              color: status.color,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 8),
          Text(
            status.label,
            style: const TextStyle(
              color: Colors.white,
              fontWeight: FontWeight.w600,
            ),
          ),
          if (clickable) ...[
            const SizedBox(width: 6),
            const Icon(
              Icons.keyboard_arrow_down,
              color: Colors.white,
              size: 18,
            ),
          ],
        ],
      ),
    );

    // لو مش clickable → مجرد label من غير InkWell ومن غير picker
    if (!clickable) {
      return Material(
        color: AppColors.tileSecondaryHover,
        borderRadius: BorderRadius.circular(999),
        child: content,
      );
    }

    // لو clickable → يفتح الـ picker زي زمان
    return Material(
      color: AppColors.tileSecondaryHover,
      borderRadius: BorderRadius.circular(999),
      child: InkWell(
        onTap: () => _handleTap(context),
        borderRadius: BorderRadius.circular(999),
        child: content,
      ),
    );
  }
}
