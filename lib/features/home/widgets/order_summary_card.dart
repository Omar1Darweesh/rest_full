import 'package:flutter/material.dart';
import '../../../theme/app_colors.dart';
import '../../../theme/app_text_styles.dart';
import '../../../utils/format.dart';
import '../models/order_status.dart';
import 'status_badge.dart';

class OrderSummaryCard extends StatelessWidget {
  /// لو مفيش أوردر حالياً هنسيب دول null
  final String? orderNumber;
  final num? totalPrice;
  final String? customerName;
  final String? customerAddress; // 👈 جديد
  final OrderStatus? status;

  /// أزرار الأكشن
  final VoidCallback? onPickedFromStore;
  final VoidCallback? onDeliveredToCustomer;

  final ValueChanged<OrderStatus>? onStatusChanged;

  const OrderSummaryCard({
    super.key,
    this.orderNumber,
    this.totalPrice,
    this.customerName,
    this.customerAddress, // 👈 جديد

    this.status,
    this.onPickedFromStore,
    this.onDeliveredToCustomer,
    this.onStatusChanged, // 👈 جديد
  });

  bool get _hasActiveOrder => orderNumber != null;

  @override
  Widget build(BuildContext context) {
    if (!_hasActiveOrder) {
      // حالة عدم وجود أوردر
      return Card(
        color: AppColors.tileSecondary,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
          child: Center(
            child: Text(
              'لا يوجد طلب حاليًا',
              style: AppTextStyles.body.copyWith(
                color: Colors.white,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ),
      );
    }

    return Card(
      color: AppColors.tileSecondary,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // السطر الأول: رقم الأوردر + Badge الحالة
            Row(
              children: [
                Expanded(
                  child: Text(
                    'رقم الأوردر: $orderNumber',
                    style: AppTextStyles.body.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                if (status != null)
                  StatusBadge(
                    status: status!,
                    onChanged: onStatusChanged, // 👈 بدل nullة
                  ),
              ],
            ),
            const SizedBox(height: 6),

            // الإجمالي
            Text(
              'الإجمالي: ${formatCurrency(totalPrice ?? 0)}',
              style: AppTextStyles.h1.copyWith(
                fontSize: 18,
                color: AppColors.primary,
              ),
            ),
            const SizedBox(height: 4),

            // اسم العميل
            if (customerName != null) ...[
              Text(
                'العميل: $customerName',
                style: AppTextStyles.body.copyWith(color: Colors.white70),
              ),
              const SizedBox(height: 4),

              if (customerAddress != null)
                Text(
                  'العنوان: $customerAddress',
                  style: AppTextStyles.body.copyWith(color: Colors.white70),
                ),
              const SizedBox(height: 12),
            ] else
              const SizedBox(height: 12),

            // زرار الأكشن حسب حالة الرحلة
            _buildActionButton(),
          ],
        ),
      ),
    );
  }

  Widget _buildActionButton() {
    if (status == null) return const SizedBox.shrink();

    switch (status!) {
      case OrderStatus.toStore:
        // في الطريق للفرع → زرار "تم الاستلام"
        return SizedBox(
          width: double.infinity,
          child: ElevatedButton(
            onPressed: onPickedFromStore,
            child: const Text('تم الاستلام من الفرع'),
          ),
        );

      case OrderStatus.toCustomer:
        // في الطريق للعميل → زرار "تم التسليم"
        return SizedBox(
          width: double.infinity,
          child: ElevatedButton(
            onPressed: onDeliveredToCustomer,
            child: const Text('تم التسليم للعميل'),
          ),
        );

      default:
        // pending / delivered → مفيش زرار
        return const SizedBox.shrink();
    }
  }
}
