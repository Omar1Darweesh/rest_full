import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

class OrderMapSection extends StatefulWidget {
  final LatLng store;
  final LatLng? destination; // ✅ Made nullable

  /// ستريم موقع السواق (ممكن تكون null لو مفيش تتبع)
  final Stream<LatLng>? driverStream;

  /// لو true الكاميرا تتابع السواق أول ما يوصل لوكيشن
  final bool followDriver;

  const OrderMapSection({
    super.key,
    required this.store,
    this.destination, // ✅ Made optional
    this.driverStream,
    this.followDriver = false,
  });

  @override
  State<OrderMapSection> createState() => _OrderMapSectionState();
}

class _OrderMapSectionState extends State<OrderMapSection> {
  final MapController _mapController = MapController();
  LatLng? _driverLocation;
  StreamSubscription<LatLng>? _driverSub;

  // هل الكاميرا في وضع متابعة السواق؟
  late bool _isFollowingDriver;

  @override
  void initState() {
    super.initState();
    _isFollowingDriver = widget.followDriver;
    _subscribeToDriverStream();
  }

  @override
  void didUpdateWidget(covariant OrderMapSection oldWidget) {
    super.didUpdateWidget(oldWidget);
    // لو الـ stream اتغيّر (أو بقى null) نعيد الاشتراك
    if (oldWidget.driverStream != widget.driverStream) {
      _driverSub?.cancel();
      _driverLocation = null;
      _subscribeToDriverStream();
    }
  }

  void _subscribeToDriverStream() {
    if (widget.driverStream == null) {
      print('🟡 OrderMapSection: driverStream is NULL');
      return;
    }

    print('🟢 OrderMapSection: subscribing to driverStream');
    _driverSub = widget.driverStream!.listen((latLng) {
      print('🗺 OrderMapSection RECEIVED: $latLng');
      setState(() {
        _driverLocation = latLng;
      });
      if (_isFollowingDriver && _driverLocation != null) {
        final zoom = _mapController.camera.zoom;
        _mapController.move(_driverLocation!, zoom);
      }
    });
  }

  @override
  void dispose() {
    _driverSub?.cancel();
    super.dispose();
  }

  void _focusOnDestination() {
    if (widget.destination == null) return; // ✅ Safety check
    _isFollowingDriver = false;
    _mapController.move(widget.destination!, 16);
    setState(() {});
  }

  void _recenterOnDriver() {
    if (_driverLocation == null) return;
    _isFollowingDriver = true;
    _mapController.move(_driverLocation!, 16);
    setState(() {});
  }

  // ✅ NEW: Determine initial map center
  LatLng _getInitialCenter() {
    // Priority: destination > driver location > store
    if (widget.destination != null) {
      return widget.destination!;
    } else if (_driverLocation != null) {
      return _driverLocation!;
    } else {
      return widget.store; // Fallback to store if nothing else
    }
  }

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(16),
      child: SizedBox(
        child: Stack(
          children: [
            // الخريطة نفسها
            FlutterMap(
              mapController: _mapController,
              options: MapOptions(
                initialCenter: _getInitialCenter(), // ✅ Smart initial position
                initialZoom: 15,
                // 👇 لو المستخدم لمس الخريطة → نقفل المتابعة
                onPointerDown: (_, __) {
                  setState(() {
                    _isFollowingDriver = false;
                  });
                },
              ),
              children: [
                // طبقة البلاطات (OSM)
                TileLayer(
                  urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                  userAgentPackageName: 'com.example.deliv_app',
                ),

                // الماركرز: الزبون (لو موجود GPS) + السواق
                MarkerLayer(
                  markers: [
                    // ✅ Marker الزبون (فقط لو عنده GPS)
                    if (widget.destination != null)
                      Marker(
                        point: widget.destination!,
                        width: 40,
                        height: 40,
                        child: const Icon(
                          Icons.location_pin,
                          color: Colors.red,
                          size: 32,
                        ),
                      ),

                    // ✅ Marker السواق
                    if (_driverLocation != null)
                      Marker(
                        point: _driverLocation!,
                        width: 40,
                        height: 40,
                        child: Container(
                          decoration: BoxDecoration(
                            color: Colors.orange,
                            shape: BoxShape.circle,
                            border: Border.all(color: Colors.white, width: 3),
                          ),
                          child: const Icon(
                            Icons.delivery_dining,
                            color: Colors.white,
                            size: 24,
                          ),
                        ),
                      ),
                  ],
                ),
              ],
            ),

            // ✅ زر "العميل" فقط لو عنده GPS
            if (widget.destination != null)
              Positioned(
                top: 12,
                left: 12,
                child: _MapChip(label: 'العميل', onTap: _focusOnDestination),
              ),

            // ✅ زرار Recenter أسفل اليمين
            Positioned(
              right: 12,
              bottom: 12,
              child: FloatingActionButton(
                mini: true,
                backgroundColor: Colors.white,
                onPressed: _recenterOnDriver,
                child: const Icon(Icons.my_location, color: Colors.black87),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// زرار صغير بسيط للخريطة (Chip style)
class _MapChip extends StatelessWidget {
  final String label;
  final VoidCallback onTap;

  const _MapChip({required this.label, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white.withOpacity(0.9),
      borderRadius: BorderRadius.circular(20),
      child: InkWell(
        borderRadius: BorderRadius.circular(20),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          child: Text(
            label,
            style: const TextStyle(
              color: Colors.black87,
              fontWeight: FontWeight.w600,
              fontSize: 12,
            ),
          ),
        ),
      ),
    );
  }
}
