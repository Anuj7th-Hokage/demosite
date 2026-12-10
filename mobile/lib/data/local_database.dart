import 'dart:convert';
import 'package:flutter/services.dart' show rootBundle;
import 'package:path/path.dart' as p;
import 'package:sqflite/sqflite.dart';
import '../models/models.dart';

class LocalDatabase {
  LocalDatabase._();
  static final LocalDatabase instance = LocalDatabase._();

  static const _dbName = 'msphc_regional_portal.db';
  static const _dbVersion = 1;

  Database? _db;

  Future<Database> get database async {
    if (_db != null) return _db!;
    _db = await _initDatabase();
    return _db!;
  }

  Future<Database> _initDatabase() async {
    final dbPath = await getDatabasesPath();
    final fullPath = p.join(dbPath, _dbName);

    final db = await openDatabase(
      fullPath,
      version: _dbVersion,
      onCreate: (db, version) async {
        await db.execute('''
          CREATE TABLE users (
            user_id TEXT PRIMARY KEY,
            password TEXT NOT NULL,
            full_name TEXT NOT NULL,
            role TEXT NOT NULL,
            user_type TEXT,
            region_id INTEGER,
            designation TEXT,
            email TEXT
          )
        ''');

        await db.execute('''
          CREATE TABLE regions (
            id INTEGER PRIMARY KEY,
            code TEXT NOT NULL,
            name TEXT NOT NULL,
            headquarters TEXT,
            active INTEGER NOT NULL DEFAULT 1
          )
        ''');

        await db.execute('''
          CREATE TABLE districts (
            id INTEGER PRIMARY KEY,
            code TEXT NOT NULL,
            name TEXT NOT NULL,
            region_id INTEGER NOT NULL,
            active INTEGER NOT NULL DEFAULT 1
          )
        ''');

        await db.execute('''
          CREATE TABLE projects (
            id INTEGER PRIMARY KEY,
            code TEXT NOT NULL,
            title TEXT NOT NULL,
            region_id INTEGER NOT NULL,
            district_id INTEGER NOT NULL,
            status TEXT NOT NULL,
            progress_pct INTEGER NOT NULL DEFAULT 0,
            assigned_user_id TEXT,
            sanctioned_cost_lakhs REAL NOT NULL DEFAULT 0,
            expenditure_lakhs REAL NOT NULL DEFAULT 0,
            start_date TEXT,
            expected_end_date TEXT,
            latitude REAL NOT NULL,
            longitude REAL NOT NULL,
            address TEXT,
            description TEXT,
            hidden_from_mobile_map_picker INTEGER NOT NULL DEFAULT 0
          )
        ''');

        await db.execute('''
          CREATE TABLE site_visits (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER NOT NULL,
            visit_date TEXT NOT NULL,
            visited_by_id TEXT NOT NULL,
            visited_by_name TEXT NOT NULL,
            stage TEXT NOT NULL,
            progress_pct INTEGER NOT NULL DEFAULT 0,
            workforce_count INTEGER NOT NULL DEFAULT 0,
            weather TEXT,
            latitude REAL,
            longitude REAL,
            remarks TEXT
          )
        ''');

        await db.execute('''
          CREATE TABLE map_units (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            code TEXT NOT NULL,
            project_id INTEGER NOT NULL,
            district_id INTEGER NOT NULL,
            active INTEGER NOT NULL DEFAULT 1,
            survey_number TEXT NOT NULL,
            village_or_city TEXT NOT NULL,
            taluka TEXT NOT NULL,
            land_type TEXT NOT NULL,
            ownership_status TEXT NOT NULL,
            remarks TEXT,
            area_sq_m REAL NOT NULL,
            center_lat REAL NOT NULL,
            center_lng REAL NOT NULL,
            coordinates_json TEXT NOT NULL,
            created_by_id TEXT NOT NULL,
            created_at TEXT NOT NULL
          )
        ''');

        await _seedFromBundle(db);
      },
    );

    // Ensure seed is loaded if users table is ever empty
    final count = Sqflite.firstIntValue(
          await db.rawQuery('SELECT COUNT(*) FROM users'),
        ) ??
        0;
    if (count == 0) {
      await _seedFromBundle(db);
    }

    return db;
  }

  Future<void> _seedFromBundle(Database db) async {
    final rawJson = await rootBundle.loadString('assets/msphc-seed.json');
    final Map<String, dynamic> seed = jsonDecode(rawJson) as Map<String, dynamic>;

    await db.transaction((txn) async {
      for (final u in (seed['users'] as List<dynamic>)) {
        final m = u as Map<String, dynamic>;
        await txn.insert('users', {
          'user_id': m['user_id'],
          'password': m['password'],
          'full_name': m['full_name'],
          'role': m['role'],
          'user_type': m['user_type'],
          'region_id': m['region_id'],
          'designation': m['designation'] ?? '',
          'email': m['email'] ?? '',
        }, conflictAlgorithm: ConflictAlgorithm.replace);
      }

      for (final r in (seed['regions'] as List<dynamic>)) {
        final m = r as Map<String, dynamic>;
        await txn.insert('regions', {
          'id': m['id'],
          'code': m['code'],
          'name': m['name'],
          'headquarters': m['headquarters'] ?? '',
          'active': (m['active'] == false) ? 0 : 1,
        }, conflictAlgorithm: ConflictAlgorithm.replace);
      }

      for (final d in (seed['districts'] as List<dynamic>)) {
        final m = d as Map<String, dynamic>;
        await txn.insert('districts', {
          'id': m['id'],
          'code': m['code'],
          'name': m['name'],
          'region_id': m['region_id'],
          'active': (m['active'] == false) ? 0 : 1,
        }, conflictAlgorithm: ConflictAlgorithm.replace);
      }

      for (final prj in (seed['projects'] as List<dynamic>)) {
        final m = prj as Map<String, dynamic>;
        await txn.insert('projects', {
          'id': m['id'],
          'code': m['code'],
          'title': m['title'],
          'region_id': m['region_id'],
          'district_id': m['district_id'],
          'status': m['status'],
          'progress_pct': m['progress_pct'] ?? 0,
          'assigned_user_id': m['assigned_user_id'],
          'sanctioned_cost_lakhs': m['sanctioned_cost_lakhs'] ?? 0,
          'expenditure_lakhs': m['expenditure_lakhs'] ?? 0,
          'start_date': m['start_date'] ?? '',
          'expected_end_date': m['expected_end_date'] ?? '',
          'latitude': m['latitude'] ?? 18.5204,
          'longitude': m['longitude'] ?? 73.8567,
          'address': m['address'] ?? '',
          'description': m['description'] ?? '',
          'hidden_from_mobile_map_picker':
              (m['hidden_from_mobile_map_picker'] == true) ? 1 : 0,
        }, conflictAlgorithm: ConflictAlgorithm.replace);
      }

      for (final v in (seed['site_visits'] as List<dynamic>)) {
        final m = v as Map<String, dynamic>;
        await txn.insert('site_visits', {
          'id': m['id'],
          'project_id': m['project_id'],
          'visit_date': m['visit_date'],
          'visited_by_id': m['visited_by_id'],
          'visited_by_name': m['visited_by_name'],
          'stage': m['stage'],
          'progress_pct': m['progress_pct'] ?? 0,
          'workforce_count': m['workforce_count'] ?? 0,
          'weather': m['weather'] ?? 'Clear',
          'latitude': m['latitude'] ?? 18.5204,
          'longitude': m['longitude'] ?? 73.8567,
          'remarks': m['remarks'] ?? '',
        }, conflictAlgorithm: ConflictAlgorithm.replace);
      }

      for (final mu in (seed['map_units'] as List<dynamic>)) {
        final m = mu as Map<String, dynamic>;
        await txn.insert('map_units', {
          'id': m['id'],
          'name': m['name'],
          'code': m['code'],
          'project_id': m['project_id'],
          'district_id': m['district_id'],
          'active': (m['active'] == false) ? 0 : 1,
          'survey_number': m['survey_number'] ?? '',
          'village_or_city': m['village_or_city'] ?? '',
          'taluka': m['taluka'] ?? '',
          'land_type': m['land_type'] ?? '',
          'ownership_status': m['ownership_status'] ?? '',
          'remarks': m['remarks'] ?? '',
          'area_sq_m': m['area_sq_m'] ?? 0,
          'center_lat': m['center_lat'] ?? 18.6757,
          'center_lng': m['center_lng'] ?? 73.8986,
          'coordinates_json': jsonEncode(m['coordinates'] ?? []),
          'created_by_id': m['created_by_id'],
          'created_at': m['created_at'] ?? DateTime.now().toIso8601String(),
        }, conflictAlgorithm: ConflictAlgorithm.replace);
      }
    });
  }

  Future<AppUser?> findUserById(String userId) async {
    final db = await database;
    final rows = await db.query(
      'users',
      where: 'LOWER(user_id) = ?',
      whereArgs: [userId.trim().toLowerCase()],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return AppUser.fromMap(rows.first);
  }

  Future<String> getRegionName(int? regionId) async {
    if (regionId == null) return 'All Regions';
    final db = await database;
    final rows = await db.query(
      'regions',
      where: 'id = ?',
      whereArgs: [regionId],
      limit: 1,
    );
    if (rows.isEmpty) return 'Region #$regionId';
    return rows.first['name'] as String;
  }

  Future<List<DistrictItem>> getDistricts() async {
    final db = await database;
    final rows = await db.query('districts', orderBy: 'name ASC');
    return rows.map(DistrictItem.fromMap).toList();
  }

  /// Projects strictly assigned to the logged-in regional engineer.
  Future<List<ProjectItem>> getAssignedProjects(String userId, {String? status}) async {
    final db = await database;
    final where = status != null
        ? 'assigned_user_id = ? AND status = ?'
        : 'assigned_user_id = ?';
    final args = status != null ? [userId, status] : [userId];
    final rows = await db.query('projects', where: where, whereArgs: args, orderBy: 'id ASC');
    return rows.map(ProjectItem.fromMap).toList();
  }

  /// Projects eligible for the mobile Add Map Unit picker:
  /// excludes hidden_from_mobile_map_picker (project 104 / PRJ001) and scopes to assigned/region.
  Future<List<ProjectItem>> getMapPickerProjects(String userId, int? regionId) async {
    final db = await database;
    final rows = await db.query(
      'projects',
      where:
          '(assigned_user_id = ? OR region_id = ?) AND hidden_from_mobile_map_picker = 0 AND UPPER(code) != ?',
      whereArgs: [userId, regionId ?? -1, 'PRJ001'],
      orderBy: 'id ASC',
    );
    return rows.map(ProjectItem.fromMap).toList();
  }

  Future<List<ProjectItem>> getAllProjects() async {
    final db = await database;
    final rows = await db.query('projects', orderBy: 'id ASC');
    return rows.map(ProjectItem.fromMap).toList();
  }

  Future<List<SiteVisitItem>> getSiteVisitsForAssignedProjects(
    String userId, {
    String? projectStatus,
  }) async {
    final db = await database;
    final statusClause = projectStatus != null ? 'AND p.status = ?' : '';
    final args = projectStatus != null ? [userId, projectStatus] : [userId];
    final rows = await db.rawQuery('''
      SELECT v.* FROM site_visits v
      INNER JOIN projects p ON p.id = v.project_id
      WHERE p.assigned_user_id = ? $statusClause
      ORDER BY v.visit_date DESC, v.id DESC
    ''', args);
    return rows.map(SiteVisitItem.fromMap).toList();
  }

  Future<int> insertSiteVisit(SiteVisitItem visit) async {
    final db = await database;
    return db.insert('site_visits', visit.toDbMap());
  }

  Future<List<MapUnitItem>> getMapUnitsByCreator(String userId) async {
    final db = await database;
    final rows = await db.query(
      'map_units',
      where: 'created_by_id = ?',
      whereArgs: [userId],
      orderBy: 'id DESC',
    );
    return rows.map(MapUnitItem.fromMap).toList();
  }

  /// Rejects duplicate name or duplicate code (case-insensitive).
  Future<String?> checkDuplicateMapUnit({
    required String name,
    required String code,
    int? excludeId,
  }) async {
    final db = await database;
    final cleanName = name.trim().toLowerCase();
    final cleanCode = code.trim().toLowerCase();

    final nameRows = await db.query(
      'map_units',
      where: excludeId != null
          ? 'LOWER(TRIM(name)) = ? AND id != ?'
          : 'LOWER(TRIM(name)) = ?',
      whereArgs: excludeId != null ? [cleanName, excludeId] : [cleanName],
      limit: 1,
    );
    if (nameRows.isNotEmpty) {
      return 'A map unit with the name "$name" already exists.';
    }

    final codeRows = await db.query(
      'map_units',
      where: excludeId != null
          ? 'LOWER(TRIM(code)) = ? AND id != ?'
          : 'LOWER(TRIM(code)) = ?',
      whereArgs: excludeId != null ? [cleanCode, excludeId] : [cleanCode],
      limit: 1,
    );
    if (codeRows.isNotEmpty) {
      return 'A map unit with the code "$code" already exists.';
    }

    return null;
  }

  Future<int> insertMapUnit(MapUnitItem unit) async {
    final db = await database;
    return db.insert('map_units', unit.toDbMap());
  }

  Future<int> updateMapUnit(MapUnitItem unit) async {
    final db = await database;
    return db.update(
      'map_units',
      unit.toDbMap(),
      where: 'id = ? AND created_by_id = ?',
      whereArgs: [unit.id, unit.createdById],
    );
  }

  Future<int> deleteMapUnit(int id, String userId) async {
    final db = await database;
    return db.delete(
      'map_units',
      where: 'id = ? AND created_by_id = ?',
      whereArgs: [id, userId],
    );
  }
}
