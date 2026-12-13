import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Eye, Search, Download } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { getRoleConfig } from '../config/rolePermissions';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import {
  croreInputFromLakhs,
  croreToLakhs,
  formatCrore,
  formatLakhsAsCrore,
  lakhsToCrore,
} from '../utils/money';

const FINANCIAL_YEARS = Array.from({ length: 12 }, (_, i) => {
  const start = 2018 + i;
  return `${start}-${String(start + 1).slice(-2)}`;
});

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Fund Available = Opening + Grant Received − Project Expenditure */
export function calculateFundAvailable({
  opening_fund_available,
  budget_grant_received,
  project_expenditure_during_year,
}) {
  return Number(
    Math.max(
      0,
      num(opening_fund_available) + num(budget_grant_received) - num(project_expenditure_during_year)
    ).toFixed(2)
  );
}

const emptyForm = () => ({
  code: '',
  name: '',
  financial_year: '2025-26',
  opening_fund_available: '',
  budget_grant_demand: '',
  budget_grant_sanctioned: '',
  budget_grant_received: '',
  project_expenditure_during_year: '',
  fund_available: '',
  fund_available_manual: false,
  active: true,
});

export default function BudgetHeadPage() {
  const { userRole } = useAuth();
  const { data, addItem, updateItem, deleteItem, showToast } = useData();
  const canCrud = Boolean(getRoleConfig(userRole)?.budgetCrud);

  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const expenditureByHead = useMemo(() => {
    const map = new Map();
    (data.project_expenditures || []).forEach((ex) => {
      const id = Number(ex.budget_head_id);
      if (!id) return;
      const paid = num(ex.total_paid_amount ?? ex.amount_lakhs);
      map.set(id, num(map.get(id)) + paid);
    });
    return map;
  }, [data.project_expenditures]);

  const rows = useMemo(() => {
    return (data.budget_heads || []).map((bh) => {
      const liveExpenditure = expenditureByHead.has(Number(bh.id))
        ? Number(expenditureByHead.get(Number(bh.id)).toFixed(2))
        : num(bh.project_expenditure_during_year);
      const fundAvailable = calculateFundAvailable({
        opening_fund_available: bh.opening_fund_available,
        budget_grant_received: bh.budget_grant_received,
        project_expenditure_during_year: liveExpenditure,
      });
      return {
        ...bh,
        project_expenditure_during_year: liveExpenditure,
        fund_available: fundAvailable,
        allocated_lakhs: fundAvailable,
      };
    });
  }, [data.budget_heads, expenditureByHead]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (bh) =>
        String(bh.name || '').toLowerCase().includes(q) ||
        String(bh.code || '').toLowerCase().includes(q) ||
        String(bh.financial_year || '').toLowerCase().includes(q)
    );
  }, [rows, query]);

  const totals = useMemo(
    () =>
      filtered.reduce(
        (acc, bh) => {
          acc.opening += num(bh.opening_fund_available);
          acc.demand += num(bh.budget_grant_demand);
          acc.sanctioned += num(bh.budget_grant_sanctioned);
          acc.received += num(bh.budget_grant_received);
          acc.expenditure += num(bh.project_expenditure_during_year);
          acc.available += num(bh.fund_available);
          return acc;
        },
        { opening: 0, demand: 0, sanctioned: 0, received: 0, expenditure: 0, available: 0 }
      ),
    [filtered]
  );

  const applyCalc = (prev, patch) => {
    const next = { ...prev, ...patch };
    if (!next.fund_available_manual) {
      next.fund_available = String(
        calculateFundAvailable({
          opening_fund_available: next.opening_fund_available,
          budget_grant_received: next.budget_grant_received,
          project_expenditure_during_year: next.project_expenditure_during_year,
        })
      );
    }
    return next;
  };

  const setField = (key, value) => {
    setForm((prev) => {
      const patch = { [key]: value };
      if (
        ['opening_fund_available', 'budget_grant_received', 'project_expenditure_during_year'].includes(
          key
        )
      ) {
        patch.fund_available_manual = false;
      }
      if (key === 'fund_available') {
        patch.fund_available_manual = true;
      }
      return applyCalc(prev, patch);
    });
  };

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    const liveExp = expenditureByHead.has(Number(item.id))
      ? Number(expenditureByHead.get(Number(item.id)).toFixed(2))
      : num(item.project_expenditure_during_year);
    setForm(
      applyCalc(emptyForm(), {
        code: item.code || '',
        name: item.name || '',
        financial_year: item.financial_year || '2025-26',
        opening_fund_available: croreInputFromLakhs(item.opening_fund_available),
        budget_grant_demand: croreInputFromLakhs(item.budget_grant_demand),
        budget_grant_sanctioned: croreInputFromLakhs(item.budget_grant_sanctioned),
        budget_grant_received: croreInputFromLakhs(item.budget_grant_received),
        project_expenditure_during_year: croreInputFromLakhs(liveExp),
        fund_available: '',
        fund_available_manual: false,
        active: item.active !== false,
      })
    );
    setModalOpen(true);
  };

  const openView = (item) => {
    setViewing(item);
    setViewOpen(true);
  };

  const handleDelete = (item) => {
    if (!canCrud) return;
    if (window.confirm(`Delete budget head "${item.name}" (${item.code})?`)) {
      deleteItem('budget_heads', item.id);
      showToast(`Deleted budget head "${item.name}".`, 'info');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canCrud) return;
    if (!form.code.trim() || !form.name.trim()) return;

    const expenditure = croreToLakhs(form.project_expenditure_during_year);
    const opening = croreToLakhs(form.opening_fund_available);
    const received = croreToLakhs(form.budget_grant_received);
    const fundAvailable = form.fund_available_manual
      ? croreToLakhs(form.fund_available)
      : calculateFundAvailable({
          opening_fund_available: opening,
          budget_grant_received: received,
          project_expenditure_during_year: expenditure,
        });

    const payload = {
      code: form.code.trim(),
      name: form.name.trim(),
      financial_year: form.financial_year.trim() || '2025-26',
      opening_fund_available: opening,
      budget_grant_demand: croreToLakhs(form.budget_grant_demand),
      budget_grant_sanctioned: croreToLakhs(form.budget_grant_sanctioned),
      budget_grant_received: received,
      project_expenditure_during_year: expenditure,
      fund_available: fundAvailable,
      allocated_lakhs: fundAvailable,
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

  const handleDownloadCsv = () => {
    const headers = [
      'Sr. No',
      'Financial Year',
      'Budget Head',
      'Code',
      'Opening Fund Available (₹ Cr)',
      'Budget Grant Demand (₹ Cr)',
      'Budget Grant Sanctioned (₹ Cr)',
      'Budget Grant Received (₹ Cr)',
      'Project Expenditure During Year (₹ Cr)',
      'Fund Available (₹ Cr)',
      'Status',
    ];
    const lines = filtered.map((bh, index) =>
      [
        index + 1,
        bh.financial_year,
        `"${String(bh.name || '').replace(/"/g, '""')}"`,
        bh.code,
        lakhsToCrore(bh.opening_fund_available).toFixed(2),
        lakhsToCrore(bh.budget_grant_demand).toFixed(2),
        lakhsToCrore(bh.budget_grant_sanctioned).toFixed(2),
        lakhsToCrore(bh.budget_grant_received).toFixed(2),
        lakhsToCrore(bh.project_expenditure_during_year).toFixed(2),
        lakhsToCrore(bh.fund_available).toFixed(2),
        bh.active !== false ? 'Active' : 'Inactive',
      ].join(',')
    );
    const blob = new Blob([[headers.join(','), ...lines].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'budget-head-management.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Budget Head Management</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Fund Available = Opening Fund + Grant Received − Project Expenditure. Expenditure rolls up
            from Project Expenditure entries.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
          >
            <Download className="w-4 h-4" />
            Download
          </button>
          {canCrud && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#0F2540] rounded-md"
            >
              <Plus className="w-4 h-4" />
              Add Budget Head Management
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ['Opening Fund', totals.opening],
          ['Grant Received', totals.received],
          ['Expenditure', totals.expenditure],
          ['Fund Available', totals.available],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border border-slate-200 bg-white px-4 py-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
              {label}
            </div>
            <div className="mt-1 text-base font-semibold tabular-nums text-slate-900">{formatLakhsAsCrore(value)}</div>
          </div>
        ))}
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by budget head, code, or financial year..."
          className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
        />
      </div>

      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1200px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-3 py-3">Sr. No</th>
                <th className="px-3 py-3">Financial Year</th>
                <th className="px-3 py-3">Budget Head</th>
                <th className="px-3 py-3 text-right">Opening Fund</th>
                <th className="px-3 py-3 text-right">Grant Demand</th>
                <th className="px-3 py-3 text-right">Grant Sanctioned</th>
                <th className="px-3 py-3 text-right">Grant Received</th>
                <th className="px-3 py-3 text-right">Expenditure</th>
                <th className="px-3 py-3 text-right">Fund Available</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                    No budget head management found.
                  </td>
                </tr>
              ) : (
                filtered.map((bh, index) => (
                  <tr key={bh.id} className="hover:bg-slate-50">
                    <td className="px-3 py-3 text-slate-600 tabular-nums">{index + 1}</td>
                    <td className="px-3 py-3 text-slate-600 whitespace-nowrap">{bh.financial_year}</td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-slate-900" title={bh.name}>
                        {bh.name}
                      </div>
                      <div className="font-mono text-xs text-slate-500">{bh.code}</div>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                      {formatLakhsAsCrore(bh.opening_fund_available)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                      {formatLakhsAsCrore(bh.budget_grant_demand)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                      {formatLakhsAsCrore(bh.budget_grant_sanctioned)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                      {formatLakhsAsCrore(bh.budget_grant_received)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-rose-700 whitespace-nowrap">
                      {formatLakhsAsCrore(bh.project_expenditure_during_year)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatLakhsAsCrore(bh.fund_available)}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge
                        value={bh.active !== false ? 'ACTIVE' : 'INACTIVE'}
                        label={bh.active !== false ? 'Active' : 'Inactive'}
                      />
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openView(bh)}
                          title="View details"
                          className="p-1.5 text-slate-600 hover:text-violet-700 hover:bg-violet-50 rounded"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {canCrud && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(bh)}
                              title="Edit"
                              className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(bh)}
                              title="Delete"
                              className="p-1.5 text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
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
        open={viewOpen}
        onClose={() => setViewOpen(false)}
        title="Budget Head Management Details"
        maxWidth="max-w-3xl"
      >
        {viewing && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                ['Financial Year', viewing.financial_year],
                ['Budget Head', viewing.name],
                ['Budget Head Code', viewing.code],
                ['Opening Fund Available', formatLakhsAsCrore(viewing.opening_fund_available)],
                ['Budget Grant Demand', formatLakhsAsCrore(viewing.budget_grant_demand)],
                ['Budget Grant Sanctioned', formatLakhsAsCrore(viewing.budget_grant_sanctioned)],
                ['Budget Grant Received', formatLakhsAsCrore(viewing.budget_grant_received)],
                ['Project Expenditure During Year', formatLakhsAsCrore(viewing.project_expenditure_during_year)],
                ['Fund Available', formatLakhsAsCrore(viewing.fund_available)],
                ['Status', viewing.active !== false ? 'Active' : 'Inactive'],
              ].map(([label, value]) => (
                <div key={label}>
                  <div className="text-xs font-medium text-slate-500 mb-1">{label}</div>
                  <div className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-slate-50 text-slate-900">
                    {value || '—'}
                  </div>
                </div>
              ))}
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Fund Available = Opening ({formatLakhsAsCrore(viewing.opening_fund_available)}) + Grant Received (
              {formatLakhsAsCrore(viewing.budget_grant_received)}) − Expenditure (
              {formatLakhsAsCrore(viewing.project_expenditure_during_year)}) ={' '}
              <span className="font-semibold text-slate-900">{formatLakhsAsCrore(viewing.fund_available)}</span>
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setViewOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {canCrud && (
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editing ? 'Edit Budget Head Management' : 'Add Budget Head Management'}
          maxWidth="max-w-3xl"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="bh-fy" className="block text-xs font-medium text-slate-700 mb-1">
                  Financial Year *
                </label>
                <select
                  id="bh-fy"
                  required
                  value={form.financial_year}
                  onChange={(e) => setField('financial_year', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                >
                  <option value="">Select Financial Year</option>
                  {FINANCIAL_YEARS.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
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
                  onChange={(e) => setField('code', e.target.value)}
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
                placeholder="e.g. Police Station & Administrative Buildings"
                value={form.name}
                onChange={(e) => setField('name', e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Opening Fund Available (₹ Cr)
                </label>
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  value={form.opening_fund_available}
                  onChange={(e) => setField('opening_fund_available', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Budget Grant Demand (₹ Cr)
                </label>
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  value={form.budget_grant_demand}
                  onChange={(e) => setField('budget_grant_demand', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Budget Grant Sanctioned (₹ Cr)
                </label>
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  value={form.budget_grant_sanctioned}
                  onChange={(e) => setField('budget_grant_sanctioned', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Budget Grant Received (₹ Cr)
                </label>
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  value={form.budget_grant_received}
                  onChange={(e) => setField('budget_grant_received', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Project Expenditure During Year (₹ Cr)
                </label>
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  value={form.project_expenditure_during_year}
                  onChange={(e) => setField('project_expenditure_during_year', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums bg-slate-50"
                  placeholder="0.00"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Auto-filled from Project Expenditure when available; editable override allowed.
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Fund Available (₹ Cr)
                </label>
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  value={form.fund_available}
                  onChange={(e) => setField('fund_available', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums font-semibold bg-slate-50"
                  placeholder="0.00"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Auto: Opening + Grant Received − Expenditure
                  {form.fund_available_manual ? ' · manually overridden' : ''}
                </p>
              </div>
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Preview: {formatCrore(form.opening_fund_available)} + {formatCrore(form.budget_grant_received)} −{' '}
              {formatCrore(form.project_expenditure_during_year)} ={' '}
              <span className="font-semibold text-slate-900">
                {formatCrore(
                  form.fund_available_manual
                    ? form.fund_available
                    : calculateFundAvailable(form)
                )}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="bh-active"
                type="checkbox"
                checked={form.active}
                onChange={(e) => setField('active', e.target.checked)}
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
                {editing ? 'Update Budget Head' : 'Add Budget Head'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
