import React from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, Banknote, FolderKanban, MapPin, Wallet } from 'lucide-react';
import { ProjectPerformance, ProjectStatus } from '../components/DashboardCharts';
import DashboardWorkflow from '../components/DashboardWorkflow';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { formatLakhsAsCrore } from '../utils/money';
import './DashboardPage.css';

const countFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

function numberValue(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function summarizePortfolio(projects, getRegionName) {
  const regionalTotals = new Map();
  let ongoing = 0;
  let completed = 0;
  let progressSum = 0;
  let totalSanctioned = 0;
  let totalExpenditure = 0;

  const progressPoints = projects.map((project) => {
    const progress = Math.min(100, Math.max(0, numberValue(project.progress_pct)));
    const sanctioned = numberValue(project.sanctioned_cost_lakhs);
    const expenditure = numberValue(project.expenditure_lakhs);
    const regionKey = String(project.region_id);
    if (!regionalTotals.has(regionKey)) {
      regionalTotals.set(regionKey, {
        id: regionKey,
        name: getRegionName(project.region_id),
        sanctioned: 0,
        expenditure: 0,
      });
    }
    const region = regionalTotals.get(regionKey);
    region.sanctioned += sanctioned;
    region.expenditure += expenditure;

    if (project.status === 'ONGOING') ongoing += 1;
    if (project.status === 'COMPLETED') completed += 1;
    progressSum += progress;
    totalSanctioned += sanctioned;
    totalExpenditure += expenditure;

    return { id: project.id, name: project.title, progress };
  });

  return {
    ongoing,
    completed,
    progressPoints,
    regions: [...regionalTotals.values()],
    totalSanctioned,
    totalExpenditure,
    averageProgress: projects.length ? Math.round(progressSum / projects.length) : 0,
    utilization: totalSanctioned > 0 ? Math.round(totalExpenditure / totalSanctioned * 100) : null,
  };
}

function MetricCard({ label, value, unit, caption, icon: Icon, tone }) {
  return (
    <article className="dashboard-metric" data-tone={tone}>
      <div className="dashboard-metric-label">
        <span className="dashboard-metric-icon" aria-hidden="true"><Icon size={18} /></span>
        <h2>{label}</h2>
      </div>
      <div className="dashboard-metric-value">
        {value}{unit && <abbr className="dashboard-metric-unit" title="crore"> {unit}</abbr>}
      </div>
      <p>{caption}</p>
    </article>
  );
}

export default function DashboardPage() {
  const { userRole, currentUser } = useAuth();
  const { data, getVisibleProjects, getRegionName } = useData();
  const projects = getVisibleProjects(userRole, currentUser);
  const portfolio = summarizePortfolio(projects, getRegionName);
  const projectIds = new Set(projects.map(({ id }) => String(id)));
  const visits = (data.site_visits ?? []).filter((visit) => projectIds.has(String(visit.project_id))).length;

  return (
    <div className="executive-dashboard">
      <header className="dashboard-intro">
        <div>
          <h1>Executive dashboard</h1>
          <p>Track project delivery, deadlines, and budget use.</p>
        </div>
        <div className="dashboard-intro-actions">
          <Link to="/home" className="dashboard-action">
            <MapPin size={16} aria-hidden="true" />
            Site map
          </Link>
          <Link to="/projects" className="dashboard-action dashboard-action-primary">
            View projects
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </header>

      <section className="dashboard-metrics" aria-label="Key performance indicators">
        <MetricCard
          label="Total projects"
          value={countFormat.format(projects.length)}
          caption={`${portfolio.ongoing} ongoing · ${portfolio.completed} completed`}
          icon={FolderKanban}
          tone="teal"
        />
        <MetricCard
          label="Average progress"
          value={`${portfolio.averageProgress}%`}
          caption={`${visits} site ${visits === 1 ? 'visit' : 'visits'} logged`}
          icon={Activity}
          tone="blue"
        />
        <MetricCard
          label="Sanctioned budget"
          value={formatLakhsAsCrore(portfolio.totalSanctioned).replace(/ Cr$/, '')}
          unit="Cr"
          caption={`Across ${portfolio.regions.length} ${portfolio.regions.length === 1 ? 'region' : 'regions'}`}
          icon={Wallet}
          tone="amber"
        />
        <MetricCard
          label="Total expenditure"
          value={formatLakhsAsCrore(portfolio.totalExpenditure).replace(/ Cr$/, '')}
          unit="Cr"
          caption={portfolio.utilization === null ? 'No sanctioned budget' : `${portfolio.utilization}% of sanctioned budget`}
          icon={Banknote}
          tone="violet"
        />
      </section>

      <div className="dashboard-insights">
        <ProjectPerformance projects={portfolio.progressPoints} regions={portfolio.regions} />
        <ProjectStatus total={projects.length} ongoing={portfolio.ongoing} completed={portfolio.completed} />
      </div>

      <DashboardWorkflow projects={projects} getRegionName={getRegionName} />
    </div>
  );
}
