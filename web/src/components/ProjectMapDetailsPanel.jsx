import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  MapPin,
  Calendar,
  Camera,
  Activity,
  Banknote,
  Building2,
  Users,
  FileText,
  ExternalLink,
  CloudSun,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge';
import { getProjectImageSrc } from '../utils/projectImages';

function inrLakhs(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} L`;
}

function formatDate(value) {
  if (!value) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-');
    return `${d}/${m}/${y}`;
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function monthsBetween(start, end) {
  if (!start || !end) return null;
  const a = new Date(start);
  const b = new Date(end);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  const months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  return Math.max(0, months);
}

function InfoCard({ icon: Icon, label, value, tone = 'slate' }) {
  const tones = {
    slate: 'text-slate-900',
    blue: 'text-blue-700',
    green: 'text-emerald-700',
    orange: 'text-orange-700',
    rose: 'text-rose-700',
  };
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
      <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-500">
        {Icon && <Icon className="w-3.5 h-3.5" />}
        {label}
      </div>
      <div className={`mt-1.5 text-sm font-semibold ${tones[tone] || tones.slate}`}>{value || '—'}</div>
    </div>
  );
}

export default function ProjectMapDetailsPanel({
  open,
  project,
  onClose,
  onFocusVisit,
  regionName,
  districtName,
  budgetHead,
  contractorName,
  pmcName,
  buildingTypeName,
  siteVisits = [],
  images = [],
  extensions = [],
  specs = [],
}) {
  const [selectedVisitDate, setSelectedVisitDate] = useState(null);
  const [showAllVisits, setShowAllVisits] = useState(false);

  const siteVisitsByDate = useMemo(() => {
    const byDate = {};
    siteVisits.forEach((visit) => {
      const key = visit.visit_date || 'Unknown';
      if (!byDate[key]) byDate[key] = [];
      byDate[key].push(visit);
    });
    return byDate;
  }, [siteVisits]);

  const visitDates = useMemo(
    () =>
      Object.keys(siteVisitsByDate).sort((a, b) => {
        const da = new Date(a);
        const db = new Date(b);
        if (Number.isNaN(da.getTime()) || Number.isNaN(db.getTime())) return b.localeCompare(a);
        return db - da;
      }),
    [siteVisitsByDate]
  );

  const latestDate = visitDates[0] || null;
  const latestVisits = latestDate ? siteVisitsByDate[latestDate] : [];

  useEffect(() => {
    if (!open) {
      setShowAllVisits(false);
      setSelectedVisitDate(null);
      return;
    }
    setSelectedVisitDate(latestDate);
  }, [open, latestDate, project?.id]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (showAllVisits) setShowAllVisits(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, showAllVisits, onClose]);

  if (!open || !project) return null;

  const progress = Number(project.progress_pct || 0);
  const duration = monthsBetween(project.start_date, project.expected_end_date);
  const extensionDays = extensions.reduce((sum, ext) => sum + Number(ext.requested_days || 0), 0);
  const selectedVisits = selectedVisitDate ? siteVisitsByDate[selectedVisitDate] || [] : [];

  const panel = (
    <>
      <div className="fixed inset-0 z-[9998] bg-slate-900/45" onClick={onClose} aria-hidden="true" />

      <aside
        className="fixed right-0 top-0 z-[9999] flex h-full w-full max-w-3xl flex-col border-l border-slate-200 bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="map-project-details-title"
      >
        <div className="sticky top-0 z-10 border-b border-slate-200 bg-white px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="map-project-details-title" className="text-lg font-semibold text-slate-900">
                Project Details
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Full site information, progress, and site visits
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              aria-label="Close details"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Header */}
          <section className="rounded-xl border border-slate-200 bg-gradient-to-br from-slate-50 to-blue-50 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono text-[11px] text-slate-500">{project.code}</div>
                <h3 className="mt-1 text-xl font-semibold text-slate-900">{project.title}</h3>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {regionName || '—'} · {districtName || '—'}
                  </span>
                  {project.address && <span className="text-slate-500">· {project.address}</span>}
                </div>
              </div>
              <StatusBadge value={project.status} />
            </div>

            <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
              <InfoCard icon={Activity} label="Physical Progress" value={`${progress}%`} tone="blue" />
              <InfoCard
                icon={Calendar}
                label="Duration"
                value={duration != null ? `${duration} mo` : '—'}
                tone="orange"
              />
              <InfoCard
                icon={Calendar}
                label="Work Start"
                value={formatDate(project.start_date)}
                tone="blue"
              />
              <InfoCard
                icon={Calendar}
                label="Expected End"
                value={formatDate(project.expected_end_date)}
                tone="green"
              />
            </div>
          </section>

          {/* Progress + Finance */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 p-4">
              <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Activity className="w-4 h-4 text-blue-600" />
                Physical Progress
              </h4>
              <div className="relative mx-auto mb-3 h-28 w-28">
                <svg className="h-28 w-28 -rotate-90" viewBox="0 0 36 36">
                  <path
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke="#e2e8f0"
                    strokeWidth="3"
                  />
                  <path
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="3"
                    strokeDasharray={`${Math.min(100, progress)}, 100`}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center text-xl font-bold text-slate-900">
                  {progress}%
                </div>
              </div>
              <p className="text-center text-xs text-slate-500">
                Expected completion: {formatDate(project.expected_end_date)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Banknote className="w-4 h-4 text-emerald-600" />
                Financial Snapshot
              </h4>
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Sanctioned Cost</span>
                  <span className="font-semibold tabular-nums text-slate-900">
                    {inrLakhs(project.sanctioned_cost_lakhs)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Expenditure</span>
                  <span className="font-semibold tabular-nums text-emerald-700">
                    {inrLakhs(project.expenditure_lakhs)}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{
                      width: `${Math.min(
                        100,
                        Number(project.sanctioned_cost_lakhs) > 0
                          ? (Number(project.expenditure_lakhs || 0) /
                              Number(project.sanctioned_cost_lakhs)) *
                            100
                          : 0
                      )}%`,
                    }}
                  />
                </div>
                <div className="text-xs text-slate-500">
                  Utilization:{' '}
                  {Number(project.sanctioned_cost_lakhs) > 0
                    ? Math.round(
                        (Number(project.expenditure_lakhs || 0) /
                          Number(project.sanctioned_cost_lakhs)) *
                          100
                      )
                    : 0}
                  %
                </div>
              </div>
            </div>
          </section>

          {/* Project info grid */}
          <section className="rounded-xl border border-slate-200 p-4">
            <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <FileText className="w-4 h-4 text-slate-600" />
              Project Information
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <InfoCard label="Budget Head" value={budgetHead?.name || '—'} />
              <InfoCard label="Building Type" value={buildingTypeName || '—'} />
              <InfoCard label="Contractor" value={contractorName || '—'} />
              <InfoCard label="PMC" value={pmcName || '—'} />
              <InfoCard
                label="Coordinates"
                value={
                  project.latitude != null && project.longitude != null
                    ? `${Number(project.latitude).toFixed(4)}, ${Number(project.longitude).toFixed(4)}`
                    : '—'
                }
              />
              <InfoCard
                label="Extension Days"
                value={extensionDays ? String(extensionDays) : '0'}
                tone={extensionDays > 0 ? 'rose' : 'green'}
              />
            </div>
            {project.description && (
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{project.description}</p>
            )}
          </section>

          {/* Building specs */}
          <section className="rounded-xl border border-slate-200 p-4">
            <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Building2 className="w-4 h-4 text-amber-600" />
              Building Specifications
            </h4>
            {specs.length === 0 ? (
              <p className="text-sm text-slate-500">No building specifications available.</p>
            ) : (
              <div className="space-y-3">
                {specs.map((spec) => {
                  const rows = [
                    ['Structure', spec.structure_type],
                    ['Floors', spec.floors],
                    ['Plot Area', spec.plot_area_sqm != null ? `${spec.plot_area_sqm} sq.m` : null],
                    ['Built-up Area', spec.built_up_area_sqm != null ? `${spec.built_up_area_sqm} sq.m` : null],
                    ['Foundation', spec.foundation_type],
                    ['Quarters', spec.quarters_count != null ? String(spec.quarters_count) : null],
                    [
                      'Fire Safety',
                      spec.fire_safety_compliant == null
                        ? null
                        : spec.fire_safety_compliant
                          ? 'Compliant'
                          : 'Pending',
                    ],
                    [spec.label || spec.name || null, [spec.value, spec.unit].filter(Boolean).join(' ') || spec.details],
                  ].filter(([, value]) => value);
                  return (
                    <div key={spec.id} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {rows.map(([label, value]) => (
                        <div key={`${spec.id}-${label}`} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
                          <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                            {label}
                          </div>
                          <div className="mt-1 text-sm font-medium text-slate-900">{value}</div>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Project images */}
          <section className="rounded-xl border border-slate-200 p-4">
            <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Camera className="w-4 h-4 text-blue-600" />
              Project Images ({images.length})
            </h4>
            {images.length === 0 ? (
              <p className="text-sm text-slate-500">No project images uploaded yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {images.slice(0, 6).map((img) => (
                  <div key={img.id} className="overflow-hidden rounded-lg border border-slate-200">
                    <div className="relative h-32 bg-slate-100 overflow-hidden">
                      <img
                        src={getProjectImageSrc(img)}
                        alt={img.title || img.category || 'Project photograph'}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    </div>
                    <div className="space-y-1 p-3">
                      <div className="text-sm font-medium text-slate-900">{img.title}</div>
                      <div className="text-xs text-slate-500">
                        {img.category || 'Site'} · {formatDate(img.captured_date)}
                      </div>
                      {img.caption && (
                        <div className="text-xs text-slate-600 line-clamp-2">{img.caption}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Site visits */}
          <section className="rounded-xl border border-slate-200 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Users className="w-4 h-4 text-violet-600" />
                Site Visits ({siteVisits.length})
              </h4>
              {visitDates.length > 1 && (
                <button
                  type="button"
                  onClick={() => setShowAllVisits(true)}
                  className="rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-medium text-violet-700 hover:bg-violet-100"
                >
                  Show more site visits
                </button>
              )}
            </div>

            {latestVisits.length === 0 ? (
              <p className="text-sm text-slate-500">No site visits recorded for this project.</p>
            ) : (
              <div className="space-y-3">
                {latestVisits.map((visit) => {
                  const canZoom = visit.latitude != null && visit.longitude != null && typeof onFocusVisit === 'function';
                  return (
                    <div
                      key={visit.id}
                      className={`rounded-lg border border-slate-200 bg-white px-4 py-3 ${
                        canZoom ? 'transition-colors hover:border-violet-300 hover:bg-violet-50/40' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-slate-900">
                          {visit.stage || 'Site Visit'}
                        </div>
                        <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-medium text-violet-800">
                          Site Visit Date: {formatDate(visit.visit_date)}
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600">
                        <div>
                          <span className="text-slate-400">Visited by</span>
                          <div className="font-medium text-slate-800">
                            {visit.visited_by_name || '—'}
                          </div>
                        </div>
                        <div>
                          <span className="text-slate-400">Progress</span>
                          <div className="font-medium text-slate-800">{visit.progress_pct ?? 0}%</div>
                        </div>
                        <div>
                          <span className="text-slate-400">Workforce</span>
                          <div className="font-medium text-slate-800">
                            {visit.workforce_count ?? '—'}
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                        <div className="flex flex-wrap items-center gap-3">
                          {visit.weather && (
                            <span className="inline-flex items-center gap-1">
                              <CloudSun className="w-3.5 h-3.5" />
                              {visit.weather}
                            </span>
                          )}
                          {visit.latitude != null && visit.longitude != null && (
                            <span className="inline-flex items-center gap-1 font-mono">
                              <MapPin className="w-3.5 h-3.5" />
                              {Number(visit.latitude).toFixed(4)}, {Number(visit.longitude).toFixed(4)}
                            </span>
                          )}
                        </div>
                        {canZoom && (
                          <button
                            type="button"
                            onClick={() => onFocusVisit(visit)}
                            className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-800 hover:bg-violet-100"
                          >
                            <MapPin className="w-3 h-3" />
                            Zoom to site
                          </button>
                        )}
                      </div>
                      {visit.remarks && (
                        <p className="mt-2 text-sm text-slate-700">
                          <span className="font-medium">Notes:</span> {visit.remarks}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="sticky bottom-0 border-t border-slate-200 bg-white px-5 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
          <Link
            to={`/projects/${project.id}`}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#1E3A5F] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F2540]"
          >
            Open full project
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </aside>

      {/* All site visits modal */}
      {showAllVisits && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/60 p-4">
          <div className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">All Site Visits</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select a date on the left to view visit notes and details.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAllVisits(false)}
                className="rounded-md p-2 text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[220px_1fr]">
              <div className="border-b md:border-b-0 md:border-r border-slate-200 overflow-y-auto bg-slate-50 p-3 space-y-1">
                {visitDates.map((dateKey) => {
                  const count = siteVisitsByDate[dateKey]?.length || 0;
                  const active = dateKey === selectedVisitDate;
                  return (
                    <button
                      key={dateKey}
                      type="button"
                      onClick={() => setSelectedVisitDate(dateKey)}
                      className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors ${
                        active
                          ? 'bg-[#1E3A5F] text-white'
                          : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                      }`}
                    >
                      <div className="font-medium">{formatDate(dateKey)}</div>
                      <div className={`text-[11px] ${active ? 'text-slate-200' : 'text-slate-500'}`}>
                        {count} visit{count === 1 ? '' : 's'}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="overflow-y-auto p-4 space-y-3">
                {selectedVisits.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    Select a date from the left to view its site visit details.
                  </p>
                ) : (
                  selectedVisits.map((visit) => {
                    const canZoom = visit.latitude != null && visit.longitude != null && typeof onFocusVisit === 'function';
                    return (
                      <div key={visit.id} className="rounded-lg border border-slate-200 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-sm font-semibold text-slate-900">
                            {visit.stage || 'Site Visit'}
                          </div>
                          <span className="text-xs text-slate-500">
                            {formatDate(visit.visit_date)}
                          </span>
                        </div>
                        <div className="mt-2 text-xs text-slate-600">
                          Visited by <span className="font-medium">{visit.visited_by_name || '—'}</span>
                          {' · '}
                          Progress {visit.progress_pct ?? 0}%
                          {' · '}
                          Workforce {visit.workforce_count ?? '—'}
                        </div>
                        {visit.remarks && (
                          <p className="mt-2 text-sm text-slate-700">
                            <span className="font-medium">Notes:</span> {visit.remarks}
                          </p>
                        )}
                        {canZoom && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowAllVisits(false);
                              onFocusVisit(visit);
                            }}
                            className="mt-3 inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-800 hover:bg-violet-100"
                          >
                            <MapPin className="w-3 h-3" />
                            Zoom to site
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );

  return createPortal(panel, document.body);
}
