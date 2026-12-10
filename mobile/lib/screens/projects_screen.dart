import 'package:flutter/material.dart';
import '../data/local_database.dart';
import '../models/models.dart';

class ProjectsScreen extends StatefulWidget {
  final AppUser user;

  const ProjectsScreen({super.key, required this.user});

  @override
  State<ProjectsScreen> createState() => _ProjectsScreenState();
}

class _ProjectsScreenState extends State<ProjectsScreen> {
  List<ProjectItem> _ongoing = [];
  List<ProjectItem> _completed = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    final ongoing = await LocalDatabase.instance.getAssignedProjects(
      widget.user.userId,
      status: 'ONGOING',
    );
    final completed = await LocalDatabase.instance.getAssignedProjects(
      widget.user.userId,
      status: 'COMPLETED',
    );
    if (!mounted) return;
    setState(() {
      _ongoing = ongoing;
      _completed = completed;
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 2,
      child: Scaffold(
        backgroundColor: const Color(0xFFF8FAFC),
        appBar: AppBar(
          backgroundColor: const Color(0xFF0F2540),
          foregroundColor: Colors.white,
          title: const Text('Assigned Projects'),
          bottom: TabBar(
            indicatorColor: Colors.white,
            labelColor: Colors.white,
            unselectedLabelColor: Colors.white70,
            tabs: [
              Tab(text: 'Ongoing (${_ongoing.length})'),
              Tab(text: 'Completed (${_completed.length})'),
            ],
          ),
        ),
        body: _loading
            ? const Center(child: CircularProgressIndicator())
            : TabBarView(
                children: [
                  _ProjectList(projects: _ongoing, emptyText: 'No ongoing projects assigned.'),
                  _ProjectList(projects: _completed, emptyText: 'No completed projects assigned.'),
                ],
              ),
      ),
    );
  }
}

class _ProjectList extends StatelessWidget {
  final List<ProjectItem> projects;
  final String emptyText;

  const _ProjectList({required this.projects, required this.emptyText});

  @override
  Widget build(BuildContext context) {
    if (projects.isEmpty) {
      return Center(
        child: Text(emptyText, style: const TextStyle(color: Color(0xFF64748B))),
      );
    }

    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: projects.length,
      separatorBuilder: (_, __) => const SizedBox(height: 12),
      itemBuilder: (context, index) {
        final p = projects[index];
        final isCompleted = p.status == 'COMPLETED';
        return Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: const Color(0xFFE2E8F0)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    p.code,
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 12,
                      color: Color(0xFF64748B),
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: isCompleted
                          ? const Color(0xFFECFDF5)
                          : const Color(0xFFEFF6FF),
                      borderRadius: BorderRadius.circular(6),
                      border: Border.all(
                        color: isCompleted
                            ? const Color(0xFFA7F3D0)
                            : const Color(0xFFBFDBFE),
                      ),
                    ),
                    child: Text(
                      p.status,
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: isCompleted
                            ? const Color(0xFF047857)
                            : const Color(0xFF1D4ED8),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                p.title,
                style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFF0F172A),
                ),
              ),
              if (p.address.isNotEmpty) ...[
                const SizedBox(height: 4),
                Text(
                  p.address,
                  style: const TextStyle(fontSize: 12, color: Color(0xFF475569)),
                ),
              ],
              const SizedBox(height: 12),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Physical Progress',
                    style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                  ),
                  Text(
                    '${p.progressPct}%',
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF0F172A),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              ClipRRect(
                borderRadius: BorderRadius.circular(4),
                child: LinearProgressIndicator(
                  value: (p.progressPct.clamp(0, 100)) / 100.0,
                  minHeight: 7,
                  backgroundColor: const Color(0xFFE2E8F0),
                  valueColor: AlwaysStoppedAnimation<Color>(
                    isCompleted ? const Color(0xFF059669) : const Color(0xFF1E40AF),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              Text(
                'Schedule: ${p.startDate} to ${p.expectedEndDate}',
                style: const TextStyle(fontSize: 11, color: Color(0xFF64748B)),
              ),
            ],
          ),
        );
      },
    );
  }
}
