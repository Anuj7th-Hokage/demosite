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
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#1E3A5F] px-4 py-2 text-sm font-medium text-white transition-colors duration-200 hover:bg-[#0F2540] self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Add Project
          </button>
        )}
      </div>

      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3.5 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by project title, code, or address..."
            aria-label="Search projects"
            className="w-full rounded-md border border-slate-300 py-1.5 pl-9 pr-3 text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {roleCfg?.scope === 'all' && (
            <select
              aria-label="Filter by region"
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700"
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
            className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="ONGOING">Ongoing</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] table-fixed border-collapse text-left">
            <colgroup>
              <col className="w-[11%]" />
              <col className="w-[34%]" />
              <col className="w-[14%]" />
              <col className="w-[14%]" />
              <col className="w-[9%]" />
              <col className="w-[8%]" />
              <col className="w-[10%]" />
              <col className="w-[10%]" />
            </colgroup>
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3 align-middle">Code</th>
                <th className="px-4 py-3 align-middle">Project</th>
                <th className="px-4 py-3 align-middle">Location</th>
                <th className="px-4 py-3 align-middle">Budget Head</th>
                <th className="px-4 py-3 align-middle">Status</th>
                <th className="px-4 py-3 align-middle text-right">Progress</th>
                <th className="px-4 py-3 align-middle text-right">Sanctioned</th>
                <th className="px-4 py-3 align-middle text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center align-middle text-slate-500">
                    No projects found matching your filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const bh = getBudgetHead(p.budget_head_id);
                  const regionName = getRegionName(p.region_id);
                  const districtName = getDistrictName(p.district_id);
                  const progress = Math.min(100, Number(p.progress_pct || 0));

                  return (
                    <tr key={p.id} className="transition-colors duration-200 hover:bg-slate-50/80">
                      <td className="px-4 py-3.5 align-middle">
                        <span className="font-mono text-xs font-medium text-slate-600">{p.code}</span>
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <div className="min-w-0">
                          <Link
                            to={`/projects/${p.id}`}
                            title={p.title}
                            className="block cursor-pointer text-sm font-semibold leading-snug text-slate-900 transition-colors duration-200 hover:text-[#1E3A5F] line-clamp-2"
                          >
                            {p.title}
                          </Link>
                          {p.address && (
                            <p className="mt-1 text-xs leading-snug text-slate-500 line-clamp-1" title={p.address}>
                              {p.address}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <div className="text-sm font-medium text-slate-800">{districtName || '—'}</div>
                        {regionName && regionName !== districtName && (
                          <div className="mt-0.5 text-xs text-slate-500">{regionName} region</div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <p className="text-xs leading-snug text-slate-600 line-clamp-2" title={bh?.name || ''}>
                          {bh?.name || '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-middle">
                        <StatusBadge value={p.status} />
                      </td>
                      <td className="px-4 py-3.5 align-middle text-right">
                        <div className="ml-auto w-[4.5rem]">
                          <div className="text-sm font-semibold tabular-nums text-slate-900">{progress}%</div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full transition-[width] duration-200 ${
                                p.status === 'COMPLETED' ? 'bg-emerald-600' : 'bg-[#1E40AF]'
                              }`}
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-middle text-right">
                        <div className="text-sm font-medium tabular-nums text-slate-800">
                          ₹{Number(p.sanctioned_cost_lakhs || 0).toLocaleString('en-IN', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </div>
                        <div className="text-[11px] text-slate-500">Lakhs</div>
                      </td>
                      <td className="px-4 py-3.5 align-middle text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Link
                            to={`/projects/${p.id}`}
                            title="Open project details"
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors duration-200 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </Link>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(p)}
                              title="Edit project record"
                              className="cursor-pointer rounded-md p-1.5 text-slate-600 transition-colors duration-200 hover:bg-blue-50 hover:text-blue-700"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(p)}
                              title="Delete project record"
                              className="cursor-pointer rounded-md p-1.5 text-slate-600 transition-colors duration-200 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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
