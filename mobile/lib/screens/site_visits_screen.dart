import 'package:flutter/material.dart';
import '../data/local_database.dart';
import '../models/models.dart';

class SiteVisitsScreen extends StatefulWidget {
  final AppUser user;

  const SiteVisitsScreen({super.key, required this.user});

  @override
  State<SiteVisitsScreen> createState() => _SiteVisitsScreenState();
}

class _SiteVisitsScreenState extends State<SiteVisitsScreen> {
  List<ProjectItem> _assignedProjects = [];
  List<SiteVisitItem> _ongoingVisits = [];
  List<SiteVisitItem> _completedVisits = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    final projects = await LocalDatabase.instance.getAssignedProjects(widget.user.userId);
    final ongoingVisits = await LocalDatabase.instance.getSiteVisitsForAssignedProjects(
      widget.user.userId,
      projectStatus: 'ONGOING',
    );
    final completedVisits = await LocalDatabase.instance.getSiteVisitsForAssignedProjects(
      widget.user.userId,
      projectStatus: 'COMPLETED',
    );
    if (!mounted) return;
    setState(() {
      _assignedProjects = projects;
      _ongoingVisits = ongoingVisits;
      _completedVisits = completedVisits;
      _loading = false;
    });
  }

  Future<void> _openAddVisitForm() async {
    if (_assignedProjects.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No assigned projects available for site visit entry.')),
      );
      return;
    }

    final saved = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (_) => _AddSiteVisitSheet(
        user: widget.user,
        projects: _assignedProjects,
      ),
    );

    if (saved == true) {
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Site visit saved locally to SQLite.')),
        );
      }
    }
  }

  String _projectTitle(int projectId) {
    final match = _assignedProjects.where((p) => p.id == projectId);
    if (match.isEmpty) return 'Project #$projectId';
    return '${match.first.code} · ${match.first.title}';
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
          title: const Text('Site Visits'),
          bottom: TabBar(
            indicatorColor: Colors.white,
            labelColor: Colors.white,
            unselectedLabelColor: Colors.white70,
            tabs: [
              Tab(text: 'Ongoing (${_ongoingVisits.length})'),
              Tab(text: 'Completed (${_completedVisits.length})'),
            ],
          ),
        ),
        floatingActionButton: FloatingActionButton.extended(
          backgroundColor: const Color(0xFF1E3A5F),
          foregroundColor: Colors.white,
          onPressed: _openAddVisitForm,
          icon: const Icon(Icons.add),
          label: const Text('Add Visit'),
        ),
        body: _loading
            ? const Center(child: CircularProgressIndicator())
            : TabBarView(
                children: [
                  _VisitsList(
                    visits: _ongoingVisits,
                    projectTitle: _projectTitle,
                    emptyText: 'No site visits on ongoing assigned projects.',
                  ),
                  _VisitsList(
                    visits: _completedVisits,
                    projectTitle: _projectTitle,
                    emptyText: 'No site visits on completed assigned projects.',
                  ),
                ],
              ),
      ),
    );
  }
}

class _VisitsList extends StatelessWidget {
  final List<SiteVisitItem> visits;
  final String Function(int) projectTitle;
  final String emptyText;

  const _VisitsList({
    required this.visits,
    required this.projectTitle,
    required this.emptyText,
  });

  @override
  Widget build(BuildContext context) {
    if (visits.isEmpty) {
      return Center(
        child: Text(emptyText, style: const TextStyle(color: Color(0xFF64748B))),
      );
    }

    return ListView.separated(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 88),
      itemCount: visits.length,
      separatorBuilder: (_, __) => const SizedBox(height: 12),
      itemBuilder: (context, index) {
        final v = visits[index];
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
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    v.visitDate,
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF1E3A5F),
                    ),
                  ),
                  Text(
                    '${v.progressPct}% progress',
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF047857),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                projectTitle(v.projectId),
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFF0F172A),
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Stage: ${v.stage} · Workforce: ${v.workforceCount} · Weather: ${v.weather}',
                style: const TextStyle(fontSize: 12, color: Color(0xFF475569)),
              ),
              const SizedBox(height: 8),
              Text(
                v.remarks,
                style: const TextStyle(fontSize: 13, color: Color(0xFF334155), height: 1.35),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _AddSiteVisitSheet extends StatefulWidget {
  final AppUser user;
  final List<ProjectItem> projects;

  const _AddSiteVisitSheet({required this.user, required this.projects});

  @override
  State<_AddSiteVisitSheet> createState() => _AddSiteVisitSheetState();
}

class _AddSiteVisitSheetState extends State<_AddSiteVisitSheet> {
  final _formKey = GlobalKey<FormState>();
  late int _selectedProjectId;
  final _stageCtrl = TextEditingController();
  final _progressCtrl = TextEditingController(text: '50');
  final _workforceCtrl = TextEditingController(text: '25');
  final _remarksCtrl = TextEditingController();
  String _weather = 'Clear';
  String _visitDate = DateTime.now().toIso8601String().substring(0, 10);
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _selectedProjectId = widget.projects.first.id;
    _progressCtrl.text = widget.projects.first.progressPct.toString();
  }

  @override
  void dispose() {
    _stageCtrl.dispose();
    _progressCtrl.dispose();
    _workforceCtrl.dispose();
    _remarksCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _saving = true);

    final project = widget.projects.firstWhere((p) => p.id == _selectedProjectId);
    final visit = SiteVisitItem(
      projectId: _selectedProjectId,
      visitDate: _visitDate,
      visitedById: widget.user.userId,
      visitedByName: widget.user.fullName,
      stage: _stageCtrl.text.trim(),
      progressPct: int.tryParse(_progressCtrl.text.trim()) ?? 0,
      workforceCount: int.tryParse(_workforceCtrl.text.trim()) ?? 0,
      weather: _weather,
      latitude: project.latitude,
      longitude: project.longitude,
      remarks: _remarksCtrl.text.trim(),
    );

    await LocalDatabase.instance.insertSiteVisit(visit);
    if (mounted) Navigator.pop(context, true);
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.of(context).viewInsets.bottom;
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 20, 20, bottomInset + 20),
      child: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Record Site Visit',
                style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 16),
              DropdownButtonFormField<int>(
                initialValue: _selectedProjectId,
                decoration: const InputDecoration(labelText: 'Assigned Project *'),
                items: widget.projects
                    .map(
                      (p) => DropdownMenuItem<int>(
                        value: p.id,
                        child: Text('${p.code} — ${p.title}', overflow: TextOverflow.ellipsis),
                      ),
                    )
                    .toList(),
                onChanged: (val) {
                  if (val == null) return;
                  setState(() => _selectedProjectId = val);
                },
              ),
              const SizedBox(height: 12),
              TextFormField(
                initialValue: _visitDate,
                decoration: const InputDecoration(labelText: 'Visit Date (YYYY-MM-DD) *'),
                onChanged: (v) => _visitDate = v.trim(),
                validator: (v) => (v == null || v.trim().isEmpty) ? 'Visit date is required' : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _stageCtrl,
                decoration: const InputDecoration(
                  labelText: 'Work Stage *',
                  hintText: 'e.g. Second Floor Column Casting',
                ),
                validator: (v) => (v == null || v.trim().isEmpty) ? 'Stage is required' : null,
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: TextFormField(
                      controller: _progressCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'Progress % *'),
                      validator: (v) {
                        final n = int.tryParse(v ?? '');
                        if (n == null || n < 0 || n > 100) return '0–100';
                        return null;
                      },
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: TextFormField(
                      controller: _workforceCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'Workforce *'),
                      validator: (v) {
                        final n = int.tryParse(v ?? '');
                        if (n == null || n < 0) return 'Invalid';
                        return null;
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: _weather,
                decoration: const InputDecoration(labelText: 'Site Weather'),
                items: const ['Clear', 'Cloudy', 'Rainy', 'Hot']
                    .map((w) => DropdownMenuItem(value: w, child: Text(w)))
                    .toList(),
                onChanged: (val) {
                  if (val != null) setState(() => _weather = val);
                },
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _remarksCtrl,
                maxLines: 3,
                decoration: const InputDecoration(labelText: 'Inspection Remarks *'),
                validator: (v) => (v == null || v.trim().isEmpty) ? 'Remarks are required' : null,
              ),
              const SizedBox(height: 18),
              SizedBox(
                height: 46,
                child: FilledButton(
                  onPressed: _saving ? null : _save,
                  style: FilledButton.styleFrom(backgroundColor: const Color(0xFF1E3A5F)),
                  child: Text(_saving ? 'Saving...' : 'Save Site Visit'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
