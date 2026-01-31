import 'dart:async';
import 'package:flutter/material.dart';
import '../../theme/app_colors.dart';
import 'models/order_status.dart';
import 'widgets/order_summary_card.dart';
import 'package:geolocator/geolocator.dart';
import 'package:http/http.dart' as http;
import 'package:latlong2/latlong.dart';
import 'widgets/order_map_section.dart';
import '../../utils/driver_tracking_service.dart';
import '../../services/order_api_service.dart'; // ← Add this

import '../../utils/driver_tracking_service.dart';

class HomePage extends StatefulWidget {
  final String orderNumber;
  final double totalPrice;
  final String? customerAddress;
  final String? customerName;
  final OrderStatus initialStatus;
  final int? orderId; // ← Add this
  final int? driverId; // ← Add this
  final String? authToken; // ← Add this

  const HomePage({
    super.key,
    required this.orderNumber,
    required this.totalPrice,
    this.customerName,
    this.customerAddress,
    this.initialStatus = OrderStatus.toStore,
    this.orderId, // ← Add this
    this.driverId, // ← Add this
    this.authToken, // ← Add this
  });

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> with WidgetsBindingObserver {
  String? _orderNumber;
  double? _totalPrice;
  String? _customerName;
  String? _customerAddress;

  OrderStatus? _status;

  bool get _hasActiveOrder => _orderNumber != null;

  final LatLng _storeLatLng = LatLng(30.0444, 31.2357);
  final LatLng _destLatLng = LatLng(30.0459, 31.2243);

  late final DriverTrackingService _trackingService;
  Stream<LatLng>? _driverStream;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);

    _orderNumber = widget.orderNumber;
    _totalPrice = widget.totalPrice;
    _customerName = widget.customerName;
    _customerAddress = widget.customerAddress;

    _status = widget.initialStatus;

    _trackingService = DriverTrackingService(driverId: '1');

    // نضبط الكونتكست لأول حالة
    _updateTrackingContextForStatus(_status);

    // ✅ نبدأ التتبع مرة واحدة
    _startTracking();
  }

  // التتبع دايمًا شغال طول ما الشاشة مفتوحة
  Future<void> _startTracking() async {
    final ok = await _trackingService.start();

    if (!ok) {
      // يعني يا GPS مقفول يا Permission مرفوض
      if (!mounted) return;

      await showDialog(
        context: context,
        builder: (context) {
          return AlertDialog(
            title: const Text('تفعيل الموقع مطلوب'),
            content: const Text(
              'عشان التطبيق يشتغل صح لازم تشغّل خدمة الموقع (GPS) وتسمح للتطبيق بالوصول للموقع.',
            ),
            actions: [
              TextButton(
                onPressed: () {
                  Navigator.of(context).pop();
                  // يفتح إعدادات الموقع في الموبايل
                  Geolocator.openLocationSettings();
                },
                child: const Text('فتح إعدادات الموقع'),
              ),
              TextButton(
                onPressed: () {
                  Navigator.of(context).pop();
                },
                child: const Text('إلغاء'),
              ),
            ],
          );
        },
      );

      return; // متكمّلوش، مفيش تتبع
    }

    // لو كل حاجة تمام نكمّل عادي
    setState(() {
      _driverStream = _trackingService.locationStream;
    });
  }

  Future<void> _stopTracking() async {
    await _trackingService.stop();
    setState(() {
      _driverStream = null;
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) async {
    super.didChangeAppLifecycleState(state);

    if (state == AppLifecycleState.resumed) {
      // المستخدم رجع من الإعدادات → نعيد فحص GPS
      final ok = await _trackingService.start();

      if (ok) {
        print('🔄 GPS enabled — restarting tracking');
        setState(() {
          _driverStream = _trackingService.locationStream;
        });
      }
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);

    //_stopTracking(); // نقفله بس لما الشاشة تتقفل
    _trackingService.dispose();
    super.dispose();
  }

  void _onStatusChanged(OrderStatus newStatus) {
    if (!_hasActiveOrder) return;

    setState(() => _status = newStatus);
    _updateTrackingContextForStatus(_status);

    // لو حابب لو السواق اختار "تم التسليم" من المينو
    if (newStatus == OrderStatus.delivered) {
      _onDeliveredToCustomer(); // نفس لوجيك الزرار
    }
  }

  /// هنا بنحدد إيه اللي نبعتُه للسيرفر مع موقع السواق
  void _updateTrackingContextForStatus(OrderStatus? status) {
    LatLng? destination;
    String? leg;
    String? orderId;
    String? statusText; // 👈 جديد

    if (_hasActiveOrder && status != null) {
      if (status == OrderStatus.toStore) {
        orderId = _orderNumber;
        destination = _storeLatLng;
        leg = 'ToStore';
        statusText = 'في الطريق للفرع';
      } else if (status == OrderStatus.toCustomer) {
        orderId = _orderNumber;
        destination = _destLatLng;
        leg = 'ToCustomer';
        statusText = 'في الطريق للعميل';
      } else if (status == OrderStatus.pending) {
        orderId = _orderNumber;
        destination = null;
        leg = null;
        statusText = 'قيد الانتظار';
      } else if (status == OrderStatus.delivered) {
        orderId = _orderNumber;
        destination = null;
        leg = null;
        statusText = 'تم التسليم';
      }
    } else {
      // مفيش أوردر: العربية فاضية بس لسه بتتبعت لوكيشن
      orderId = null;
      destination = null;
      leg = null;
      statusText = 'بدون طلب';
    }

    _trackingService.updateOrderContext(
      orderId: orderId,
      destination: destination,
      leg: leg,
      statusText: statusText, // 👈 أهم سطر
    );
  }

  // ⬅ تم الاستلام من الفرع
  void _onPickedFromStore() {
    if (!_hasActiveOrder) return;

    setState(() => _status = OrderStatus.toCustomer);
    _updateTrackingContextForStatus(_status);

    // هنا ممكن تبعت API للسيرفر إن الحالة بقت ToCustomer
  }

  // ⬅ تم التسليم للعميل - UPDATED VERSION
  Future<void> _onDeliveredToCustomer() async {
    if (!_hasActiveOrder) return;

    // 🔥 Update status in backend with remaining orders check
    if (widget.orderId != null && widget.authToken != null) {
      final apiService = OrderApiService(authToken: widget.authToken);
      print('📤 [ORDER] Marking order ${widget.orderId} as delivered');

      final result = await apiService.updateOrderStatus(
        widget.orderId!,
        'Delivered',
      );

      if (!result['success']) {
        if (mounted) {
          ScaffoldMessenger.of(
            context,
          ).showSnackBar(const SnackBar(content: Text('فشل تحديث حالة الطلب')));
        }
        return;
      }

      final remainingOrders = result['remainingOrders'] as int;
      print('✅ [ORDER] Status updated. Remaining orders: $remainingOrders');

      // Show success message
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              remainingOrders > 0
                  ? 'تم التسليم ✅ | الطلبات المتبقية: $remainingOrders'
                  : 'تم التسليم ✅ | لا توجد طلبات متبقية',
            ),
            backgroundColor: Colors.green,
            duration: const Duration(seconds: 2),
          ),
        );
      }
    }

    // نحدّث الحالة لدليفرد
    setState(() => _status = OrderStatus.delivered);
    _updateTrackingContextForStatus(_status);

    // نفضّي بيانات الأوردر من UI
    setState(() {
      _orderNumber = null;
      _totalPrice = null;
      _customerName = null;
      _customerAddress = null;
      _status = null;
    });
    _updateTrackingContextForStatus(null);

    // 🔙 Navigate back to orders list
    if (mounted) {
      Navigator.pop(context, true); // Return true to trigger refresh
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.navbar,
        title: const Text(
          'الرئيسية',
          style: TextStyle(color: Colors.white, fontWeight: FontWeight.w600),
        ),
        centerTitle: true,
      ),
      body: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            OrderSummaryCard(
              orderNumber: _orderNumber,
              totalPrice: _totalPrice,
              customerName: _customerName,
              customerAddress: _customerAddress, // 👈 جديد

              status: _status,
              onPickedFromStore: _onPickedFromStore,
              onDeliveredToCustomer: _onDeliveredToCustomer,
              onStatusChanged: _onStatusChanged, // 👈 هنا
            ),
            const SizedBox(height: 24),
            Expanded(
              child: OrderMapSection(
                store: _storeLatLng,
                destination: _destLatLng,
                driverStream: _driverStream,
                followDriver: true,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
