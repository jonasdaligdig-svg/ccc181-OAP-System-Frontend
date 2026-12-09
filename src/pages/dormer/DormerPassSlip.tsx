import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useOap } from '../../context/useOap';
import type { PassSlip, PassSlipStatus } from '../../types/oap';

type PassSlipFilter = 'all' | 'pending' | 'active' | 'returned' | 'other';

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

function getEffectiveStatus(slip: PassSlip): PassSlipStatus {
  return (slip.status || slip.request_status || 'pending') as PassSlipStatus;
}

function getSlipCode(slip: PassSlip): string {
  return slip.slip_code || `PS-2026-${String(slip.pass_slip_id).padStart(4, '0')}`;
}

function getStatusDisplay(status: PassSlipStatus): string {
  switch (status) {
    case 'pending':
      return 'Pending review';
    case 'approved':
      return 'Approved';
    case 'out':
      return 'Out';
    case 'overdue':
      return 'Overdue';
    case 'returned':
      return 'Returned';
    case 'rejected':
      return 'Rejected';
  }
}

function getStatusPillClasses(status: PassSlipStatus): string {
  switch (status) {
    case 'pending':
      return 'border border-amber-200/70 bg-amber-50 text-amber-700';
    case 'approved':
      return 'border border-blue-200/70 bg-blue-50 text-blue-700';
    case 'out':
      return 'border border-indigo-200/70 bg-indigo-50 text-indigo-700';
    case 'overdue':
      return 'border border-rose-200/70 bg-rose-50 text-rose-700';
    case 'returned':
      return 'border border-emerald-200/70 bg-emerald-50 text-emerald-700';
    case 'rejected':
      return 'border border-slate-200 bg-slate-100 text-slate-600';
  }
}

function formatDateTime(isoStr?: string | null): string {
  if (!isoStr) return '—';
  const parsed = new Date(isoStr);
  if (Number.isNaN(parsed.getTime())) return isoStr.replace('T', ' · ');
  const datePart = parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timePart = parsed.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${datePart} · ${timePart}`;
}

function getDefaultDateTime(hoursFromNow: number): string {
  const d = new Date();
  d.setHours(d.getHours() + hoursFromNow, 0, 0, 0);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day}T${hh}:${mm}`;
}

const WORKFLOW_STEPS = [
  'Request submitted',
  'Personnel review',
  'Approval',
  'Departure',
  'Return',
] as const;

function getCompletedWorkflowIndex(status: PassSlipStatus): number {
  switch (status) {
    case 'pending':
      return 1;
    case 'approved':
      return 2;
    case 'out':
    case 'overdue':
      return 3;
    case 'returned':
      return 4;
    case 'rejected':
      return 1;
  }
}

export default function DormerPassSlip() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    currentUser,
    dormers,
    roomAssignments,
    beds,
    rooms,
    passSlips,
    submitDormerPassSlip,
  } = useOap();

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
    return `${getDormShortName(room.building_id)} · Room ${room.room_number}`;
  }, [dormer, roomAssignments, beds, rooms]);

  // Strict privacy filter: only the logged-in dormer's pass slips
  const myPassSlips = useMemo(() => {
    if (!dormer) return [];
    return passSlips
      .filter((p) => p.dormer_id === dormer.dormer_id)
      .sort((a, b) => b.pass_slip_id - a.pass_slip_id);
  }, [passSlips, dormer]);

  // Notifications deep-link here with ?view=list so dormers land on their pass slip statuses
  const viewParam = searchParams.get('view');
  const [viewMode, setViewMode] = useState<'form' | 'list'>(() =>
    viewParam === 'list' ? 'list' : 'form'
  );
  const [lastViewParam, setLastViewParam] = useState(viewParam);
  if (viewParam !== lastViewParam) {
    setLastViewParam(viewParam);
    if (viewParam === 'list') setViewMode('list');
  }

  const switchView = (mode: 'form' | 'list') => {
    setSubmitBanner(null);
    setViewMode(mode);
    if (searchParams.has('view')) {
      setSearchParams({}, { replace: true });
    }
  };
  const [statusFilter, setStatusFilter] = useState<PassSlipFilter>('all');
  const [departureDt, setDepartureDt] = useState(() => getDefaultDateTime(2));
  const [expectedReturnDt, setExpectedReturnDt] = useState(() => getDefaultDateTime(8));
  const [destination, setDestination] = useState('');
  const [purpose, setPurpose] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);

  // Digital pass slip & submission confirmation modal state.
  // Store only the slip id so the modal always reflects live OapContext status (and only
  // ever shows this dormer's own slips).
  const [digitalSlipId, setDigitalSlipId] = useState<number | null>(null);
  const [submittedSlipModalCode, setSubmittedSlipModalCode] = useState<string | null>(null);

  const digitalSlip = useMemo(
    () =>
      digitalSlipId === null
        ? null
        : myPassSlips.find((p) => p.pass_slip_id === digitalSlipId) ?? null,
    [digitalSlipId, myPassSlips]
  );

  // Close open modals with Escape
  useEffect(() => {
    if (digitalSlipId === null && !submittedSlipModalCode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDigitalSlipId(null);
        setSubmittedSlipModalCode(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [digitalSlipId, submittedSlipModalCode]);

  const filterCounts = useMemo(() => {
    let pending = 0;
    let active = 0;
    let returned = 0;
    let other = 0;

    for (const slip of myPassSlips) {
      const status = getEffectiveStatus(slip);
      if (status === 'pending') pending += 1;
      else if (status === 'approved' || status === 'out') active += 1;
      else if (status === 'returned') returned += 1;
      else other += 1;
    }

    return {
      all: myPassSlips.length,
      pending,
      active,
      returned,
      other,
    };
  }, [myPassSlips]);

  const filteredPassSlips = useMemo(() => {
    if (statusFilter === 'all') return myPassSlips;
    return myPassSlips.filter((slip) => {
      const status = getEffectiveStatus(slip);
      if (statusFilter === 'pending') return status === 'pending';
      if (statusFilter === 'active') return status === 'approved' || status === 'out';
      if (statusFilter === 'returned') return status === 'returned';
      return status === 'overdue' || status === 'rejected';
    });
  }, [myPassSlips, statusFilter]);

  const fullName = dormer
    ? `${dormer.first_name} ${dormer.middle_name ? `${dormer.middle_name} ` : ''}${
        dormer.last_name
      }`.trim()
    : currentUser?.username || 'Resident';

  const handleResetForm = () => {
    setDepartureDt(getDefaultDateTime(2));
    setExpectedReturnDt(getDefaultDateTime(8));
    setDestination('');
    setPurpose('');
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitBanner(null);

    if (!dormer) {
      setFormError('Unable to locate your resident profile.');
      return;
    }
    if (!departureDt || !expectedReturnDt) {
      setFormError('Please provide both departure and expected return date and time.');
      return;
    }
    if (new Date(expectedReturnDt) < new Date(departureDt)) {
      setFormError('Expected return date & time must be on or after departure.');
      return;
    }
    if (!destination.trim()) {
      setFormError('Destination is required.');
      return;
    }
    if (!purpose.trim()) {
      setFormError('Purpose of leave is required.');
      return;
    }

    const res = submitDormerPassSlip({
      dormer_id: dormer.dormer_id,
      departure_datetime: departureDt,
      expected_return_datetime: expectedReturnDt,
      destination,
      purpose,
    });

    if (!res.ok) {
      setFormError(res.error || 'Could not submit pass slip request.');
      return;
    }

    const slipCode = res.data?.slip_code || 'PS-2026';
    handleResetForm();
    setStatusFilter('all');
    setSubmitBanner(
      `Pass slip ${slipCode} submitted and sent to Dormitory Personnel for review.`
    );
    setViewMode('list');
    setSubmittedSlipModalCode(slipCode);
  };

  const filterTabs: { id: PassSlipFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: filterCounts.all },
    { id: 'pending', label: 'Pending', count: filterCounts.pending },
    { id: 'active', label: 'Approved / Out', count: filterCounts.active },
    { id: 'returned', label: 'Returned', count: filterCounts.returned },
    { id: 'other', label: 'Overdue / Rejected', count: filterCounts.other },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#152852]">Pass slip</h1>
          <p className="mt-1 text-xs text-slate-500">
            Request leave permission and view approved pass slips.
          </p>
        </div>

        {viewMode === 'form' ? (
          <button
            type="button"
            onClick={() => switchView('list')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#152852] shadow-2xs hover:bg-slate-50 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>View my pass slips ({myPassSlips.length})</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => switchView('form')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>New pass slip</span>
          </button>
        )}
      </div>

      {/* View 1: Submit Pass Slip Form */}
      {viewMode === 'form' ? (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(270px,1fr)]">
          {/* Left Card — Leave details */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs"
          >
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-base font-bold text-[#152852]">Leave details</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Complete your expected schedule, destination, and purpose of leave.
              </p>
            </div>

            {formError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{formError}</span>
              </div>
            )}

            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="dormer-departure-dt"
                    className="mb-1.5 block text-xs font-bold text-[#152852]"
                  >
                    Departure date &amp; time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="dormer-departure-dt"
                    type="datetime-local"
                    value={departureDt}
                    onChange={(e) => {
                      setDepartureDt(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3.5 py-2.5 text-xs font-medium text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="dormer-return-dt"
                    className="mb-1.5 block text-xs font-bold text-[#152852]"
                  >
                    Expected return date &amp; time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="dormer-return-dt"
                    type="datetime-local"
                    value={expectedReturnDt}
                    onChange={(e) => {
                      setExpectedReturnDt(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3.5 py-2.5 text-xs font-medium text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="dormer-destination"
                    className="text-xs font-bold text-[#152852]"
                  >
                    Destination <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[11px] text-slate-400">{destination.length}/300</span>
                </div>
                <input
                  id="dormer-destination"
                  type="text"
                  maxLength={300}
                  value={destination}
                  onChange={(e) => {
                    setDestination(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="e.g., Iligan City, Cagayan de Oro City, Naawan Town Center"
                  className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3.5 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#152852] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="dormer-purpose" className="text-xs font-bold text-[#152852]">
                    Purpose of leave <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[11px] text-slate-400">{purpose.length}/300</span>
                </div>
                <textarea
                  id="dormer-purpose"
                  rows={3}
                  maxLength={300}
                  value={purpose}
                  onChange={(e) => {
                    setPurpose(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Describe your academic errand, medical appointment, or family visit"
                  className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3.5 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#152852] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={handleResetForm}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#152852] px-5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
              >
                Submit request
              </button>
            </div>
          </form>

          {/* Right Card — Before you submit */}
          <aside className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-[#152852]">Before you submit</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              How pass slip requests are processed.
            </p>

            <div className="mt-5 space-y-4">
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#EFE6D2] bg-[#FEF9EE] text-xs font-bold text-[#152852]">
                  01
                </span>
                <div>
                  <p className="text-xs font-bold text-[#152852]">Complete your leave details</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Provide accurate departure, expected return, and destination details.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#EFE6D2] bg-[#FEF9EE] text-xs font-bold text-[#152852]">
                  02
                </span>
                <div>
                  <p className="text-xs font-bold text-[#152852]">Wait for personnel review</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Dormitory personnel verify your schedule before approving departure.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#EFE6D2] bg-[#FEF9EE] text-xs font-bold text-[#152852]">
                  03
                </span>
                <div>
                  <p className="text-xs font-bold text-[#152852]">Check your approval status</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Open My pass slips to view your digital pass slip before leaving.
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      ) : (
        /* View 2: My Pass Slips */
        <div className="space-y-4">
          {submitBanner && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{submitBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setSubmitBanner(null)}
                className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                aria-label="Dismiss"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Status Filter Bar */}
          {myPassSlips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {filterTabs.map((tab) => {
                const isActive = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      isActive
                        ? 'bg-[#152852] text-white shadow-2xs'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.25 text-[10px] font-bold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[#FEF9EE] text-[#152852]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {filteredPassSlips.length > 0 ? (
            filteredPassSlips.map((slip) => {
              const status = getEffectiveStatus(slip);
              const slipCode = getSlipCode(slip);
              const stepIdx = getCompletedWorkflowIndex(status);

              return (
                <div
                  key={slip.pass_slip_id}
                  className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-sm font-bold text-[#152852]">
                          {slipCode}
                        </span>
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getStatusPillClasses(
                            status
                          )}`}
                        >
                          {getStatusDisplay(status)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {fullName} · {assignmentLabel}
                      </p>
                    </div>

                    {(status === 'approved' || status === 'out') && (
                      <button
                        type="button"
                        onClick={() => setDigitalSlipId(slip.pass_slip_id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>View digital pass slip</span>
                      </button>
                    )}
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded-xl bg-[#FEF9EE] p-4">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Destination and purpose
                      </span>
                      <p className="mt-1 text-xs font-bold text-[#152852]">{slip.destination}</p>
                      <p className="mt-0.5 text-xs text-slate-600">{slip.purpose}</p>
                    </div>

                    <div className="rounded-xl bg-[#FEF9EE] p-4">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Departure / Expected return
                      </span>
                      <p className="mt-1 text-xs font-semibold text-slate-800">
                        Departure: {formatDateTime(slip.departure_datetime)}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-slate-800">
                        Expected return: {formatDateTime(slip.expected_return_datetime)}
                      </p>
                    </div>
                  </div>

                  {status === 'pending' && (
                    <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200/70 bg-amber-50/70 px-3.5 py-2.5 text-xs font-medium text-amber-800">
                      <Clock className="h-4 w-4 shrink-0 text-amber-600" />
                      <span>
                        Do not leave until your request is approved by dormitory personnel.
                      </span>
                    </div>
                  )}

                  {status === 'approved' && (
                    <div className="mt-3 flex items-center gap-2 rounded-xl border border-blue-200/70 bg-blue-50/70 px-3.5 py-2.5 text-xs font-medium text-blue-800">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-blue-600" />
                      <span>
                        Approved for departure. Present your digital pass slip at the dormitory
                        desk before leaving.
                      </span>
                    </div>
                  )}

                  {status === 'overdue' && (
                    <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                      <span>
                        Your expected return time has passed. Please check in with dormitory
                        personnel immediately upon arrival.
                      </span>
                    </div>
                  )}

                  {status === 'rejected' && (slip.review_notes || slip.remarks) && (
                    <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                      <span className="font-bold">Personnel note:</span>{' '}
                      {slip.review_notes || slip.remarks}
                    </div>
                  )}

                  {/* Workflow step line */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 text-[11px]">
                    {WORKFLOW_STEPS.map((label, idx) => {
                      const isReached = status !== 'rejected' && idx <= stepIdx;
                      return (
                        <div key={label} className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-semibold ${
                              isReached
                                ? 'bg-[#EEF2FA] text-[#152852]'
                                : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            {label}
                          </span>
                          {idx < WORKFLOW_STEPS.length - 1 && (
                            <span className="text-slate-300">&rarr;</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          ) : myPassSlips.length > 0 ? (
            <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-xs">
              <p className="text-sm font-bold text-[#152852]">No matching pass slips</p>
              <p className="mt-1 text-xs text-slate-500">
                You don&apos;t have any pass slips under this status filter.
              </p>
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#152852] hover:bg-slate-50 cursor-pointer"
              >
                Show all pass slips
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-100 bg-white p-10 text-center shadow-xs">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF9EE] text-[#152852]">
                <FileText className="h-5 w-5" />
              </span>
              <h3 className="mt-3 text-sm font-bold text-[#152852]">No pass slips yet</h3>
              <p className="mt-1 text-xs text-slate-500">
                Submit a pass slip request whenever you need permission to leave the dormitory.
              </p>
              <button
                type="button"
                onClick={() => switchView('form')}
                className="mt-4 rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3a75] cursor-pointer"
              >
                Create pass slip request
              </button>
            </div>
          )}
        </div>
      )}

      {/* Digital Pass Slip Modal */}
      {digitalSlip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">Digital pass slip</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Present this approved pass slip at the dormitory desk or campus gate.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDigitalSlipId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-[#FEF9EE] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Resident / Pass ID
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-900">{fullName}</p>
                  <p className="mt-0.5 font-mono text-[11px] font-semibold text-[#152852]">
                    {getSlipCode(digitalSlip)} · {assignmentLabel}
                  </p>
                </div>

                <div className="rounded-xl bg-[#FEF9EE] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Status
                  </span>
                  <div className="mt-1.5">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getStatusPillClasses(
                        getEffectiveStatus(digitalSlip)
                      )}`}
                    >
                      {getStatusDisplay(getEffectiveStatus(digitalSlip))}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#FEF9EE] p-3.5">
                <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Destination / Purpose
                </span>
                <p className="mt-1 text-xs font-bold text-slate-900">{digitalSlip.destination}</p>
                <p className="mt-0.5 text-xs text-slate-600">{digitalSlip.purpose}</p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-[#FEF9EE] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Departure
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-900">
                    {formatDateTime(digitalSlip.departure_datetime)}
                  </p>
                </div>

                <div className="rounded-xl bg-[#FEF9EE] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Expected return
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-900">
                    {formatDateTime(digitalSlip.expected_return_datetime)}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
              <button
                type="button"
                onClick={() => setDigitalSlipId(null)}
                className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
              >
                Back to my pass slips
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submission Confirmation Modal */}
      {submittedSlipModalCode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-6 text-center shadow-2xl">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#EFE6D2] bg-[#FEF9EE] text-[#152852]">
              <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            </span>

            <h3 className="mt-4 text-lg font-bold text-[#152852]">
              Pass slip request submitted
            </h3>
            <p className="mt-1 text-xs font-semibold text-amber-600">
              Pending personnel review
            </p>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              Your pass slip request ({submittedSlipModalCode}) has been recorded and sent to
              dormitory personnel for review.
            </p>

            <div className="mt-6 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setSubmittedSlipModalCode(null);
                  navigate('/dormer/dashboard');
                }}
                className="w-full rounded-xl bg-[#E2B743] px-4 py-2.5 text-xs font-bold text-[#152852] shadow-2xs transition hover:bg-[#d5a934] cursor-pointer"
              >
                Return to dashboard
              </button>
              <button
                type="button"
                onClick={() => setSubmittedSlipModalCode(null)}
                className="w-full rounded-xl px-4 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-50 hover:text-slate-700 cursor-pointer"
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