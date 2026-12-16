import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  KeyRound,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useOap } from '../../context/useOap';
import type { User, UserAccountStatus, UserRole } from '../../types/oap';

const ROLE_FILTER_OPTIONS = [
  'All',
  'Administrator',
  'Houseparent',
  'Student',
] as const;

const STATUS_FILTER_OPTIONS = [
  'All',
  'Active',
  'Pending invitation',
  'Deactivated',
] as const;

const DORM_ASSIGNMENT_OPTIONS = ['All dorms', 'Dorm A', 'Dorm B', 'Dorm C'] as const;
const ITEMS_PER_PAGE = 6;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type RoleFilterOption = (typeof ROLE_FILTER_OPTIONS)[number];
type StatusFilterOption = (typeof STATUS_FILTER_OPTIONS)[number];

function getRoleLabel(role: UserRole | string): string {
  switch (role) {
    case 'administrator':
    case 'management':
      return 'Administrator';
    case 'personnel':
      return 'Houseparent';
    case 'dormer':
    default:
      return 'Student';
  }
}

function getEffectiveStatus(user: User): UserAccountStatus {
  return (user.status || user.account_status || 'active') as UserAccountStatus;
}

function getStatusLabel(status: UserAccountStatus): string {
  switch (status) {
    case 'active':
      return 'Active';
    case 'pending_activation':
      return 'Pending invitation';
    case 'inactive':
      return 'Deactivated';
  }
}

function getStatusBadgeClasses(status: UserAccountStatus): string {
  switch (status) {
    case 'active':
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200/70';
    case 'pending_activation':
      return 'bg-amber-50 text-amber-700 border border-amber-200/70';
    case 'inactive':
      return 'bg-slate-100 text-slate-600 border border-slate-200';
  }
}

function deriveNameFromEmail(email: string): string {
  const local = email.split('@')[0] || 'User';
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

interface EnrichedUser {
  user: User;
  fullName: string;
  roleLabel: string;
  dormitory: string;
  effectiveStatus: UserAccountStatus;
  statusLabel: string;
  lastSignIn: string;
}

export default function UserManagement() {
  const {
    users,
    dormers,
    personnel,
    currentUser,
    createUserAccount,
    updateUserAccount,
    toggleUserStatus,
    resetUserPassword,
  } = useOap();

  // Filter & pagination state
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilterOption>('All');
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>('All');
  const [currentPage, setCurrentPage] = useState(1);

  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const roleRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);

  // Modal 1: Add user account
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addStep, setAddStep] = useState<'form' | 'done'>('form');
  const [addFullName, setAddFullName] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addRole, setAddRole] = useState<UserRole>('personnel');
  const [addDormitory, setAddDormitory] = useState<string>('Dorm A');
  const [addError, setAddError] = useState<string | null>(null);
  const [issuedTempPassword, setIssuedTempPassword] = useState('');

  // Modal 2: Manage user account (includes Deactivate & Reset password flows)
  const [manageUserId, setManageUserId] = useState<number | null>(null);
  const [manageStep, setManageStep] = useState<
    'edit' | 'deactivate_confirm' | 'reset_done' | 'saved_done' | 'deactivated_done'
  >('edit');
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editEmailError, setEditEmailError] = useState<string | null>(null);
  const [editRole, setEditRole] = useState<UserRole>('personnel');
  const [editDormitory, setEditDormitory] = useState<string>('All dorms');
  const [manageError, setManageError] = useState<string | null>(null);
  const [resetIssuedPassword, setResetIssuedPassword] = useState('');

  // Modal 3: Reactivate user account
  const [reactivateUserId, setReactivateUserId] = useState<number | null>(null);
  const [reactivateDone, setReactivateDone] = useState(false);

  // Modal 4: Roles and permissions
  const [rolesModalOpen, setRolesModalOpen] = useState(false);

  // Modal 5: Export user accounts
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportDone, setExportDone] = useState(false);

  // Close dropdowns on outside click / Escape
  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      const target = e.target as Node;
      if (roleRef.current && !roleRef.current.contains(target)) setRoleDropdownOpen(false);
      if (statusRef.current && !statusRef.current.contains(target)) setStatusDropdownOpen(false);
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setRoleDropdownOpen(false);
        setStatusDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  // Enrich user accounts with display names, roles, and dormitories
  const enrichedUsers: EnrichedUser[] = useMemo(() => {
    return users.map((user) => {
      const matchedPersonnel = personnel.find((p) => p.user_id === user.user_id);
      const matchedDormer = dormers.find(
        (d) =>
          d.user_id === user.user_id ||
          d.email.toLowerCase() === user.username.toLowerCase()
      );
      const resolvedName =
        user.full_name ||
        (matchedPersonnel
          ? `${matchedPersonnel.first_name} ${
              matchedPersonnel.middle_name ? `${matchedPersonnel.middle_name} ` : ''
            }${matchedPersonnel.last_name}`.trim()
          : matchedDormer
          ? `${matchedDormer.first_name} ${
              matchedDormer.middle_name ? `${matchedDormer.middle_name} ` : ''
            }${matchedDormer.last_name}`.trim()
          : deriveNameFromEmail(user.username));

      const effectiveStatus = getEffectiveStatus(user);
      const dormitory =
        user.assigned_dormitory || (user.role === 'administrator' ? 'All dorms' : 'Dorm A');

      return {
        user,
        fullName: resolvedName,
        roleLabel: getRoleLabel(user.role),
        dormitory,
        effectiveStatus,
        statusLabel: getStatusLabel(effectiveStatus),
        lastSignIn:
          effectiveStatus === 'pending_activation'
            ? 'Never'
            : user.last_sign_in || 'Never',
      };
    });
  }, [users, personnel, dormers]);

  // 4 Live KPI Metrics
  const kpiStats = useMemo(() => {
    const total = enrichedUsers.length;
    const active = enrichedUsers.filter((u) => u.effectiveStatus === 'active').length;
    const pending = enrichedUsers.filter(
      (u) => u.effectiveStatus === 'pending_activation'
    ).length;
    const deactivated = enrichedUsers.filter((u) => u.effectiveStatus === 'inactive').length;

    return { total, active, pending, deactivated };
  }, [enrichedUsers]);

  // Filtered user accounts
  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedUsers.filter((item) => {
      if (roleFilter !== 'All' && item.roleLabel !== roleFilter) return false;
      if (statusFilter !== 'All' && item.statusLabel !== statusFilter) return false;
      if (q) {
        const matchesName = item.fullName.toLowerCase().includes(q);
        const matchesEmail = item.user.username.toLowerCase().includes(q);
        const matchesDorm = item.dormitory.toLowerCase().includes(q);
        if (!matchesName && !matchesEmail && !matchesDorm) return false;
      }
      return true;
    });
  }, [enrichedUsers, roleFilter, statusFilter, searchQuery]);

  // Pagination (6 rows per page)
  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedUsers = filteredUsers.slice(startIdx, startIdx + ITEMS_PER_PAGE);

  const hasActiveFilters =
    roleFilter !== 'All' ||
    statusFilter !== 'All' ||
    searchQuery.trim() !== '';

  const handleResetFilters = () => {
    setRoleFilter('All');
    setStatusFilter('All');
    setSearchQuery('');
    setCurrentPage(1);
  };

  // Active modal lookups
  const managedItem = useMemo(
    () => enrichedUsers.find((u) => u.user.user_id === manageUserId) || null,
    [enrichedUsers, manageUserId]
  );
  const reactivateItem = useMemo(
    () => enrichedUsers.find((u) => u.user.user_id === reactivateUserId) || null,
    [enrichedUsers, reactivateUserId]
  );

  // Modal Handlers
  const handleOpenAddModal = () => {
    setAddFullName('');
    setAddEmail('');
    setAddRole('personnel');
    setAddDormitory('Dorm A');
    setAddError(null);
    setIssuedTempPassword('');
    setAddStep('form');
    setAddModalOpen(true);
  };

  const handleAddRoleChange = (nextRole: UserRole) => {
    setAddRole(nextRole);
    if (nextRole === 'administrator') {
      setAddDormitory('All dorms');
    } else if (addDormitory === 'All dorms') {
      setAddDormitory('Dorm A');
    }
  };

  const handleSendInvitation = () => {
    setAddError(null);
    const res = createUserAccount({
      full_name: addFullName,
      email: addEmail,
      role: addRole,
      assigned_dormitory: addRole === 'administrator' ? 'All dorms' : addDormitory,
    });
    if (!res.success) {
      setAddError(res.error || 'Could not create user account.');
      return;
    }
    setIssuedTempPassword(res.tempPassword || '');
    setAddStep('done');
  };

  const handleOpenManageModal = (item: EnrichedUser) => {
    setManageUserId(item.user.user_id);
    setEditName(item.fullName);
    setEditEmail(item.user.username);
    setEditEmailError(null);
    setEditRole(item.user.role);
    setEditDormitory(item.dormitory);
    setManageError(null);
    setResetIssuedPassword('');
    setManageStep('edit');
  };

  const handleEditRoleChange = (nextRole: UserRole) => {
    setEditRole(nextRole);
    if (nextRole === 'administrator') {
      setEditDormitory('All dorms');
    } else if (editDormitory === 'All dorms') {
      setEditDormitory('Dorm A');
    }
  };

  const handleSaveUserChanges = () => {
    if (!managedItem) return;
    setManageError(null);
    setEditEmailError(null);

    const trimmedEmail = editEmail.trim().toLowerCase();
    if (!trimmedEmail) {
      setEditEmailError('Email address is required.');
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setEditEmailError('Please enter a valid email address.');
      return;
    }

    const res = updateUserAccount(managedItem.user.user_id, {
      full_name: editName,
      email: trimmedEmail,
      role: editRole,
      assigned_dormitory: editRole === 'administrator' ? 'All dorms' : editDormitory,
    });
    if (!res.ok) {
      if (res.error && res.error.toLowerCase().includes('email')) {
        setEditEmailError(res.error);
      } else {
        setManageError(res.error || 'Could not save user changes.');
      }
      return;
    }
    setManageStep('saved_done');
  };

  const handleResetPassword = () => {
    if (!managedItem) return;
    setManageError(null);
    const res = resetUserPassword(managedItem.user.user_id);
    if (!res.success) {
      setManageError(res.error || 'Could not reset user password.');
      return;
    }
    setResetIssuedPassword(res.tempPassword || '');
    setManageStep('reset_done');
  };

  const handleConfirmDeactivate = () => {
    if (!managedItem) return;
    setManageError(null);
    const res = toggleUserStatus(managedItem.user.user_id, 'inactive');
    if (!res.ok) {
      setManageError(res.error || 'Could not deactivate account.');
      return;
    }
    setManageStep('deactivated_done');
  };

  const handleOpenReactivateModal = (item: EnrichedUser) => {
    setReactivateUserId(item.user.user_id);
    setReactivateDone(false);
  };

  const handleConfirmReactivate = () => {
    if (!reactivateItem) return;
    const res = toggleUserStatus(reactivateItem.user.user_id, 'active');
    if (res.ok) {
      setReactivateDone(true);
    }
  };

  const handleOpenExportModal = () => {
    setExportDone(false);
    setExportModalOpen(true);
  };

  const handlePrepareExport = () => {
    const headers = ['Name', 'Email', 'Role', 'Dormitory', 'Status', 'Last Sign-In'];
    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = filteredUsers.map((item) => [
      escapeCsv(item.fullName),
      escapeCsv(item.user.username),
      escapeCsv(item.roleLabel),
      escapeCsv(item.dormitory),
      escapeCsv(item.statusLabel),
      escapeCsv(item.lastSignIn),
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const todayIso = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `msun_user_accounts_${todayIso}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setExportDone(true);
  };

  const isAdministrator =
    currentUser?.role === 'administrator' ||
    (currentUser?.role as string) === 'management';
  if (!isAdministrator) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return (
    <div className="space-y-6">
      {/* 1. Header & Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#152852]">
            User Management
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Manage accounts, roles, and access to the dormitory platform.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleOpenExportModal}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            <span>Export users</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="flex items-center gap-1.5 rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#1e3a75] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add user</span>
          </button>
        </div>
      </div>

      {/* 2. 4 KPI Cards Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Users</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.total}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">All platform accounts</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Active Users</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.active}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Can access the platform</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Pending Invitations</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.pending}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Awaiting account activation</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Deactivated Users</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <XCircle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.deactivated}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Platform access disabled</p>
        </div>
      </div>

      {/* 3. Two-Column Workspace (Left ~74%, Right ~26%) */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,2.85fr)_minmax(270px,1fr)]">
        {/* Left Card — USER ACCOUNTS */}
        <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-xs">
          <div>
            {/* Card Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
              <h2 className="text-xs font-bold tracking-wider text-[#152852] uppercase">
                USER ACCOUNTS
              </h2>
              <span className="text-[11px] font-medium text-slate-400">
                {filteredUsers.length} {filteredUsers.length === 1 ? 'user' : 'users'}
              </span>
            </div>

            {/* Filter Toolbar */}
            <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50/40 px-5 py-4">
              {/* Search Input */}
              <div className="relative min-w-[200px] flex-1">
                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search by name or email..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 shadow-2xs focus:border-[#152852] focus:outline-none focus:ring-1 focus:ring-[#152852]"
                />
              </div>

              {/* Role Custom Dropdown */}
              <div ref={roleRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setRoleDropdownOpen((v) => !v);
                    setStatusDropdownOpen(false);
                  }}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                >
                  <span className="text-slate-400">Role:</span>
                  <span className="font-semibold text-slate-900">
                    {roleFilter === 'All' ? 'All roles' : roleFilter}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>
                {roleDropdownOpen && (
                  <div className="absolute left-0 top-11 z-30 w-48 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl">
                    {ROLE_FILTER_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setRoleFilter(opt);
                          setRoleDropdownOpen(false);
                          setCurrentPage(1);
                        }}
                        className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs cursor-pointer ${
                          roleFilter === opt
                            ? 'bg-[#FFF8EB] font-semibold text-[#152852]'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{opt}</span>
                        {roleFilter === opt && <Check className="h-3.5 w-3.5 text-[#152852]" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Status Custom Dropdown */}
              <div ref={statusRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setStatusDropdownOpen((v) => !v);
                    setRoleDropdownOpen(false);
                  }}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                >
                  <span className="text-slate-400">Status:</span>
                  <span className="font-semibold text-slate-900">
                    {statusFilter === 'All' ? 'All' : statusFilter}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>
                {statusDropdownOpen && (
                  <div className="absolute left-0 top-11 z-30 w-48 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl">
                    {STATUS_FILTER_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setStatusFilter(opt);
                          setStatusDropdownOpen(false);
                          setCurrentPage(1);
                        }}
                        className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs cursor-pointer ${
                          statusFilter === opt
                            ? 'bg-[#FFF8EB] font-semibold text-[#152852]'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{opt}</span>
                        {statusFilter === opt && <Check className="h-3.5 w-3.5 text-[#152852]" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Reset filters */}
              <button
                type="button"
                onClick={handleResetFilters}
                disabled={!hasActiveFilters}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#152852] transition hover:text-[#1e3a75] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset filters</span>
              </button>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] border-collapse text-left">
                <thead>
                  <tr className="bg-[#EEF2FA] text-[11px] font-bold tracking-wide text-[#152852]">
                    <th className="px-5 py-3">Name / Email</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Dormitory</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Last sign-in</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {paginatedUsers.length > 0 ? (
                    paginatedUsers.map((item) => {
                      const isDeactivated = item.effectiveStatus === 'inactive';
                      return (
                        <tr
                          key={item.user.user_id}
                          className="transition-colors hover:bg-slate-50/70"
                        >
                          <td className="px-5 py-3.5 align-top">
                            <p className="font-semibold text-slate-900">{item.fullName}</p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {item.user.username}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 align-top whitespace-nowrap font-medium text-slate-800">
                            {item.roleLabel}
                          </td>
                          <td className="px-4 py-3.5 align-top whitespace-nowrap text-slate-600">
                            {item.dormitory}
                          </td>
                          <td className="px-4 py-3.5 align-top whitespace-nowrap">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                                item.effectiveStatus
                              )}`}
                            >
                              {item.statusLabel}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 align-top whitespace-nowrap text-slate-600">
                            {item.lastSignIn}
                          </td>
                          <td className="px-5 py-3.5 align-top text-right whitespace-nowrap">
                            {isDeactivated ? (
                              <button
                                type="button"
                                onClick={() => handleOpenReactivateModal(item)}
                                className="rounded-lg bg-[#EEF2FA] px-3 py-1.5 text-[11px] font-semibold text-[#152852] transition-colors hover:bg-[#E0E7F5] cursor-pointer"
                              >
                                Reactivate
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleOpenManageModal(item)}
                                className="rounded-lg bg-[#EEF2FA] px-3 py-1.5 text-[11px] font-semibold text-[#152852] transition-colors hover:bg-[#E0E7F5] cursor-pointer"
                              >
                                Manage
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF8EB] text-[#152852]">
                            <Users className="h-5 w-5" />
                          </span>
                          <p className="mt-3 text-sm font-semibold text-slate-800">
                            No user accounts match your filters
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            Try clearing your search query or adjusting the role and status filters.
                          </p>
                          {hasActiveFilters && (
                            <button
                              type="button"
                              onClick={handleResetFilters}
                              className="mt-4 rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3a75] cursor-pointer"
                            >
                              Reset filters
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5 text-xs text-slate-500">
            <span>
              {filteredUsers.length === 0
                ? 'Showing 0 results'
                : `Showing ${startIdx + 1}–${Math.min(
                    startIdx + ITEMS_PER_PAGE,
                    filteredUsers.length
                  )} of ${filteredUsers.length} users`}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Prev
              </button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`h-7 min-w-7 rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer ${
                    safePage === page
                      ? 'bg-[#152852] text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {page}
                </button>
              ))}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        {/* Right Card — Roles & Permissions */}
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#152852]">Roles &amp; Permissions</h2>
              <p className="mt-0.5 text-xs text-slate-500">Control what each user can access.</p>
            </div>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#EFE6D2] bg-[#FFF8EB] text-[#152852]">
              <ShieldCheck className="h-4 w-4" />
            </span>
          </div>

          <div className="mt-4 space-y-2.5">
            <div className="rounded-xl bg-[#F4F7FC] p-3.5">
              <p className="text-xs font-bold text-[#152852]">Administrator</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                Full platform access, user accounts, and system settings.
              </p>
            </div>

            <div className="rounded-xl bg-[#F4F7FC] p-3.5">
              <p className="text-xs font-bold text-[#152852]">Houseparent</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                Manage residents and operations for assigned dormitories.
              </p>
            </div>

            <div className="rounded-xl bg-[#F4F7FC] p-3.5">
              <p className="text-xs font-bold text-[#152852]">Student</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                View personal records, submit requests, and track renewal status.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setRolesModalOpen(true)}
            className="mt-4 w-full rounded-xl bg-[#EEF2FA] px-3.5 py-2 text-xs font-semibold text-[#152852] transition hover:bg-[#E0E7F5] cursor-pointer"
          >
            View role permissions
          </button>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MODAL 1: Add User Account
      ───────────────────────────────────────────────────────────── */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  {addStep === 'done' ? 'User invitation sent' : 'Add user account'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {addStep === 'done'
                    ? 'The account has been created with a temporary activation password.'
                    : 'Create an invitation for dormitory staff or student access.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {addStep === 'form' ? (
              <>
                <div className="space-y-4 p-5">
                  {addError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                      {addError}
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">
                      Full name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={addFullName}
                      onChange={(e) => setAddFullName(e.target.value)}
                      placeholder="e.g. Elena Villanueva"
                      className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">
                      Email address (personal or university) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={addEmail}
                      onChange={(e) => {
                        setAddEmail(e.target.value);
                        if (addError) setAddError(null);
                      }}
                      placeholder="Enter your email"
                      className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-800">Role</label>
                      <select
                        value={addRole}
                        onChange={(e) => handleAddRoleChange(e.target.value as UserRole)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                      >
                        <option value="administrator">Administrator</option>
                        <option value="personnel">Houseparent</option>
                        <option value="dormer">Student</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-800">
                        Assigned dormitory
                      </label>
                      <select
                        value={addRole === 'administrator' ? 'All dorms' : addDormitory}
                        disabled={addRole === 'administrator'}
                        onChange={(e) => setAddDormitory(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 disabled:opacity-60 disabled:cursor-not-allowed focus:border-[#152852] focus:outline-none"
                      >
                        {DORM_ASSIGNMENT_OPTIONS.map((dorm) => (
                          <option key={dorm} value={dorm}>
                            {dorm}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Invitation
                    </span>
                    <p className="mt-1 text-xs font-medium text-slate-700">
                      Issue temporary password for first-time account activation
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setAddModalOpen(false)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSendInvitation}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Send invitation
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-4 p-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-[#152852]">User invitation sent</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      Share this temporary password with {addFullName.trim()} so she can activate
                      her account on first sign-in.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E2B743]/50 bg-[#FFF8EB] p-4 text-xs">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                      Temporary Password
                    </span>
                    <p className="mt-1 font-mono text-base font-bold text-[#152852]">
                      {issuedTempPassword}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {addEmail.trim().toLowerCase()} · {getRoleLabel(addRole)}
                    </p>
                  </div>
                </div>
                <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setAddModalOpen(false)}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Return to overview
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 2: Manage User Account
      ───────────────────────────────────────────────────────────── */}
      {managedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  {manageStep === 'deactivate_confirm'
                    ? 'Deactivate user account'
                    : manageStep === 'reset_done'
                    ? 'Send password reset'
                    : manageStep === 'saved_done'
                    ? 'User account updated'
                    : manageStep === 'deactivated_done'
                    ? 'User deactivated'
                    : 'Manage user account'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {manageStep === 'edit'
                    ? 'Update name, email address, role, assigned dormitory, or manage account access.'
                    : manageStep === 'deactivate_confirm'
                    ? 'Disable platform access for this user account.'
                    : 'The user account record has been updated.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManageUserId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {manageStep === 'edit' && (
              <>
                <div className="space-y-4 p-5">
                  {manageError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                      {manageError}
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">Name</label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="manage-user-email"
                      className="mb-1 block text-xs font-bold text-slate-800"
                    >
                      Email address (personal or university){' '}
                      <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="manage-user-email"
                      type="email"
                      value={editEmail}
                      onChange={(e) => {
                        setEditEmail(e.target.value);
                        if (editEmailError) setEditEmailError(null);
                        if (manageError) setManageError(null);
                      }}
                      placeholder="Enter your email"
                      className={`w-full rounded-xl border bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:outline-none ${
                        editEmailError
                          ? 'border-rose-400 focus:border-rose-500'
                          : 'border-slate-200 focus:border-[#152852]'
                      }`}
                    />
                    {editEmailError && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        {editEmailError}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-800">Role</label>
                      <select
                        value={editRole}
                        onChange={(e) => handleEditRoleChange(e.target.value as UserRole)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                      >
                        <option value="administrator">Administrator</option>
                        <option value="personnel">Houseparent</option>
                        <option value="dormer">Student</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-800">
                        Dormitory
                      </label>
                      <select
                        value={editRole === 'administrator' ? 'All dorms' : editDormitory}
                        disabled={editRole === 'administrator'}
                        onChange={(e) => setEditDormitory(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 disabled:opacity-60 disabled:cursor-not-allowed focus:border-[#152852] focus:outline-none"
                      >
                        {DORM_ASSIGNMENT_OPTIONS.map((dorm) => (
                          <option key={dorm} value={dorm}>
                            {dorm}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Account status
                    </span>
                    <div className="mt-1.5 flex items-center justify-between">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                          managedItem.effectiveStatus
                        )}`}
                      >
                        {managedItem.statusLabel}
                      </span>
                      {currentUser?.user_id === managedItem.user.user_id && (
                        <span className="text-[11px] font-medium text-slate-500">
                          Current signed-in session
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 p-4">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setManageError(null);
                        setManageStep('deactivate_confirm');
                      }}
                      className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                    >
                      Deactivate
                    </button>
                    <button
                      type="button"
                      onClick={handleResetPassword}
                      className="rounded-xl bg-[#EEF2FA] px-3 py-2 text-xs font-semibold text-[#152852] hover:bg-[#E0E7F5] cursor-pointer"
                    >
                      Reset password
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setManageUserId(null)}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveUserChanges}
                      className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                    >
                      Save changes
                    </button>
                  </div>
                </div>
              </>
            )}

            {manageStep === 'deactivate_confirm' && (
              <>
                <div className="space-y-4 p-5">
                  {manageError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                      {manageError}
                    </div>
                  )}

                  <div className="rounded-xl bg-[#F4F7FC] p-3.5 text-xs">
                    <p className="font-bold text-slate-900">{managedItem.fullName}</p>
                    <p className="mt-0.5 text-slate-500">
                      {managedItem.user.username} · {managedItem.roleLabel}
                    </p>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-600">
                    Deactivating this account immediately blocks platform sign-in until it is
                    reactivated by an administrator.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => {
                      setManageError(null);
                      setManageStep('edit');
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDeactivate}
                    className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-rose-700 cursor-pointer"
                  >
                    Confirm deactivate
                  </button>
                </div>
              </>
            )}

            {manageStep === 'reset_done' && (
              <>
                <div className="space-y-4 p-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF2FA] text-[#152852]">
                    <KeyRound className="h-6 w-6" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-[#152852]">Send password reset</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      A new temporary password has been issued for {managedItem.fullName}.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E2B743]/50 bg-[#FFF8EB] p-4 text-xs">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                      New Temporary Password
                    </span>
                    <p className="mt-1 font-mono text-base font-bold text-[#152852]">
                      {resetIssuedPassword}
                    </p>
                    {managedItem.user.role === 'dormer' && (
                      <p className="mt-1 text-[11px] text-slate-500">
                        Account status set to Pending invitation for password setup.
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setManageUserId(null)}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Return to overview
                  </button>
                </div>
              </>
            )}

            {(manageStep === 'saved_done' || manageStep === 'deactivated_done') && (
              <>
                <div className="space-y-4 p-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-[#152852]">
                      {manageStep === 'saved_done' ? 'User account updated' : 'User deactivated'}
                    </h4>
                    <p className="mt-1 text-xs text-slate-500">
                      {manageStep === 'saved_done'
                        ? `Changes to ${managedItem.fullName} (${managedItem.user.username}) have been saved.`
                        : 'Platform access has been disabled for this account.'}
                    </p>
                  </div>
                </div>
                <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setManageUserId(null)}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Return to overview
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 3: Reactivate User Account
      ───────────────────────────────────────────────────────────── */}
      {reactivateItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  {reactivateDone ? 'User reactivated' : 'Reactivate user account'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {reactivateDone
                    ? 'Platform access has been restored for this user account.'
                    : 'Review account details before restoring platform access.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReactivateUserId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!reactivateDone ? (
              <>
                <div className="space-y-3 p-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Name
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {reactivateItem.fullName}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Email
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {reactivateItem.user.username}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Role &amp; Dormitory
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {reactivateItem.roleLabel} · {reactivateItem.dormitory}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Current Status
                      </span>
                      <div className="mt-1.5">
                        <span className="inline-block rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                          Deactivated
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setReactivateUserId(null)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmReactivate}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Reactivate user
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-4 p-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-[#152852]">User reactivated</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      {reactivateItem.fullName} can now sign in with their credentials.
                    </p>
                  </div>
                </div>
                <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setReactivateUserId(null)}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Return to overview
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 4: Roles and Permissions
      ───────────────────────────────────────────────────────────── */}
      {rolesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">Roles and permissions</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Access rules and data visibility boundaries across user roles.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRolesModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-5">
              <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                <p className="text-xs font-bold text-[#152852]">Administrator</p>
                <p className="mt-1 text-xs text-slate-600">
                  Full platform access, user accounts, and system settings across all dormitories.
                </p>
              </div>

              <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                <p className="text-xs font-bold text-[#152852]">Houseparent</p>
                <p className="mt-1 text-xs text-slate-600">
                  Manage residents, attendance, pass slips, and operations for assigned
                  dormitories.
                </p>
              </div>

              <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                <p className="text-xs font-bold text-[#152852]">Student</p>
                <p className="mt-1 text-xs text-slate-600">
                  View personal records, submit pass slip requests, and track renewal status.
                </p>
              </div>

              <div className="rounded-xl border border-[#E2B743]/50 bg-[#FFF8EB] p-3.5">
                <span className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                  Privacy boundary
                </span>
                <p className="mt-1 text-xs font-semibold text-[#152852]">
                  Students cannot access other residents&apos; records.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
              <button
                type="button"
                onClick={() => setRolesModalOpen(false)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setRolesModalOpen(false)}
                className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
              >
                Back to users
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 5: Export User Accounts
      ───────────────────────────────────────────────────────────── */}
      {exportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  {exportDone ? 'User export ready' : 'Export user accounts'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {exportDone
                    ? 'Your user directory CSV file has been downloaded.'
                    : 'Review the export scope and privacy notice before downloading.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!exportDone ? (
              <>
                <div className="space-y-3 p-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Scope
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {filteredUsers.length} accounts · current filters
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Format
                      </span>
                      <p className="mt-1 text-xs font-bold text-[#152852]">CSV</p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Fields
                    </span>
                    <p className="mt-1 text-xs font-medium text-slate-700">
                      Name, email, role, dormitory and status
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#E2B743]/50 bg-[#FFF8EB] p-3.5">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                      Privacy
                    </span>
                    <p className="mt-1 text-xs font-semibold text-[#152852]">
                      For authorized dormitory personnel only — passwords excluded
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setExportModalOpen(false)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handlePrepareExport}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Prepare export
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-4 p-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-[#152852]">User export ready</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      Downloaded {filteredUsers.length} user records in CSV format.
                    </p>
                  </div>
                </div>
                <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setExportModalOpen(false)}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Return to overview
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
