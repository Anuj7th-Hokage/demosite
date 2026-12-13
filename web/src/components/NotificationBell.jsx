import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, CheckCircle2, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';

const PAGE_SIZE = 10;
const DROPDOWN_PREVIEW = 6;

function storageKey(userId) {
  return `msphc_notif_view_${userId || 'default'}`;
}

function loadViewState(userId) {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey(userId)) || 'null');
    const seenIds = [...new Set((parsed?.seenIds || []).map(String))].slice(-500);
    return { lastViewedAt: parsed?.lastViewedAt || null, seenIds };
  } catch {
    return { lastViewedAt: null, seenIds: [] };
  }
}

function timestampOf(value) {
  if (!value) return 0;
  const raw = String(value);
  const time = new Date(raw.includes('T') ? raw : `${raw}T12:00:00`).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function isSeen(item, viewState) {
  if ((viewState?.seenIds || []).includes(String(item.id))) return true;
  const viewedMs = viewState?.lastViewedAt ? new Date(viewState.lastViewedAt).getTime() : 0;
  if (!viewedMs || Number.isNaN(viewedMs)) return false;
  const sentMs = timestampOf(item.sent_at);
  if (!sentMs) return true;
  return sentMs <= viewedMs;
}

function formatSentAt(sentAt) {
  if (!sentAt) return 'N/A';
  return new Date(sentAt.includes('T') ? sentAt : `${sentAt}T12:00:00`)
    .toLocaleString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    .replace(',', '');
}

function statusIcon(status) {
  if (status === 'PENDING') return '⏳';
  if (status === 'FAILED') return '❌';
  return null;
}

function shortTitle(project) {
  return project?.code || 'Project';
}

function buildNotifications(data, projects) {
  const byId = new Map(projects.map((project) => [Number(project.id), project]));
  const districtName = new Map((data.districts || []).map((district) => [Number(district.id), district.name]));

  return (data.site_visits || [])
    .map((visit) => {
      const project = byId.get(Number(visit.project_id));
      if (!project) return null;
      const place = districtName.get(Number(project.district_id)) || shortTitle(project);
      return {
        id: `visit-${visit.id}`,
        subject: `${place} site · ${shortTitle(project)}`,
        body: `${visit.visited_by_name || 'Field team'} reviewed ${visit.stage || 'the site'} at ${visit.progress_pct ?? 0}%. ${visit.remarks || ''}`.trim(),
        sent_at: visit.visit_date,
        status: 'SENT',
      };
    })
    .filter(Boolean)
    .sort((a, b) => timestampOf(b.sent_at) - timestampOf(a.sent_at))
    .slice(0, DROPDOWN_PREVIEW);
}

function SeenBadge({ seen }) {
  if (seen) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Read
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-blue-700">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-500" />
      New
    </span>
  );
}

function NotificationRow({ notification, variant }) {
  const icon = statusIcon(notification.status);
  const unread = !notification.seen;
  const shell =
    variant === 'modal'
      ? 'rounded-lg border border-slate-200 p-4 transition-colors hover:bg-slate-50'
      : 'border-b border-slate-100 p-4 transition-colors hover:bg-slate-50';

  return (
    <div className={`${shell} border-l-4 ${unread ? 'border-l-blue-500 bg-blue-50/70' : 'border-l-transparent'}`}>
      <div className="flex items-start gap-3">
        <div className="shrink-0 pt-1">
          {unread ? (
            <span className="block h-2.5 w-2.5 animate-pulse rounded-full bg-blue-500 ring-2 ring-blue-200" title="Unread" />
          ) : (
            <span className="block h-2.5 w-2.5 rounded-full border-2 border-slate-300" title="Read" />
          )}
        </div>
        {icon && <span className="shrink-0 text-lg">{icon}</span>}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className={`pr-2 text-sm text-slate-900 ${unread ? 'font-semibold' : 'font-medium'}`}>
              {notification.subject}
            </p>
            <SeenBadge seen={notification.seen} />
          </div>
          {notification.body && <p className="mt-1 text-sm text-slate-600">{notification.body}</p>}
          <div className="mt-2 flex items-center gap-1.5">
            <Clock className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
            <p className="text-xs text-slate-500">
              {variant === 'modal' ? 'Sent: ' : ''}
              {formatSentAt(notification.sent_at)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function NotificationBell() {
  const { currentUser, userRole } = useAuth();
  const { data, getVisibleProjects } = useData();
  const buttonRef = useRef(null);
  const userId = currentUser?.user_id || 'default';
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [page, setPage] = useState(1);
  const [position, setPosition] = useState({ top: 0, right: 0 });
  const [viewState, setViewState] = useState(() => loadViewState(userId));

  const source = useMemo(() => {
    const projects = getVisibleProjects(userRole, currentUser);
    return buildNotifications(data, projects);
  }, [data, getVisibleProjects, userRole, currentUser]);

  const notifications = useMemo(
    () =>
      [...source]
        .map((item) => ({ ...item, seen: isSeen(item, viewState) }))
        .sort((a, b) => {
          if (a.seen !== b.seen) return a.seen ? 1 : -1;
          return timestampOf(b.sent_at) - timestampOf(a.sent_at);
        }),
    [source, viewState]
  );

  const unreadCount = notifications.filter((item) => !item.seen).length;
  const totalPages = Math.max(1, Math.ceil(notifications.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = notifications.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => {
    setViewState(loadViewState(userId));
    setOpen(false);
    setShowAll(false);
  }, [userId]);

  const placeDropdown = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPosition({
      top: rect.bottom + 8,
      right: Math.max(12, window.innerWidth - rect.right),
    });
  };

  useEffect(() => {
    if (!open) return undefined;
    placeDropdown();
    const onChange = () => placeDropdown();
    window.addEventListener('resize', onChange);
    window.addEventListener('scroll', onChange, true);
    return () => {
      window.removeEventListener('resize', onChange);
      window.removeEventListener('scroll', onChange, true);
    };
  }, [open]);

  const markAllSeen = () => {
    const next = {
      lastViewedAt: new Date().toISOString(),
      seenIds: [...new Set([...(viewState.seenIds || []), ...notifications.map((item) => String(item.id))])].slice(-500),
    };
    localStorage.setItem(storageKey(userId), JSON.stringify(next));
    setViewState(next);
  };

  const toggle = () => {
    const willOpen = !open;
    setOpen(willOpen);
    if (willOpen) markAllSeen();
  };

  const openAll = () => {
    markAllSeen();
    setPage(1);
    setOpen(false);
    setShowAll(true);
  };

  useEffect(() => {
    if (!open && !showAll) return undefined;
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      setShowAll(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, showAll]);

  const countLabel = `${notifications.length} notification${notifications.length === 1 ? '' : 's'}`;

  const dropdown = open && (
    <>
      <div className="fixed inset-0 z-[80]" onClick={() => setOpen(false)} />
      <div
        className="fixed z-[90] w-80 max-w-[calc(100vw-24px)] rounded-xl border border-slate-200 bg-white shadow-xl"
        style={{ top: position.top, right: position.right }}
        role="dialog"
        aria-label="Notifications"
      >
        <div className="border-b border-slate-200 p-4">
          <h3 className="font-semibold text-slate-900">Notifications</h3>
          <p className="text-sm text-slate-500">You have {countLabel}</p>
        </div>
        <div className="max-h-[min(32rem,70vh)] overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="p-4 text-center text-sm text-slate-500">No notifications available</div>
          ) : (
            notifications.slice(0, DROPDOWN_PREVIEW).map((notification) => (
              <NotificationRow key={notification.id} notification={notification} variant="dropdown" />
            ))
          )}
        </div>
        {notifications.length > DROPDOWN_PREVIEW && (
          <div className="border-t border-slate-200 p-3">
            <button
              type="button"
              onClick={openAll}
              className="w-full text-center text-sm font-medium text-blue-600 hover:text-blue-700"
            >
              View All Notifications ({notifications.length})
            </button>
          </div>
        )}
      </div>
    </>
  );

  const modal = showAll && (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50" onClick={() => setShowAll(false)} />
      <div
        className="relative z-[101] flex max-h-[80vh] w-full max-w-xl flex-col rounded-xl bg-white shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-label="All notifications"
      >
        <div className="flex items-center justify-between border-b border-slate-200 p-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">All Notifications</h3>
            <p className="mt-1 text-sm text-slate-500">{countLabel}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowAll(false)}
            className="rounded-lg p-2 transition-colors hover:bg-slate-100"
            aria-label="Close notifications"
          >
            <X className="h-5 w-5 text-slate-600" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {pageItems.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">No notifications available</div>
          ) : (
            <div className="space-y-4">
              {pageItems.map((notification) => (
                <NotificationRow key={notification.id} notification={notification} variant="modal" />
              ))}
            </div>
          )}
        </div>
        {totalPages > 1 && (
          <div className="flex flex-col items-center gap-3 border-t border-slate-200 p-4 sm:flex-row sm:justify-center">
            <p className="text-sm text-slate-600">
              Page {currentPage} of {totalPages}
              <span className="ml-2">({notifications.length} items)</span>
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="rounded-lg border border-slate-300 p-2 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4 text-slate-600" />
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, index) => {
                let pageNum = index + 1;
                if (totalPages > 5) {
                  if (currentPage <= 3) pageNum = index + 1;
                  else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + index;
                  else pageNum = currentPage - 2 + index;
                }
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setPage(pageNum)}
                    className={`rounded-lg px-3 py-1 text-sm transition-colors ${
                      currentPage === pageNum
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-300 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="rounded-lg border border-slate-300 p-2 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                aria-label="Next page"
              >
                <ChevronRight className="h-4 w-4 text-slate-600" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="app-icon-button relative"
        onClick={toggle}
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <Bell size={18} strokeWidth={1.8} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>
      {dropdown && createPortal(dropdown, document.body)}
      {modal && createPortal(modal, document.body)}
    </>
  );
}
