import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Search } from 'lucide-react';
import Modal from './Modal';
import { useData } from '../context/DataContext';
import { croreInputFromLakhs, croreToLakhs, formatCrore, formatLakhsAsCrore } from '../utils/money';

const FINANCIAL_YEAR_OPTIONS = Array.from({ length: 17 }, (_, i) => {
  const start = 2015 + i;
  return `${start}-${String(start + 1).slice(-2)}`;
});

const GST_RATE = 0.18;

function n(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

/** demoXD-style net payable: add releases, then cut deductions */
export function calculateTotalPaidAmount({
  sanctioned_bill_amount_including_gst,
  withheld_release,
  withheld_deduct,
  penalty,
  sd_amount,
  statutory_tax,
}) {
  const gross = n(sanctioned_bill_amount_including_gst);
  const added = n(withheld_release);
  const cuts =
    n(withheld_deduct) + n(penalty) + n(sd_amount) + n(statutory_tax);
  return Math.max(0, Number((gross + added - cuts).toFixed(4)));
}

function money(value) {
  if (value === '' || value == null || !Number.isFinite(Number(value))) return '—';
  return formatLakhsAsCrore(value);
}

function asCroreInput(value) {
  if (value === '' || value == null) return '';
  return croreInputFromLakhs(value);
}

function formatDate(value) {
  if (!value) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-');
    return `${d}/${m}/${y}`;
  }
  return value;
}

const emptyForm = (project) => ({
  before_march_2026: false,
  financial_year: '2025-26',
  expenditure_type_id: '',
  budget_head_id: project?.budget_head_id ? String(project.budget_head_id) : '',
  contractor_name: '',
  pmc_name: '',
  other_agency_name: '',
  tb_for_advertisement_expenditure: '',
  is_contractor: false,
  is_pmc: false,
  is_others: false,
  has_msphc_voucher: false,
  msphc_voucher_no: '',
  has_party_bill: false,
  party_bill_no: '',
  has_ra_eirl: false,
  ra_eirl_additional: '',
  bill_no: '',
  party_bill_date: '',
  phc_bill_date: '',
  sanctioned_bill_amount_including_gst: '',
  sanctioned_bill_amount_excluding_gst: '',
  withheld_release: '',
  withheld_deduct: '',
  penalty: '',
  sd_amount: '',
  statutory_tax: '',
  total_paid_amount: '',
  total_paid_manual: false,
  remarks: '',
  expenditure_details: '',
});

function buildBudgetHeadShares(project, getBudgetHead) {
  if (Array.isArray(project.budget_head_shares) && project.budget_head_shares.length) {
    return project.budget_head_shares
      .map((share) => {
        const id = Number(share.budget_head_id ?? share.budget_head ?? share.id);
        const bh = getBudgetHead(id);
        return {
          budget_head_id: id,
          budget_head_name: share.budget_head_name || bh?.name || `Budget Head ${id}`,
          percentage: n(share.percentage ?? share.share ?? share.percent ?? 0),
        };
      })
      .filter((s) => s.budget_head_id);
  }

  const ids = Array.isArray(project.budget_head_ids) && project.budget_head_ids.length
    ? project.budget_head_ids.map(Number)
    : project.budget_head_id
      ? [Number(project.budget_head_id)]
      : [];

  if (!ids.length) return [];
  const equal = Number((100 / ids.length).toFixed(4));
  return ids.map((id, index) => {
    const bh = getBudgetHead(id);
    const percentage =
      index === ids.length - 1
        ? Number((100 - equal * (ids.length - 1)).toFixed(4))
        : equal;
    return {
      budget_head_id: id,
      budget_head_name: bh?.name || `Budget Head ${id}`,
      percentage,
    };
  });
}

export default function ProjectExpenditurePanel({
  project,
  expenditures,
  canAdd,
  canEdit,
  canDelete,
}) {
  const {
    data,
    addItem,
    updateItem,
    deleteItem,
    showToast,
    getBudgetHead,
    getContractorName,
    getPmcName,
  } = useData();

  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(() => emptyForm(project));

  const expenditureTypes = (data.expenditure_types || []).filter((t) => t.active !== false);
  const budgetHeadShares = useMemo(
    () => buildBudgetHeadShares(project, getBudgetHead),
    [project, getBudgetHead]
  );
  const hasBudgetHeads = budgetHeadShares.length > 0;

  const selectedType = expenditureTypes.find(
    (t) => Number(t.id) === Number(form.expenditure_type_id)
  );
  const typeName = (selectedType?.name || '').toLowerCase();
  const showContractor = typeName.includes('contractor') || typeName.includes('civil');
  const showPmc = typeName.includes('pmc') || typeName.includes('architect') || showContractor;
  const showAdvertisement = typeName.includes('advertisement');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return expenditures;
    return expenditures.filter((ex) => {
      const typeLabel =
        ex.expenditure_type_name ||
        expenditureTypes.find((t) => Number(t.id) === Number(ex.expenditure_type_id))?.name ||
        '';
      const bh = getBudgetHead(ex.budget_head_id);
      return (
        String(ex.msphc_voucher_no || '').toLowerCase().includes(q) ||
        String(ex.bill_no || '').toLowerCase().includes(q) ||
        String(ex.party_bill_no || '').toLowerCase().includes(q) ||
        String(ex.expenditure_details || '').toLowerCase().includes(q) ||
        String(ex.remarks || '').toLowerCase().includes(q) ||
        typeLabel.toLowerCase().includes(q) ||
        String(bh?.name || ex.budget_head_name || '').toLowerCase().includes(q)
      );
    });
  }, [expenditures, query, expenditureTypes, getBudgetHead]);

  const computedTotalPaid = useMemo(
    () =>
      calculateTotalPaidAmount({
        sanctioned_bill_amount_including_gst: form.sanctioned_bill_amount_including_gst,
        withheld_release: form.withheld_release,
        withheld_deduct: form.withheld_deduct,
        penalty: form.penalty,
        sd_amount: form.sd_amount,
        statutory_tax: form.statutory_tax,
      }),
    [
      form.sanctioned_bill_amount_including_gst,
      form.withheld_release,
      form.withheld_deduct,
      form.penalty,
      form.sd_amount,
      form.statutory_tax,
    ]
  );

  const displayTotalPaid = form.before_march_2026 && !editing
    ? n(form.total_paid_amount)
    : form.total_paid_manual
      ? n(form.total_paid_amount)
      : computedTotalPaid;

  const syncProjectExpenditureTotal = (listForProject) => {
    const total = listForProject.reduce(
      (sum, row) => sum + n(row.total_paid_amount ?? row.amount_lakhs),
      0
    );
    updateItem('projects', project.id, { expenditure_lakhs: Number(total.toFixed(2)) });
  };

  const applyCalcFields = (prev, patch) => {
    const next = { ...prev, ...patch };
    if (!next.before_march_2026 && !next.total_paid_manual) {
      next.total_paid_amount = String(
        calculateTotalPaidAmount({
          sanctioned_bill_amount_including_gst: next.sanctioned_bill_amount_including_gst,
          withheld_release: next.withheld_release,
          withheld_deduct: next.withheld_deduct,
          penalty: next.penalty,
          sd_amount: next.sd_amount,
          statutory_tax: next.statutory_tax,
        })
      );
    }
    return next;
  };

  const setField = (key, value) => {
    setForm((prev) => {
      const patch = { [key]: value };

      if (key === 'sanctioned_bill_amount_excluding_gst' && value !== '') {
        const excl = n(value);
        patch.sanctioned_bill_amount_including_gst = String(
          Number((excl * (1 + GST_RATE)).toFixed(4))
        );
        patch.total_paid_manual = false;
      }

      if (key === 'sanctioned_bill_amount_including_gst' && value !== '') {
        const incl = n(value);
        patch.sanctioned_bill_amount_excluding_gst = String(
          Number((incl / (1 + GST_RATE)).toFixed(4))
        );
        patch.total_paid_manual = false;
      }

      if (
        [
          'withheld_release',
          'withheld_deduct',
          'penalty',
          'sd_amount',
          'statutory_tax',
        ].includes(key)
      ) {
        patch.total_paid_manual = false;
      }

      if (key === 'total_paid_amount') {
        patch.total_paid_manual = true;
      }

      if (key === 'before_march_2026' && !value && !editing) {
        patch.financial_year = '2025-26';
        patch.total_paid_amount = '';
        patch.total_paid_manual = false;
      }

      return applyCalcFields(prev, patch);
    });
  };

  const openAdd = () => {
    setEditing(null);
    setForm({
      ...emptyForm(project),
      contractor_name: getContractorName(project.contractor_id) || '',
      pmc_name: getPmcName(project.pmc_id) || '',
      budget_head_id: budgetHeadShares[0] ? String(budgetHeadShares[0].budget_head_id) : '',
    });
    setModalOpen(true);
  };

  const openEdit = (record) => {
    setEditing(record);
    const incl = record.sanctioned_bill_amount_including_gst ?? '';
    const excl = record.sanctioned_bill_amount_excluding_gst ?? '';
    setForm({
      before_march_2026: Boolean(record.before_march_2026),
      financial_year: record.financial_year || '2025-26',
      expenditure_type_id: record.expenditure_type_id ? String(record.expenditure_type_id) : '',
      budget_head_id: record.budget_head_id ? String(record.budget_head_id) : '',
      contractor_name: record.contractor_name || getContractorName(project.contractor_id) || '',
      pmc_name: record.pmc_name || getPmcName(project.pmc_id) || '',
      other_agency_name: record.other_agency_name || '',
      tb_for_advertisement_expenditure: record.tb_for_advertisement_expenditure || '',
      is_contractor: Boolean(record.is_contractor),
      is_pmc: Boolean(record.is_pmc),
      is_others: Boolean(record.is_others),
      has_msphc_voucher: Boolean(record.msphc_voucher_no),
      msphc_voucher_no: record.msphc_voucher_no || '',
      has_party_bill: Boolean(record.party_bill_no),
      party_bill_no: record.party_bill_no || '',
      has_ra_eirl: Boolean(record.ra_eirl_additional || record.bill_no),
      ra_eirl_additional: record.ra_eirl_additional || '',
      bill_no: record.bill_no || '',
      party_bill_date: record.party_bill_date || '',
      phc_bill_date: record.phc_bill_date || record.date || '',
      sanctioned_bill_amount_including_gst: asCroreInput(incl),
      sanctioned_bill_amount_excluding_gst: asCroreInput(excl),
      withheld_release: asCroreInput(record.withheld_release),
      withheld_deduct: asCroreInput(record.withheld_deduct),
      penalty: asCroreInput(record.penalty),
      sd_amount: asCroreInput(record.sd_amount),
      statutory_tax: asCroreInput(record.statutory_tax),
      total_paid_amount: asCroreInput(record.total_paid_amount ?? record.amount_lakhs),
      total_paid_manual: true,
      remarks: record.remarks || '',
      expenditure_details: record.expenditure_details || record.description || '',
    });
    setModalOpen(true);
  };

  const handleDelete = (record) => {
    if (!canDelete) return;
    if (!window.confirm('Delete this expenditure record?')) return;
    deleteItem('project_expenditures', record.id);
    const remaining = expenditures.filter((x) => Number(x.id) !== Number(record.id));
    syncProjectExpenditureTotal(remaining);
    showToast('Expenditure deleted.', 'info');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!hasBudgetHeads) {
      showToast('This project has no budget head assigned.', 'info');
      return;
    }
    if (!form.expenditure_type_id || !form.budget_head_id || !form.financial_year) return;

    const bh = getBudgetHead(form.budget_head_id);
    const type = expenditureTypes.find((t) => Number(t.id) === Number(form.expenditure_type_id));
    const simplified = form.before_march_2026 && !editing;
    const totalPaidCrore = simplified
      ? n(form.total_paid_amount)
      : form.total_paid_manual
        ? n(form.total_paid_amount)
        : calculateTotalPaidAmount(form);
    const totalPaid = croreToLakhs(totalPaidCrore);

    const share = budgetHeadShares.find(
      (s) => Number(s.budget_head_id) === Number(form.budget_head_id)
    );
    const distributed = Number(
      ((totalPaid * n(share?.percentage || 100)) / 100).toFixed(2)
    );

    const payload = {
      project_id: Number(project.id),
      financial_year: form.financial_year,
      before_march_2026: Boolean(form.before_march_2026),
      expenditure_type_id: Number(form.expenditure_type_id),
      expenditure_type_name: type?.name || '',
      budget_head_id: Number(form.budget_head_id),
      budget_head_code: bh?.code || '',
      budget_head_name: bh?.name || '',
      budget_head_percentage: n(share?.percentage || 100),
      budget_head_distributed_amount: distributed,
      contractor_name: form.contractor_name || '',
      pmc_name: form.pmc_name || '',
      other_agency_name: form.other_agency_name || '',
      tb_for_advertisement_expenditure: showAdvertisement
        ? form.tb_for_advertisement_expenditure
        : '',
      is_contractor: Boolean(form.is_contractor),
      is_pmc: Boolean(form.is_pmc),
      is_others: Boolean(form.is_others),
      msphc_voucher_no: form.has_msphc_voucher ? form.msphc_voucher_no : '',
      party_bill_no: form.has_party_bill ? form.party_bill_no : '',
      ra_eirl_additional: form.has_ra_eirl ? form.ra_eirl_additional : '',
      bill_no: form.has_ra_eirl ? form.bill_no : form.bill_no || '',
      party_bill_date: form.party_bill_date || '',
      phc_bill_date: form.phc_bill_date || '',
      date: form.phc_bill_date || form.party_bill_date || new Date().toISOString().slice(0, 10),
      sanctioned_bill_amount_including_gst: croreToLakhs(form.sanctioned_bill_amount_including_gst),
      sanctioned_bill_amount_excluding_gst: croreToLakhs(form.sanctioned_bill_amount_excluding_gst),
      withheld_release: croreToLakhs(form.withheld_release),
      withheld_deduct: croreToLakhs(form.withheld_deduct),
      penalty: croreToLakhs(form.penalty),
      sd_amount: croreToLakhs(form.sd_amount),
      statutory_tax: croreToLakhs(form.statutory_tax),
      total_paid_amount: totalPaid,
      amount_lakhs: totalPaid,
      remarks: form.remarks || '',
      expenditure_details: form.expenditure_details || '',
      description: form.expenditure_details || form.remarks || type?.name || 'Expenditure',
      voucher_no:
        form.msphc_voucher_no ||
        form.bill_no ||
        form.party_bill_no ||
        `EXP-${project.id}-${Date.now().toString().slice(-6)}`,
    };

    let nextList;
    if (editing) {
      updateItem('project_expenditures', editing.id, payload);
      nextList = expenditures.map((row) =>
        Number(row.id) === Number(editing.id) ? { ...row, ...payload } : row
      );
      showToast('Expenditure updated.');
    } else {
      addItem('project_expenditures', payload);
      nextList = [...expenditures, { id: Date.now(), ...payload }];
      showToast('Expenditure added.');
    }
    syncProjectExpenditureTotal(nextList);
    setModalOpen(false);
  };

  const simplified = form.before_march_2026 && !editing;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Project Expenditure</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Total Paid = Sanctioned (incl. GST) + Withheld Release − Withheld Deduct − Penalty − SD − Statutory Tax
          </p>
        </div>
        {canAdd && (
          <button
            type="button"
            onClick={openAdd}
            disabled={!hasBudgetHeads}
            title={!hasBudgetHeads ? 'Assign a budget head on the project first' : undefined}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#0F2540] disabled:bg-slate-400 disabled:cursor-not-allowed rounded-md self-start"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Project Expenditure
          </button>
        )}
      </div>

      {!hasBudgetHeads && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          This project has no budget head assigned. Configure budget head shares on the project before adding expenditure.
        </div>
      )}

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by bill number, expenditure details..."
          className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
        />
      </div>

      <div className="overflow-x-auto border border-slate-200 rounded-lg">
        <table className="w-full text-left border-collapse min-w-[1280px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-3 py-2.5">Budget Head</th>
              <th className="px-3 py-2.5">Expenditure Type</th>
              <th className="px-3 py-2.5">Party Bill Date</th>
              <th className="px-3 py-2.5">PHC Bill Date</th>
              <th className="px-3 py-2.5 text-right">Sanctioned (incl. GST)</th>
              <th className="px-3 py-2.5 text-right">Sanctioned (excl. GST)</th>
              <th className="px-3 py-2.5 text-right">Withheld Release</th>
              <th className="px-3 py-2.5 text-right">Withheld Deduct</th>
              <th className="px-3 py-2.5 text-right">Penalty</th>
              <th className="px-3 py-2.5 text-right">SD</th>
              <th className="px-3 py-2.5 text-right">Statutory Tax</th>
              <th className="px-3 py-2.5 text-right">Total Paid (₹ Cr)</th>
              {(canEdit || canDelete) && <th className="px-3 py-2.5 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={canEdit || canDelete ? 13 : 12}
                  className="px-3 py-8 text-center text-slate-500"
                >
                  No expenditures found
                </td>
              </tr>
            ) : (
              filtered.map((ex) => {
                const bh = getBudgetHead(ex.budget_head_id);
                const typeLabel =
                  ex.expenditure_type_name ||
                  expenditureTypes.find((t) => Number(t.id) === Number(ex.expenditure_type_id))
                    ?.name ||
                  '—';
                return (
                  <tr key={ex.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-900" title={bh?.name || ex.budget_head_name || ''}>
                        {(bh?.name || ex.budget_head_name || ex.budget_head_code || '—')
                          .split(' ')
                          .slice(0, 4)
                          .join(' ')}
                        {(bh?.name || ex.budget_head_name || '').split(' ').length > 4 ? '…' : ''}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {bh?.code || ex.budget_head_code || ''}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{typeLabel}</td>
                    <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                      {formatDate(ex.party_bill_date)}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                      {formatDate(ex.phc_bill_date || ex.date)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {money(ex.sanctioned_bill_amount_including_gst)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {money(ex.sanctioned_bill_amount_excluding_gst)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700">
                      {money(ex.withheld_release)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-rose-700">
                      {money(ex.withheld_deduct)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-rose-700">
                      {money(ex.penalty)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-rose-700">
                      {money(ex.sd_amount)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-rose-700">
                      {money(ex.statutory_tax)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-medium text-slate-900">
                      {money(ex.total_paid_amount ?? ex.amount_lakhs)}
                    </td>
                    {(canEdit || canDelete) && (
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEdit(ex)}
                              className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded"
                              title="Edit"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(ex)}
                              className="p-1.5 text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {(canAdd || canEdit) && (
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editing ? 'Edit Project Expenditure' : 'Add New Project Expenditure'}
          maxWidth="max-w-4xl"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.before_march_2026}
                onChange={(e) => setField('before_march_2026', e.target.checked)}
                className="rounded border-slate-300"
              />
              Is this expenditure before 31 March 2026
            </label>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Financial Year *</label>
                <select
                  required
                  value={form.financial_year}
                  onChange={(e) => setField('financial_year', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                >
                  <option value="">Select Financial Year</option>
                  {FINANCIAL_YEAR_OPTIONS.map((year) => (
                    <option key={year} value={year}>{year}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Expenditure Type *</label>
                <select
                  required
                  value={form.expenditure_type_id}
                  onChange={(e) => setField('expenditure_type_id', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                >
                  <option value="">Choose</option>
                  {expenditureTypes.map((type) => (
                    <option key={type.id} value={type.id}>{type.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Budget Head *</label>
                <select
                  required
                  value={form.budget_head_id}
                  onChange={(e) => setField('budget_head_id', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                >
                  <option value="">Select Budget Head</option>
                  {budgetHeadShares.map((share) => (
                    <option key={share.budget_head_id} value={share.budget_head_id}>
                      {share.budget_head_name} ({share.percentage}%)
                    </option>
                  ))}
                </select>
              </div>
              {simplified && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Total Paid Amount (₹ Cr) *</label>
                  <input
                    type="number"
                    step="0.0001"
                    min="0"
                    required
                    value={form.total_paid_amount}
                    onChange={(e) => setField('total_paid_amount', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
                    placeholder="0.00"
                  />
                </div>
              )}
            </div>

            {showAdvertisement && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  TB for Advertisement Expenditure *
                </label>
                <input
                  type="text"
                  required
                  value={form.tb_for_advertisement_expenditure}
                  onChange={(e) => setField('tb_for_advertisement_expenditure', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            )}

            {!simplified && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {showContractor && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Contractor</label>
                      <input
                        type="text"
                        value={form.contractor_name}
                        onChange={(e) => setField('contractor_name', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-slate-50"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">Auto-filled from project</p>
                    </div>
                  )}
                  {showPmc && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">PMC / Architect</label>
                      <input
                        type="text"
                        value={form.pmc_name}
                        onChange={(e) => setField('pmc_name', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-slate-50"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">Auto-filled from project</p>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Other Agency</label>
                    <input
                      type="text"
                      value={form.other_agency_name}
                      onChange={(e) => setField('other_agency_name', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-md border border-slate-200 bg-slate-50 p-3">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.has_msphc_voucher}
                      onChange={(e) => setField('has_msphc_voucher', e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    MSPHC Voucher No.
                  </label>
                  {form.has_msphc_voucher && (
                    <input
                      type="text"
                      value={form.msphc_voucher_no}
                      onChange={(e) => setField('msphc_voucher_no', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                      placeholder="Enter MSPHC voucher number"
                    />
                  )}

                  <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.has_party_bill}
                      onChange={(e) => setField('has_party_bill', e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Party Bill No.
                  </label>
                  {form.has_party_bill && (
                    <input
                      type="text"
                      value={form.party_bill_no}
                      onChange={(e) => setField('party_bill_no', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                      placeholder="Enter party bill number"
                    />
                  )}

                  <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.has_ra_eirl}
                      onChange={(e) => setField('has_ra_eirl', e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    RA / EIRL / Additional Saving
                  </label>
                  {form.has_ra_eirl && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={form.ra_eirl_additional}
                        onChange={(e) => setField('ra_eirl_additional', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                      >
                        <option value="">Select Option</option>
                        <option value="RA">RA</option>
                        <option value="EIRL">EIRL</option>
                        <option value="Additional Saving">Additional Saving</option>
                      </select>
                      <input
                        type="text"
                        value={form.bill_no}
                        onChange={(e) => setField('bill_no', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                        placeholder="Bill No."
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Party Bill Date</label>
                    <input
                      type="date"
                      value={form.party_bill_date}
                      onChange={(e) => setField('party_bill_date', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">PHC Bill Date</label>
                    <input
                      type="date"
                      value={form.phc_bill_date}
                      onChange={(e) => setField('phc_bill_date', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                </div>

                <div className="rounded-md border border-slate-200 p-3 space-y-3">
                  <h4 className="text-xs font-semibold text-slate-800">
                    Amounts in ₹ Cr — add release, then apply cuts
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Sanctioned Bill Amount including GST (₹ Cr)
                      </label>
                      <input
                        type="number"
                        step="0.0001"
                        min="0"
                        value={form.sanctioned_bill_amount_including_gst}
                        onChange={(e) => setField('sanctioned_bill_amount_including_gst', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
                        placeholder="0.00"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Sanctioned Bill Amount excluding GST (₹ Cr)
                      </label>
                      <input
                        type="number"
                        step="0.0001"
                        min="0"
                        value={form.sanctioned_bill_amount_excluding_gst}
                        onChange={(e) => setField('sanctioned_bill_amount_excluding_gst', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
                        placeholder="0.00"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">Linked at 18% GST</p>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1 text-emerald-800">
                        Withheld Release (+)
                      </label>
                      <input
                        type="number"
                        step="0.0001"
                        min="0"
                        value={form.withheld_release}
                        onChange={(e) => setField('withheld_release', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-emerald-200 rounded-md tabular-nums"
                        placeholder="0.00"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1 text-rose-800">
                        Withheld Deduct (−)
                      </label>
                      <input
                        type="number"
                        step="0.0001"
                        min="0"
                        value={form.withheld_deduct}
                        onChange={(e) => setField('withheld_deduct', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-rose-200 rounded-md tabular-nums"
                        placeholder="0.00"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1 text-rose-800">
                        Penalty (−)
                      </label>
                      <input
                        type="number"
                        step="0.0001"
                        min="0"
                        value={form.penalty}
                        onChange={(e) => setField('penalty', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-rose-200 rounded-md tabular-nums"
                        placeholder="0.00"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1 text-rose-800">
                        SD Amount (−)
                      </label>
                      <input
                        type="number"
                        step="0.0001"
                        min="0"
                        value={form.sd_amount}
                        onChange={(e) => setField('sd_amount', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-rose-200 rounded-md tabular-nums"
                        placeholder="0.00"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1 text-rose-800">
                        Statutory Tax (−)
                      </label>
                      <input
                        type="number"
                        step="0.0001"
                        min="0"
                        value={form.statutory_tax}
                        onChange={(e) => setField('statutory_tax', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-rose-200 rounded-md tabular-nums"
                        placeholder="0.00"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Total Paid Amount (₹ Cr, auto-calculated)
                      </label>
                      <input
                        type="number"
                        step="0.0001"
                        min="0"
                        required
                        value={form.total_paid_amount}
                        onChange={(e) => setField('total_paid_amount', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums font-semibold bg-slate-50"
                        placeholder="0.00"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        Calculated: {formatCrore(computedTotalPaid)}
                        {form.total_paid_manual ? ' · manually overridden' : ''}
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Expenditure Details</label>
                  <textarea
                    rows={2}
                    value={form.expenditure_details}
                    onChange={(e) => setField('expenditure_details', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Remarks</label>
                  <textarea
                    rows={2}
                    value={form.remarks}
                    onChange={(e) => setField('remarks', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </>
            )}

            <div className="rounded-md border border-slate-200 p-3">
              <h4 className="text-xs font-semibold text-slate-800 mb-2">
                {editing ? 'Budget Head' : 'Distribution by Budget Head (from Total Paid Amount)'}
              </h4>
              <div className="space-y-2">
                {(editing
                  ? budgetHeadShares.filter(
                      (s) => Number(s.budget_head_id) === Number(form.budget_head_id)
                    )
                  : budgetHeadShares
                ).map((share) => {
                  const distributed = Number(
                    ((displayTotalPaid * n(share.percentage)) / 100).toFixed(2)
                  );
                  return (
                    <div key={share.budget_head_id} className="flex items-center gap-3 flex-wrap">
                      <div className="flex-1 min-w-[180px] text-sm text-slate-700">
                        {share.budget_head_name}
                        <span className="text-xs text-slate-500 ml-1">({share.percentage}%)</span>
                      </div>
                      {!editing && (
                        <input
                          type="text"
                          readOnly
                          value={formatCrore(distributed)}
                          className="w-36 px-3 py-1.5 text-sm border border-slate-300 rounded-md bg-slate-50 tabular-nums"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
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
                disabled={!hasBudgetHeads}
                className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#0F2540] disabled:bg-slate-400 rounded-md"
              >
                {editing ? 'Update Expenditure' : 'Add Expenditure'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
