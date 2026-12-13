import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Navigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Pencil,
  Trash2,
  Plus,
  CheckCircle2,
  FileText,
  Calendar,
  MapPin,
  Paperclip,
  Download,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import {
  getRoleConfig,
  getVisibleTabs,
  getTabPermissions,
} from '../config/rolePermissions';
import { getProjectImageSrc, IMAGE_CATEGORIES } from '../utils/projectImages';
import { formatFileSize, isImageFile, readFileAsDataUrl } from '../utils/fileUpload';
import { croreInputFromLakhs, croreToLakhs, formatLakhsAsCrore } from '../utils/money';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import ProjectFormModal from '../components/ProjectFormModal';
import ProjectExpenditurePanel from '../components/ProjectExpenditurePanel';

function AttachmentField({
  id,
  label,
  accept,
  required = false,
  fileName,
  fileUrl,
  fileType,
  fileSize,
  onUploaded,
  onClear,
  hint,
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-slate-700">
        {label}{required ? ' *' : ''}
      </label>
      <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-3">
        <input
          id={id}
          type="file"
          accept={accept}
          required={required && !fileUrl && !fileName}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            await onUploaded(file);
          }}
          className="block w-full cursor-pointer text-xs text-slate-600 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-[#1E3A5F] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-[#0F2540]"
        />
        {hint && <p className="mt-1.5 text-[11px] text-slate-500">{hint}</p>}
        {(fileName || fileUrl) && (
          <div className="mt-2 flex items-start justify-between gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-800">
                <Paperclip className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                <span className="truncate">{fileName || 'Uploaded file'}</span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {[fileType, fileSize ? formatFileSize(fileSize) : null].filter(Boolean).join(' · ') || 'Ready to save'}
              </div>
            </div>
            {onClear && (
              <button
                type="button"
                onClick={onClear}
                className="shrink-0 text-[11px] font-medium text-rose-600 hover:text-rose-700"
              >
                Remove
              </button>
            )}
          </div>
        )}
        {fileUrl && isImageFile({ name: fileName, type: fileType }) && (
          <img
            src={fileUrl}
            alt={fileName || 'Preview'}
            className="mt-2 h-28 w-full rounded-md border border-slate-200 object-cover"
          />
        )}
      </div>
    </div>
  );
}

const COLLECTION_BY_TAB = {
  images: 'project_images',
  siteVisits: 'site_visits',
  documents: 'project_documents',
  extensions: 'project_extensions',
  bills: 'project_bills',
  progress: 'project_progress',
};

export default function ProjectDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { userRole, currentUser } = useAuth();
  const {
    data,
    getVisibleProjects,
    getRegionName,
    getDistrictName,
    getBudgetHead,
    getContractorName,
    getPmcName,
    getBuildingTypeName,
    addItem,
    updateItem,
    deleteItem,
    deleteProject,
    showToast,
  } = useData();

  const roleCfg = getRoleConfig(userRole);
  const visibleProjects = getVisibleProjects(userRole, currentUser);
  const project = visibleProjects.find((p) => Number(p.id) === Number(id));
  const visibleTabs = getVisibleTabs(userRole);

  const [activeTab, setActiveTab] = useState(() => visibleTabs[0]?.key || 'documents');
  const [editProjectOpen, setEditProjectOpen] = useState(false);

  // Generic modal for active tab item add/edit
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemForm, setItemForm] = useState({});
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    if (visibleTabs.length > 0 && !visibleTabs.some((t) => t.key === activeTab)) {
      setActiveTab(visibleTabs[0].key);
    }
  }, [visibleTabs, activeTab]);

  const handleAttachment = async (file, { asImage = false } = {}) => {
    setUploadError('');
    try {
      const uploaded = await readFileAsDataUrl(file);
      if (asImage) {
        setItemForm((prev) => ({
          ...prev,
          image_url: uploaded.data_url,
          file_url: uploaded.data_url,
          file_name: uploaded.file_name,
          file_type: uploaded.file_type,
          file_size: uploaded.file_size,
          title: prev.title || uploaded.file_name.replace(/\.[^.]+$/, ''),
        }));
        return;
      }
      setItemForm((prev) => ({
        ...prev,
        file_url: uploaded.data_url,
        file_name: uploaded.file_name,
        file_type: uploaded.file_type,
        file_size: uploaded.file_size,
      }));
    } catch (error) {
      setUploadError(error.message || 'Upload failed.');
    }
  };

  // Enforce scope: redirect to / if project does not exist or is outside user's region
  if (!project) {
    return <Navigate to="/" replace />;
  }

  const pid = Number(project.id);
  const bh = getBudgetHead(project.budget_head_id);
  const canEditHeader = Boolean(roleCfg?.projectRecord?.canEdit);
  const canDeleteHeader = Boolean(roleCfg?.projectRecord?.canDelete);
  const lockedRegionId = roleCfg?.scope === 'region' ? currentUser?.region_id : null;

  const images = data.project_images.filter((x) => Number(x.project_id) === pid);
  const visits = data.site_visits.filter((x) => Number(x.project_id) === pid);
  const documents = data.project_documents.filter((x) => Number(x.project_id) === pid);
  const extensions = data.project_extensions.filter((x) => Number(x.project_id) === pid);
  const bills = data.project_bills.filter((x) => Number(x.project_id) === pid);
  const progressEntries = data.project_progress.filter((x) => Number(x.project_id) === pid);
  const specs = data.building_specs.filter((x) => Number(x.project_id) === pid);
  const team = data.project_team.filter((x) => Number(x.project_id) === pid);
  const expenditures = data.project_expenditures.filter((x) => Number(x.project_id) === pid);

  const tabPerms = getTabPermissions(userRole, activeTab);

  const handleDeleteProject = () => {
    if (window.confirm(`Delete project "${project.title}" (${project.code})?`)) {
      deleteProject(pid);
      showToast(`Deleted project "${project.title}".`, 'info');
      navigate('/projects', { replace: true });
    }
  };

  const getDefaultTabForm = (tabKey) => {
    const today = new Date().toISOString().slice(0, 10);
    switch (tabKey) {
      case 'images':
        return {
          title: '',
          category: 'Property',
          captured_date: today,
          uploaded_by: currentUser?.full_name || '',
          caption: '',
          image_url: '',
          file_url: '',
          file_name: '',
          file_type: '',
          file_size: 0,
        };
      case 'siteVisits':
        return {
          visit_date: today,
          visited_by_id: currentUser?.user_id || '',
          visited_by_name: currentUser?.full_name || '',
          stage: '',
          progress_pct: project.progress_pct ?? 0,
          workforce_count: 20,
          weather: 'Clear',
          latitude: project.latitude,
          longitude: project.longitude,
          remarks: '',
        };
      case 'documents':
        return {
          title: '',
          doc_type: 'Technical',
          reference_no: '',
          doc_date: today,
          file_name: '',
          file_url: '',
          file_type: '',
          file_size: 0,
          uploaded_by: currentUser?.full_name || '',
        };
      case 'extensions':
        return {
          requested_days: 30,
          current_end_date: project.expected_end_date || today,
          proposed_end_date: today,
          reason: '',
          status: tabPerms.canGrant ? 'GRANTED' : 'PENDING',
          requested_by: currentUser?.full_name || '',
          requested_date: today,
          granted_by: tabPerms.canGrant ? currentUser?.full_name : null,
          granted_date: tabPerms.canGrant ? today : null,
        };
      case 'bills':
        return {
          bill_no: '',
          bill_date: today,
          amount_lakhs: '',
          status: 'VERIFIED',
          remarks: '',
          file_name: '',
          file_url: '',
          file_type: '',
          file_size: 0,
        };
      case 'progress':
        return {
          report_date: today,
          physical_pct: project.progress_pct ?? 0,
          financial_pct: 0,
          milestone: '',
          remarks: '',
          updated_by: currentUser?.full_name || '',
        };
      default:
        return {};
    }
  };

  const openAddItem = () => {
    setEditingItem(null);
    setUploadError('');
    setItemForm(getDefaultTabForm(activeTab));
    setItemModalOpen(true);
  };

  const openEditItem = (record) => {
    setEditingItem(record);
    setUploadError('');
    const next = { ...record };
    if (activeTab === 'bills') {
      next.amount_lakhs = croreInputFromLakhs(record.amount_lakhs);
    }
    setItemForm(next);
    setItemModalOpen(true);
  };

  const handleDeleteTabItem = (tabKey, record) => {
    const col = COLLECTION_BY_TAB[tabKey];
    if (!col) return;
    if (window.confirm('Delete this record?')) {
      deleteItem(col, record.id);
      showToast('Record deleted.', 'info');
    }
  };

  const handleGrantExtension = (ext) => {
    const today = new Date().toISOString().slice(0, 10);
    updateItem('project_extensions', ext.id, {
      status: 'GRANTED',
      granted_by: currentUser?.full_name || currentUser?.user_id,
      granted_date: today,
    });
    if (ext.proposed_end_date) {
      updateItem('projects', pid, { expected_end_date: ext.proposed_end_date });
    }
    showToast(`Extension granted. New completion date: ${ext.proposed_end_date}.`);
  };

  const handleSaveTabItem = (e) => {
    e.preventDefault();
    const col = COLLECTION_BY_TAB[activeTab];
    if (!col) return;

    const payload = {
      ...itemForm,
      project_id: pid,
    };

    if (activeTab === 'siteVisits') {
      payload.progress_pct = Number(payload.progress_pct || 0);
      payload.workforce_count = Number(payload.workforce_count || 0);
    } else if (activeTab === 'extensions') {
      payload.requested_days = Number(payload.requested_days || 0);
      if (tabPerms.canGrant && !editingItem) {
        const today = new Date().toISOString().slice(0, 10);
        payload.status = 'GRANTED';
        payload.granted_by = currentUser?.full_name || currentUser?.user_id;
        payload.granted_date = today;
        if (payload.proposed_end_date) {
          updateItem('projects', pid, { expected_end_date: payload.proposed_end_date });
        }
      }
    } else if (activeTab === 'images') {
      if (!payload.file_url && !payload.image_url) {
        setUploadError('Please upload a project photo.');
        return;
      }
      payload.image_url = payload.file_url || payload.image_url;
    } else if (activeTab === 'documents') {
      if (!payload.file_url && !payload.file_name) {
        setUploadError('Please upload a document file.');
        return;
      }
    } else if (activeTab === 'bills') {
      payload.amount_lakhs = croreToLakhs(payload.amount_lakhs);
    } else if (activeTab === 'progress') {
      payload.physical_pct = Number(payload.physical_pct || 0);
      payload.financial_pct = Number(payload.financial_pct || 0);
      updateItem('projects', pid, {
        progress_pct: payload.physical_pct,
        status: payload.physical_pct >= 100 ? 'COMPLETED' : project.status,
      });
    }

    if (editingItem) {
      updateItem(col, editingItem.id, payload);
      showToast('Record updated.');
    } else {
      addItem(col, payload);
      showToast('Record added.');
    }
    setItemModalOpen(false);
  };

  const showAddButtonForTab =
    tabPerms.canAdd || (activeTab === 'extensions' && tabPerms.canGrant);

  return (
    <div className="space-y-5">
      {/* Top breadcrumb & actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Projects
        </Link>

        {(canEditHeader || canDeleteHeader) && (
          <div className="flex items-center gap-2">
            {canEditHeader && (
              <button
                type="button"
                onClick={() => setEditProjectOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Project
              </button>
            )}
            {canDeleteHeader && (
              <button
                type="button"
                onClick={handleDeleteProject}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Project
              </button>
            )}
          </div>
        )}
      </div>

      {/* Project Header Card */}
      <div className="bg-white rounded-lg border border-slate-200 p-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                {project.code}
              </span>
              <StatusBadge value={project.status} />
            </div>
            <h1 className="text-xl font-semibold text-slate-900 mt-2">{project.title}</h1>
            {project.description && (
              <p className="text-sm text-slate-600 mt-1 max-w-3xl">{project.description}</p>
            )}
          </div>

          <div className="sm:text-right shrink-0">
            <div className="text-xs text-slate-500">Physical Progress</div>
            <div className="text-2xl font-semibold text-slate-900 tabular-nums">
              {project.progress_pct}%
            </div>
            <div className="w-36 h-2 bg-slate-100 rounded-full overflow-hidden mt-1 md:ml-auto">
              <div
                className={`h-full rounded-full ${
                  project.status === 'COMPLETED' ? 'bg-emerald-600' : 'bg-[#1E40AF]'
                }`}
                style={{ width: `${Math.min(100, Number(project.progress_pct || 0))}%` }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 text-xs">
          <div>
            <div className="text-slate-500">Region &amp; District</div>
            <div className="font-medium text-slate-900 mt-0.5">
              {getRegionName(project.region_id)} / {getDistrictName(project.district_id)}
            </div>
            <div className="text-slate-500 mt-0.5 flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              <span className="font-mono tabular-nums">
                {Number(project.latitude).toFixed(4)}, {Number(project.longitude).toFixed(4)}
              </span>
            </div>
          </div>

          <div>
            <div className="text-slate-500">Sanctioned / Expenditure</div>
            <div className="font-medium text-slate-900 mt-0.5 tabular-nums">
              {formatLakhsAsCrore(project.sanctioned_cost_lakhs)} / {formatLakhsAsCrore(project.expenditure_lakhs)}
            </div>
            <div className="text-slate-500 mt-0.5 truncate">
              {bh ? `${bh.code} · ${bh.name}` : '—'}
            </div>
          </div>

          <div>
            <div className="text-slate-500">Execution Agencies</div>
            <div className="font-medium text-slate-900 mt-0.5 truncate">
              {getContractorName(project.contractor_id)}
            </div>
            <div className="text-slate-500 mt-0.5 truncate">PMC: {getPmcName(project.pmc_id)}</div>
          </div>

          <div>
            <div className="text-slate-500">Schedule &amp; Building Type</div>
            <div className="font-medium text-slate-900 mt-0.5 flex items-center gap-1 tabular-nums">
              <Calendar className="w-3 h-3 text-slate-400" />
              {project.start_date} to {project.expected_end_date}
            </div>
            <div className="text-slate-500 mt-0.5 truncate">
              {getBuildingTypeName(project.building_type_id)}
            </div>
          </div>
        </div>
      </div>

      {/* Role-Gated Detail Tabs */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="px-4 pt-3 border-b border-slate-200 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex gap-5 overflow-x-auto" role="tablist">
            {visibleTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === tab.key
                    ? 'border-[#1E3A5F] text-[#1E3A5F]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {showAddButtonForTab && activeTab !== 'expenditure' && (
            <button
              type="button"
              onClick={openAddItem}
              className="mb-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#0F2540] rounded-md"
            >
              <Plus className="w-3.5 h-3.5" />
              {activeTab === 'extensions' && tabPerms.canGrant
                ? 'Grant New Extension'
                : `Add ${visibleTabs.find((t) => t.key === activeTab)?.label || 'Record'}`}
            </button>
          )}
        </div>

        <div className="p-5">
          {/* IMAGES TAB */}
          {activeTab === 'images' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {images.length === 0 ? (
                <div className="col-span-full py-8 text-center text-sm text-slate-500">
                  No site photographs uploaded for this project yet.
                </div>
              ) : (
                images.map((img) => (
                  <div
                    key={img.id}
                    className="border border-slate-200 rounded-lg overflow-hidden flex flex-col"
                  >
                    <div className="relative h-40 bg-slate-100 border-b border-slate-200 overflow-hidden">
                      <img
                        src={getProjectImageSrc(img)}
                        alt={img.title || img.category || 'Project photograph'}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-slate-900/75 to-transparent px-3 py-2">
                        <span className="text-[11px] font-semibold text-white">{img.category}</span>
                        <span className="text-[11px] text-slate-200 tabular-nums">
                          {img.captured_date}
                        </span>
                      </div>
                    </div>
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{img.title}</div>
                        <p className="text-xs text-slate-600 mt-1">{img.caption}</p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                        <span>By {img.uploaded_by}</span>
                        {(tabPerms.canEdit || tabPerms.canDelete) && (
                          <div className="flex items-center gap-1">
                            {tabPerms.canEdit && (
                              <button
                                type="button"
                                onClick={() => openEditItem(img)}
                                className="p-1 text-slate-500 hover:text-blue-700"
                                title="Edit image metadata"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {tabPerms.canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDeleteTabItem('images', img)}
                                className="p-1 text-slate-500 hover:text-rose-700"
                                title="Delete image"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* SITE VISITS TAB */}
          {activeTab === 'siteVisits' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Engineer</th>
                    <th className="px-3 py-2.5">Stage</th>
                    <th className="px-3 py-2.5 text-right">Progress</th>
                    <th className="px-3 py-2.5 text-right">Workforce</th>
                    <th className="px-3 py-2.5">Remarks</th>
                    {(tabPerms.canEdit || tabPerms.canDelete) && (
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {visits.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                        No site visits recorded.
                      </td>
                    </tr>
                  ) : (
                    visits.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-700">
                          {v.visit_date}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-slate-900">
                          {v.visited_by_name}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">{v.stage}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-medium">
                          {v.progress_pct}%
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{v.workforce_count}</td>
                        <td className="px-3 py-2.5 text-xs text-slate-600 max-w-md">{v.remarks}</td>
                        {(tabPerms.canEdit || tabPerms.canDelete) && (
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            {tabPerms.canEdit && (
                              <button
                                type="button"
                                onClick={() => openEditItem(v)}
                                className="p-1 text-slate-500 hover:text-blue-700 mr-1"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {tabPerms.canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDeleteTabItem('siteVisits', v)}
                                className="p-1 text-slate-500 hover:text-rose-700"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* DOCUMENTS TAB */}
          {activeTab === 'documents' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-2.5">Title</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5">Reference No</th>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">File</th>
                    <th className="px-3 py-2.5">Uploaded By</th>
                    {(tabPerms.canEdit || tabPerms.canDelete) && (
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {documents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                        No documents uploaded.
                      </td>
                    </tr>
                  ) : (
                    documents.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-medium text-slate-900 flex items-center gap-2">
                          <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                          {d.title}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">{d.doc_type}</td>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-600">
                          {d.reference_no}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">
                          {d.doc_date}
                        </td>
                        <td className="px-3 py-2.5 text-xs">
                          {d.file_url ? (
                            <a
                              href={d.file_url}
                              download={d.file_name || 'document'}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-blue-700 hover:text-blue-900"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span className="truncate max-w-[140px]">{d.file_name || 'Download'}</span>
                            </a>
                          ) : (
                            <span className="font-mono text-slate-500">{d.file_name || '—'}</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">{d.uploaded_by}</td>
                        {(tabPerms.canEdit || tabPerms.canDelete) && (
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            {tabPerms.canEdit && (
                              <button
                                type="button"
                                onClick={() => openEditItem(d)}
                                className="p-1 text-slate-500 hover:text-blue-700 mr-1"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {tabPerms.canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDeleteTabItem('documents', d)}
                                className="p-1 text-slate-500 hover:text-rose-700"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* EXTENSIONS TAB */}
          {activeTab === 'extensions' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-2.5">Requested</th>
                    <th className="px-3 py-2.5">Proposed End Date</th>
                    <th className="px-3 py-2.5">Reason</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Approval Info</th>
                    {(tabPerms.canEdit || tabPerms.canDelete || tabPerms.canGrant) && (
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {extensions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-8 text-center text-slate-500">
                        No timeline extensions recorded.
                      </td>
                    </tr>
                  ) : (
                    extensions.map((ext) => (
                      <tr key={ext.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="font-medium text-slate-900 tabular-nums">
                            +{ext.requested_days} days
                          </div>
                          <div className="text-xs text-slate-500">{ext.requested_date}</div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap tabular-nums text-slate-800">
                          {ext.proposed_end_date}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600 max-w-md">
                          {ext.reason}
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge value={ext.status} />
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">
                          {ext.status === 'GRANTED'
                            ? `Granted by ${ext.granted_by} (${ext.granted_date})`
                            : `Requested by ${ext.requested_by}`}
                        </td>
                        {(tabPerms.canEdit || tabPerms.canDelete || tabPerms.canGrant) && (
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            {tabPerms.canGrant && ext.status !== 'GRANTED' && (
                              <button
                                type="button"
                                onClick={() => handleGrantExtension(ext)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100 mr-1"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Grant Extension
                              </button>
                            )}
                            {tabPerms.canEdit && (
                              <button
                                type="button"
                                onClick={() => openEditItem(ext)}
                                className="p-1 text-slate-500 hover:text-blue-700 mr-1"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {tabPerms.canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDeleteTabItem('extensions', ext)}
                                className="p-1 text-slate-500 hover:text-rose-700"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* BILLS TAB */}
          {activeTab === 'bills' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-2.5">Bill No</th>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5 text-right">Amount (₹ Cr)</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Attachment</th>
                    <th className="px-3 py-2.5">Remarks</th>
                    {(tabPerms.canEdit || tabPerms.canDelete) && (
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {bills.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                        No RA bills recorded.
                      </td>
                    </tr>
                  ) : (
                    bills.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-mono text-xs font-medium text-slate-800">
                          {b.bill_no}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                          {b.bill_date}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-medium text-slate-900">
                          {formatLakhsAsCrore(b.amount_lakhs)}
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge value={b.status} />
                        </td>
                        <td className="px-3 py-2.5 text-xs">
                          {b.file_url ? (
                            <a
                              href={b.file_url}
                              download={b.file_name || 'bill'}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-blue-700 hover:text-blue-900"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span className="truncate max-w-[120px]">{b.file_name || 'View file'}</span>
                            </a>
                          ) : (
                            <span className="text-slate-400">No file</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">{b.remarks}</td>
                        {(tabPerms.canEdit || tabPerms.canDelete) && (
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            {tabPerms.canEdit && (
                              <button
                                type="button"
                                onClick={() => openEditItem(b)}
                                className="p-1 text-slate-500 hover:text-blue-700 mr-1"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {tabPerms.canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDeleteTabItem('bills', b)}
                                className="p-1 text-slate-500 hover:text-rose-700"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* PROJECT PROGRESS TAB */}
          {activeTab === 'progress' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-2.5">Report Date</th>
                    <th className="px-3 py-2.5">Milestone</th>
                    <th className="px-3 py-2.5 text-right">Physical %</th>
                    <th className="px-3 py-2.5 text-right">Financial %</th>
                    <th className="px-3 py-2.5">Updated By</th>
                    <th className="px-3 py-2.5">Remarks</th>
                    {(tabPerms.canEdit || tabPerms.canDelete) && (
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {progressEntries.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                        No progress updates recorded.
                      </td>
                    </tr>
                  ) : (
                    progressEntries.map((pr) => (
                      <tr key={pr.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-700">
                          {pr.report_date}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-slate-900">{pr.milestone}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-medium">
                          {pr.physical_pct}%
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                          {pr.financial_pct}%
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">{pr.updated_by}</td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">{pr.remarks}</td>
                        {(tabPerms.canEdit || tabPerms.canDelete) && (
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            {tabPerms.canEdit && (
                              <button
                                type="button"
                                onClick={() => openEditItem(pr)}
                                className="p-1 text-slate-500 hover:text-blue-700 mr-1"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {tabPerms.canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDeleteTabItem('progress', pr)}
                                className="p-1 text-slate-500 hover:text-rose-700"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* BUILDING SPECS TAB (View-only) */}
          {activeTab === 'buildingSpecs' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {specs.length === 0 ? (
                <div className="col-span-full py-8 text-center text-sm text-slate-500">
                  No structural specification records available.
                </div>
              ) : (
                specs.map((s) => (
                  <div
                    key={s.id}
                    className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2 text-sm"
                  >
                    <div className="font-semibold text-slate-900">{s.structure_type}</div>
                    <dl className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs pt-2">
                      <div>
                        <dt className="text-slate-500">Floors</dt>
                        <dd className="font-medium text-slate-900">{s.floors}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Foundation</dt>
                        <dd className="font-medium text-slate-900">{s.foundation_type}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Plot Area</dt>
                        <dd className="font-medium text-slate-900 tabular-nums">
                          {Number(s.plot_area_sqm).toLocaleString('en-IN')} sq. m
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Built-up Area</dt>
                        <dd className="font-medium text-slate-900 tabular-nums">
                          {Number(s.built_up_area_sqm).toLocaleString('en-IN')} sq. m
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Residential Quarters</dt>
                        <dd className="font-medium text-slate-900 tabular-nums">
                          {s.quarters_count}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Fire Safety NOC</dt>
                        <dd className="font-medium text-emerald-700">
                          {s.fire_safety_compliant ? 'Compliant' : 'Pending'}
                        </dd>
                      </div>
                    </dl>
                  </div>
                ))
              )}
            </div>
          )}

          {/* PROJECT TEAM TAB (View-only) */}
          {activeTab === 'projectTeam' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-2.5">Name</th>
                    <th className="px-3 py-2.5">Role</th>
                    <th className="px-3 py-2.5">Organization</th>
                    <th className="px-3 py-2.5">Contact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {team.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-8 text-center text-slate-500">
                        No project team members listed.
                      </td>
                    </tr>
                  ) : (
                    team.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-medium text-slate-900">{m.name}</td>
                        <td className="px-3 py-2.5 text-slate-700">{m.role}</td>
                        <td className="px-3 py-2.5 text-slate-600">{m.organization}</td>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-600">{m.phone}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'expenditure' && (
            <ProjectExpenditurePanel
              project={project}
              expenditures={expenditures}
              canAdd={tabPerms.canAdd}
              canEdit={tabPerms.canEdit}
              canDelete={tabPerms.canDelete}
            />
          )}
        </div>
      </div>

      {/* Header Edit Modal (HQ User only) */}
      {canEditHeader && (
        <ProjectFormModal
          open={editProjectOpen}
          onClose={() => setEditProjectOpen(false)}
          initialProject={project}
          lockedRegionId={lockedRegionId}
          onSubmit={(patch) => {
            updateItem('projects', pid, patch);
            showToast(`Updated project "${patch.title}".`);
          }}
        />
      )}

      {/* Tab Record Add/Edit Modal */}
      <Modal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={`${editingItem ? 'Edit' : 'Add'} ${
          visibleTabs.find((t) => t.key === activeTab)?.label || 'Record'
        }`}
      >
        <form onSubmit={handleSaveTabItem} className="space-y-4">
          {activeTab === 'images' && (
            <>
              <AttachmentField
                id="img-upload"
                label="Upload Project Photo"
                accept="image/*"
                required={!editingItem}
                fileName={itemForm.file_name}
                fileUrl={itemForm.file_url || itemForm.image_url}
                fileType={itemForm.file_type}
                fileSize={itemForm.file_size}
                hint="HQ and Regional users can upload site photos (JPG, PNG, WEBP)."
                onUploaded={(file) => handleAttachment(file, { asImage: true })}
                onClear={() =>
                  setItemForm({
                    ...itemForm,
                    file_url: '',
                    image_url: '',
                    file_name: '',
                    file_type: '',
                    file_size: 0,
                  })
                }
              />
              <div>
                <label htmlFor="img-title" className="block text-xs font-medium text-slate-700 mb-1">
                  Photo Title *
                </label>
                <input
                  id="img-title"
                  type="text"
                  required
                  value={itemForm.title || ''}
                  onChange={(e) => setItemForm({ ...itemForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="img-cat" className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    id="img-cat"
                    value={itemForm.category || 'Property'}
                    onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {IMAGE_CATEGORIES.map((category) => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="img-date" className="block text-xs font-medium text-slate-700 mb-1">
                    Captured Date
                  </label>
                  <input
                    id="img-date"
                    type="date"
                    value={itemForm.captured_date || ''}
                    onChange={(e) => setItemForm({ ...itemForm, captured_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="img-cap" className="block text-xs font-medium text-slate-700 mb-1">
                  Caption / Notes
                </label>
                <textarea
                  id="img-cap"
                  rows={2}
                  value={itemForm.caption || ''}
                  onChange={(e) => setItemForm({ ...itemForm, caption: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </>
          )}

          {activeTab === 'siteVisits' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sv-date" className="block text-xs font-medium text-slate-700 mb-1">
                    Visit Date *
                  </label>
                  <input
                    id="sv-date"
                    type="date"
                    required
                    value={itemForm.visit_date || ''}
                    onChange={(e) => setItemForm({ ...itemForm, visit_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="sv-stage" className="block text-xs font-medium text-slate-700 mb-1">
                    Construction Stage *
                  </label>
                  <input
                    id="sv-stage"
                    type="text"
                    required
                    value={itemForm.stage || ''}
                    onChange={(e) => setItemForm({ ...itemForm, stage: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sv-pct" className="block text-xs font-medium text-slate-700 mb-1">
                    Observed Progress (%)
                  </label>
                  <input
                    id="sv-pct"
                    type="number"
                    min="0"
                    max="100"
                    value={itemForm.progress_pct ?? 0}
                    onChange={(e) => setItemForm({ ...itemForm, progress_pct: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="sv-wf" className="block text-xs font-medium text-slate-700 mb-1">
                    Workforce Count
                  </label>
                  <input
                    id="sv-wf"
                    type="number"
                    min="0"
                    value={itemForm.workforce_count ?? 0}
                    onChange={(e) => setItemForm({ ...itemForm, workforce_count: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="sv-rem" className="block text-xs font-medium text-slate-700 mb-1">
                  Inspection Remarks *
                </label>
                <textarea
                  id="sv-rem"
                  rows={3}
                  required
                  value={itemForm.remarks || ''}
                  onChange={(e) => setItemForm({ ...itemForm, remarks: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </>
          )}

          {activeTab === 'documents' && (
            <>
              <div>
                <label htmlFor="doc-title" className="block text-xs font-medium text-slate-700 mb-1">
                  Document Title *
                </label>
                <input
                  id="doc-title"
                  type="text"
                  required
                  value={itemForm.title || ''}
                  onChange={(e) => setItemForm({ ...itemForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="doc-type" className="block text-xs font-medium text-slate-700 mb-1">
                    Document Type
                  </label>
                  <select
                    id="doc-type"
                    value={itemForm.doc_type || 'Technical'}
                    onChange={(e) => setItemForm({ ...itemForm, doc_type: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Approval">Approval</option>
                    <option value="Contract">Contract</option>
                    <option value="Technical">Technical</option>
                    <option value="Completion">Completion</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="doc-date" className="block text-xs font-medium text-slate-700 mb-1">
                    Document Date
                  </label>
                  <input
                    id="doc-date"
                    type="date"
                    value={itemForm.doc_date || ''}
                    onChange={(e) => setItemForm({ ...itemForm, doc_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="doc-ref" className="block text-xs font-medium text-slate-700 mb-1">
                  Reference No
                </label>
                <input
                  id="doc-ref"
                  type="text"
                  value={itemForm.reference_no || ''}
                  onChange={(e) => setItemForm({ ...itemForm, reference_no: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <AttachmentField
                id="doc-upload"
                label="Upload Document"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.png,.jpg,.jpeg,.webp,.zip"
                required={!editingItem}
                fileName={itemForm.file_name}
                fileUrl={itemForm.file_url}
                fileType={itemForm.file_type}
                fileSize={itemForm.file_size}
                hint="Upload any document file (PDF, Office, image, zip). File name is taken from the upload."
                onUploaded={(file) => handleAttachment(file)}
                onClear={() =>
                  setItemForm({
                    ...itemForm,
                    file_url: '',
                    file_name: '',
                    file_type: '',
                    file_size: 0,
                  })
                }
              />
            </>
          )}

          {activeTab === 'extensions' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ext-days" className="block text-xs font-medium text-slate-700 mb-1">
                    Extension Days *
                  </label>
                  <input
                    id="ext-days"
                    type="number"
                    min="1"
                    required
                    value={itemForm.requested_days ?? 30}
                    onChange={(e) => setItemForm({ ...itemForm, requested_days: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="ext-date" className="block text-xs font-medium text-slate-700 mb-1">
                    Proposed New End Date *
                  </label>
                  <input
                    id="ext-date"
                    type="date"
                    required
                    value={itemForm.proposed_end_date || ''}
                    onChange={(e) =>
                      setItemForm({ ...itemForm, proposed_end_date: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="ext-reason" className="block text-xs font-medium text-slate-700 mb-1">
                  Justification / Reason *
                </label>
                <textarea
                  id="ext-reason"
                  rows={3}
                  required
                  value={itemForm.reason || ''}
                  onChange={(e) => setItemForm({ ...itemForm, reason: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </>
          )}

          {activeTab === 'bills' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bill-no" className="block text-xs font-medium text-slate-700 mb-1">
                    Bill No *
                  </label>
                  <input
                    id="bill-no"
                    type="text"
                    required
                    placeholder="e.g. RA-03/101"
                    value={itemForm.bill_no || ''}
                    onChange={(e) => setItemForm({ ...itemForm, bill_no: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="bill-date" className="block text-xs font-medium text-slate-700 mb-1">
                    Bill Date *
                  </label>
                  <input
                    id="bill-date"
                    type="date"
                    required
                    value={itemForm.bill_date || ''}
                    onChange={(e) => setItemForm({ ...itemForm, bill_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bill-amt" className="block text-xs font-medium text-slate-700 mb-1">
                    Amount (₹ Cr) *
                  </label>
                  <input
                    id="bill-amt"
                    type="number"
                    step="0.0001"
                    min="0"
                    required
                    value={itemForm.amount_lakhs ?? ''}
                    onChange={(e) => setItemForm({ ...itemForm, amount_lakhs: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="bill-status" className="block text-xs font-medium text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    id="bill-status"
                    value={itemForm.status || 'VERIFIED'}
                    onChange={(e) => setItemForm({ ...itemForm, status: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="VERIFIED">VERIFIED</option>
                    <option value="APPROVED">APPROVED</option>
                    <option value="PAID">PAID</option>
                    <option value="PENDING">PENDING</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="bill-rem" className="block text-xs font-medium text-slate-700 mb-1">
                  Remarks
                </label>
                <input
                  id="bill-rem"
                  type="text"
                  value={itemForm.remarks || ''}
                  onChange={(e) => setItemForm({ ...itemForm, remarks: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <AttachmentField
                id="bill-upload"
                label="Upload Bill File / Photo"
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                fileName={itemForm.file_name}
                fileUrl={itemForm.file_url}
                fileType={itemForm.file_type}
                fileSize={itemForm.file_size}
                hint="Attach a scanned bill, PDF, or photo of the bill."
                onUploaded={(file) => handleAttachment(file)}
                onClear={() =>
                  setItemForm({
                    ...itemForm,
                    file_url: '',
                    file_name: '',
                    file_type: '',
                    file_size: 0,
                  })
                }
              />
            </>
          )}

          {uploadError && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {uploadError}
            </div>
          )}

          {activeTab === 'progress' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pr-date" className="block text-xs font-medium text-slate-700 mb-1">
                    Report Date *
                  </label>
                  <input
                    id="pr-date"
                    type="date"
                    required
                    value={itemForm.report_date || ''}
                    onChange={(e) => setItemForm({ ...itemForm, report_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="pr-ms" className="block text-xs font-medium text-slate-700 mb-1">
                    Milestone *
                  </label>
                  <input
                    id="pr-ms"
                    type="text"
                    required
                    value={itemForm.milestone || ''}
                    onChange={(e) => setItemForm({ ...itemForm, milestone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pr-phy" className="block text-xs font-medium text-slate-700 mb-1">
                    Physical Progress (%) *
                  </label>
                  <input
                    id="pr-phy"
                    type="number"
                    min="0"
                    max="100"
                    required
                    value={itemForm.physical_pct ?? 0}
                    onChange={(e) => setItemForm({ ...itemForm, physical_pct: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="pr-fin" className="block text-xs font-medium text-slate-700 mb-1">
                    Financial Progress (%)
                  </label>
                  <input
                    id="pr-fin"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={itemForm.financial_pct ?? 0}
                    onChange={(e) => setItemForm({ ...itemForm, financial_pct: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="pr-rem" className="block text-xs font-medium text-slate-700 mb-1">
                  Remarks
                </label>
                <textarea
                  id="pr-rem"
                  rows={2}
                  value={itemForm.remarks || ''}
                  onChange={(e) => setItemForm({ ...itemForm, remarks: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setItemModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#0F2540] rounded-md"
            >
              {editingItem ? 'Save Changes' : 'Save Record'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
