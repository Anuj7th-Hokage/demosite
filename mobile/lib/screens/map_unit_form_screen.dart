import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import '../data/local_database.dart';
import '../models/models.dart';
import '../utils/geometry_utils.dart';

class MapUnitFormScreen extends StatefulWidget {
  final AppUser user;
  final MapUnitItem? existingUnit;

  const MapUnitFormScreen({super.key, required this.user, this.existingUnit});

  @override
  State<MapUnitFormScreen> createState() => _MapUnitFormScreenState();
}

class _MapUnitFormScreenState extends State<MapUnitFormScreen> {
  final _formKey = GlobalKey<FormState>();
  final _mapController = MapController();

  final _nameCtrl = TextEditingController();
  final _codeCtrl = TextEditingController();
  final _surveyCtrl = TextEditingController();
  final _villageCtrl = TextEditingController();
  final _talukaCtrl = TextEditingController();
  final _remarksCtrl = TextEditingController();

  List<ProjectItem> _pickerProjects = [];
  List<DistrictItem> _districts = [];
  int? _selectedProjectId;
  int? _selectedDistrictId;
  String _landType = 'Police Department Land';
  String _ownershipStatus = 'State Government (Home Dept)';
  bool _active = true;

  List<LatLng> _corners = [];
  String? _formError;
  bool _loading = true;
  bool _saving = false;

  bool get _isEdit => widget.existingUnit != null;

  @override
  void initState() {
    super.initState();
    _initData();
  }

  Future<void> _initData() async {
    final projects = await LocalDatabase.instance.getMapPickerProjects(
      widget.user.userId,
      widget.user.regionId,
    );
    final districts = await LocalDatabase.instance.getDistricts();

    final existing = widget.existingUnit;
    if (existing != null) {
      _nameCtrl.text = existing.name;
      _codeCtrl.text = existing.code;
      _surveyCtrl.text = existing.surveyNumber;
      _villageCtrl.text = existing.villageOrCity;
      _talukaCtrl.text = existing.taluka;
      _remarksCtrl.text = existing.remarks;
      _selectedProjectId = existing.projectId;
      _selectedDistrictId = existing.districtId;
      _landType = existing.landType.isNotEmpty ? existing.landType : _landType;
      _ownershipStatus =
          existing.ownershipStatus.isNotEmpty ? existing.ownershipStatus : _ownershipStatus;
      _active = existing.active;
      _corners = List<LatLng>.from(existing.coordinates);
    } else {
      if (projects.isNotEmpty) _selectedProjectId = projects.first.id;
      if (districts.isNotEmpty) _selectedDistrictId = districts.first.id;
    }

    if (!mounted) return;
    setState(() {
      _pickerProjects = projects;
      _districts = districts;
      _loading = false;
    });
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _codeCtrl.dispose();
    _surveyCtrl.dispose();
    _villageCtrl.dispose();
    _talukaCtrl.dispose();
    _remarksCtrl.dispose();
    super.dispose();
  }

  void _onMapTap(TapPosition tapPosition, LatLng point) {
    setState(() {
      _corners = [..._corners, point];
      _formError = null;
    });
  }

  void _undoCorner() {
    if (_corners.isEmpty) return;
    setState(() {
      _corners = _corners.sublist(0, _corners.length - 1);
      _formError = null;
    });
  }

  void _clearCorners() {
    setState(() {
      _corners = [];
      _formError = null;
    });
  }

  Future<void> _submit() async {
    setState(() => _formError = null);

    if (!GeometryUtils.hasMinimumCorners(_corners)) {
      setState(() {
        _formError =
            'Polygon must have at least ${GeometryUtils.minCorners} corners. Currently: ${_corners.length}.';
      });
      return;
    }

    if (GeometryUtils.isSelfIntersecting(_corners)) {
      setState(() {
        _formError =
            'Self-crossing polygon detected. Please undo or redraw corners without overlapping edges.';
      });
      return;
    }

    if (!_formKey.currentState!.validate()) return;

    if (_selectedProjectId == null || _selectedDistrictId == null) {
      setState(() => _formError = 'Project and District are required.');
      return;
    }

    setState(() => _saving = true);
    try {
      final dupErr = await LocalDatabase.instance.checkDuplicateMapUnit(
        name: _nameCtrl.text.trim(),
        code: _codeCtrl.text.trim(),
        excludeId: widget.existingUnit?.id,
      );
      if (dupErr != null) {
        setState(() => _formError = dupErr);
        return;
      }

      final areaSqM = GeometryUtils.calculateAreaSqM(_corners);
      final center = GeometryUtils.calculateCentroid(_corners);

      final item = MapUnitItem(
        id: widget.existingUnit?.id,
        name: _nameCtrl.text.trim(),
        code: _codeCtrl.text.trim(),
        projectId: _selectedProjectId!,
        districtId: _selectedDistrictId!,
        active: _active,
        surveyNumber: _surveyCtrl.text.trim(),
        villageOrCity: _villageCtrl.text.trim(),
        taluka: _talukaCtrl.text.trim(),
        landType: _landType,
        ownershipStatus: _ownershipStatus,
        remarks: _remarksCtrl.text.trim(),
        areaSqM: double.parse(areaSqM.toStringAsFixed(2)),
        centerLat: double.parse(center.latitude.toStringAsFixed(6)),
        centerLng: double.parse(center.longitude.toStringAsFixed(6)),
        coordinates: _corners,
        createdById: widget.user.userId,
        createdAt: widget.existingUnit?.createdAt ?? DateTime.now().toIso8601String(),
      );

      if (_isEdit) {
        await LocalDatabase.instance.updateMapUnit(item);
      } else {
        await LocalDatabase.instance.insertMapUnit(item);
      }

      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(_isEdit ? 'Map unit updated.' : 'Map unit saved to SQLite.'),
        ),
      );
      Navigator.pop(context, true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isCrossing = GeometryUtils.isSelfIntersecting(_corners);
    final areaSqM = GeometryUtils.calculateAreaSqM(_corners);
    final centroid = GeometryUtils.calculateCentroid(_corners);
    final initialCenter = _corners.isNotEmpty
        ? centroid
        : const LatLng(18.6757, 73.8986); // Maharashtra / Pune focus

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        backgroundColor: const Color(0xFF0F2540),
        foregroundColor: Colors.white,
        title: Text(_isEdit ? 'Edit Map Unit' : 'Add Map Unit'),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                // Map Drawing Card
                Container(
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const Text(
                                    'Maharashtra Parcel Map',
                                    style: TextStyle(
                                      fontSize: 14,
                                      fontWeight: FontWeight.w600,
                                      color: Color(0xFF0F172A),
                                    ),
                                  ),
                                  Text(
                                    'Tap map to place at least 4 non-crossing corners (${_corners.length} placed)',
                                    style: TextStyle(
                                      fontSize: 11,
                                      color: isCrossing
                                          ? const Color(0xFFBE123C)
                                          : const Color(0xFF64748B),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Row(
                              children: [
                                IconButton(
                                  tooltip: 'Undo corner',
                                  onPressed: _corners.isEmpty ? null : _undoCorner,
                                  icon: const Icon(Icons.undo, size: 20),
                                ),
                                IconButton(
                                  tooltip: 'Clear polygon',
                                  onPressed: _corners.isEmpty ? null : _clearCorners,
                                  icon: const Icon(Icons.delete_outline, size: 20),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      SizedBox(
                        height: 280,
                        child: Stack(
                          children: [
                            // Offline coordinate grid background when tiles are unavailable
                            Positioned.fill(
                              child: CustomPaint(painter: _OfflineGridPainter()),
                            ),
                            FlutterMap(
                              mapController: _mapController,
                              options: MapOptions(
                                initialCenter: initialCenter,
                                initialZoom: 15.0,
                                minZoom: 5.5,
                                maxZoom: 19.0,
                                onTap: _onMapTap,
                              ),
                              children: [
                                TileLayer(
                                  urlTemplate:
                                      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                                  userAgentPackageName: 'in.gov.msphc.mobile',
                                ),
                                if (_corners.length >= 3)
                                  PolygonLayer(
                                    polygons: [
                                      Polygon(
                                        points: _corners,
                                        color: (isCrossing
                                                ? const Color(0xFFEF4444)
                                                : const Color(0xFF1D4ED8))
                                            .withValues(alpha: 0.25),
                                        borderColor: isCrossing
                                            ? const Color(0xFFDC2626)
                                            : const Color(0xFF1E3A5F),
                                        borderStrokeWidth: 2.5,
                                      ),
                                    ],
                                  ),
                                if (_corners.length >= 2)
                                  PolylineLayer(
                                    polylines: [
                                      Polyline(
                                        points: _corners,
                                        color: isCrossing
                                            ? const Color(0xFFDC2626)
                                            : const Color(0xFF1E3A5F),
                                        strokeWidth: 2,
                                      ),
                                    ],
                                  ),
                                MarkerLayer(
                                  markers: _corners.asMap().entries.map((entry) {
                                    return Marker(
                                      point: entry.value,
                                      width: 24,
                                      height: 24,
                                      child: Container(
                                        decoration: BoxDecoration(
                                          color: const Color(0xFF1E3A5F),
                                          shape: BoxShape.circle,
                                          border: Border.all(color: Colors.white, width: 2),
                                        ),
                                        alignment: Alignment.center,
                                        child: Text(
                                          '${entry.key + 1}',
                                          style: const TextStyle(
                                            color: Colors.white,
                                            fontSize: 10,
                                            fontWeight: FontWeight.w700,
                                          ),
                                        ),
                                      ),
                                    );
                                  }).toList(),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                        color: const Color(0xFFF8FAFC),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              'Area: ${areaSqM.toStringAsFixed(1)} sq. m',
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: Color(0xFF0F172A),
                              ),
                            ),
                            Text(
                              'Center: ${centroid.latitude.toStringAsFixed(4)}, ${centroid.longitude.toStringAsFixed(4)}',
                              style: const TextStyle(
                                fontFamily: 'monospace',
                                fontSize: 11,
                                color: Color(0xFF475569),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),

                const SizedBox(height: 16),

                if (_formError != null) ...[
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0xFFFFF1F2),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: const Color(0xFFFECDD3)),
                    ),
                    child: Text(
                      _formError!,
                      style: const TextStyle(
                        color: Color(0xFF9F1239),
                        fontSize: 13,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),
                ],

                // Land & Project Details Form
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Form(
                    key: _formKey,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text(
                          'Project & Land Details',
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF0F172A),
                          ),
                        ),
                        const SizedBox(height: 14),
                        DropdownButtonFormField<int>(
                          initialValue: _pickerProjects.any((p) => p.id == _selectedProjectId)
                              ? _selectedProjectId
                              : null,
                          decoration: const InputDecoration(labelText: 'Project *'),
                          items: _pickerProjects
                              .map(
                                (p) => DropdownMenuItem<int>(
                                  value: p.id,
                                  child: Text(
                                    '${p.code} — ${p.title}',
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                              )
                              .toList(),
                          onChanged: (v) => setState(() => _selectedProjectId = v),
                          validator: (v) => v == null ? 'Project is required' : null,
                        ),
                        const SizedBox(height: 12),
                        TextFormField(
                          controller: _nameCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Map Unit Name *',
                            hintText: 'e.g. Alandi Police Station Annex Plot',
                          ),
                          validator: (v) =>
                              (v == null || v.trim().isEmpty) ? 'Map unit name is required' : null,
                        ),
                        const SizedBox(height: 12),
                        TextFormField(
                          controller: _codeCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Map Unit Code *',
                            hintText: 'e.g. MU-PN-101-B',
                          ),
                          validator: (v) =>
                              (v == null || v.trim().isEmpty) ? 'Map unit code is required' : null,
                        ),
                        const SizedBox(height: 12),
                        DropdownButtonFormField<int>(
                          initialValue: _districts.any((d) => d.id == _selectedDistrictId)
                              ? _selectedDistrictId
                              : null,
                          decoration: const InputDecoration(labelText: 'District *'),
                          items: _districts
                              .map(
                                (d) => DropdownMenuItem<int>(
                                  value: d.id,
                                  child: Text(d.name),
                                ),
                              )
                              .toList(),
                          onChanged: (v) => setState(() => _selectedDistrictId = v),
                          validator: (v) => v == null ? 'District is required' : null,
                        ),
                        const SizedBox(height: 12),
                        TextFormField(
                          controller: _surveyCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Survey / Gat Number *',
                            hintText: 'e.g. Gat No. 214/3',
                          ),
                          validator: (v) =>
                              (v == null || v.trim().isEmpty) ? 'Survey number is required' : null,
                        ),
                        const SizedBox(height: 12),
                        Row(
                          children: [
                            Expanded(
                              child: TextFormField(
                                controller: _villageCtrl,
                                decoration: const InputDecoration(labelText: 'Village / City *'),
                                validator: (v) => (v == null || v.trim().isEmpty)
                                    ? 'Required'
                                    : null,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: TextFormField(
                                controller: _talukaCtrl,
                                decoration: const InputDecoration(labelText: 'Taluka *'),
                                validator: (v) => (v == null || v.trim().isEmpty)
                                    ? 'Required'
                                    : null,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        DropdownButtonFormField<String>(
                          initialValue: _landType,
                          decoration: const InputDecoration(labelText: 'Land Type *'),
                          items: const [
                            'Police Department Land',
                            'State Government Land',
                            'Acquired Private Land',
                            'Municipal / Leased Plot',
                          ].map((t) => DropdownMenuItem(value: t, child: Text(t))).toList(),
                          onChanged: (v) {
                            if (v != null) setState(() => _landType = v);
                          },
                        ),
                        const SizedBox(height: 12),
                        DropdownButtonFormField<String>(
                          initialValue: _ownershipStatus,
                          decoration: const InputDecoration(labelText: 'Ownership Status *'),
                          items: const [
                            'State Government (Home Dept)',
                            'MSPHC Transferred',
                            'Under Acquisition',
                            'Leased',
                          ].map((t) => DropdownMenuItem(value: t, child: Text(t))).toList(),
                          onChanged: (v) {
                            if (v != null) setState(() => _ownershipStatus = v);
                          },
                        ),
                        const SizedBox(height: 12),
                        TextFormField(
                          controller: _remarksCtrl,
                          maxLines: 2,
                          decoration: const InputDecoration(labelText: 'Remarks (Optional)'),
                        ),
                        const SizedBox(height: 8),
                        SwitchListTile(
                          contentPadding: EdgeInsets.zero,
                          title: const Text(
                            'Active Map Unit',
                            style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
                          ),
                          value: _active,
                          onChanged: (v) => setState(() => _active = v),
                        ),
                        const SizedBox(height: 16),
                        SizedBox(
                          height: 48,
                          child: FilledButton(
                            onPressed: _saving ? null : _submit,
                            style: FilledButton.styleFrom(
                              backgroundColor: const Color(0xFF1E3A5F),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(8),
                              ),
                            ),
                            child: Text(
                              _saving
                                  ? 'Saving...'
                                  : (_isEdit ? 'Update Map Unit' : 'Save Map Unit'),
                              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
    );
  }
}

class _OfflineGridPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final bgPaint = Paint()..color = const Color(0xFFEEF2F6);
    canvas.drawRect(Offset.zero & size, bgPaint);

    final gridPaint = Paint()
      ..color = const Color(0xFFCBD5E1)
      ..strokeWidth = 0.7;

    const step = 28.0;
    for (double x = 0; x < size.width; x += step) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), gridPaint);
    }
    for (double y = 0; y < size.height; y += step) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), gridPaint);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
