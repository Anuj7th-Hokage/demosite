import React, { useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { lakhsToCrore } from '../utils/money';

const progressTicks = [0, 25, 50, 75, 100];
const chartPageSize = 4;
const valueFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const axisFormat = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });

function getBudgetTicks(regions) {
  const peak = regions.reduce((max, region) => Math.max(max, region.sanctioned, region.expenditure), 1);
  const interval = peak / 4;
  const magnitude = 10 ** Math.floor(Math.log10(interval));
  const step = Math.ceil(interval / magnitude) * magnitude;
  return [0, step, 2 * step, 3 * step, 4 * step];
}

function ChartColumn({ point, maximum, isBudget }) {
  const content = (
    <>
      <span className="dashboard-bar-area" aria-hidden="true">
        {point.values.map(({ tone, amount }) => (
          <span
            key={tone}
            className="dashboard-bar"
            data-tone={tone}
            style={{ height: `${Math.max(0, amount) / maximum * 100}%` }}
          >
            {!isBudget && <span className="dashboard-bar-value">{valueFormat.format(amount)}%</span>}
          </span>
        ))}
      </span>
      <span className="dashboard-column-name" title={point.name}>{point.name}</span>
      {isBudget ? (
        <span className="dashboard-chart-amounts">
          {point.values.map(({ tone, amount, label }) => (
            <span key={tone} data-tone={tone}>
              <span className="sr-only">{label} </span>
              ₹{valueFormat.format(amount)} Cr
            </span>
          ))}
        </span>
      ) : (
        <span className="sr-only">, {valueFormat.format(point.values[0].amount)}% complete</span>
      )}
    </>
  );

  return (
    <li className="dashboard-column">
      {point.href ? (
        <Link className="dashboard-column-label" to={point.href}>{content}</Link>
      ) : (
        <div className="dashboard-column-label">{content}</div>
      )}
    </li>
  );
}

function ColumnChart({ points, ticks, isBudget }) {
  const [requestedPage, setRequestedPage] = useState(0);
  const lastPage = Math.max(0, Math.ceil(points.length / chartPageSize) - 1);
  const page = Math.min(requestedPage, lastPage);
  const first = page * chartPageSize;
  const pagePoints = points.slice(first, first + chartPageSize);
  const maximum = ticks[ticks.length - 1];

  if (!points.length) {
    return <p className="dashboard-chart-empty">No projects in your current scope.</p>;
  }

  return (
    <div className="dashboard-chart" data-metric={isBudget ? 'budget' : 'progress'}>
      <div className="dashboard-plot">
        <div className="dashboard-axis" aria-hidden="true">
          {ticks.map((tick) => (
            <div className="dashboard-tick" key={tick} style={{ bottom: `${tick / maximum * 100}%` }}>
              <span>{isBudget ? axisFormat.format(tick) : `${tick}%`}</span>
            </div>
          ))}
        </div>
        <ul className="dashboard-columns" role="list" style={{ '--column-count': pagePoints.length }}>
          {pagePoints.map((point) => (
            <ChartColumn key={point.id} point={point} maximum={maximum} isBudget={isBudget} />
          ))}
        </ul>
      </div>
      {(isBudget || lastPage > 0) && (
        <div className="dashboard-chart-footer">
          {isBudget && (
            <>
              <div className="dashboard-budget-legend" role="group" aria-label="Budget chart legend">
                <span><span className="dashboard-legend-dot" data-tone="sanctioned" aria-hidden="true" />Sanctioned</span>
                <span><span className="dashboard-legend-dot" data-tone="expenditure" aria-hidden="true" />Expenditure</span>
              </div>
              <Link className="dashboard-reports-link" to="/reports">
                View reports <ArrowUpRight size={13} aria-hidden="true" />
              </Link>
            </>
          )}
          {lastPage > 0 && (
            <div className="dashboard-chart-pagination">
              <span aria-live="polite">{first + 1}–{first + pagePoints.length} of {points.length}</span>
              <button type="button" aria-label="Previous chart page" onClick={() => setRequestedPage(page - 1)} disabled={page === 0}>
                <ChevronLeft size={15} aria-hidden="true" />
              </button>
              <button type="button" aria-label="Next chart page" onClick={() => setRequestedPage(page + 1)} disabled={page === lastPage}>
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ProjectPerformance({ projects, regions }) {
  const [metric, setMetric] = useState('progress');
  const isBudget = metric === 'budget';
  const budgetRegions = regions.map((region) => ({
    ...region,
    sanctioned: lakhsToCrore(region.sanctioned),
    expenditure: lakhsToCrore(region.expenditure),
  }));
  const points = isBudget
    ? budgetRegions.map((region) => ({
      id: region.id,
      name: region.name,
      values: [
        { amount: region.sanctioned, label: 'Sanctioned', tone: 'sanctioned' },
        { amount: region.expenditure, label: 'Expenditure', tone: 'expenditure' },
      ],
    }))
    : projects.map((project) => ({
      id: project.id,
      name: project.name,
      href: `/projects/${project.id}`,
      values: [{ amount: project.progress, tone: 'progress' }],
    }));

  return (
    <section className="dashboard-panel dashboard-performance" aria-labelledby="dashboard-performance-title">
      <div className="dashboard-panel-heading">
        <div>
          <h2 id="dashboard-performance-title">Project performance</h2>
          <p>{isBudget ? 'Budget and expenditure by region (₹ Cr)' : 'Physical completion by project'}</p>
        </div>
        <div className="dashboard-chart-switch" role="group" aria-label="Chart metric">
          <button type="button" aria-pressed={!isBudget} onClick={() => setMetric('progress')}>Progress</button>
          <button type="button" aria-pressed={isBudget} onClick={() => setMetric('budget')}>Budget</button>
        </div>
      </div>
      <ColumnChart
        key={metric}
        points={points}
        ticks={isBudget ? getBudgetTicks(budgetRegions) : progressTicks}
        isBudget={isBudget}
      />
    </section>
  );
}

export function ProjectStatus({ total, ongoing, completed }) {
  const statuses = [
    { label: 'Ongoing', count: ongoing, color: 'var(--dashboard-ongoing)' },
    { label: 'Completed', count: completed, color: 'var(--dashboard-completed)' },
  ];
  if (total > ongoing + completed) {
    statuses.push({ label: 'Other', count: total - ongoing - completed, color: 'var(--dashboard-other)' });
  }

  let start = 0;
  const segments = total ? statuses.map(({ color, count }) => {
    const stop = start + count / total * 100;
    const segment = `${color} ${start}% ${stop}%`;
    start = stop;
    return segment;
  }) : [];
  const completionRate = total ? Math.round(completed / total * 100) : 0;

  return (
    <section className="dashboard-panel dashboard-status" aria-labelledby="dashboard-status-title">
      <div className="dashboard-panel-heading">
        <div>
          <h2 id="dashboard-status-title">Project status</h2>
          <p>Current mix of projects</p>
        </div>
      </div>
      <div className="dashboard-status-ring" style={segments.length ? { backgroundImage: `conic-gradient(${segments.join(', ')})` } : undefined}>
        <div className="dashboard-status-ring-center">
          <strong>{total ? `${completionRate}%` : '—'}</strong>
          <span>{total ? 'Completed' : 'No projects'}</span>
        </div>
      </div>
      <dl className="dashboard-status-legend">
        {statuses.map(({ label, count, color }) => (
          <div key={label}>
            <dt><span className="dashboard-legend-dot" style={{ backgroundColor: color }} aria-hidden="true" />{label}</dt>
            <dd>{valueFormat.format(count)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
