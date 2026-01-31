import 'dart:async';
import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';

import '../../theme/app_colors.dart';
import '../../utils/driver_tracking_service.dart';
import '../../services/order_api_service.dart';
import 'models/order.dart';
import 'models/order_status.dart';
import 'widgets/order_map_section.dart';
import 'widgets/order_summary_card.dart';

class MainDeliveryPage extends StatefulWidget {
  final int driverId;
  final String driverName;
  final String? authToken;

  const MainDeliveryPage({
    super.key,
    required this.driverId,
    required this.driverName,
    this.authToken,
  });

  @override
  State<MainDeliveryPage> createState() => _MainDeliveryPageState();
}

class _MainDeliveryPageState extends State<MainDeliveryPage>
    with WidgetsBindingObserver {
  // Current order state
  Order? _currentOrder;
  OrderStatus? _orderStatus;

  // Tracking
  late final DriverTrackingService _trackingService;
  Stream<LatLng>? _driverStream;
  Timer? _orderPollingTimer;

  // Audio
  final AudioPlayer _audioPlayer = AudioPlayer();

  // Fixed locations (update with your actual coordinates)
  final LatLng _storeLatLng = LatLng(30.0444, 31.2357);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);

    // Initialize tracking service
    _trackingService = DriverTrackingService(
      driverId: widget.driverId.toString(),
    );

    // Start GPS tracking
    _startTracking();

    // Start polling for current order
    _startOrderPolling();
  }

  Future<void> _startTracking() async {
    final ok = await _trackingService.start();
    if (!ok && mounted) {
      _showGPSDialog();
      return;
    }

    setState(() {
      _driverStream = _trackingService.locationStream;
    });

    // Set initial context (idle)
    _trackingService.updateOrderContext(
      orderId: null,
      destination: null,
      leg: null,
      statusText: 'متاح',
    );
  }

  void _showGPSDialog() {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('تفعيل الموقع مطلوب'),
        content: const Text(
          'عشان التطبيق يشتغل صح لازم تشغّل خدمة الموقع (GPS) وتسمح للتطبيق بالوصول للموقع.',
        ),
        actions: [
          TextButton(
            onPressed: () {
              Navigator.of(context).pop();
              Geolocator.openLocationSettings();
            },
            child: const Text('فتح إعدادات الموقع'),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('إلغاء'),
          ),
        ],
      ),
    );
  }

  void _startOrderPolling() {
    // Poll every 20 seconds for new orders
    _orderPollingTimer = Timer.periodic(
      const Duration(seconds: 20),
      (_) => _checkForNewOrder(),
    );

    // Check immediately on start
    _checkForNewOrder();
  }

  Future<void> _checkForNewOrder() async {
    try {
      final apiService = OrderApiService(authToken: widget.authToken);
      final newOrder = await apiService.getCurrentOrder(widget.driverId);

      // Detect if order just appeared (new assignment)
      if (newOrder != null && _currentOrder == null) {
        print('🔔 [ORDER] New order assigned: ${newOrder.id}');
        _playNotificationSound();
      }

      setState(() {
        _currentOrder = newOrder;
        _orderStatus = newOrder != null
            ? _mapStatusToEnum(newOrder.status)
            : null;
      });
      _updateTrackingContext();
    } catch (e) {
      print('❌ [ORDER] Error checking for order: $e');
    }
  }

  OrderStatus _mapStatusToEnum(String status) {
    switch (status) {
      case 'Confirmed':
        return OrderStatus.toStore;
      case 'Preparing':
        return OrderStatus.toStore;
      case 'Delivering':
        return OrderStatus.toCustomer;
      case 'Completed':
        return OrderStatus.delivered;
      default:
        return OrderStatus.pending;
    }
  }

  void _updateTrackingContext() {
    if (_currentOrder == null) {
      // No order - driver is idle
      _trackingService.updateOrderContext(
        orderId: null,
        destination: null,
        leg: null,
        statusText: 'متاح',
      );
    } else {
      // Has order - update based on status
      final order = _currentOrder!;
      LatLng? destination;
      String? leg;
      String? statusText;

      if (_orderStatus == OrderStatus.toStore) {
        destination = _storeLatLng;
        leg = 'ToStore';
        statusText = 'في الطريق للفرع';
      } else if (_orderStatus == OrderStatus.toCustomer) {
        destination = LatLng(
          order.latitude ?? 30.0459,
          order.longitude ?? 31.2243,
        );
        leg = 'ToCustomer';
        statusText = 'في الطريق للعميل';
      }

      _trackingService.updateOrderContext(
        orderId: order.orderNo ?? 'INV-${order.id}',
        destination: destination,
        leg: leg,
        statusText: statusText,
      );
    }
  }

  Future<void> _playNotificationSound() async {
    try {
      await _audioPlayer.play(AssetSource('sounds/order_notification.wav'));
    } catch (e) {
      print('❌ [SOUND] Error playing notification: $e');
    }
  }

  // ✅ Add this new function
  Future<void> _playCompletionSound() async {
    try {
      await _audioPlayer.play(AssetSource('sounds/order_complete.wav'));
      print('🔔 [SOUND] Playing completion sound');
    } catch (e) {
      print('❌ [SOUND] Error playing completion sound: $e');
    }
  }

  Future<void> _playClickSound() async {
    try {
      await _audioPlayer.play(AssetSource('sounds/click.wav'));
    } catch (e) {
      print('❌ [SOUND] Error playing click sound: $e');
    }
  }

  void _onPickedFromStore() async {
    if (_currentOrder == null) return;

    _playClickSound(); // ✅ Add this

    final apiService = OrderApiService(authToken: widget.authToken);
    final result = await apiService.updateOrderStatus(
      _currentOrder!.id,
      'Delivering',
    );

    if (!result['success'] && mounted) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('فشل تحديث حالة الطلب')));
      return;
    }

    print(
      '✅ [ORDER] Status updated to Delivering. Remaining orders: ${result['remainingOrders']}',
    );

    setState(() {
      _orderStatus = OrderStatus.toCustomer;
    });
    _updateTrackingContext();
    print('✅ [ORDER] Status updated to Delivering (ToCustomer)');
  }

  Future<void> _onDeliveredToCustomer() async {
    if (_currentOrder == null) return;

    _playClickSound(); // ✅ Fixed: added underscore

    final apiService = OrderApiService(authToken: widget.authToken);

    // ✅ CHECK IF ORDER HAS NO GPS - NEED TO CAPTURE IT!
    final bool needsGPS =
        _currentOrder!.latitude == null || _currentOrder!.longitude == null;

    if (needsGPS) {
      print(
        '📍 [ORDER] Order ${_currentOrder!.id} has NO GPS - capturing current location...',
      );

      try {
        // Get driver's current GPS position
        final position = await Geolocator.getCurrentPosition(
          locationSettings: const LocationSettings(
            accuracy: LocationAccuracy.high,
          ),
        );

        print('📍 CAPTURED GPS: ${position.latitude}, ${position.longitude}');

        // Save GPS to backend (updates order + customer_locations)
        final gpsSaved = await apiService.saveOrderLocation(
          _currentOrder!.id,
          position.latitude,
          position.longitude,
        );

        if (gpsSaved) {
          print('✅ GPS saved! Future orders to this location will have GPS');

          // Show success message to driver
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text('✅ تم حفظ موقع العميل بنجاح'),
                backgroundColor: Colors.green,
                duration: Duration(seconds: 2),
              ),
            );
          }
        } else {
          print('⚠️ GPS save failed, but continuing with delivery completion');
        }
      } catch (e) {
        print('❌ Error capturing GPS: $e');
        // Don't block delivery completion if GPS capture fails
      }
    } else {
      print(
        '📍 [ORDER] Order already has GPS (${_currentOrder!.latitude}, ${_currentOrder!.longitude})',
      );
    }

    // Now mark order as delivered (existing logic)
    final result = await apiService.updateOrderStatus(
      _currentOrder!.id,
      'Delivered',
    );

    if (!result['success'] && mounted) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('فشل تحديث حالة الطلب')));
      return;
    }

    final remainingOrders = result['remainingOrders'] as int;
    print('✅ [ORDER] Order completed. Remaining orders: $remainingOrders');

    // Show success message with remaining orders count
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            remainingOrders > 0
                ? 'تم التسليم ✅ | الطلبات المتبقية: $remainingOrders'
                : 'تم التسليم ✅ | لا توجد طلبات متبقية',
          ),
          backgroundColor: Colors.green,
          duration: const Duration(seconds: 3),
        ),
      );
    }

    // Play completion sound BEFORE clearing order
    print('✅ [ORDER] Order completed/removed');
    _playCompletionSound(); // ✅ Fixed: added underscore

    // Clear current order and return to waiting state
    setState(() {
      _currentOrder = null;
      _currentOrder = null;
      _orderStatus = null;
    });
    _updateTrackingContext(); // ✅ Fixed: added underscore

    // Check for new orders immediately
    _checkForNewOrder(); // ✅ Fixed: added underscore
  }

  void _onStatusChanged(OrderStatus newStatus) {
    setState(() {
      _orderStatus = newStatus;
    });
    _updateTrackingContext();

    if (newStatus == OrderStatus.delivered) {
      _onDeliveredToCustomer();
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) async {
    super.didChangeAppLifecycleState(state);
    if (state == AppLifecycleState.resumed) {
      final ok = await _trackingService.start();
      if (ok) {
        setState(() {
          _driverStream = _trackingService.locationStream;
        });
      }
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _orderPollingTimer?.cancel();
    _trackingService.dispose();
    _audioPlayer.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.navbar,
        title: Text(
          'مرحبًا ${widget.driverName}',
          style: const TextStyle(
            color: Colors.white,
            fontWeight: FontWeight.w600,
          ),
        ),
        centerTitle: true,
        automaticallyImplyLeading: false, // No back button
      ),
      body: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            // Order card (or "waiting" state)
            _buildOrderCard(),

            const SizedBox(height: 24),

            // Map (always visible)
            Expanded(
              child: OrderMapSection(
                store: _storeLatLng,
                destination:
                    _currentOrder != null &&
                        _currentOrder!.latitude != null &&
                        _currentOrder!.longitude != null
                    ? LatLng(
                        _currentOrder!.latitude!,
                        _currentOrder!.longitude!,
                      )
                    : null, // ✅ Don't show marker if no GPS

                driverStream: _driverStream,
                followDriver: true,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildOrderCard() {
    if (_currentOrder == null) {
      // No order - show "waiting" state
      return Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.05),
              blurRadius: 10,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.green.shade50,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Icon(
                Icons.check_circle,
                color: Colors.green.shade600,
                size: 32,
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'متاح للاستلام',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      color: Colors.green.shade700,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'في انتظار تعيين طلب جديد...',
                    style: TextStyle(fontSize: 14, color: Colors.grey.shade600),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
    }

    // Has order - show order details
    return OrderSummaryCard(
      orderNumber: _currentOrder!.orderNo ?? 'INV-${_currentOrder!.id}',
      totalPrice: _currentOrder!.total,
      customerName: _currentOrder!.customerName,
      customerAddress: _currentOrder!.customerAddress,
      status: _orderStatus,
      onPickedFromStore: _onPickedFromStore,
      onDeliveredToCustomer: _onDeliveredToCustomer,
      onStatusChanged: _onStatusChanged,
    );
  }
}
