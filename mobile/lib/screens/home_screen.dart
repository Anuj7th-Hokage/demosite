import 'package:flutter/material.dart';
import '../data/local_database.dart';
import '../models/models.dart';
import '../services/auth_service.dart';
import 'projects_screen.dart';
import 'site_visits_screen.dart';
import 'map_unit_form_screen.dart';
import 'all_map_units_screen.dart';

class HomeScreen extends StatefulWidget {
  final AppUser user;
  final VoidCallback onLogout;

  const HomeScreen({super.key, required this.user, required this.onLogout});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  String _regionName = '';

  @override
  void initState() {
    super.initState();
    _loadRegion();
  }

  Future<void> _loadRegion() async {
    final name = await LocalDatabase.instance.getRegionName(widget.user.regionId);
    if (mounted) setState(() => _regionName = name);
  }

  Future<void> _handleLogout() async {
    await AuthService.logout();
    widget.onLogout();
  }

  @override
  Widget build(BuildContext context) {
    final cards = [
      _HomeCardItem(
        title: 'Projects',
        subtitle: 'Ongoing & completed assigned works',
        icon: Icons.folder_copy_outlined,
        accent: const Color(0xFF1E40AF),
        onTap: () => Navigator.push(
          context,
          MaterialPageRoute(builder: (_) => ProjectsScreen(user: widget.user)),
        ),
      ),
      _HomeCardItem(
        title: 'Site Visits',
        subtitle: 'Inspect assigned sites & record visits',
        icon: Icons.fact_check_outlined,
        accent: const Color(0xFF047857),
        onTap: () => Navigator.push(
          context,
          MaterialPageRoute(builder: (_) => SiteVisitsScreen(user: widget.user)),
        ),
      ),
      _HomeCardItem(
        title: 'Add Map Unit',
        subtitle: 'Draw parcel polygon & save land details',
        icon: Icons.add_location_alt_outlined,
        accent: const Color(0xFF1E3A5F),
        onTap: () => Navigator.push(
          context,
          MaterialPageRoute(builder: (_) => MapUnitFormScreen(user: widget.user)),
        ),
      ),
      _HomeCardItem(
        title: 'All Map Units',
        subtitle: 'View, edit, or delete your mapped units',
        icon: Icons.layers_outlined,
        accent: const Color(0xFF334155),
        onTap: () => Navigator.push(
          context,
          MaterialPageRoute(builder: (_) => AllMapUnitsScreen(user: widget.user)),
        ),
      ),
    ];

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        backgroundColor: const Color(0xFF0F2540),
        foregroundColor: Colors.white,
        elevation: 0,
        title: const Text(
          'Site Engineer Portal',
          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600),
        ),
        actions: [
          IconButton(
            tooltip: 'Sign Out',
            icon: const Icon(Icons.logout_rounded),
            onPressed: _handleLogout,
          ),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFE2E8F0)),
              ),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 22,
                    backgroundColor: const Color(0xFFEFF6FF),
                    child: Text(
                      widget.user.fullName.isNotEmpty
                          ? widget.user.fullName[0].toUpperCase()
                          : 'E',
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF1E3A5F),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          widget.user.fullName,
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF0F172A),
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          '${widget.user.normalizedRole} · ${_regionName.isEmpty ? "Regional Scope" : "$_regionName Region"}',
                          style: const TextStyle(
                            fontSize: 12,
                            color: Color(0xFF475569),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),
            const Text(
              'Field Modules',
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: Color(0xFF475569),
                letterSpacing: 0.3,
              ),
            ),
            const SizedBox(height: 10),
            GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 2,
                crossAxisSpacing: 12,
                mainAxisSpacing: 12,
                childAspectRatio: 1.05,
              ),
              itemCount: cards.length,
              itemBuilder: (context, index) {
                final item = cards[index];
                return InkWell(
                  onTap: item.onTap,
                  borderRadius: BorderRadius.circular(12),
                  child: Ink(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Container(
                          width: 40,
                          height: 40,
                          decoration: BoxDecoration(
                            color: item.accent.withValues(alpha: 0.10),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Icon(item.icon, color: item.accent, size: 22),
                        ),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              item.title,
                              style: const TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w600,
                                color: Color(0xFF0F172A),
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              item.subtitle,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 12,
                                color: Color(0xFF64748B),
                                height: 1.3,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _HomeCardItem {
  final String title;
  final String subtitle;
  final IconData icon;
  final Color accent;
  final VoidCallback onTap;

  const _HomeCardItem({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.accent,
    required this.onTap,
  });
}
