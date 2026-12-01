import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CheckCheck,
  ChevronDown,
  FileText,
  HelpCircle,
  LogOut,
  Menu,
  RefreshCw,
  X,
} from 'lucide-react';
import { useOap } from '../context/useOap';

interface DormerNavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const DORMER_NAV_ITEMS: DormerNavItem[] = [
  { to: '/dormer/pass-slips', label: 'Pass slip', icon: FileText },
  { to: '/dormer/renewal', label: 'Renewal', icon: RefreshCw },
];

function getDormShortName(buildingId?: number): string {
  switch (buildingId) {
    case 1:
      return 'Dorm A';
    case 2:
      return 'Dorm B';
    case 3:
      return 'Dorm C';
    default:
      return 'Unassigned';
  }
}

function formatShortRoom(roomNumber?: string): string {
  if (!roomNumber) return '—';
  return roomNumber.replace(/^[A-Z]-/, '');
}

function formatNotifTimestamp(isoStr: string): string {
  if (!isoStr) return '';
  const parsed = new Date(isoStr);
  if (Number.isNaN(parsed.getTime())) return isoStr;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function DormerLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    currentUser,
    dormers,
    roomAssignments,
    beds,
    rooms,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    logout,
  } = useOap();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [assistModalOpen, setAssistModalOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
        setAssistModalOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const dormer = useMemo(() => {
    if (!currentUser) return undefined;
    return dormers.find(
      (d) =>
        d.user_id === currentUser.user_id ||
        d.email.toLowerCase() === currentUser.username.toLowerCase()
    );
  }, [currentUser, dormers]);

  const assignmentLabel = useMemo(() => {
    if (!dormer) return 'Unassigned';
    const active = roomAssignments.find(
      (a) => a.dormer_id === dormer.dormer_id && a.assignment_status === 'active'
    );
    if (!active) return 'Pending room assignment';
    const bed = beds.find((b) => b.bed_id === active.bed_id);
    const room = bed ? rooms.find((r) => r.room_id === bed.room_id) : undefined;
    if (!room) return 'Pending room assignment';
    return `${getDormShortName(room.building_id)} · Room ${formatShortRoom(room.room_number)}`;
  }, [dormer, roomAssignments, beds, rooms]);

  // Strict FR-21 privacy boundary: show ONLY the logged-in dormer's notifications
  const myNotifications = useMemo(() => {
    if (!currentUser) return [];
    const allowedUserIds = new Set<number>([currentUser.user_id]);
    if (dormer?.user_id) allowedUserIds.add(dormer.user_id);
    return notifications
      .filter((n) => allowedUserIds.has(n.user_id))
      .sort((a, b) => b.notification_id - a.notification_id);
  }, [notifications, currentUser, dormer]);

  const unreadCount = useMemo(
    () => myNotifications.filter((n) => !n.read_status).length,
    [myNotifications]
  );

  if (!currentUser || currentUser.role !== 'dormer') {
    return <Navigate to="/login" replace />;
  }

  const fullName = dormer
    ? `${dormer.first_name} ${dormer.middle_name ? `${dormer.middle_name} ` : ''}${
        dormer.last_name
      }`.trim()
    : currentUser.full_name || currentUser.username;

  const initials = dormer
    ? `${dormer.first_name[0] || ''}${dormer.last_name[0] || ''}`.toUpperCase()
    : fullName
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0])
        .join('')
        .toUpperCase() || 'DR';

  const currentPageLabel = location.pathname.startsWith('/dormer/profile')
    ? 'My profile'
    : DORMER_NAV_ITEMS.find((item) => location.pathname.startsWith(item.to))?.label || 'Pass slip';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#152852] text-slate-200">
      {/* Branding */}
      <div className="border-b border-white/10 px-5 py-5 text-center">
        <img
          src="/oap-logo.png"
          alt="MSUN Girls Dormitory OAP"
          className="mx-auto w-40 object-contain"
        />
        <p className="mt-2.5 text-[10px] font-bold tracking-[0.18em] text-[#E2B743] uppercase">
          DORMER PORTAL
        </p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4">
        {DORMER_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) => {
                const isMatch = isActive || location.pathname.startsWith(item.to);
                return `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs transition-colors ${
                  isMatch
                    ? 'bg-[#E2B743] font-semibold text-[#152852] shadow-sm'
                    : 'font-medium text-slate-300 hover:bg-white/10 hover:text-white'
                }`;
              }}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom Assistance + Logout */}
      <div className="space-y-2 border-t border-white/10 p-3">
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            setAssistModalOpen(true);
          }}
          className="w-full rounded-xl bg-white/8 px-3.5 py-2.5 text-left transition hover:bg-white/12 cursor-pointer"
        >
          <div className="flex items-center gap-2 text-[11px] font-semibold text-[#E2B743]">
            <HelpCircle className="h-3.5 w-3.5 shrink-0" />
            <span>Need assistance?</span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-300">Contact dormitory personnel</p>
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Log out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FFF8EB] text-slate-800">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 lg:block">{SidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0 shadow-xl">{SidebarContent}</div>
          <div
            className="flex-1 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
            role="presentation"
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header
          ref={headerRef}
          className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#EFE6D2] bg-[#FFF8EB]/95 px-4 backdrop-blur lg:px-8"
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-white lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="text-xs">
              <span className="text-slate-500">Student portal</span>
              <span className="mx-1.5 text-slate-400">/</span>
              <span className="font-semibold text-[#152852]">{currentPageLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Notifications Bell (FR-21) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative rounded-xl p-2 text-slate-600 hover:bg-white cursor-pointer"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-12 z-40 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:w-96">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-[#152852]">Notifications</h3>
                      <span className="rounded-full border border-[#EFE6D2] bg-[#FFF8EB] px-2 py-0.5 text-[11px] font-medium text-[#152852]">
                        {unreadCount} unread
                      </span>
                    </div>
                    {unreadCount > 0 && dormer && (
                      <button
                        type="button"
                        onClick={() => markAllNotificationsRead(dormer.dormer_id)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#152852] hover:underline cursor-pointer"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        <span>Mark all read</span>
                      </button>
                    )}
                  </div>

                  <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
                    {myNotifications.length > 0 ? (
                      myNotifications.map((notif) => (
                        <div
                          key={notif.notification_id}
                          className={`rounded-xl border p-3 text-xs transition ${
                            notif.read_status
                              ? 'border-slate-100 bg-slate-50/70 text-slate-600'
                              : 'border-[#E2B743]/40 bg-[#FEF9EE] text-slate-800'
                          }`}
                        >
                          <p className="font-medium leading-relaxed">{notif.message}</p>
                          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                            <span>{formatNotifTimestamp(notif.date_created)}</span>
                            {!notif.read_status && (
                              <button
                                type="button"
                                onClick={() => markNotificationRead(notif.notification_id)}
                                className="font-semibold text-[#152852] hover:underline cursor-pointer"
                              >
                                Mark as read
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                        No notifications yet.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="h-6 w-px bg-[#EFE6D2]" />

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-white cursor-pointer"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#152852] text-xs font-bold text-white">
                  {initials}
                </span>
                <span className="hidden text-xs font-semibold text-slate-700 sm:inline">
                  {fullName}
                </span>
                <ChevronDown className="h-4 w-4 text-slate-500" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-12 z-40 w-64 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                  <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#152852] text-sm font-bold text-white">
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">{fullName}</p>
                      <p className="truncate text-[11px] text-slate-500">{assignmentLabel}</p>
                      <span className="mt-1 inline-block rounded-full border border-[#EFE6D2] bg-[#FFF8EB] px-2 py-0.5 text-[10px] font-semibold text-[#152852]">
                        Dormer account
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate('/dormer/profile');
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-slate-50 cursor-pointer"
                    >
                      <div>
                        <p className="text-xs font-semibold text-slate-800">My profile</p>
                        <p className="text-[11px] text-slate-500">
                          View &amp; update personal information
                        </p>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-[#152852]" />
                    </button>
                  </div>
                  <p className="mt-2 border-t border-slate-100 pt-2 text-[10px] text-slate-400">
                    OAP · Dormer account
                  </p>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-4 lg:p-8">
          <Outlet />
        </main>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE6D2] px-4 py-3 text-[11px] text-slate-500 lg:px-8">
          <span>OAP &mdash; Occupancy Analytics Platform | MSU at Naawan</span>
          <span>Dormer portal</span>
        </footer>
      </div>

      {/* Contact Dormitory Personnel Modal */}
      {assistModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  Contact dormitory personnel
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Reach the Girls Dormitory Office for urgent inquiries or assistance.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssistModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-5 text-xs">
              <div className="rounded-xl bg-[#FEF9EE] p-3.5">
                <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Dormitory Front Desk
                </p>
                <p className="mt-1 font-bold text-[#152852]">Girls Dormitory Administration</p>
                <p className="mt-0.5 text-slate-600">MSU at Naawan Campus · Open daily 6:00 AM – 10:00 PM</p>
              </div>
              <div className="rounded-xl bg-[#FEF9EE] p-3.5">
                <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Official Email
                </p>
                <p className="mt-1 font-semibold text-[#152852]">houseparent@msunaawan.edu.ph</p>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
              <button
                type="button"
                onClick={() => setAssistModalOpen(false)}
                className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
