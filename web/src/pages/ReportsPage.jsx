import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import StatusBadge from '../components/StatusBadge';
import { formatLakhsAsCrore, lakhsToCrore } from '../utils/money';

export default function ReportsPage() {
  const { userRole, currentUser } = useAuth();
  const {
    data,
    getVisibleProjects,
    getRegionName,
    getDistrictName,
    getBudgetHead,
    getContractorName,
    getPmcName,
  } = useData();

  const [activeReport, setActiveReport] = useState('portfolio');
  const projects = getVisibleProjects(userRole, currentUser);
  const projectMap = Object.fromEntries(projects.map((p) => [Number(p.id), p]));
  const visibleIds = new Set(projects.map((p) => Number(p.id)));

  const visibleBills = data.project_bills.filter((b) => visibleIds.has(Number(b.project_id)));
  const visibleVisits = data.site_visits.filter((v) => visibleIds.has(Number(v.project_id)));

  const exportCsv = () => {
    let headers = [];
    let rows = [];

    if (activeReport === 'portfolio') {
      headers = [
        'Code',
        'Title',
        'Region',
        'District',
        'Status',
        'Progress %',
        'Sanctioned (₹ Cr)',
        'Expenditure (₹ Cr)',
        'Contractor',
        'PMC',
      ];
      rows = projects.map((p) => [
        p.code,
        p.title,
        getRegionName(p.region_id),
        getDistrictName(p.district_id),
        p.status,
        p.progress_pct,
        lakhsToCrore(p.sanctioned_cost_lakhs).toFixed(2),
        lakhsToCrore(p.expenditure_lakhs).toFixed(2),
        getContractorName(p.contractor_id),
        getPmcName(p.pmc_id),
      ]);
    } else if (activeReport === 'financial') {
      headers = ['Bill No', 'Project', 'Budget Head', 'Date', 'Amount (₹ Cr)', 'Status'];
      rows = visibleBills.map((b) => {
        const p = projectMap[Number(b.project_id)];
        const bh = p ? getBudgetHead(p.budget_head_id) : null;
        return [
          b.bill_no,
          p ? `${p.code} ${p.title}` : b.project_id,
          bh ? `${bh.code} ${bh.name}` : '',
          b.bill_date,
          lakhsToCrore(b.amount_lakhs).toFixed(2),
          b.status,
        ];
      });
    } else {
      headers = ['Visit Date', 'Project', 'Visited By', 'Stage', 'Progress %', 'Workforce', 'Remarks'];
      rows = visibleVisits.map((v) => {
        const p = projectMap[Number(v.project_id)];
        return [
          v.visit_date,
          p ? `${p.code} ${p.title}` : v.project_id,
          v.visited_by_name,
          v.stage,
          v.progress_pct,
          v.workforce_count,
          v.remarks,
        ];
      });
    }

    const csvLines = [headers, ...rows].map((row) =>
      row.map((val) => `"${String(val ?? '').replace(/"/g, '""')}"`).join(',')
    );
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `msphc-${activeReport}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Reports</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Read-only operational and financial registers generated from your visible projects.
          </p>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Report Tabs */}
      <div className="border-b border-slate-200 flex gap-6 overflow-x-auto">
        {[
          { key: 'portfolio', label: `Project Portfolio (${projects.length})` },
          { key: 'financial', label: `Billing Register (${visibleBills.length})` },
          { key: 'inspections', label: `Site Visits Log (${visibleVisits.length})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveReport(tab.key)}
            className={`pb-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
              activeReport === tab.key
                ? 'border-[#1E3A5F] text-[#1E3A5F]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Report Tables */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          {activeReport === 'portfolio' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Project Title</th>
                  <th className="px-4 py-3">Region / District</th>
                  <th className="px-4 py-3">Contractor</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Progress</th>
                  <th className="px-4 py-3 text-right">Sanctioned (₹ Cr)</th>
                  <th className="px-4 py-3 text-right">Expenditure (₹ Cr)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {projects.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{p.code}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{p.title}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {getRegionName(p.region_id)} / {getDistrictName(p.district_id)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {getContractorName(p.contractor_id)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge value={p.status} />
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-medium">
                      {p.progress_pct}%
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatLakhsAsCrore(p.sanctioned_cost_lakhs)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatLakhsAsCrore(p.expenditure_lakhs)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeReport === 'financial' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Bill No</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Budget Head</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Amount (₹ Cr)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {visibleBills.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      No bills recorded for visible projects.
                    </td>
                  </tr>
                ) : (
                  visibleBills.map((b) => {
                    const p = projectMap[Number(b.project_id)];
                    const bh = p ? getBudgetHead(p.budget_head_id) : null;
                    return (
                      <tr key={b.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs font-medium text-slate-800">
                          {b.bill_no}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {p ? p.title : `Project #${b.project_id}`}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {bh ? `${bh.code} · ${bh.name}` : '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                          {b.bill_date}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-medium">
                          {formatLakhsAsCrore(b.amount_lakhs)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge value={b.status} />
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{b.remarks}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {activeReport === 'inspections' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Visit Date</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Engineer</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3 text-right">Progress</th>
                  <th className="px-4 py-3 text-right">Workforce</th>
                  <th className="px-4 py-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {visibleVisits.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      No site visits recorded for visible projects.
                    </td>
                  </tr>
                ) : (
                  visibleVisits.map((v) => {
                    const p = projectMap[Number(v.project_id)];
                    return (
                      <tr key={v.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                          {v.visit_date}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {p ? p.title : `Project #${v.project_id}`}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{v.visited_by_name}</td>
                        <td className="px-4 py-3 text-slate-700">{v.stage}</td>
                        <td className="px-4 py-3 text-right tabular-nums font-medium">
                          {v.progress_pct}%
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                          {v.workforce_count}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 max-w-md">{v.remarks}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
