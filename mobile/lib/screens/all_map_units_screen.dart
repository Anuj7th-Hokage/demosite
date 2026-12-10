import 'package:flutter/material.dart';
import '../data/local_database.dart';
import '../models/models.dart';
import 'map_unit_form_screen.dart';

class AllMapUnitsScreen extends StatefulWidget {
  final AppUser user;

  const AllMapUnitsScreen({super.key, required this.user});

  @override
  State<AllMapUnitsScreen> createState() => _AllMapUnitsScreenState();
}

class _AllMapUnitsScreenState extends State<AllMapUnitsScreen> {
  List<MapUnitItem> _units = [];
  Map<int, String> _projectNames = {};
  Map<int, String> _districtNames = {};
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    final units = await LocalDatabase.instance.getMapUnitsByCreator(widget.user.userId);
    final projects = await LocalDatabase.instance.getAllProjects();
    final districts = await LocalDatabase.instance.getDistricts();

    if (!mounted) return;
    setState(() {
      _units = units;
      _projectNames = {for (final p in projects) p.id: '${p.code} · ${p.title}'};
      _districtNames = {for (final d in districts) d.id: d.name};
      _loading = false;
    });
  }

  Future<void> _editUnit(MapUnitItem unit) async {
    final changed = await Navigator.push<bool>(
      context,
      MaterialPageRoute(
        builder: (_) => MapUnitFormScreen(user: widget.user, existingUnit: unit),
      ),
    );
    if (changed == true) {
      await _load();
    }
  }

  Future<void> _deleteUnit(MapUnitItem unit) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete Map Unit'),
        content: Text('Delete "${unit.name}" (${unit.code})? This cannot be undone.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: const Color(0xFFBE123C)),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );

    if (confirmed == true && unit.id != null) {
      await LocalDatabase.instance.deleteMapUnit(unit.id!, widget.user.userId);
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Deleted map unit "${unit.name}".')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        backgroundColor: const Color(0xFF0F2540),
        foregroundColor: Colors.white,
        title: Text('All Map Units (${_units.length})'),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _units.isEmpty
              ? const Center(
                  child: Text(
                    'You have not created any map units yet.',
                    style: TextStyle(color: Color(0xFF64748B)),
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: _units.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 12),
                  itemBuilder: (context, index) {
                    final u = _units[index];
                    return Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: const Color(0xFFE2E8F0)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  u.name,
                                  style: const TextStyle(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w600,
                                    color: Color(0xFF0F172A),
                                  ),
                                ),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                decoration: BoxDecoration(
                                  color: u.active
                                      ? const Color(0xFFECFDF5)
                                      : const Color(0xFFF1F5F9),
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: Text(
                                  u.active ? 'Active' : 'Inactive',
                                  style: TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w600,
                                    color: u.active
                                        ? const Color(0xFF047857)
                                        : const Color(0xFF475569),
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '${u.code} · ${_districtNames[u.districtId] ?? "District #${u.districtId}"}',
                            style: const TextStyle(
                              fontFamily: 'monospace',
                              fontSize: 12,
                              color: Color(0xFF475569),
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            _projectNames[u.projectId] ?? 'Project #${u.projectId}',
                            style: const TextStyle(fontSize: 13, color: Color(0xFF334155)),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            '${u.surveyNumber}, ${u.villageOrCity}, Tal. ${u.taluka}',
                            style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                          ),
                          const SizedBox(height: 8),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                '${u.areaSqM.toStringAsFixed(1)} sq. m · ${u.coordinates.length} corners',
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: Color(0xFF1E3A5F),
                                ),
                              ),
                              Row(
                                children: [
                                  TextButton.icon(
                                    onPressed: () => _editUnit(u),
                                    icon: const Icon(Icons.edit_outlined, size: 16),
                                    label: const Text('Edit'),
                                  ),
                                  TextButton.icon(
                                    onPressed: () => _deleteUnit(u),
                                    style: TextButton.styleFrom(
                                      foregroundColor: const Color(0xFFBE123C),
                                    ),
                                    icon: const Icon(Icons.delete_outline, size: 16),
                                    label: const Text('Delete'),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ],
                      ),
                    );
                  },
                ),
    );
  }
}
