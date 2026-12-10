import React, { useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useData } from '../context/DataContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';

const TABS = [
  { key: 'budget_heads', label: 'Budget Head' },
  { key: 'regions', label: 'Regions' },
  { key: 'districts', label: 'Districts' },
  { key: 'contractors', label: 'Contractors' },
  { key: 'pmcs', label: 'PMCs' },
  { key: 'building_types', label: 'Building Types' },
];

export default function MasterManagementPage() {
  const { data, addItem, updateItem, deleteItem, getRegionName, showToast } = useData();
  const [activeTab, setActiveTab] = useState('budget_heads');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});

  const items = data[activeTab] || [];

  const getEmptyForm = (tabKey) => {
    switch (tabKey) {
      case 'budget_heads':
        return {
          code: '',
          name: '',
          financial_year: '2025-26',
          allocated_lakhs: 0,
          active: true,
        };
      case 'regions':
        return { code: '', name: '', headquarters: '', active: true };
      case 'districts':
        return { code: '', name: '', region_id: data.regions[0]?.id || 1, active: true };
      case 'contractors':
        return {
          code: '',
          name: '',
          contact_person: '',
          phone: '',
          email: '',
          registration_class: 'Class 1-A PWD',
          active: true,
        };
      case 'pmcs':
        return { code: '', name: '', contact_person: '', phone: '', email: '', active: true };
      case 'building_types':
        return { code: '', name: '', description: '', active: true };
      default:
        return { code: '', name: '', active: true };
    }
  };

  const openAdd = () => {
    setEditing(null);
    setForm(getEmptyForm(activeTab));
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({ ...item });
    setModalOpen(true);
  };

  const handleDelete = (item) => {
    if (window.confirm(`Delete "${item.name}" from ${TABS.find((t) => t.key === activeTab)?.label}?`)) {
      deleteItem(activeTab, item.id);
      showToast(`Deleted "${item.name}".`, 'info');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!String(form.name || '').trim() || !String(form.code || '').trim()) return;

    const payload = {
      ...form,
      code: String(form.code).trim(),
      name: String(form.name).trim(),
      ...(activeTab === 'budget_heads'
        ? { allocated_lakhs: Number(form.allocated_lakhs || 0) }
        : {}),
      ...(activeTab === 'districts' ? { region_id: Number(form.region_id) } : {}),
    };

    if (editing) {
      updateItem(activeTab, editing.id, payload);
      showToast(`Updated "${payload.name}".`);
    } else {
      addItem(activeTab, payload);
      showToast(`Added "${payload.name}".`);
    }
    setModalOpen(false);
  };

  const currentTabLabel = TABS.find((t) => t.key === activeTab)?.label || 'Master';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Master Management</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Maintain reference masters including Budget Head names, regions, districts, contractors,
            PMCs, and building types.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#0F2540] rounded-md transition-colors self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add {currentTabLabel}
        </button>
      </div>

      {/* Master Category Tabs */}
      <div className="border-b border-slate-200 flex gap-6 overflow-x-auto">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`pb-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
              activeTab === tab.key
                ? 'border-[#1E3A5F] text-[#1E3A5F]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab.label} ({(data[tab.key] || []).length})
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Name</th>
                {activeTab === 'budget_heads' && (
                  <>
                    <th className="px-4 py-3">Financial Year</th>
                    <th className="px-4 py-3 text-right">Allocation (₹L)</th>
                  </>
                )}
                {activeTab === 'regions' && <th className="px-4 py-3">Headquarters</th>}
                {activeTab === 'districts' && <th className="px-4 py-3">Region</th>}
                {(activeTab === 'contractors' || activeTab === 'pmcs') && (
                  <>
                    <th className="px-4 py-3">Contact Person</th>
                    <th className="px-4 py-3">Phone</th>
                  </>
                )}
                {activeTab === 'building_types' && <th className="px-4 py-3">Description</th>}
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No records yet in {currentTabLabel}.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {item.code}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{item.name}</td>
                    {activeTab === 'budget_heads' && (
                      <>
                        <td className="px-4 py-3 text-slate-600">{item.financial_year}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-800">
                          {Number(item.allocated_lakhs || 0).toFixed(2)}
                        </td>
                      </>
                    )}
                    {activeTab === 'regions' && (
                      <td className="px-4 py-3 text-slate-600">{item.headquarters || '—'}</td>
                    )}
                    {activeTab === 'districts' && (
                      <td className="px-4 py-3 text-slate-600">{getRegionName(item.region_id)}</td>
                    )}
                    {(activeTab === 'contractors' || activeTab === 'pmcs') && (
                      <>
                        <td className="px-4 py-3 text-slate-600">{item.contact_person || '—'}</td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                          {item.phone || '—'}
                        </td>
                      </>
                    )}
                    {activeTab === 'building_types' && (
                      <td className="px-4 py-3 text-xs text-slate-600">{item.description || '—'}</td>
                    )}
                    <td className="px-4 py-3">
                      <StatusBadge
                        value={item.active !== false ? 'ACTIVE' : 'INACTIVE'}
                        label={item.active !== false ? 'Active' : 'Inactive'}
                      />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          title="Edit"
                          className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          title="Delete"
                          className="p-1.5 text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`${editing ? 'Edit' : 'Add'} ${currentTabLabel}`}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="m-code" className="block text-xs font-medium text-slate-700 mb-1">
                Code *
              </label>
              <input
                id="m-code"
                type="text"
                required
                value={form.code || ''}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="m-name" className="block text-xs font-medium text-slate-700 mb-1">
                Name *
              </label>
              <input
                id="m-name"
                type="text"
                required
                value={form.name || ''}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          {activeTab === 'budget_heads' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="m-fy" className="block text-xs font-medium text-slate-700 mb-1">
                  Financial Year
                </label>
                <input
                  id="m-fy"
                  type="text"
                  value={form.financial_year || ''}
                  onChange={(e) => setForm({ ...form, financial_year: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label htmlFor="m-alloc" className="block text-xs font-medium text-slate-700 mb-1">
                  Allocated (₹ Lakhs)
                </label>
                <input
                  id="m-alloc"
                  type="number"
                  step="0.01"
                  value={form.allocated_lakhs ?? 0}
                  onChange={(e) => setForm({ ...form, allocated_lakhs: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
                />
              </div>
            </div>
          )}

          {activeTab === 'regions' && (
            <div>
              <label htmlFor="m-hq" className="block text-xs font-medium text-slate-700 mb-1">
                Headquarters
              </label>
              <input
                id="m-hq"
                type="text"
                value={form.headquarters || ''}
                onChange={(e) => setForm({ ...form, headquarters: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          )}

          {activeTab === 'districts' && (
            <div>
              <label htmlFor="m-region" className="block text-xs font-medium text-slate-700 mb-1">
                Parent Region
              </label>
              <select
                id="m-region"
                value={form.region_id || data.regions[0]?.id || 1}
                onChange={(e) => setForm({ ...form, region_id: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {data.regions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {(activeTab === 'contractors' || activeTab === 'pmcs') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="m-contact" className="block text-xs font-medium text-slate-700 mb-1">
                  Contact Person
                </label>
                <input
                  id="m-contact"
                  type="text"
                  value={form.contact_person || ''}
                  onChange={(e) => setForm({ ...form, contact_person: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label htmlFor="m-phone" className="block text-xs font-medium text-slate-700 mb-1">
                  Phone
                </label>
                <input
                  id="m-phone"
                  type="text"
                  value={form.phone || ''}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
          )}

          {activeTab === 'building_types' && (
            <div>
              <label htmlFor="m-desc" className="block text-xs font-medium text-slate-700 mb-1">
                Description
              </label>
              <textarea
                id="m-desc"
                rows={2}
                value={form.description || ''}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              id="m-active"
              type="checkbox"
              checked={form.active !== false}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="rounded border-slate-300"
            />
            <label htmlFor="m-active" className="text-sm text-slate-700">
              Active record
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#0F2540] rounded-md"
            >
              {editing ? 'Save Changes' : 'Add Record'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
