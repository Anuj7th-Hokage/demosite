import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Pencil, Trash2, Eye } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { getRoleConfig } from '../config/rolePermissions';
import StatusBadge from '../components/StatusBadge';
import ProjectFormModal from '../components/ProjectFormModal';

export default function ProjectsPage() {
  const { userRole, currentUser } = useAuth();
  const {
    data,
    getVisibleProjects,
    getRegionName,
    getDistrictName,
    getBudgetHead,
    addItem,
    updateItem,
    deleteProject,
    showToast,
  } = useData();

  const roleCfg = getRoleConfig(userRole);
  const canAdd = Boolean(roleCfg?.projectRecord?.canAdd);
  const canEdit = Boolean(roleCfg?.projectRecord?.canEdit);
  const canDelete = Boolean(roleCfg?.projectRecord?.canDelete);
  const lockedRegionId = roleCfg?.scope === 'region' ? currentUser?.region_id : null;

  const visibleProjects = getVisibleProjects(userRole, currentUser);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [regionFilter, setRegionFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visibleProjects.filter((p) => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (regionFilter !== 'ALL' && Number(p.region_id) !== Number(regionFilter)) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        (p.address || '').toLowerCase().includes(q)
      );
    });
  }, [visibleProjects, query, statusFilter, regionFilter]);

  const handleOpenAdd = () => {
    setEditingProject(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (project) => {
    setEditingProject(project);
    setModalOpen(true);
  };

  const handleSaveProject = (payload) => {
    if (editingProject) {
      updateItem('projects', editingProject.id, payload);
      showToast(`Updated project "${payload.title}".`);
    } else {
      addItem('projects', payload);
      showToast(`Created project "${payload.title}".`);
    }
  };

  const handleDelete = (project) => {
    if (
      window.confirm(
        `Delete project "${project.title}" (${project.code})? This removes its local records.`
      )
    ) {
      deleteProject(project.id);
      showToast(`Deleted project "${project.title}".`, 'info');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Projects</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {canEdit
              ? 'Manage project records within your assigned region.'
              : canAdd
                ? 'View projects across regions or register a new project record.'
                : 'View project records and inspect authorized operational tabs.'}
          </p>
        </div>

        {canAdd && (
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#0F2540] rounded-md transition-colors self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Add Project
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg border border-slate-200 p-3.5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by project title, code, or address..."
            aria-label="Search projects"
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {roleCfg?.scope === 'all' && (
            <select
              aria-label="Filter by region"
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md text-slate-700"
            >
              <option value="ALL">All Regions</option>
              {data.regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="ONGOING">Ongoing</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Region / District</th>
                <th className="px-4 py-3">Budget Head</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Progress</th>
                <th className="px-4 py-3 text-right">Sanctioned (₹L)</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    No projects found matching your filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const bh = getBudgetHead(p.budget_head_id);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {p.code}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          to={`/projects/${p.id}`}
                          className="font-medium text-slate-900 hover:text-blue-700 block"
                        >
                          {p.title}
                        </Link>
                        {p.address && (
                          <span className="text-xs text-slate-500 line-clamp-1">{p.address}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                        <div>{getRegionName(p.region_id)}</div>
                        <div className="text-xs text-slate-500">
                          {getDistrictName(p.district_id)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 max-w-[200px] truncate">
                        {bh ? bh.name : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge value={p.status} />
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        <div className="font-medium text-slate-900">{p.progress_pct}%</div>
                        <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden ml-auto mt-1">
                          <div
                            className={`h-full rounded-full ${
                              p.status === 'COMPLETED' ? 'bg-emerald-600' : 'bg-[#1E40AF]'
                            }`}
                            style={{ width: `${Math.min(100, Number(p.progress_pct || 0))}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                        {Number(p.sanctioned_cost_lakhs || 0).toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/projects/${p.id}`}
                            title="Open project details"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </Link>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(p)}
                              title="Edit project record"
                              className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(p)}
                              title="Delete project record"
                              className="p-1.5 text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {(canAdd || canEdit) && (
        <ProjectFormModal
          open={modalOpen}
          onClose={() => {
            setModalOpen(false);
            setEditingProject(null);
          }}
          initialProject={editingProject}
          lockedRegionId={lockedRegionId}
          onSubmit={handleSaveProject}
        />
      )}
    </div>
  );
}
