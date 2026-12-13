import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BedDouble,
  Bell,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  PieChart,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useOap } from '../context/useOap';
import NotificationPopover from './NotificationPopover';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/students', label: 'Student Management', icon: Users },
  { to: '/admin/applicants', label: 'Applicant Management', icon: UserCheck },
  { to: '/admin/rooms', label: 'Room and Bed Management', icon: BedDouble },
  { to: '/admin/occupancy', label: 'Occupancy Monitoring', icon: PieChart },
  { to: '/admin/attendance', label: 'Attendance Monitoring', icon: Clock },
  { to: '/admin/pass-slips', label: 'Pass Slip Management', icon: FileText },
  { to: '/admin/monitoring', label: 'Resident Monitoring', icon: ShieldCheck },
  { to: '/admin/renewals', label: 'Renewal Management', icon: RefreshCw },
  { to: '/admin/analytics', label: 'Analytics and Reports', icon: BarChart3 },
  { to: '/admin/users', label: 'User Management', icon: UserCog },
];

interface SearchResult {
  title: string;
  subtitle: string;
  to: string;
}

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    currentUser,
    dormers,
    rooms,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    changePassword,
    logout,
  } = useOap();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  // My Profile modal + Change Password form state
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const headerRef = useRef<HTMLElement>(null);

  const isAdministrator =
    currentUser?.role === 'administrator' ||
    (currentUser?.role as string) === 'management';
  const visibleNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => item.to !== '/admin/users' || isAdministrator),
    [isAdministrator]
  );

  const staffName = currentUser?.full_name || 'Dormitory Personnel';
  const staffInitials =
    staffName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'DP';
  const staffEmail = currentUser?.username || '—';
  const staffRoleLabel = isAdministrator ? 'Administrator' : 'Dormitory Personnel';
  const staffDormitory = currentUser?.assigned_dormitory || 'All dorms';
  const effectiveAccountStatus = currentUser?.status || currentUser?.account_status || 'active';
  const staffStatusLabel =
    effectiveAccountStatus === 'active'
      ? 'Active'
      : effectiveAccountStatus === 'pending_activation'
      ? 'Pending invitation'
      : 'Deactivated';

  const personnelNotifications = useMemo(
    () =>
      notifications
        .filter((n) => n.audience === 'personnel')
        .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.notification_id - a.notification_id),
    [notifications]
  );

  const unreadCount = useMemo(
    () => personnelNotifications.filter((n) => !n.is_read).length,
    [personnelNotifications]
  );

  // Close popovers & modals on Esc or outside click
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
        setProfileModalOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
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

  const searchResults: SearchResult[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const matchedDormers = dormers
      .filter((d) =>
        `${d.first_name} ${d.last_name} ${d.student_number}`.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .map((d) => ({
        title: `${d.first_name} ${d.last_name}`,
        subtitle: `Student Management · ${d.student_number}`,
        to: '/admin/students',
      }));
    const matchedRooms = rooms
      .filter((r) => r.room_number.toLowerCase().includes(q))
      .slice(0, 2)
      .map((r) => ({
        title: `Room ${r.room_number}`,
        subtitle: 'Room and Bed Management',
        to: '/admin/rooms',
      }));
    return [...matchedDormers, ...matchedRooms];
  }, [searchQuery, dormers, rooms]);

  const handleGo = (path: string) => {
    setSearchOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
    setMobileOpen(false);
    navigate(path);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const openProfileModal = () => {
    setProfileOpen(false);
    setCurrentPasswordInput('');
    setNewPasswordInput('');
    setConfirmPasswordInput('');
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setPasswordError(null);
    setPasswordSuccess(null);
    setProfileModalOpen(true);
  };

  const handleChangePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPasswordInput) {
      setPasswordError('Please enter your current password.');
      return;
    }
    if (newPasswordInput.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }
    if (newPasswordInput !== confirmPasswordInput) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    const result = changePassword(currentPasswordInput, newPasswordInput);
    if (!result.ok) {
      setPasswordError(result.error || 'Could not update password.');
      return;
    }

    setCurrentPasswordInput('');
    setNewPasswordInput('');
    setConfirmPasswordInput('');
    setPasswordSuccess('Your password has been updated.');
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#152852] text-slate-200">
      {/* University & OAP Branding */}
      <div className="flex items-center justify-center px-5 py-5 text-center border-b border-white/10">
        <img
          src="/oap-logo.png"
          alt="MSUN Girls Dormitory — Occupancy Analytics Platform"
          className="w-44 mx-auto object-contain"
        />
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleNavItems.map((item) => {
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
                    ? 'bg-[#E2B743] text-[#152852] font-semibold shadow-sm'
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

      {/* Logout */}
      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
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
            onKeyDown={() => {/* handled by Escape listener */}}
            role="presentation"
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header
          ref={headerRef}
          className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#EFE6D2] bg-[#FFF8EB]/95 px-4 backdrop-blur lg:px-8"
        >
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Search Input + Popover */}
            <div className="relative w-full max-w-md">
              <div
                className={`flex items-center gap-2 rounded-xl border bg-white px-3.5 py-2 shadow-2xs transition ${
                  searchOpen
                    ? 'border-[#152852] ring-2 ring-[#152852]/15'
                    : 'border-slate-200'
                }`}
              >
                <Search className="h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => {
                    setSearchOpen(true);
                    setNotifOpen(false);
                    setProfileOpen(false);
                  }}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search students, rooms, requests..."
                  className="w-full bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400"
                />
                {searchOpen && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      setSearchQuery('');
                    }}
                    className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 hover:bg-slate-200"
                  >
                    Esc
                  </button>
                )}
              </div>

              {searchOpen && (
                <div className="absolute left-0 top-12 z-40 w-full rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:w-[440px]">
                  <p className="text-sm font-semibold text-slate-900">Search the platform</p>
                  <p className="text-xs text-slate-500">
                    Find a student, room, or management page.
                  </p>

                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <p className="mb-2 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      {searchQuery.trim() ? 'Matching Results' : 'Recent Searches'}
                    </p>
                    <div className="space-y-1">
                      {(searchQuery.trim()
                        ? searchResults
                        : [
                            { title: 'Juana Dela Cruz', subtitle: 'Student Management', to: '/admin/students' },
                            { title: 'Room A-04', subtitle: 'Room and Bed Management', to: '/admin/rooms' },
                            { title: 'Maria Santos', subtitle: 'Student Management', to: '/admin/students' },
                          ]
                      ).map((item) => (
                        <button
                          key={`${item.title}-${item.subtitle}`}
                          type="button"
                          onClick={() => handleGo(item.to)}
                          className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-slate-50"
                        >
                          <div className="flex items-center gap-2.5">
                            <Clock className="h-4 w-4 text-[#152852]" />
                            <div>
                              <p className="text-xs font-semibold text-slate-800">{item.title}</p>
                              <p className="text-[11px] text-slate-500">{item.subtitle}</p>
                            </div>
                          </div>
                          <ArrowRight className="h-3.5 w-3.5 text-[#152852]" />
                        </button>
                      ))}
                      {searchQuery.trim() && searchResults.length === 0 && (
                        <p className="py-3 text-center text-xs text-slate-400">
                          No matching students or rooms found.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <p className="mb-2 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Quick Links
                    </p>
                    {[
                      { title: 'Student Management', desc: 'View residents and student records', to: '/admin/students' },
                      { title: 'Room and Bed Management', desc: 'Check rooms, beds, and availability', to: '/admin/rooms' },
                      { title: 'Pass Slip Management', desc: 'Review resident pass slip requests', to: '/admin/pass-slips' },
                    ].map((link) => (
                      <button
                        key={link.to}
                        type="button"
                        onClick={() => handleGo(link.to)}
                        className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-slate-50"
                      >
                        <div className="flex items-center gap-2.5">
                          <Search className="h-3.5 w-3.5 text-slate-400" />
                          <div>
                            <p className="text-xs font-semibold text-slate-800">{link.title}</p>
                            <p className="text-[11px] text-slate-500">{link.desc}</p>
                          </div>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 text-[#152852]" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Controls: Notifications & Profile */}
          <div className="flex items-center gap-3">
            {/* Notification Bell + Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                  setSearchOpen(false);
                }}
                aria-label="Notifications"
                className="relative rounded-xl p-2 text-slate-600 hover:bg-white cursor-pointer"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <NotificationPopover
                  notifications={personnelNotifications}
                  unreadCount={unreadCount}
                  onMarkAllRead={() => markAllNotificationsRead('personnel')}
                  onSelectNotification={(notif) => {
                    markNotificationRead(notif.notification_id);
                    handleGo(notif.target_route);
                  }}
                />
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
                  setSearchOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-white cursor-pointer"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#152852] text-xs font-bold text-white">
                  {staffInitials}
                </span>
                <span className="hidden text-xs font-semibold text-slate-700 sm:inline">
                  {staffName}
                </span>
                <ChevronDown className="h-4 w-4 text-slate-500" />
              </button>

              {profileOpen && (
                <div className="fixed left-4 right-4 top-16 z-50 w-auto sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                  <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#152852] text-sm font-bold text-white">
                      {staffInitials}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">{staffName}</p>
                      <p className="truncate text-[11px] text-slate-500">{staffEmail}</p>
                      <span className="mt-1 inline-block rounded-full bg-[#FFF8EB] border border-[#EFE6D2] px-2 py-0.5 text-[10px] font-semibold text-[#152852]">
                        {staffRoleLabel}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 space-y-1">
                    <button
                      type="button"
                      onClick={openProfileModal}
                      className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-slate-50 cursor-pointer"
                    >
                      <div>
                        <p className="text-xs font-semibold text-slate-800">My profile</p>
                        <p className="text-[11px] text-slate-500">View account &amp; change password</p>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-[#152852]" />
                    </button>
                  </div>
                  <p className="mt-2 border-t border-slate-100 pt-2 text-[10px] text-slate-400">
                    OAP · {staffRoleLabel}
                  </p>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-8">
          <Outlet />
        </main>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE6D2] px-4 py-3 text-[11px] text-slate-500 lg:px-8">
          <span>OAP — Occupancy Analytics Platform | MSU at Naawan</span>
          <span>Version 1.0.0</span>
        </footer>
      </div>

      {/* My Profile Modal */}
      {profileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#152852] text-sm font-bold text-white">
                  {staffInitials}
                </span>
                <div>
                  <h3 className="text-base font-bold text-[#152852]">My Profile</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Signed-in staff account details and password settings.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[75vh] space-y-5 overflow-y-auto p-5">
              {/* Staff Account Info */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#EFE6D2]/80 bg-[#FEF9EE] p-3">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Full Name
                  </span>
                  <p className="mt-1 text-xs font-bold text-[#152852]">{staffName}</p>
                </div>

                <div className="rounded-xl border border-[#EFE6D2]/80 bg-[#FEF9EE] p-3">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    University Email
                  </span>
                  <p className="mt-1 truncate text-xs font-semibold text-slate-800">
                    {staffEmail}
                  </p>
                </div>

                <div className="rounded-xl border border-[#EFE6D2]/80 bg-[#FEF9EE] p-3">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Role
                  </span>
                  <p className="mt-1 text-xs font-bold text-[#152852]">{staffRoleLabel}</p>
                </div>

                <div className="rounded-xl border border-[#EFE6D2]/80 bg-[#FEF9EE] p-3">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Assigned Dormitory
                  </span>
                  <p className="mt-1 text-xs font-semibold text-slate-800">{staffDormitory}</p>
                </div>

                <div className="rounded-xl border border-[#EFE6D2]/80 bg-[#FEF9EE] p-3 sm:col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Account Status
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        effectiveAccountStatus === 'active'
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border border-slate-200 bg-slate-100 text-slate-600'
                      }`}
                    >
                      {staffStatusLabel}
                    </span>
                  </div>
                </div>
              </div>

              {/* Change Password Form */}
              <form
                onSubmit={handleChangePasswordSubmit}
                noValidate
                className="space-y-3 rounded-xl border border-slate-200/80 bg-[#F4F7FC]/70 p-4"
              >
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[#152852]" />
                  <h4 className="text-xs font-bold tracking-wider text-[#152852] uppercase">
                    Change Password
                  </h4>
                </div>

                {passwordError && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                    <span>{passwordError}</span>
                  </div>
                )}

                {passwordSuccess && (
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{passwordSuccess}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="profile-current-password"
                    className="block text-xs font-semibold text-[#152852]"
                  >
                    Current password
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="profile-current-password"
                      type={showCurrentPassword ? 'text' : 'password'}
                      value={currentPasswordInput}
                      onChange={(e) => {
                        setCurrentPasswordInput(e.target.value);
                        if (passwordError) setPasswordError(null);
                        if (passwordSuccess) setPasswordSuccess(null);
                      }}
                      placeholder="Enter current password"
                      className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-3 pr-14 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#152852] focus:outline-none focus:ring-2 focus:ring-[#152852]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#152852] hover:text-[#1e3a75] cursor-pointer"
                    >
                      {showCurrentPassword ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>Hide</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          <span>Show</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="profile-new-password"
                      className="block text-xs font-semibold text-[#152852]"
                    >
                      New password
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="profile-new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPasswordInput}
                        onChange={(e) => {
                          setNewPasswordInput(e.target.value);
                          if (passwordError) setPasswordError(null);
                          if (passwordSuccess) setPasswordSuccess(null);
                        }}
                        placeholder="Min. 8 characters"
                        className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-3 pr-14 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#152852] focus:outline-none focus:ring-2 focus:ring-[#152852]/15"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#152852] hover:text-[#1e3a75] cursor-pointer"
                      >
                        {showNewPassword ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            <span>Hide</span>
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            <span>Show</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="profile-confirm-password"
                      className="block text-xs font-semibold text-[#152852]"
                    >
                      Confirm new password
                    </label>
                    <input
                      id="profile-confirm-password"
                      type={showNewPassword ? 'text' : 'password'}
                      value={confirmPasswordInput}
                      onChange={(e) => {
                        setConfirmPasswordInput(e.target.value);
                        if (passwordError) setPasswordError(null);
                        if (passwordSuccess) setPasswordSuccess(null);
                      }}
                      placeholder="Re-enter new password"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#152852] focus:outline-none focus:ring-2 focus:ring-[#152852]/15"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Update password
                  </button>
                </div>
              </form>
            </div>

            <div className="flex items-center justify-end border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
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
