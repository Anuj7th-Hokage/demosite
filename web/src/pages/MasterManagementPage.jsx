import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Search } from 'lucide-react';
import { useData } from '../context/DataContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { croreInputFromLakhs, croreToLakhs, formatLakhsAsCrore } from '../utils/money';

const inputClass = 'w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white';

const MASTERS = [
  {
    key: 'regions',
    label: 'Regions',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Name', required: true },
      { key: 'headquarters', label: 'Headquarters' },
    ],
  },
  {
    key: 'districts',
    label: 'Districts',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Name', required: true },
      { key: 'region_id', label: 'Region', type: 'select', source: 'regions', required: true },
    ],
  },
  {
    key: 'users',
    label: 'User',
    nameKey: 'full_name',
    fields: [
      { key: 'user_id', label: 'User ID', required: true },
      { key: 'full_name', label: 'Full name', required: true },
      { key: 'role', label: 'Role', type: 'select', source: 'roles', optionValue: 'name', required: true },
      {
        key: 'user_type',
        label: 'User type',
        type: 'select',
        options: [
          { value: 'REGIONAL', label: 'REGIONAL' },
          { value: 'HQ', label: 'HQ' },
        ],
        required: true,
      },
      { key: 'designation', label: 'Designation' },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'region_id', label: 'Region', type: 'select', source: 'regions', optional: true },
      { key: 'password', label: 'Password', type: 'password', secret: true },
    ],
  },
  {
    key: 'roles',
    label: 'Role',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Name', required: true },
    ],
  },
  {
    key: 'departments',
    label: 'Department',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Name', required: true },
    ],
  },
  {
    key: 'designations',
    label: 'Designation',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Name', required: true },
    ],
  },
  {
    key: 'contractors',
    label: 'Contractors',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Name', required: true },
      { key: 'contact_person', label: 'Contact person' },
      { key: 'phone', label: 'Phone' },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'registration_class', label: 'Registration class' },
    ],
  },
  {
    key: 'pmcs',
    label: 'PMC/ Architect',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Name', required: true },
      { key: 'contact_person', label: 'Contact person' },
      { key: 'phone', label: 'Phone' },
      { key: 'email', label: 'Email', type: 'email' },
    ],
  },
  {
    key: 'units',
    label: 'Unit',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Unit name', required: true },
    ],
  },
  {
    key: 'sub_units',
    label: 'Sub Unit',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Sub unit name', required: true },
      { key: 'unit_id', label: 'Unit', type: 'select', source: 'units', required: true },
    ],
  },
  {
    key: 'building_types',
    label: 'Building Type',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Name', required: true },
      { key: 'description', label: 'Description', type: 'textarea' },
    ],
  },
  {
    key: 'building_sub_types',
    label: 'Building Sub Type',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Name', required: true },
      { key: 'building_type_id', label: 'Building type', type: 'select', source: 'building_types', required: true },
    ],
  },
  {
    key: 'priorities',
    label: 'Priority List',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Name', required: true },
      { key: 'rank', label: 'Rank', type: 'number', required: true },
    ],
  },
  {
    key: 'bod_members',
    label: 'BOD',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Name', required: true },
      { key: 'designation', label: 'Designation' },
    ],
  },
  {
    key: 'tenders',
    label: 'Tender',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Name', required: true },
      { key: 'method', label: 'Method' },
    ],
  },
  {
    key: 'document_types',
    label: 'Document',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Name', required: true },
    ],
  },
  {
    key: 'expenditure_types',
    label: 'Expenditure Type',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Name', required: true },
    ],
  },
  {
    key: 'budget_heads',
    label: 'Budget Head',
    fields: [
      { key: 'code', label: 'Code', required: true },
      { key: 'name', label: 'Name', required: true },
      { key: 'financial_year', label: 'Financial year' },
      { key: 'allocated_lakhs', label: 'Allocated (₹ Cr)', type: 'number', money: 'lakhs' },
    ],
  },
];

function displayName(master, item) {
  return item[master.nameKey || 'name'] || item.full_name || item.user_id || '—';
}

function selectOptions(field, data) {
  if (Array.isArray(field.options)) return field.options;
  return (data[field.source] || []).map((option) => ({
    value: option[field.optionValue || 'id'],
    label: optionLabel(option),
  }));
}

function emptyForm(master, data) {
  const form = { active: true };
  master.fields.forEach((field) => {
    if (field.type === 'select') {
      const options = selectOptions(field, data);
      form[field.key] = field.optional ? '' : (options[0]?.value ?? '');
    } else if (field.type === 'number') {
      form[field.key] = field.key === 'allocated_lakhs' ? 0 : '';
    } else if (field.key === 'password') {
      form[field.key] = 'demo123';
    } else if (field.key === 'financial_year') {
      form[field.key] = '2025-26';
    } else {
      form[field.key] = '';
    }
  });
  return form;
}

function optionLabel(record) {
  return record.name || record.full_name || record.code || record.user_id;
}

export default function MasterManagementPage() {
  const { data, addItem, updateItem, deleteItem, showToast } = useData();
  const [activeTab, setActiveTab] = useState(MASTERS[0].key);
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});

  const master = MASTERS.find((item) => item.key === activeTab) || MASTERS[0];
  const records = data[master.key] || [];
  const visibleFields = master.fields.filter((field) => !field.secret);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return records;
    return records.filter((item) => visibleFields.some((field) => String(item[field.key] ?? '').toLowerCase().includes(needle))
      || displayName(master, item).toLowerCase().includes(needle));
  }, [records, query, master, visibleFields]);

  const lookup = (field, value) => {
    if (Array.isArray(field.options)) {
      const match = field.options.find((item) => String(item.value) === String(value));
      return match?.label || '—';
    }
    const match = (data[field.source] || []).find(
      (item) => String(item[field.optionValue || 'id']) === String(value)
    );
    return match ? optionLabel(match) : '—';
  };

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm(master, data));
    setModalOpen(true);
  };

  const openEdit = (item) => {
    const next = { ...item };
    if (master.key === 'users') next.password = '';
    master.fields.forEach((field) => {
      if (field.money === 'lakhs') next[field.key] = croreInputFromLakhs(item[field.key]);
    });
    setEditing(item);
    setForm(next);
    setModalOpen(true);
  };

  const changeTab = (key) => {
    setActiveTab(key);
    setQuery('');
  };

  const handleDelete = (item) => {
    const label = displayName(master, item);
    if (window.confirm(`Delete "${label}" from ${master.label}?`)) {
      deleteItem(master.key, item.id);
      showToast(`Deleted "${label}".`, 'info');
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const payload = { ...form, active: form.active !== false };
    master.fields.forEach((field) => {
      if (field.type === 'number') {
        const number = payload[field.key] === '' ? null : Number(payload[field.key]);
        payload[field.key] = field.money === 'lakhs' && number != null ? croreToLakhs(number) : number;
      }
      if (field.type === 'select' && !field.optionValue && !field.options) {
        payload[field.key] = payload[field.key] === '' ? null : Number(payload[field.key]);
      }
      if (typeof payload[field.key] === 'string') payload[field.key] = payload[field.key].trim();
    });
    if (master.key === 'users') {
      const taken = (data.users || []).some((user) => user.user_id?.toLowerCase() === payload.user_id.toLowerCase()
        && Number(user.id) !== Number(editing?.id));
      if (taken) {
        showToast('That User ID is already in use.', 'error');
        return;
      }
      if (editing && !payload.password) payload.password = editing.password;
      if (!payload.password) payload.password = 'demo123';
      // Keep user_type aligned with the only two system roles.
      if (payload.role === 'Regional User') payload.user_type = 'REGIONAL';
      else payload.user_type = 'HQ';
    }

    const label = displayName(master, payload);
    if (editing) {
      updateItem(master.key, editing.id, payload);
      showToast(`Updated "${label}".`);
    } else {
      addItem(master.key, payload);
      showToast(`Added "${label}".`);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Master Management</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            HQ User masters: regions, users, roles, units, building types, tenders, documents, and budget heads.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#0F2540] rounded-md transition-colors self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add {master.label}
        </button>
      </div>

      <div className="border-b border-slate-200 flex gap-5 overflow-x-auto">
        {MASTERS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => changeTab(tab.key)}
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

      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200">
          <label className="relative block max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Search ${master.label.toLowerCase()}`}
              aria-label={`Search ${master.label}`}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {visibleFields.map((field) => (
                  <th key={field.key} className="px-4 py-3">{field.label}</th>
                ))}
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={visibleFields.length + 2} className="px-4 py-8 text-center text-slate-500">
                    No records match {master.label}.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id ?? item.user_id} className="hover:bg-slate-50">
                    {visibleFields.map((field) => (
                      <td key={field.key} className="px-4 py-3 text-slate-700">
                        {field.type === 'select'
                          ? lookup(field, item[field.key])
                          : field.money === 'lakhs'
                            ? formatLakhsAsCrore(item[field.key])
                            : (item[field.key] === 0 || item[field.key] ? item[field.key] : '—')}
                      </td>
                    ))}
                    <td className="px-4 py-3">
                      <StatusBadge
                        value={item.active !== false ? 'ACTIVE' : 'INACTIVE'}
                        label={item.active !== false ? 'Active' : 'Inactive'}
                      />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => openEdit(item)} title="Edit" className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => handleDelete(item)} title="Delete" className="p-1.5 text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded">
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={`${editing ? 'Edit' : 'Add'} ${master.label}`}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {master.fields.map((field) => (
              <div key={field.key} className={field.type === 'textarea' ? 'sm:col-span-2' : undefined}>
                <label htmlFor={`master-${field.key}`} className="block text-xs font-medium text-slate-700 mb-1">
                  {field.label}{field.required ? ' *' : ''}
                </label>
                {field.type === 'select' ? (
                  <select
                    id={`master-${field.key}`}
                    required={field.required}
                    value={form[field.key] ?? ''}
                    onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
                    className={inputClass}
                  >
                    {field.optional && <option value="">None</option>}
                    {selectOptions(field, data).map((option) => (
                      <option key={String(option.value)} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ) : field.type === 'textarea' ? (
                  <textarea
                    id={`master-${field.key}`}
                    rows={2}
                    required={field.required}
                    value={form[field.key] ?? ''}
                    onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
                    className={inputClass}
                  />
                ) : (
                  <input
                    id={`master-${field.key}`}
                    type={field.type === 'number' ? 'number' : field.type === 'password' ? 'password' : field.type === 'email' ? 'email' : 'text'}
                    required={field.required && !(field.secret && editing)}
                    step={field.money === 'lakhs' ? '0.0001' : field.type === 'number' ? '0.01' : undefined}
                    value={form[field.key] ?? ''}
                    onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
                    placeholder={field.secret && editing ? 'Leave blank to keep the current password' : undefined}
                    className={inputClass}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              id="master-active"
              type="checkbox"
              checked={form.active !== false}
              onChange={(event) => setForm({ ...form, active: event.target.checked })}
              className="rounded border-slate-300"
            />
            <label htmlFor="master-active" className="text-sm text-slate-700">Active record</label>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#0F2540] rounded-md">
              {editing ? 'Save Changes' : 'Add Record'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
