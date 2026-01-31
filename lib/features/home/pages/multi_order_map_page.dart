import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:geolocator/geolocator.dart';
import '../../../theme/app_colors.dart';
import '../models/order.dart';
import '../../../services/order_api_service.dart';
import '../../../utils/driver_tracking_service.dart';
import 'package:audioplayers/audioplayers.dart';
import 'orders_list_page.dart';
import 'package:url_launcher/url_launcher.dart';

class MultiOrderMapPage extends StatefulWidget {
  final int driverId;
  final String driverName;
  final String? authToken;

  const MultiOrderMapPage({
    super.key,
    required this.driverId,
    required this.driverName,
    this.authToken,
  });

  @override
  State<MultiOrderMapPage> createState() => _MultiOrderMapPageState();
}

class _MultiOrderMapPageState extends State<MultiOrderMapPage> {
  late OrderApiService _apiService;
  List<Order> _orders = [];
  bool _isLoading = true;
  String? _error;
  Timer? _refreshTimer;

  // Map & Tracking
  final MapController _mapController = MapController();
  late final DriverTrackingService _trackingService;
  Stream<LatLng>? _driverStream;
  LatLng? _driverPosition;

  final AudioPlayer _audioPlayer = AudioPlayer();

  // Store location (update with your actual coordinates)
  final LatLng _storeLocation = LatLng(30.0444, 31.2357);

  @override
  void initState() {
    super.initState();
    _apiService = OrderApiService(authToken: widget.authToken);
    _trackingService = DriverTrackingService(
      driverId: widget.driverId.toString(),
    );

    _startTracking();
    _loadOrders();

    // Auto-refresh every 20 seconds
    _refreshTimer = Timer.periodic(
      const Duration(seconds: 20),
      (_) => _loadOrders(silent: true),
    );
  }

  @override
  void dispose() {
    _refreshTimer?.cancel();
    _trackingService.dispose();
    _audioPlayer.dispose(); // ADD THIS LINE
    super.dispose();
  }

  Future<void> _startTracking() async {
    final ok = await _trackingService.start();
    if (ok) {
      setState(() {
        _driverStream = _trackingService.locationStream;
      });

      // Listen to driver position
      _driverStream?.listen((latLng) {
        setState(() {
          _driverPosition = latLng;
        });
      });
    }
  }

  Future<void> _loadOrders({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _isLoading = true;
        _error = null;
      });
    }

    try {
      final orders = await _apiService.getActiveOrders(widget.driverId);
      if (_orders.isNotEmpty && orders.length > _orders.length) {
        _playNotificationSound();
        print(
          '🔔 [ORDER] New order detected! Count: ${_orders.length} → ${orders.length}',
        );
      }
      if (mounted) {
        setState(() {
          _orders = orders;
          _isLoading = false;
        });

        // Fit map to show all orders
        if (_orders.isNotEmpty) {
          _fitMapToOrders();
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString();
          _isLoading = false;
        });
      }
    }
  }

  void _fitMapToOrders() {
    if (_orders.isEmpty) return;

    List<LatLng> points = [];

    // Add all order locations with GPS
    for (var order in _orders) {
      if (order.latitude != null && order.longitude != null) {
        points.add(LatLng(order.latitude!, order.longitude!));
      }
    }

    // Add driver position if available
    if (_driverPosition != null) {
      points.add(_driverPosition!);
    }

    // Only fit if we have points
    if (points.isNotEmpty) {
      if (points.length == 1) {
        // Single point - just center on it
        _mapController.move(points[0], 15);
      } else {
        // Multiple points - fit bounds
        _mapController.fitCamera(
          CameraFit.bounds(
            bounds: LatLngBounds.fromPoints(points),
            padding: EdgeInsets.all(80),
          ),
        );
      }
    }
  }

  // 🔊 Sound Effects
  Future<void> _playNotificationSound() async {
    try {
      await _audioPlayer.play(AssetSource('sounds/order_notification.wav'));
      print('🔔 [SOUND] Playing notification sound');
    } catch (e) {
      print('❌ [SOUND] Error playing notification: $e');
    }
  }

  Future<void> _playClickSound() async {
    try {
      await _audioPlayer.play(AssetSource('sounds/click.wav'));
      print('🔔 [SOUND] Playing click sound');
    } catch (e) {
      print('❌ [SOUND] Error playing click: $e');
    }
  }

  Future<void> _playCompletionSound() async {
    try {
      await _audioPlayer.play(AssetSource('sounds/order_complete.wav'));
      print('🔔 [SOUND] Playing completion sound');
    } catch (e) {
      print('❌ [SOUND] Error playing completion: $e');
    }
  }

  Future<void> _updateOrderStatus(Order order, String status) async {
    _playClickSound();

    // 🔥 CAPTURE GPS IF DELIVERING TO CUSTOMER WITHOUT LOCATION
    if (status == 'Delivered' || status == 'Completed') {
      final bool needsGPS = order.latitude == null || order.longitude == null;

      if (needsGPS) {
        print('📍 [GPS] Order ${order.id} has NO GPS - capturing location...');

        try {
          // Get current GPS position
          final position = await Geolocator.getCurrentPosition(
            locationSettings: const LocationSettings(
              accuracy: LocationAccuracy.high,
            ),
          );

          print(
            '📍 [GPS] Captured: ${position.latitude}, ${position.longitude}',
          );

          // Save GPS to backend (updates order + customer_locations if applicable)
          final gpsSaved = await _apiService.saveOrderLocation(
            order.id,
            position.latitude,
            position.longitude,
          );

          if (gpsSaved) {
            print(
              '✅ [GPS] Location saved successfully for customer location #${order.customerLocationId}',
            );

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
            print('⚠️ [GPS] Failed to save location');
          }
        } catch (e) {
          print('❌ [GPS] Error capturing location: $e');

          // Show error but don't block delivery
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text('⚠️ فشل حفظ الموقع: $e'),
                backgroundColor: Colors.orange,
                duration: const Duration(seconds: 2),
              ),
            );
          }
        }
      } else {
        print(
          '📍 [GPS] Order already has GPS (${order.latitude}, ${order.longitude})',
        );
      }
    }

    // NOW update order status
    final result = await _apiService.updateOrderStatus(order.id, status);

    if (!result['success'] && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('فشل تحديث حالة الطلب #${order.orderNo}')),
      );
      return;
    }

    final remainingOrders = result['remainingOrders'] as int;

    // Play completion sound if delivered
    if (status == 'Delivered' || status == 'Completed') {
      _playCompletionSound();
      print(
        '✅ [ORDER] Order ${order.id} completed. Remaining: $remainingOrders',
      );
    }

    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            status == 'Completed' || status == 'Delivered'
                ? 'تم التسليم ✅ | الطلبات المتبقية: $remainingOrders'
                : 'تم تحديث حالة الطلب',
          ),
          backgroundColor: Colors.green,
          duration: const Duration(seconds: 2),
        ),
      );
    }

    // Reload orders
    _loadOrders();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.navbar,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            Text(
              'مرحبًا ${widget.driverName}',
              style: const TextStyle(
                color: Colors.white,
                fontWeight: FontWeight.w600,
                fontSize: 18,
              ),
            ),
            if (_orders.isNotEmpty)
              Text(
                'لديك ${_orders.length} ${_orders.length == 1 ? "طلب" : "طلبات"}',
                style: const TextStyle(color: Colors.white70, fontSize: 12),
              ),
          ],
        ),
        centerTitle: true,
        automaticallyImplyLeading: false,
        actions: [
          // List view button - ADD THIS
          IconButton(
            icon: const Icon(Icons.list, color: Colors.white),
            onPressed: () {
              Navigator.pushReplacement(
                context,
                MaterialPageRoute(
                  builder: (context) => OrdersListPage(
                    driverId: widget.driverId,
                    driverName: widget.driverName,
                    authToken: widget.authToken,
                  ),
                ),
              );
            },
            tooltip: 'عرض القائمة',
          ),
          IconButton(
            icon: const Icon(Icons.refresh, color: Colors.white),
            onPressed: () => _loadOrders(),
            tooltip: 'تحديث',
          ),
        ],
      ),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
    if (_isLoading && _orders.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_error != null && _orders.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.error_outline, size: 64, color: Colors.red),
            const SizedBox(height: 16),
            const Text('حدث خطأ في تحميل الطلبات'),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: _loadOrders,
              child: const Text('إعادة المحاولة'),
            ),
          ],
        ),
      );
    }

    if (_orders.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.check_circle, size: 80, color: Colors.green.shade400),
            const SizedBox(height: 24),
            const Text(
              'لا توجد طلبات نشطة',
              style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            Text(
              'متاح للاستلام',
              style: TextStyle(fontSize: 16, color: Colors.grey[600]),
            ),
          ],
        ),
      );
    }

    return Column(
      children: [
        // Map (60% of screen)
        Expanded(flex: 6, child: _buildMap()),

        // Orders List (40% of screen)
        Expanded(flex: 4, child: _buildOrdersList()),
      ],
    );
  }

  Widget _buildMap() {
    return Stack(
      children: [
        FlutterMap(
          mapController: _mapController,
          options: MapOptions(initialCenter: _storeLocation, initialZoom: 13),
          children: [
            TileLayer(
              urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
              userAgentPackageName: 'com.example.deliv_app',
            ),

            // Markers
            MarkerLayer(
              markers: [
                // Order markers with numbers and GPS status
                ..._orders
                    .asMap()
                    .entries
                    .where((entry) {
                      final order = entry.value;
                      return order.latitude != null && order.longitude != null;
                    })
                    .map((entry) {
                      final index = entry.key;
                      final order = entry.value;

                      return Marker(
                        point: LatLng(order.latitude!, order.longitude!),
                        width: 50,
                        height: 80, // ✅ Safe fixed height that works everywhere
                        child: GestureDetector(
                          onTap: () {
                            // Show order info when tapping marker
                            showDialog(
                              context: context,
                              builder: (context) => AlertDialog(
                                title: Text('طلب #${index + 1}'),
                                content: SingleChildScrollView(
                                  child: Column(
                                    mainAxisSize: MainAxisSize.min,
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        'رقم الطلب: ${order.orderNo ?? order.id}',
                                      ),
                                      Divider(),
                                      Text('العميل: ${order.customerName}'),
                                      Text('الهاتف: ${order.phone}'),
                                      Text('العنوان: ${order.customerAddress}'),
                                      Divider(),

                                      // Order Items Section
                                      if (order.items.isNotEmpty) ...[
                                        Text(
                                          'محتويات الطلب:',
                                          style: TextStyle(
                                            fontWeight: FontWeight.bold,
                                            fontSize: 14,
                                          ),
                                        ),
                                        SizedBox(height: 8),
                                        ...order.items
                                            .map(
                                              (item) => Padding(
                                                padding: EdgeInsets.only(
                                                  bottom: 4,
                                                ),
                                                child: Row(
                                                  children: [
                                                    Text(
                                                      '${item.quantity}x ',
                                                      style: TextStyle(
                                                        fontWeight:
                                                            FontWeight.bold,
                                                        color:
                                                            AppColors.primary,
                                                      ),
                                                    ),
                                                    Expanded(
                                                      child: Text(
                                                        item.itemName,
                                                      ),
                                                    ),
                                                    Text(
                                                      '${item.price.toStringAsFixed(2)} ج.م',
                                                      style: TextStyle(
                                                        fontSize: 12,
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              ),
                                            )
                                            .toList(),
                                        Divider(),
                                      ],

                                      Text(
                                        'المبلغ الإجمالي: ${order.total.toStringAsFixed(2)} ج.م',
                                        style: TextStyle(
                                          fontWeight: FontWeight.bold,
                                          fontSize: 16,
                                          color: Colors.orange.shade700,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                actions: [
                                  TextButton(
                                    onPressed: () => Navigator.pop(context),
                                    child: Text('إغلاق'),
                                  ),
                                  ElevatedButton.icon(
                                    onPressed: () async {
                                      Navigator.pop(context);
                                      final uri = Uri.parse(
                                        'tel:${order.phone}',
                                      );
                                      if (await canLaunchUrl(uri)) {
                                        await launchUrl(uri);
                                      }
                                    },
                                    icon: Icon(Icons.phone),
                                    label: Text('اتصل'),
                                  ),
                                ],
                              ),
                            );
                          },
                          child: Stack(
                            clipBehavior: Clip
                                .none, // ✅ Allows elements to go outside bounds
                            alignment: Alignment.center,
                            children: [
                              // Number badge at top
                              Positioned(
                                top: 0,
                                child: Container(
                                  width: 22,
                                  height: 22,
                                  decoration: BoxDecoration(
                                    color: Colors.white,
                                    shape: BoxShape.circle,
                                    border: Border.all(
                                      color: _getStatusColor(order.status),
                                      width: 2,
                                    ),
                                    boxShadow: [
                                      BoxShadow(
                                        color: Colors.black26,
                                        blurRadius: 2,
                                      ),
                                    ],
                                  ),
                                  child: Center(
                                    child: Text(
                                      '${index + 1}',
                                      style: TextStyle(
                                        fontSize: 10,
                                        fontWeight: FontWeight.bold,
                                        color: _getStatusColor(order.status),
                                      ),
                                    ),
                                  ),
                                ),
                              ),

                              // Main location pin (centered)
                              Positioned(
                                top: 20,
                                child: Icon(
                                  Icons.location_on,
                                  size: 38,
                                  color: _getStatusColor(order.status),
                                ),
                              ),

                              // Price badge at bottom
                              Positioned(
                                bottom: 0,
                                child: Container(
                                  padding: EdgeInsets.symmetric(
                                    horizontal: 5,
                                    vertical: 2,
                                  ),
                                  constraints: BoxConstraints(maxWidth: 50),
                                  decoration: BoxDecoration(
                                    color: Colors.white,
                                    borderRadius: BorderRadius.circular(8),
                                    border: Border.all(
                                      color: _getStatusColor(order.status),
                                      width: 1.5,
                                    ),
                                    boxShadow: [
                                      BoxShadow(
                                        color: Colors.black26,
                                        blurRadius: 2,
                                      ),
                                    ],
                                  ),
                                  child: Text(
                                    '${order.total.toStringAsFixed(0)}',
                                    style: TextStyle(
                                      fontSize: 9,
                                      fontWeight: FontWeight.bold,
                                      color: _getStatusColor(order.status),
                                    ),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    textAlign: TextAlign.center,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    })
                    .toList(),

                // Driver marker
                if (_driverPosition != null)
                  Marker(
                    point: _driverPosition!,
                    width: 50,
                    height: 50,
                    child: Container(
                      decoration: BoxDecoration(
                        color: Colors.green,
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 3),
                        boxShadow: [
                          BoxShadow(color: Colors.black26, blurRadius: 4),
                        ],
                      ),
                      child: Icon(
                        Icons.delivery_dining,
                        color: Colors.white,
                        size: 28,
                      ),
                    ),
                  ),
              ],
            ),
          ],
        ),

        // Focus on Driver button (floating button)
        if (_driverPosition != null)
          Positioned(
            top: 16,
            right: 16,
            child: FloatingActionButton.small(
              onPressed: () {
                _mapController.move(_driverPosition!, 16);
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text('تم التركيز على موقع السائق'),
                    duration: Duration(seconds: 1),
                  ),
                );
              },
              backgroundColor: Colors.green,
              tooltip: 'موقعي',
              child: Icon(Icons.my_location, color: Colors.white),
            ),
          ),
      ],
    );
  }

  Widget _buildOrdersList() {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.only(
          topLeft: Radius.circular(20),
          topRight: Radius.circular(20),
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black12,
            blurRadius: 10,
            offset: Offset(0, -2),
          ),
        ],
      ),
      child: Column(
        children: [
          // Handle bar
          Container(
            margin: EdgeInsets.symmetric(vertical: 8),
            width: 40,
            height: 4,
            decoration: BoxDecoration(
              color: Colors.grey[300],
              borderRadius: BorderRadius.circular(2),
            ),
          ),

          // Header
          Padding(
            padding: EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'الطلبات النشطة',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                ),
                Container(
                  padding: EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                  decoration: BoxDecoration(
                    color: AppColors.primary,
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    '${_orders.length}',
                    style: TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
              ],
            ),
          ),

          Divider(height: 1),

          // Orders list
          Expanded(
            child: ListView.builder(
              padding: EdgeInsets.all(8),
              itemCount: _orders.length,
              itemBuilder: (context, index) {
                return _buildOrderCard(_orders[index], index);
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildOrderCard(Order order, int index) {
    final hasGPS = order.latitude != null && order.longitude != null;

    return Card(
      margin: EdgeInsets.symmetric(vertical: 4, horizontal: 8),
      elevation: 2,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      child: Padding(
        padding: EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Header with 3-dot menu
            Row(
              children: [
                Container(
                  padding: EdgeInsets.all(6),
                  decoration: BoxDecoration(
                    color: AppColors.primary.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    '#${index + 1}',
                    style: TextStyle(
                      fontWeight: FontWeight.bold,
                      color: AppColors.primary,
                    ),
                  ),
                ),
                SizedBox(width: 8),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        order.orderNo ?? 'طلب #${order.id}',
                        style: TextStyle(
                          fontWeight: FontWeight.bold,
                          fontSize: 14,
                        ),
                      ),
                      // GPS indicator
                      Row(
                        children: [
                          Icon(
                            hasGPS ? Icons.gps_fixed : Icons.gps_off,
                            size: 12,
                            color: hasGPS ? Colors.green : Colors.red,
                          ),
                          SizedBox(width: 4),
                          Text(
                            hasGPS ? 'لديه موقع GPS' : 'بدون GPS',
                            style: TextStyle(
                              fontSize: 10,
                              color: hasGPS ? Colors.green : Colors.red,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                _buildStatusBadge(order.status),
                SizedBox(width: 4),
                // 3-dot menu for manual status change
                PopupMenuButton<String>(
                  icon: Icon(Icons.more_vert, size: 20),
                  tooltip: 'تغيير الحالة',
                  onSelected: (status) => _updateOrderStatus(order, status),
                  itemBuilder: (context) => [
                    PopupMenuItem(
                      value: 'Preparing',
                      child: Row(
                        children: [
                          Icon(
                            Icons.restaurant,
                            size: 18,
                            color: Colors.orange,
                          ),
                          SizedBox(width: 8),
                          Text('قيد التحضير'),
                        ],
                      ),
                    ),
                    PopupMenuItem(
                      value: 'Delivering',
                      child: Row(
                        children: [
                          Icon(
                            Icons.local_shipping,
                            size: 18,
                            color: Colors.blue,
                          ),
                          SizedBox(width: 8),
                          Text('جاري التوصيل'),
                        ],
                      ),
                    ),
                    PopupMenuItem(
                      value: 'Delivered',
                      child: Row(
                        children: [
                          Icon(
                            Icons.check_circle,
                            size: 18,
                            color: Colors.green,
                          ),
                          SizedBox(width: 8),
                          Text('تم التسليم'),
                        ],
                      ),
                    ),
                    PopupMenuItem(
                      value: 'Cancelled',
                      child: Row(
                        children: [
                          Icon(Icons.cancel, size: 18, color: Colors.red),
                          SizedBox(width: 8),
                          Text('ملغي'),
                        ],
                      ),
                    ),
                  ],
                ),
              ],
            ),

            Divider(height: 16),

            // Customer info
            Row(
              children: [
                Icon(Icons.person, size: 16, color: Colors.blue),
                SizedBox(width: 4),
                Expanded(
                  child: Text(
                    order.customerName,
                    style: TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
                  ),
                ),
              ],
            ),
            SizedBox(height: 6),

            // Address with GPS coordinates
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.location_on, size: 16, color: Colors.red),
                SizedBox(width: 4),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        order.customerAddress,
                        style: TextStyle(fontSize: 13),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                      if (hasGPS)
                        Text(
                          '${order.latitude!.toStringAsFixed(5)}, ${order.longitude!.toStringAsFixed(5)}',
                          style: TextStyle(
                            fontSize: 10,
                            color: Colors.grey[600],
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            ),
            SizedBox(height: 6),

            // Phone with working call button
            Row(
              children: [
                Icon(Icons.phone, size: 16, color: Colors.green),
                SizedBox(width: 4),
                Text(order.phone, style: TextStyle(fontSize: 13)),
                Spacer(),
                // Working call button
                Material(
                  color: Colors.green.shade50,
                  borderRadius: BorderRadius.circular(20),
                  child: InkWell(
                    onTap: () async {
                      final uri = Uri.parse('tel:${order.phone}');
                      try {
                        if (await canLaunchUrl(uri)) {
                          await launchUrl(uri);
                        } else {
                          if (mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Text('لا يمكن الاتصال بهذا الرقم'),
                              ),
                            );
                          }
                        }
                      } catch (e) {
                        print('❌ Error launching phone: $e');
                        if (mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text('خطأ في فتح تطبيق الهاتف')),
                          );
                        }
                      }
                    },
                    borderRadius: BorderRadius.circular(20),
                    child: Padding(
                      padding: EdgeInsets.all(8),
                      child: Icon(
                        Icons.call,
                        size: 18,
                        color: Colors.green[700],
                      ),
                    ),
                  ),
                ),
              ],
            ),
            SizedBox(height: 8),

            // ✅ NEW: Order Items
            if (order.items.isNotEmpty) ...[
              Container(
                padding: EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: Colors.grey.shade50,
                  borderRadius: BorderRadius.circular(6),
                  border: Border.all(color: Colors.grey.shade300),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(
                          Icons.shopping_bag,
                          size: 14,
                          color: AppColors.primary,
                        ),
                        SizedBox(width: 4),
                        Text(
                          'محتويات الطلب:',
                          style: TextStyle(
                            fontWeight: FontWeight.bold,
                            fontSize: 12,
                            color: AppColors.primary,
                          ),
                        ),
                      ],
                    ),
                    SizedBox(height: 6),
                    ...order.items
                        .map(
                          (item) => Padding(
                            padding: EdgeInsets.only(bottom: 3),
                            child: Row(
                              children: [
                                Container(
                                  padding: EdgeInsets.symmetric(
                                    horizontal: 6,
                                    vertical: 2,
                                  ),
                                  decoration: BoxDecoration(
                                    color: AppColors.primary.withOpacity(0.1),
                                    borderRadius: BorderRadius.circular(4),
                                  ),
                                  child: Text(
                                    '${item.quantity}x',
                                    style: TextStyle(
                                      fontSize: 10,
                                      fontWeight: FontWeight.bold,
                                      color: AppColors.primary,
                                    ),
                                  ),
                                ),
                                SizedBox(width: 6),
                                Expanded(
                                  child: Text(
                                    item.itemName,
                                    style: TextStyle(fontSize: 11),
                                  ),
                                ),
                                Text(
                                  '${item.total.toStringAsFixed(2)} ج.م',
                                  style: TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w600,
                                    color: Colors.grey[700],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        )
                        .toList(),
                  ],
                ),
              ),
              SizedBox(height: 8),
            ],
            // Payment method & Price
            Container(
              padding: EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: Colors.orange.shade50,
                borderRadius: BorderRadius.circular(6),
              ),
              child: Column(
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          Icon(
                            Icons.payment,
                            size: 14,
                            color: Colors.orange[700],
                          ),
                          SizedBox(width: 4),
                          Text(
                            'كاش',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ],
                      ),
                      Text(
                        '${order.total.toStringAsFixed(2)} ج.م',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.bold,
                          color: Colors.orange.shade700,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),

            // Show on map button (if has GPS)
            if (hasGPS) ...[
              SizedBox(height: 8),
              OutlinedButton.icon(
                onPressed: () {
                  // Zoom to this order on map
                  _mapController.move(
                    LatLng(order.latitude!, order.longitude!),
                    15,
                  );
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text('تم التركيز على طلب #${index + 1}'),
                      duration: Duration(seconds: 1),
                    ),
                  );
                },
                icon: Icon(Icons.my_location, size: 16),
                label: Text('عرض على الخريطة'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.primary,
                  side: BorderSide(color: AppColors.primary),
                  padding: EdgeInsets.symmetric(vertical: 8),
                  minimumSize: Size(double.infinity, 36),
                ),
              ),
            ],

            SizedBox(height: 8),

            // Quick action button (existing functionality)
            _buildStatusButtons(order),
          ],
        ),
      ),
    );
  }

  Widget _buildStatusButtons(Order order) {
    switch (order.status) {
      case 'Confirmed':
      case 'Preparing':
        return ElevatedButton.icon(
          onPressed: () => _updateOrderStatus(order, 'Delivering'),
          icon: Icon(Icons.local_shipping),
          label: Text('استلمت من الفرع'),
          style: ElevatedButton.styleFrom(
            backgroundColor: Colors.blue,
            foregroundColor: Colors.white,
            minimumSize: Size(double.infinity, 40),
          ),
        );

      case 'Delivering':
        return ElevatedButton.icon(
          onPressed: () => _updateOrderStatus(order, 'Delivered'),
          icon: Icon(Icons.check_circle),
          label: Text('تم التسليم'),
          style: ElevatedButton.styleFrom(
            backgroundColor: Colors.green,
            foregroundColor: Colors.white,
            minimumSize: Size(double.infinity, 40),
          ),
        );

      default:
        return SizedBox.shrink();
    }
  }

  Widget _buildStatusBadge(String status) {
    Color bgColor;
    String label;

    switch (status) {
      case 'Confirmed':
        bgColor = Colors.blue;
        label = 'مؤكد';
        break;
      case 'Preparing':
        bgColor = Colors.orange;
        label = 'قيد التحضير';
        break;
      case 'Ready':
        bgColor = Colors.purple;
        label = 'جاهز';
        break;
      case 'Delivering':
        bgColor = Colors.green;
        label = 'جاري التوصيل';
        break;
      default:
        bgColor = Colors.grey;
        label = status;
    }

    return Container(
      padding: EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: Colors.white,
          fontSize: 11,
          fontWeight: FontWeight.bold,
        ),
      ),
    );
  }

  Color _getStatusColor(String status) {
    switch (status) {
      case 'Confirmed':
        return Colors.blue;
      case 'Preparing':
        return Colors.orange;
      case 'Ready':
        return Colors.purple;
      case 'Delivering':
        return Colors.green;
      default:
        return Colors.grey;
    }
  }
}
