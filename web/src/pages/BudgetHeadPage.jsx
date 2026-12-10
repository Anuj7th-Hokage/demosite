import React, { useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useData } from '../context/DataContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';

export default function BudgetHeadPage() {
  const { data, addItem, updateItem, deleteItem, showToast } = useData();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    code: '',
    name: '',
    financial_year: '2025-26',
    allocated_lakhs: '',
    active: true,
  });

  const openAdd = () => {
    setEditing(null);
    setForm({
      code: '',
      name: '',
      financial_year: '2025-26',
      allocated_lakhs: '',
      active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      code: item.code,
      name: item.name,
      financial_year: item.financial_year || '2025-26',
      allocated_lakhs: item.allocated_lakhs ?? 0,
      active: item.active !== false,
    });
    setModalOpen(true);
  };

  const handleDelete = (item) => {
    if (window.confirm(`Delete budget head "${item.name}" (${item.code})?`)) {
      deleteItem('budget_heads', item.id);
      showToast(`Deleted budget head "${item.name}".`, 'info');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim()) return;
    const payload = {
      code: form.code.trim(),
      name: form.name.trim(),
      financial_year: form.financial_year.trim() || '2025-26',
      allocated_lakhs: Number(form.allocated_lakhs || 0),
      active: Boolean(form.active),
    };

    if (editing) {
      updateItem('budget_heads', editing.id, payload);
      showToast(`Updated budget head "${payload.name}".`);
    } else {
      addItem('budget_heads', payload);
      showToast(`Added budget head "${payload.name}".`);
    }
    setModalOpen(false);
  };

  const totalAllocated = data.budget_heads.reduce(
    (sum, b) => sum + Number(b.allocated_lakhs || 0),
    0
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Budget Head Management</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Create, update, and manage state budget heads and annual allocations. Total allocated: ₹
            <span className="tabular-nums font-medium">{totalAllocated.toFixed(2)} Lakhs</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#0F2540] rounded-md self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Budget Head
        </button>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Head Code</th>
                <th className="px-4 py-3">Budget Head Name</th>
                <th className="px-4 py-3">Financial Year</th>
                <th className="px-4 py-3 text-right">Allocation (₹ Lakhs)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {data.budget_heads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No budget heads configured yet.
                  </td>
                </tr>
              ) : (
                data.budget_heads.map((bh) => (
                  <tr key={bh.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-medium text-slate-700 whitespace-nowrap">
                      {bh.code}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{bh.name}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {bh.financial_year}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-900">
                      {Number(bh.allocated_lakhs || 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        value={bh.active !== false ? 'ACTIVE' : 'INACTIVE'}
                        label={bh.active !== false ? 'Active' : 'Inactive'}
                      />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(bh)}
                          title="Edit budget head"
                          className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(bh)}
                          title="Delete budget head"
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Budget Head' : 'Add Budget Head'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="bh-code" className="block text-xs font-medium text-slate-700 mb-1">
                Budget Head Code *
              </label>
              <input
                id="bh-code"
                type="text"
                required
                placeholder="e.g. 4055-00-207-03"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="bh-fy" className="block text-xs font-medium text-slate-700 mb-1">
                Financial Year
              </label>
              <input
                id="bh-fy"
                type="text"
                value={form.financial_year}
                onChange={(e) => setForm({ ...form, financial_year: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div>
            <label htmlFor="bh-name" className="block text-xs font-medium text-slate-700 mb-1">
              Budget Head Name *
            </label>
            <input
              id="bh-name"
              type="text"
              required
              placeholder="e.g. Forensic & Training Facilities"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label htmlFor="bh-alloc" className="block text-xs font-medium text-slate-700 mb-1">
              Allocated Amount (₹ Lakhs)
            </label>
            <input
              id="bh-alloc"
              type="number"
              step="0.01"
              min="0"
              value={form.allocated_lakhs}
              onChange={(e) => setForm({ ...form, allocated_lakhs: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              id="bh-active"
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="rounded border-slate-300"
            />
            <label htmlFor="bh-active" className="text-sm text-slate-700">
              Active for new projects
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
              {editing ? 'Save Changes' : 'Create Budget Head'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
