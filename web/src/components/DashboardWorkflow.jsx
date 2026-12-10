import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, CalendarDays } from 'lucide-react';
import './DashboardWorkflow.css';

const STAGES = [
  { key: 'overdue', label: 'Overdue', empty: 'No projects past their target date.' },
  { key: 'ongoing', label: 'Ongoing', empty: 'No projects in this stage.' },
  { key: 'completed', label: 'Completed', empty: 'No completed projects.' },
];

const FILTERS = [{ key: 'all', label: 'All stages' }, ...STAGES];

const businessDate = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});

const targetDateFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

function getToday() {
  const parts = Object.fromEntries(
    businessDate.formatToParts().map(({ type, value }) => [type, value])
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function getTargetDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

function groupProjects(projects) {
  const today = getToday();
  const groups = { overdue: [], ongoing: [], completed: [] };

  for (const project of projects) {
    const targetDate = getTargetDate(project.expected_end_date);
    let stage = 'ongoing';
    if (project.status === 'COMPLETED') {
      stage = 'completed';
    } else if (targetDate && project.expected_end_date < today) {
      stage = 'overdue';
    }
    groups[stage].push({ project, targetDate });
  }

  const byTargetDate = (a, b) =>
    (a.targetDate?.getTime() ?? Number.MAX_SAFE_INTEGER) -
    (b.targetDate?.getTime() ?? Number.MAX_SAFE_INTEGER);
  groups.overdue.sort(byTargetDate);
  groups.ongoing.sort(byTargetDate);

  return groups;
}

function ProjectCard({ project, targetDate, getRegionName }) {
  const progress = Math.min(100, Math.max(0, Number(project.progress_pct) || 0));

  return (
    <Link className="project-pipeline__project" to={`/projects/${project.id}`}>
      <div className="project-pipeline__project-title">
        <span>{project.title}</span>
        <ArrowUpRight size={16} aria-hidden="true" />
      </div>
      <div className="project-pipeline__project-meta">
        {project.code} <span aria-hidden="true">·</span> {getRegionName(project.region_id)}
      </div>
      <div className="project-pipeline__progress">
        <span className="project-pipeline__progress-track" aria-hidden="true">
          <span style={{ width: `${progress}%` }} />
        </span>
        <span aria-hidden="true">{progress}%</span>
        <span className="sr-only">{progress}% physical progress</span>
      </div>
      <div className="project-pipeline__date">
        <CalendarDays size={13} aria-hidden="true" />
        {targetDate ? (
          <span>
            Target <time dateTime={project.expected_end_date}>{targetDateFormat.format(targetDate)}</time>
          </span>
        ) : (
          <span>No target date</span>
        )}
      </div>
    </Link>
  );
}

export default function DashboardWorkflow({ projects, getRegionName }) {
  const [activeStage, setActiveStage] = useState('all');
  const headingId = useId();
  const projectsByStage = groupProjects(projects);
  const visibleStages = activeStage === 'all' ? STAGES : STAGES.filter(({ key }) => key === activeStage);

  return (
    <section className="project-pipeline" aria-labelledby={headingId}>
      <header className="project-pipeline__header">
        <div>
          <h2 id={headingId}>Project pipeline</h2>
          <p>Ongoing projects move to Overdue after their target date.</p>
        </div>
        <Link className="project-pipeline__all-link" to="/projects">
          All projects <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </header>

      {projects.length ? (
        <>
          <div className="project-pipeline__filters" role="group" aria-label="Filter projects by stage">
            {FILTERS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                aria-pressed={key === activeStage}
                onClick={() => setActiveStage(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="project-pipeline__lanes" data-filtered={activeStage !== 'all'}>
            {visibleStages.map(({ key, label, empty }) => {
              const items = projectsByStage[key];
              return (
                <section className="project-pipeline__lane" data-stage={key} key={key} aria-label={label}>
                  <div className="project-pipeline__lane-header">
                    <h3>
                      <span aria-hidden="true" />
                      {label}
                    </h3>
                    <span className="project-pipeline__count">
                      {items.length}
                      <span className="sr-only"> {items.length === 1 ? 'project' : 'projects'}</span>
                    </span>
                  </div>
                  {items.length ? (
                    <ul className="project-pipeline__list" role="list">
                      {items.map(({ project, targetDate }) => (
                        <li key={project.id}>
                          <ProjectCard project={project} targetDate={targetDate} getRegionName={getRegionName} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="project-pipeline__empty">{empty}</p>
                  )}
                </section>
              );
            })}
          </div>
        </>
      ) : (
        <p className="project-pipeline__empty">No projects are available in your scope.</p>
      )}
    </section>
  );
}
