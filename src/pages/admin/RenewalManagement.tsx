import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  FileText,
  Pencil,
  Printer,
  RotateCcw,
  Search,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useOap } from '../../context/useOap';
import type {
  AttendanceRecord,
  Bed,
  Dormer,
  MonitoringRecord,
  PassSlip,
  RenewalAcademicTerm,
  RenewalRequest,
  RenewalStatus,
  Room,
  RoomAssignment,
} from '../../types/oap';

const ACADEMIC_TERMS: RenewalAcademicTerm[] = [
  '2nd Sem · AY 2026–27',
  '1st Sem · AY 2026–27',
];
const DORMITORY_OPTIONS = ['All', 'Dorm A', 'Dorm B', 'Dorm C'] as const;
const STATUS_FILTER_OPTIONS = [
  'All',
  'Pending review',
  'Approved',
  'Incomplete',
  'Rejected',
] as const;
const ITEMS_PER_PAGE = 6;

type ReminderTargetGroup = 'incomplete' | 'not_applied' | 'all_pending';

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

function formatShortRoomNumber(roomNumber?: string): string {
  if (!roomNumber) return '—';
  return roomNumber.replace(/^[A-Z]-/, '');
}

function getEffectiveStatus(req: RenewalRequest): RenewalStatus {
  return (req.status || req.renewal_status || 'pending') as RenewalStatus;
}

function getEffectiveTerm(req: RenewalRequest): string {
  return req.academic_term || req.renewal_period || '2nd Sem · AY 2026–27';
}

function getStatusLabel(status: RenewalStatus): string {
  switch (status) {
    case 'pending':
      return 'Pending review';
    case 'approved':
      return 'Approved';
    case 'incomplete':
      return 'Incomplete';
    case 'rejected':
      return 'Rejected';
  }
}

function getStatusBadgeClasses(status: RenewalStatus): string {
  switch (status) {
    case 'pending':
      return 'bg-amber-50 text-amber-700 border border-amber-200/70';
    case 'approved':
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200/70';
    case 'incomplete':
      return 'bg-rose-50 text-rose-700 border border-rose-200/70';
    case 'rejected':
      return 'bg-slate-100 text-slate-600 border border-slate-200';
  }
}

function formatDateTime(isoStr?: string | null): string {
  if (!isoStr) return '—';
  const hasTime = isoStr.includes('T') || isoStr.includes(':');
  const parsed = new Date(hasTime ? isoStr : `${isoStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoStr.replace('T', ' · ');
  const datePart = parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  if (!hasTime) return datePart;
  const timePart = parsed.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${datePart} · ${timePart}`;
}

function formatTermSubtitle(term: RenewalAcademicTerm): string {
  if (term === '2nd Sem · AY 2026–27') return '2nd semester · AY 2026–27';
  return '1st semester · AY 2026–27';
}

function formatDateOnly(isoStr: string): string {
  if (!isoStr) return '—';
  const parsed = new Date(`${isoStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoStr;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function computeDaysLeftLabel(deadlineIso: string, status: 'open' | 'closed'): string {
  if (status === 'closed') return 'Period closed';
  const parts = deadlineIso.split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return 'Open';
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const deadlineStart = new Date(parts[0], parts[1] - 1, parts[2]).getTime();
  const diffDays = Math.ceil((deadlineStart - todayStart) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'Deadline passed';
  if (diffDays === 0) return 'Closes today';
  if (diffDays === 1) return '1 day left';
  return `${diffDays} days left`;
}

interface EnrichedRenewal {
  request: RenewalRequest;
  dormer?: Dormer;
  studentName: string;
  studentNumber: string;
  assignment?: RoomAssignment;
  bed?: Bed;
  room?: Room;
  dormName: string;
  roomNumber: string;
  roomShort: string;
  bedNumber: string;
  dormRoomDisplay: string;
  fullAssignmentLabel: string;
  effectiveTerm: string;
  effectiveStatus: RenewalStatus;
  submittedAt: string;
  reviewerName: string;
}

interface ResidentHistorySummaryData {
  presentCount: number;
  absentCount: number;
  totalAttendance: number;
  attendanceRate: number;
  consecutiveAbsences: number;
  totalSlips: number;
  overdueCount: number;
  monitoringCount: number;
  recentNotes: Array<{
    id: number;
    label: string;
    date: string;
    note: string;
  }>;
}

function buildResidentHistorySummary(
  dormerId: number,
  attendanceRecords: AttendanceRecord[],
  passSlips: PassSlip[],
  monitoringRecords: MonitoringRecord[]
): ResidentHistorySummaryData {
  const logs = attendanceRecords
    .filter((r) => r.dormer_id === dormerId)
    .sort((a, b) => b.attendance_date.localeCompare(a.attendance_date));

  const presentCount = logs.filter((r) => r.attendance_status === 'present').length;
  const absentCount = logs.filter((r) => r.attendance_status === 'absent').length;
  const totalAttendance = logs.length;
  const attendanceRate =
    totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 0;

  let consecutiveAbsences = 0;
  for (const log of logs) {
    if (log.attendance_status === 'absent') {
      consecutiveAbsences += 1;
    } else {
      break;
    }
  }

  const dormerSlips = passSlips.filter((p) => p.dormer_id === dormerId);
  const overdueCount = dormerSlips.filter((p) => {
    const isMarkedOverdue = p.status === 'overdue' || p.request_status === 'overdue';
    const isLateReturn =
      Boolean(p.actual_return_datetime) &&
      Boolean(p.expected_return_datetime) &&
      new Date(p.actual_return_datetime!).getTime() >
        new Date(p.expected_return_datetime).getTime();
    return isMarkedOverdue || isLateReturn;
  }).length;

  const dormerMonitoring = monitoringRecords
    .filter((m) => m.dormer_id === dormerId)
    .sort((a, b) => b.monitoring_id - a.monitoring_id);

  const recentNotes = dormerMonitoring.slice(0, 2).map((m) => {
    const rawNote = (m.description || m.next_action || m.monitoring_type || '').trim();
    const shortNote = rawNote.length > 90 ? `${rawNote.slice(0, 87)}...` : rawNote;
    return {
      id: m.monitoring_id,
      label: m.monitoring_type || 'Monitoring note',
      date: formatDateOnly(m.record_date),
      note: shortNote,
    };
  });

  return {
    presentCount,
    absentCount,
    totalAttendance,
    attendanceRate,
    consecutiveAbsences,
    totalSlips: dormerSlips.length,
    overdueCount,
    monitoringCount: dormerMonitoring.length,
    recentNotes,
  };
}

function ResidentHistorySummary({ summary }: { summary: ResidentHistorySummaryData }) {
  const hasConsecutiveAbsenceAlert = summary.consecutiveAbsences >= 3;
  const hasOverdue = summary.overdueCount > 0;

  return (
    <div className="space-y-1.5">
      <div className="rounded-xl border border-[#EFE6D2] bg-[#FFF8EB]/70 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold tracking-wider text-[#152852] uppercase">
            Resident history summary (Decision support)
          </span>
        </div>

        {/* Attendance */}
        <div
          className={`rounded-lg border px-3 py-2 text-xs ${
            hasConsecutiveAbsenceAlert
              ? 'border-amber-200 bg-amber-50 text-amber-900'
              : 'border-slate-200/70 bg-white text-slate-700'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="font-semibold text-[#152852]">Attendance:</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`font-semibold ${
                  hasConsecutiveAbsenceAlert ? 'text-amber-800' : 'text-slate-800'
                }`}
              >
                {summary.presentCount} present / {summary.absentCount} absent (
                {summary.attendanceRate}% rate)
              </span>
              {hasConsecutiveAbsenceAlert && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  <AlertTriangle className="h-3 w-3" />
                  {summary.consecutiveAbsences} consecutive absences
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Pass Slips & Returns */}
        <div
          className={`rounded-lg border px-3 py-2 text-xs ${
            hasOverdue
              ? 'border-rose-200 bg-rose-50/80 text-rose-900'
              : 'border-slate-200/70 bg-white text-slate-700'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="font-semibold text-[#152852]">Pass Slips &amp; Returns:</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium text-slate-700">
                {summary.totalSlips} total pass {summary.totalSlips === 1 ? 'slip' : 'slips'},
              </span>
              {hasOverdue ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                  {summary.overdueCount} overdue / late{' '}
                  {summary.overdueCount === 1 ? 'return' : 'returns'}
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  No late returns
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Monitoring & Conduct Records */}
        <div className="rounded-lg border border-slate-200/70 bg-white px-3 py-2 text-xs text-slate-700">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="font-semibold text-[#152852]">
              Monitoring &amp; Conduct Records:
            </span>
            {summary.monitoringCount > 0 ? (
              <span className="font-semibold text-slate-800">
                {summary.monitoringCount}{' '}
                {summary.monitoringCount === 1 ? 'entry' : 'entries'} recorded
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                No incidents recorded
              </span>
            )}
          </div>
          {summary.recentNotes.length > 0 && (
            <ul className="mt-1.5 space-y-1 border-t border-slate-100 pt-1.5">
              {summary.recentNotes.map((item) => (
                <li key={item.id} className="text-[11px] leading-snug text-slate-600">
                  <span className="font-semibold text-slate-700">{item.label}</span>
                  <span className="text-slate-400"> ({item.date}): </span>
                  <span>{item.note}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <p className="px-0.5 text-[11px] text-slate-500">
        Consolidated resident history for decision support. Final renewal decisions remain under
        Dormitory Management.
      </p>
    </div>
  );
}

export default function RenewalManagement() {
  const {
    renewalRequests,
    renewalPeriod,
    dormers,
    rooms,
    beds,
    roomAssignments,
    personnel,
    attendanceRecords,
    passSlips,
    monitoringRecords,
    reviewRenewalRequest,
    sendRenewalReminders,
    updateRenewalPeriod,
  } = useOap();

  // Filters & Academic Term
  const [selectedTerm, setSelectedTerm] = useState<RenewalAcademicTerm>('2nd Sem · AY 2026–27');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDorm, setSelectedDorm] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [currentPage, setCurrentPage] = useState(1);

  // Dropdown visibility
  const [termDropdownOpen, setTermDropdownOpen] = useState(false);
  const [dormDropdownOpen, setDormDropdownOpen] = useState(false);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);

  const termRef = useRef<HTMLDivElement>(null);
  const dormRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);

  // Modal 1: Review renewal
  const [reviewRenewalId, setReviewRenewalId] = useState<number | null>(null);
  const [reviewStep, setReviewStep] = useState<
    'review' | 'request_completion' | 'approved_done' | 'completion_done'
  >('review');
  const [reviewNote, setReviewNote] = useState('');
  const [missingEnrollment, setMissingEnrollment] = useState(false);
  const [pendingClearance, setPendingClearance] = useState(false);
  const [enrollmentReqNote, setEnrollmentReqNote] = useState('');
  const [clearanceReqNote, setClearanceReqNote] = useState('');
  const [completionSummaryNote, setCompletionSummaryNote] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Modal 2: Renewal details
  const [detailRenewalId, setDetailRenewalId] = useState<number | null>(null);

  // Modal 3: Export renewal report
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportStep, setExportStep] = useState<'form' | 'done'>('form');
  const [exportFormat, setExportFormat] = useState<'pdf' | 'csv'>('csv');

  // Modal 4: Send renewal reminders
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [reminderStep, setReminderStep] = useState<'form' | 'done'>('form');
  const [reminderTarget, setReminderTarget] = useState<ReminderTargetGroup>('incomplete');
  const [sentReminderCount, setSentReminderCount] = useState(0);

  // Modal 5: Edit renewal period
  const [editPeriodModalOpen, setEditPeriodModalOpen] = useState(false);
  const [editPeriodStep, setEditPeriodStep] = useState<'form' | 'done'>('form');
  const [editOpensDate, setEditOpensDate] = useState(renewalPeriod.opens_date);
  const [editDeadlineDate, setEditDeadlineDate] = useState(renewalPeriod.deadline_date);
  const [editStatus, setEditStatus] = useState<'open' | 'closed'>(renewalPeriod.status);
  const [editPeriodError, setEditPeriodError] = useState<string | null>(null);

  // Close dropdowns on outside click / Escape
  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      const target = e.target as Node;
      if (termRef.current && !termRef.current.contains(target)) setTermDropdownOpen(false);
      if (dormRef.current && !dormRef.current.contains(target)) setDormDropdownOpen(false);
      if (statusRef.current && !statusRef.current.contains(target)) setStatusDropdownOpen(false);
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setTermDropdownOpen(false);
        setDormDropdownOpen(false);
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

  // Active assigned residents count for Renewal Period progress bar
  const activeAssignedResidents = useMemo(() => {
    const active = roomAssignments.filter((a) => a.assignment_status === 'active');
    return active
      .map((assignment) => {
        const dormer = dormers.find((d) => d.dormer_id === assignment.dormer_id);
        return dormer ? { assignment, dormer } : null;
      })
      .filter((x): x is { assignment: RoomAssignment; dormer: Dormer } => x !== null);
  }, [roomAssignments, dormers]);

  // Enrich renewal requests for the selected academic term
  const termRenewals: EnrichedRenewal[] = useMemo(() => {
    return renewalRequests
      .filter((req) => getEffectiveTerm(req) === selectedTerm)
      .map((request) => {
        const dormer = dormers.find((d) => d.dormer_id === request.dormer_id);
        const assignment = roomAssignments.find(
          (a) => a.dormer_id === request.dormer_id && a.assignment_status === 'active'
        );
        const bed = assignment ? beds.find((b) => b.bed_id === assignment.bed_id) : undefined;
        const room = bed ? rooms.find((r) => r.room_id === bed.room_id) : undefined;
        const dormName = room ? getDormShortName(room.building_id) : 'Unassigned';
        const roomNumber = room?.room_number || 'Unassigned';
        const roomShort = formatShortRoomNumber(roomNumber);
        const bedNumber = bed?.bed_number || '—';
        const studentName = dormer
          ? `${dormer.first_name} ${dormer.middle_name ? `${dormer.middle_name} ` : ''}${
              dormer.last_name
            }`.trim()
          : `Resident #${request.dormer_id}`;
        const reviewer = request.reviewed_by
          ? personnel.find((p) => p.personnel_id === request.reviewed_by)
          : undefined;
        const reviewerName = reviewer
          ? `${reviewer.first_name} ${reviewer.last_name}`
          : 'Dormitory Personnel';

        return {
          request,
          dormer,
          studentName,
          studentNumber: dormer?.student_number || '—',
          assignment,
          bed,
          room,
          dormName,
          roomNumber,
          roomShort,
          bedNumber,
          dormRoomDisplay: room ? `${dormName} / ${roomShort}` : 'Unassigned',
          fullAssignmentLabel: room ? `${dormName} / ${roomShort} / ${bedNumber}` : 'Unassigned',
          effectiveTerm: getEffectiveTerm(request),
          effectiveStatus: getEffectiveStatus(request),
          submittedAt: request.submitted_at || request.submission_date,
          reviewerName,
        };
      })
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }, [renewalRequests, selectedTerm, dormers, roomAssignments, beds, rooms, personnel]);

  // 4 Live KPI metrics for selected term
  const kpiStats = useMemo(() => {
    const total = termRenewals.length;
    const approved = termRenewals.filter((r) => r.effectiveStatus === 'approved').length;
    const pending = termRenewals.filter((r) => r.effectiveStatus === 'pending').length;
    const incomplete = termRenewals.filter((r) => r.effectiveStatus === 'incomplete').length;
    const approvedPct = total > 0 ? Math.round((approved / total) * 100) : 0;

    return {
      total,
      approved,
      pending,
      incomplete,
      approvedPct,
    };
  }, [termRenewals]);

  // Renewal Period progress bar stats
  const periodStats = useMemo(() => {
    const totalResidents = activeAssignedResidents.length;
    const appliedDormerIds = new Set(termRenewals.map((r) => r.request.dormer_id));
    const applied = activeAssignedResidents.filter((r) =>
      appliedDormerIds.has(r.dormer.dormer_id)
    ).length;
    const pct = totalResidents > 0 ? Math.round((applied / totalResidents) * 100) : 0;
    const isActiveConfigTerm = selectedTerm === renewalPeriod.academic_term;
    if (isActiveConfigTerm) {
      return {
        applied,
        totalResidents,
        pct,
        isOpen: renewalPeriod.status === 'open',
        opensLabel: formatDateOnly(renewalPeriod.opens_date),
        deadlineLabel: formatDateOnly(renewalPeriod.deadline_date),
        daysLeftText: computeDaysLeftLabel(renewalPeriod.deadline_date, renewalPeriod.status),
      };
    }
    return {
      applied,
      totalResidents,
      pct,
      isOpen: false,
      opensLabel: 'Jul 1, 2026',
      deadlineLabel: 'Jul 31, 2026',
      daysLeftText: 'Period closed',
    };
  }, [activeAssignedResidents, termRenewals, selectedTerm, renewalPeriod]);

  // Reminder recipient previews for selected term
  const reminderPreview = useMemo(() => {
    const incompleteList = termRenewals
      .filter((r) => r.effectiveStatus === 'incomplete')
      .map((r) => r.studentName);
    const allPendingList = termRenewals
      .filter((r) => r.effectiveStatus === 'pending' || r.effectiveStatus === 'incomplete')
      .map((r) => r.studentName);
    const appliedIds = new Set(termRenewals.map((r) => r.request.dormer_id));
    const notAppliedList = activeAssignedResidents
      .filter((r) => !appliedIds.has(r.dormer.dormer_id))
      .map((r) =>
        `${r.dormer.first_name} ${r.dormer.middle_name ? `${r.dormer.middle_name} ` : ''}${
          r.dormer.last_name
        }`.trim()
      );

    return {
      incomplete: incompleteList,
      not_applied: notAppliedList,
      all_pending: allPendingList,
    };
  }, [termRenewals, activeAssignedResidents]);

  // Filtered table rows
  const filteredRenewals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return termRenewals.filter((item) => {
      if (selectedDorm !== 'All' && item.dormName !== selectedDorm) return false;
      if (selectedStatus !== 'All') {
        const expectedLabel = getStatusLabel(item.effectiveStatus);
        if (expectedLabel !== selectedStatus) return false;
      }
      if (q) {
        const matchesName = item.studentName.toLowerCase().includes(q);
        const matchesId = item.studentNumber.toLowerCase().includes(q);
        const matchesRoom =
          item.roomNumber.toLowerCase().includes(q) ||
          item.roomShort.toLowerCase().includes(q) ||
          item.dormRoomDisplay.toLowerCase().includes(q);
        if (!matchesName && !matchesId && !matchesRoom) return false;
      }
      return true;
    });
  }, [termRenewals, selectedDorm, selectedStatus, searchQuery]);

  // Pagination (6 per page)
  const totalPages = Math.max(1, Math.ceil(filteredRenewals.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedRenewals = filteredRenewals.slice(startIdx, startIdx + ITEMS_PER_PAGE);

  const hasActiveFilters =
    selectedDorm !== 'All' || selectedStatus !== 'All' || searchQuery.trim() !== '';

  const handleResetFilters = () => {
    setSelectedDorm('All');
    setSelectedStatus('All');
    setSearchQuery('');
    setCurrentPage(1);
  };

  // Active modal lookups
  const reviewItem = useMemo(
    () => termRenewals.find((r) => r.request.renewal_id === reviewRenewalId) || null,
    [termRenewals, reviewRenewalId]
  );
  const detailItem = useMemo(
    () => termRenewals.find((r) => r.request.renewal_id === detailRenewalId) || null,
    [termRenewals, detailRenewalId]
  );

  // Modal Handlers
  const handleOpenReviewModal = (item: EnrichedRenewal) => {
    setReviewRenewalId(item.request.renewal_id);
    setReviewNote(item.request.review_note || item.request.assessment_notes || '');
    setMissingEnrollment(item.request.enrollment_certificate_status === 'missing');
    setPendingClearance(item.request.dormitory_clearance_status === 'pending');
    setEnrollmentReqNote(
      item.request.enrollment_certificate_status === 'missing'
        ? 'Please upload your signed Certificate of Enrollment.'
        : ''
    );
    setClearanceReqNote(
      item.request.dormitory_clearance_status === 'pending'
        ? 'Complete dormitory clearance inspection with house parent.'
        : ''
    );
    setCompletionSummaryNote(
      item.request.review_note || 'Please submit the missing renewal requirement(s) listed below.'
    );
    setReviewError(null);
    setReviewStep('review');
  };

  const handleApproveRenewal = () => {
    if (!reviewItem) return;
    setReviewError(null);
    const res = reviewRenewalRequest(
      reviewItem.request.renewal_id,
      'approved',
      reviewNote.trim() || 'Renewal approved by Dormitory Personnel.'
    );
    if (!res.ok) {
      setReviewError(res.error || 'Could not approve renewal.');
      return;
    }
    setReviewStep('approved_done');
  };

  const handleSendCompletionRequest = () => {
    if (!reviewItem) return;
    if (!completionSummaryNote.trim() && !enrollmentReqNote.trim() && !clearanceReqNote.trim()) {
      setReviewError('Please specify what requirement or note the student needs to complete.');
      return;
    }
    setReviewError(null);
    const res = reviewRenewalRequest(
      reviewItem.request.renewal_id,
      'incomplete',
      completionSummaryNote.trim(),
      {
        missingEnrollment,
        pendingClearance,
        enrollmentNote: missingEnrollment ? enrollmentReqNote : undefined,
        clearanceNote: pendingClearance ? clearanceReqNote : undefined,
      }
    );
    if (!res.ok) {
      setReviewError(res.error || 'Could not send completion request.');
      return;
    }
    setReviewStep('completion_done');
  };

  const handleOpenExportModal = () => {
    setExportFormat('csv');
    setExportStep('form');
    setExportModalOpen(true);
  };

  const handlePrepareReport = () => {
    if (exportFormat === 'csv') {
      const headers = [
        'Academic Term',
        'Student Name',
        'Student ID',
        'Dorm / Room / Bed',
        'Submitted',
        'Enrollment Certificate',
        'Dormitory Clearance',
        'Status',
        'Review Note',
      ];
      const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
      const rows = filteredRenewals.map((item) => [
        escapeCsv(item.effectiveTerm),
        escapeCsv(item.studentName),
        escapeCsv(item.studentNumber),
        escapeCsv(item.fullAssignmentLabel),
        escapeCsv(formatDateTime(item.submittedAt)),
        escapeCsv(
          item.request.enrollment_certificate_status === 'verified' ? 'Verified' : 'Missing'
        ),
        escapeCsv(
          item.request.dormitory_clearance_status === 'verified' ? 'Verified' : 'Pending'
        ),
        escapeCsv(getStatusLabel(item.effectiveStatus)),
        escapeCsv(item.request.review_note || item.request.assessment_notes || ''),
      ]);

      const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const slugTerm = selectedTerm.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      link.download = `msun_renewal_report_${slugTerm}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setExportStep('done');
    } else {
      setExportStep('done');
      window.setTimeout(() => {
        window.print();
      }, 250);
    }
  };

  const handleOpenReminderModal = () => {
    setReminderTarget(
      reminderPreview.incomplete.length > 0 ? 'incomplete' : 'not_applied'
    );
    setSentReminderCount(0);
    setReminderStep('form');
    setReminderModalOpen(true);
  };

  const handleConfirmSendReminders = () => {
    const count = sendRenewalReminders(selectedTerm, reminderTarget);
    setSentReminderCount(count);
    setReminderStep('done');
  };

  const handleOpenEditPeriodModal = () => {
    setEditOpensDate(renewalPeriod.opens_date);
    setEditDeadlineDate(renewalPeriod.deadline_date);
    setEditStatus(renewalPeriod.status);
    setEditPeriodError(null);
    setEditPeriodStep('form');
    setEditPeriodModalOpen(true);
  };

  const handleSaveEditPeriod = () => {
    setEditPeriodError(null);
    const res = updateRenewalPeriod({
      academic_term: renewalPeriod.academic_term,
      opens_date: editOpensDate,
      deadline_date: editDeadlineDate,
      status: editStatus,
    });
    if (!res.ok) {
      setEditPeriodError(res.error || 'Could not update renewal period.');
      return;
    }
    if (selectedTerm !== renewalPeriod.academic_term) {
      setSelectedTerm(renewalPeriod.academic_term as RenewalAcademicTerm);
    }
    setEditPeriodStep('done');
  };

  const currentReminderNames = reminderPreview[reminderTarget];

  return (
    <div className="space-y-6">
      {/* 1. Header & Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#152852]">
            Renewal Management
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Review dormitory renewal requests and manage continued residency.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Custom Academic Term Dropdown */}
          <div ref={termRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setTermDropdownOpen((v) => !v);
                setDormDropdownOpen(false);
                setStatusDropdownOpen(false);
              }}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
            >
              <Calendar className="h-3.5 w-3.5 text-[#152852]" />
              <span>{selectedTerm}</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {termDropdownOpen && (
              <div className="absolute right-0 top-11 z-30 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                <div className="px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  ACADEMIC TERM
                </div>
                <div className="space-y-1">
                  {ACADEMIC_TERMS.map((term) => {
                    const isActive = selectedTerm === term;
                    return (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          setSelectedTerm(term);
                          setTermDropdownOpen(false);
                          setCurrentPage(1);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#EEF2FA] font-semibold text-[#152852]'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{term}</span>
                        {isActive && <Check className="h-3.5 w-3.5 text-[#152852]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Export Report Button */}
          <button
            type="button"
            onClick={handleOpenExportModal}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            <span>Export report</span>
          </button>

          {/* Send Reminders CTA */}
          <button
            type="button"
            onClick={handleOpenReminderModal}
            className="flex items-center gap-1.5 rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#1e3a75] cursor-pointer"
          >
            <Bell className="h-3.5 w-3.5" />
            <span>Send reminders</span>
          </button>
        </div>
      </div>

      {/* 2. 4 KPI Cards Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Renewal Requests</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.total}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">{selectedTerm}</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Approved</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.approved}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {kpiStats.approvedPct}% of renewal requests
          </p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Pending Review</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.pending}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Awaiting personnel review</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Needs Completion</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <XCircle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.incomplete}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Missing renewal requirements</p>
        </div>
      </div>

      {/* 3. Two-Column Workspace (Left ~74%, Right ~26%) */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,2.85fr)_minmax(270px,1fr)]">
        {/* Left Card — RENEWAL REQUESTS */}
        <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-xs">
          <div>
            {/* Card Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
              <h2 className="text-xs font-bold tracking-wider text-[#152852] uppercase">
                RENEWAL REQUESTS
              </h2>
              <span className="text-[11px] font-medium text-slate-400">
                {termRenewals.length} {termRenewals.length === 1 ? 'request' : 'requests'} this term
              </span>
            </div>

            {/* Filter Toolbar */}
            <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50/40 px-5 py-4">
              {/* Search */}
              <div className="relative min-w-[210px] flex-1">
                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search by student name, ID, or room..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 shadow-2xs focus:border-[#152852] focus:outline-none focus:ring-1 focus:ring-[#152852]"
                />
              </div>

              {/* Dormitory Custom Dropdown */}
              <div ref={dormRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setDormDropdownOpen((v) => !v);
                    setStatusDropdownOpen(false);
                    setTermDropdownOpen(false);
                  }}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                >
                  <span className="text-slate-400">Dormitory:</span>
                  <span className="font-semibold text-slate-900">{selectedDorm}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>
                {dormDropdownOpen && (
                  <div className="absolute left-0 top-11 z-30 w-40 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl">
                    {DORMITORY_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setSelectedDorm(opt);
                          setDormDropdownOpen(false);
                          setCurrentPage(1);
                        }}
                        className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs cursor-pointer ${
                          selectedDorm === opt
                            ? 'bg-[#FFF8EB] font-semibold text-[#152852]'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{opt}</span>
                        {selectedDorm === opt && <Check className="h-3.5 w-3.5 text-[#152852]" />}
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
                    setDormDropdownOpen(false);
                    setTermDropdownOpen(false);
                  }}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                >
                  <span className="text-slate-400">Status:</span>
                  <span className="font-semibold text-slate-900">{selectedStatus}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>
                {statusDropdownOpen && (
                  <div className="absolute left-0 top-11 z-30 w-44 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl">
                    {STATUS_FILTER_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setSelectedStatus(opt);
                          setStatusDropdownOpen(false);
                          setCurrentPage(1);
                        }}
                        className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs cursor-pointer ${
                          selectedStatus === opt
                            ? 'bg-[#FFF8EB] font-semibold text-[#152852]'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{opt}</span>
                        {selectedStatus === opt && (
                          <Check className="h-3.5 w-3.5 text-[#152852]" />
                        )}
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
              <table className="w-full min-w-[680px] border-collapse text-left">
                <thead>
                  <tr className="bg-[#EEF2FA] text-[11px] font-bold tracking-wide text-[#152852]">
                    <th className="px-5 py-3">Student / Student ID</th>
                    <th className="px-4 py-3">Dorm / Room / Bed</th>
                    <th className="px-4 py-3">Submitted</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {paginatedRenewals.length > 0 ? (
                    paginatedRenewals.map((item) => {
                      const canReview =
                        item.effectiveStatus === 'pending' ||
                        item.effectiveStatus === 'incomplete';
                      return (
                        <tr
                          key={item.request.renewal_id}
                          className="transition-colors hover:bg-slate-50/70"
                        >
                          <td className="px-5 py-3.5 align-top">
                            <p className="font-semibold text-slate-900">{item.studentName}</p>
                            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                              {item.studentNumber}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <p className="font-medium text-slate-800">{item.dormRoomDisplay}</p>
                            <p className="mt-0.5 text-[11px] text-slate-500">{item.bedNumber}</p>
                          </td>
                          <td className="px-4 py-3.5 align-top whitespace-nowrap text-slate-600">
                            {formatDateTime(item.submittedAt)}
                          </td>
                          <td className="px-4 py-3.5 align-top whitespace-nowrap">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                                item.effectiveStatus
                              )}`}
                            >
                              {getStatusLabel(item.effectiveStatus)}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 align-top text-right whitespace-nowrap">
                            {canReview ? (
                              <button
                                type="button"
                                onClick={() => handleOpenReviewModal(item)}
                                className="rounded-lg bg-[#EEF2FA] px-3 py-1.5 text-[11px] font-semibold text-[#152852] transition-colors hover:bg-[#E0E7F5] cursor-pointer"
                              >
                                Review request
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setDetailRenewalId(item.request.renewal_id)}
                                className="rounded-lg bg-[#EEF2FA] px-3 py-1.5 text-[11px] font-semibold text-[#152852] transition-colors hover:bg-[#E0E7F5] cursor-pointer"
                              >
                                View renewal
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF8EB] text-[#152852]">
                            <FileText className="h-5 w-5" />
                          </span>
                          <p className="mt-3 text-sm font-semibold text-slate-800">
                            No renewal requests match your filters
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            Try clearing your search query or adjusting the dormitory and status
                            filters.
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
              {filteredRenewals.length === 0
                ? 'Showing 0 results'
                : `Showing ${startIdx + 1}–${Math.min(
                    startIdx + ITEMS_PER_PAGE,
                    filteredRenewals.length
                  )} of ${filteredRenewals.length} requests`}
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

        {/* Right Card — Renewal Period */}
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#152852]">Renewal Period</h2>
              <p className="mt-0.5 text-xs text-slate-500">{formatTermSubtitle(selectedTerm)}</p>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                periodStats.isOpen
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                  : 'bg-slate-100 text-slate-600 border border-slate-200'
              }`}
            >
              {periodStats.isOpen ? 'Open' : 'Closed'}
            </span>
          </div>

          <div className="mt-4 space-y-2 rounded-xl bg-[#F4F7FC] p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Status window</span>
              <span
                className={`font-semibold ${
                  periodStats.isOpen ? 'text-emerald-700' : 'text-slate-600'
                }`}
              >
                {periodStats.daysLeftText}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Opens:</span>
              <span className="font-semibold text-slate-800">{periodStats.opensLabel}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Deadline:</span>
              <span className="font-semibold text-slate-800">{periodStats.deadlineLabel}</span>
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">
                {periodStats.applied} of {periodStats.totalResidents} residents applied
              </span>
              <span className="font-bold text-[#152852]">{periodStats.pct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#152852] transition-all duration-300"
                style={{ width: `${periodStats.pct}%` }}
              />
            </div>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3.5">
            <button
              type="button"
              onClick={handleOpenEditPeriodModal}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#152852] shadow-2xs transition hover:bg-slate-50 cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit period</span>
            </button>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MODAL 1: Review Renewal — {Name}
      ───────────────────────────────────────────────────────────── */}
      {reviewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  {reviewStep === 'approved_done'
                    ? 'Renewal approved'
                    : reviewStep === 'completion_done'
                    ? 'Completion request sent'
                    : reviewStep === 'request_completion'
                    ? 'Request renewal requirements'
                    : `Review renewal — ${reviewItem.studentName}`}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {reviewStep === 'approved_done' || reviewStep === 'completion_done'
                    ? 'The renewal request record has been updated and the resident was notified.'
                    : reviewStep === 'request_completion'
                    ? 'Specify the missing requirements so the student can complete her renewal.'
                    : 'Verify renewal requirements and clearance before approving continued residency.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewRenewalId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {reviewStep === 'review' && (
              <>
                <div className="max-h-[72vh] space-y-4 overflow-y-auto p-5">
                  {reviewError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                      {reviewError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Student ID / Assignment
                      </span>
                      <p className="mt-1 font-mono text-xs font-bold text-slate-900">
                        {reviewItem.studentNumber}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {reviewItem.fullAssignmentLabel}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Renewal term
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {reviewItem.effectiveTerm}
                      </p>
                      <div className="mt-1">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                            reviewItem.effectiveStatus
                          )}`}
                        >
                          {getStatusLabel(reviewItem.effectiveStatus)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Enrollment certificate
                    </span>
                    <p
                      className={`mt-1 text-xs font-bold ${
                        reviewItem.request.enrollment_certificate_status === 'verified'
                          ? 'text-emerald-700'
                          : 'text-rose-600'
                      }`}
                    >
                      {reviewItem.request.enrollment_certificate_status === 'verified'
                        ? `Verified · ${
                            reviewItem.request.enrollment_certificate_file ||
                            'Enrollment certificate.pdf'
                          }`
                        : 'Missing · Request updated certificate'}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Dormitory clearance
                    </span>
                    <p
                      className={`mt-1 text-xs font-bold ${
                        reviewItem.request.dormitory_clearance_status === 'verified'
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {reviewItem.request.dormitory_clearance_status === 'verified'
                        ? 'Verified · No outstanding clearance items'
                        : 'Pending clearance'}
                    </p>
                  </div>

                  <ResidentHistorySummary
                    summary={buildResidentHistorySummary(
                      reviewItem.request.dormer_id,
                      attendanceRecords,
                      passSlips,
                      monitoringRecords
                    )}
                  />

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">
                      Review note
                    </label>
                    <textarea
                      rows={3}
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Add optional assessment or clearance verification notes..."
                      className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                    />
                  </div>
                </div>

                {(() => {
                  const canApprove =
                    reviewItem.request.enrollment_certificate_status === 'verified' &&
                    reviewItem.request.dormitory_clearance_status === 'verified' &&
                    reviewItem.effectiveStatus !== 'incomplete';

                  if (!canApprove) {
                    return (
                      <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
                        <button
                          type="button"
                          onClick={() => setReviewRenewalId(null)}
                          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReviewError(null);
                            if (reviewNote.trim()) setCompletionSummaryNote(reviewNote.trim());
                            setReviewStep('request_completion');
                          }}
                          className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                        >
                          Request completion
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
                      <button
                        type="button"
                        onClick={() => {
                          setReviewError(null);
                          if (reviewNote.trim()) setCompletionSummaryNote(reviewNote.trim());
                          setReviewStep('request_completion');
                        }}
                        className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        Request completion
                      </button>

                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setReviewRenewalId(null)}
                          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleApproveRenewal}
                          className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                        >
                          Approve renewal
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </>
            )}

            {reviewStep === 'request_completion' && (
              <>
                <div className="max-h-[72vh] space-y-4 overflow-y-auto p-5">
                  {reviewError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                      {reviewError}
                    </div>
                  )}

                  <div className="rounded-xl bg-[#F4F7FC] p-3.5 text-xs">
                    <p className="font-bold text-slate-900">
                      {reviewItem.studentName} · {reviewItem.studentNumber}
                    </p>
                    <p className="mt-0.5 text-slate-500">
                      {reviewItem.fullAssignmentLabel} · {reviewItem.effectiveTerm}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-[#F4F7FC] p-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={missingEnrollment}
                        onChange={(e) => setMissingEnrollment(e.target.checked)}
                        className="mt-0.5 h-3.5 w-3.5 rounded accent-[#152852]"
                      />
                      <div className="flex-1">
                        <span className="text-xs font-bold text-slate-800">
                          Enrollment certificate required
                        </span>
                        {missingEnrollment && (
                          <input
                            type="text"
                            value={enrollmentReqNote}
                            onChange={(e) => setEnrollmentReqNote(e.target.value)}
                            placeholder="Details for enrollment certificate requirement..."
                            className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                          />
                        )}
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-[#F4F7FC] p-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pendingClearance}
                        onChange={(e) => setPendingClearance(e.target.checked)}
                        className="mt-0.5 h-3.5 w-3.5 rounded accent-[#152852]"
                      />
                      <div className="flex-1">
                        <span className="text-xs font-bold text-slate-800">
                          Dormitory clearance pending
                        </span>
                        {pendingClearance && (
                          <input
                            type="text"
                            value={clearanceReqNote}
                            onChange={(e) => setClearanceReqNote(e.target.value)}
                            placeholder="Details for dormitory clearance items..."
                            className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                          />
                        )}
                      </div>
                    </label>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">
                      Completion note <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      rows={3}
                      value={completionSummaryNote}
                      onChange={(e) => setCompletionSummaryNote(e.target.value)}
                      placeholder="Write instructions for the resident to complete her renewal..."
                      className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => {
                      setReviewError(null);
                      setReviewStep('review');
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handleSendCompletionRequest}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Send request
                  </button>
                </div>
              </>
            )}

            {(reviewStep === 'approved_done' || reviewStep === 'completion_done') && (
              <>
                <div className="space-y-4 p-6 text-center">
                  <div
                    className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
                      reviewStep === 'approved_done'
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-amber-50 text-amber-600'
                    }`}
                  >
                    {reviewStep === 'approved_done' ? (
                      <CheckCircle2 className="h-6 w-6" />
                    ) : (
                      <Clock className="h-6 w-6" />
                    )}
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-[#152852]">
                      {reviewStep === 'approved_done'
                        ? 'Renewal approved'
                        : 'Completion request sent'}
                    </h4>
                    <p className="mt-1 text-xs text-slate-500">
                      {reviewStep === 'approved_done'
                        ? 'The student has been approved for continued dormitory residency.'
                        : 'The renewal status was set to Incomplete and the student has been notified.'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F4F7FC] p-3.5 text-xs">
                    <p className="font-bold text-slate-900">
                      {reviewItem.studentName} · {reviewItem.studentNumber}
                    </p>
                    <p className="mt-0.5 text-slate-500">{reviewItem.effectiveTerm}</p>
                  </div>
                </div>
                <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setReviewRenewalId(null)}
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
          MODAL 2: Renewal Details — {Name}
      ───────────────────────────────────────────────────────────── */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  Renewal details — {detailItem.studentName}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {detailItem.dormer?.course} · {detailItem.dormer?.year_level}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailRenewalId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[72vh] space-y-3 overflow-y-auto p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Student ID / Assignment
                  </span>
                  <p className="mt-1 font-mono text-xs font-bold text-slate-900">
                    {detailItem.studentNumber}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {detailItem.fullAssignmentLabel}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Renewal term
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-900">
                    {detailItem.effectiveTerm}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Submitted {formatDateTime(detailItem.submittedAt)}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Status
                  </span>
                  <div className="mt-1.5">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                        detailItem.effectiveStatus
                      )}`}
                    >
                      {getStatusLabel(detailItem.effectiveStatus)}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Reviewed by
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-900">
                    {detailItem.request.reviewed_by ? detailItem.reviewerName : 'Pending'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {detailItem.request.reviewed_at || detailItem.request.review_date
                      ? formatDateTime(
                          detailItem.request.reviewed_at || detailItem.request.review_date
                        )
                      : '—'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Enrollment certificate
                </span>
                <p className="mt-1 text-xs font-bold text-emerald-700">
                  {detailItem.request.enrollment_certificate_status === 'verified'
                    ? `Verified · ${
                        detailItem.request.enrollment_certificate_file ||
                        'Enrollment certificate.pdf'
                      }`
                    : 'Missing'}
                </p>
              </div>

              <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Dormitory clearance
                </span>
                <p className="mt-1 text-xs font-bold text-emerald-700">
                  {detailItem.request.dormitory_clearance_status === 'verified'
                    ? 'Verified · No outstanding clearance items'
                    : 'Pending clearance'}
                </p>
              </div>

              <ResidentHistorySummary
                summary={buildResidentHistorySummary(
                  detailItem.request.dormer_id,
                  attendanceRecords,
                  passSlips,
                  monitoringRecords
                )}
              />

              <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Review note
                </span>
                <p className="mt-1 text-xs text-slate-700">
                  {detailItem.request.review_note ||
                    detailItem.request.assessment_notes ||
                    'No additional notes recorded.'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
              <button
                type="button"
                onClick={() => setDetailRenewalId(null)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setDetailRenewalId(null)}
                className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
              >
                Back to renewals
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 3: Export Renewal Report
      ───────────────────────────────────────────────────────────── */}
      {exportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  {exportStep === 'done' ? 'Renewal report ready' : 'Export renewal report'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {exportStep === 'done'
                    ? 'Your renewal report has been generated.'
                    : 'Review the renewal summary and choose your export format.'}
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

            {exportStep === 'form' ? (
              <>
                <div className="space-y-4 p-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Academic term
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">{selectedTerm}</p>
                    </div>

                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Scope
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {selectedDorm === 'All' ? 'All Dormitories' : selectedDorm} ·{' '}
                        {selectedStatus} ({filteredRenewals.length})
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Summary
                    </span>
                    <p className="mt-1 text-xs font-bold text-[#152852]">
                      {kpiStats.total} requests · {kpiStats.approved} approved ·{' '}
                      {kpiStats.pending} pending · {kpiStats.incomplete} incomplete
                    </p>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-bold text-slate-800">Format</label>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setExportFormat('pdf')}
                        className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                          exportFormat === 'pdf'
                            ? 'border-[#152852] bg-[#FFF8EB] ring-1 ring-[#152852]'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <Printer
                          className={`mt-0.5 h-4 w-4 ${
                            exportFormat === 'pdf' ? 'text-[#152852]' : 'text-slate-400'
                          }`}
                        />
                        <div>
                          <p className="text-xs font-bold text-slate-900">PDF (Print)</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Printable formal renewal summary
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setExportFormat('csv')}
                        className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                          exportFormat === 'csv'
                            ? 'border-[#152852] bg-[#FFF8EB] ring-1 ring-[#152852]'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <FileText
                          className={`mt-0.5 h-4 w-4 ${
                            exportFormat === 'csv' ? 'text-[#152852]' : 'text-slate-400'
                          }`}
                        />
                        <div>
                          <p className="text-xs font-bold text-slate-900">CSV (Excel-compatible)</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Download tabular spreadsheet
                          </p>
                        </div>
                      </button>
                    </div>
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
                    onClick={handlePrepareReport}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Prepare report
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
                    <h4 className="text-base font-bold text-[#152852]">Renewal report ready</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      {exportFormat === 'csv'
                        ? 'Your CSV renewal report has been downloaded.'
                        : 'Your printable PDF renewal report dialog has been opened.'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F4F7FC] p-3.5 text-xs">
                    <p className="font-bold text-slate-900">{selectedTerm}</p>
                    <p className="mt-0.5 text-slate-500">
                      {filteredRenewals.length} requests included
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

      {/* ─────────────────────────────────────────────────────────────
          MODAL 4: Send Renewal Reminders
      ───────────────────────────────────────────────────────────── */}
      {reminderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  {reminderStep === 'done' ? 'Reminders sent' : 'Send renewal reminders'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {reminderStep === 'done'
                    ? 'Reminder notifications have been logged for the selected residents.'
                    : `Notify residents regarding ${selectedTerm} dormitory renewal deadlines.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReminderModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {reminderStep === 'form' ? (
              <>
                <div className="space-y-4 p-5">
                  <div>
                    <label className="mb-2 block text-xs font-bold text-slate-800">
                      Recipients
                    </label>
                    <div className="space-y-2">
                      {[
                        {
                          key: 'incomplete' as const,
                          title: 'Incomplete requests',
                          desc: 'Residents with missing certificates or pending clearance',
                          count: reminderPreview.incomplete.length,
                        },
                        {
                          key: 'not_applied' as const,
                          title: 'Residents not yet applied',
                          desc: 'Active assigned dormers with no submission for this term',
                          count: reminderPreview.not_applied.length,
                        },
                        {
                          key: 'all_pending' as const,
                          title: 'All pending & incomplete',
                          desc: 'All residents whose renewal has not yet been finalized',
                          count: reminderPreview.all_pending.length,
                        },
                      ].map((opt) => {
                        const isSelected = reminderTarget === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setReminderTarget(opt.key)}
                            className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'border-[#152852] bg-[#FFF8EB] ring-1 ring-[#152852]'
                                : 'border-slate-200 bg-[#F4F7FC] hover:bg-slate-100/70'
                            }`}
                          >
                            <div>
                              <p className="text-xs font-bold text-slate-900">{opt.title}</p>
                              <p className="mt-0.5 text-[11px] text-slate-500">{opt.desc}</p>
                            </div>
                            <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#152852] border border-slate-200">
                              {opt.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Recipient Preview ({currentReminderNames.length})
                    </span>
                    {currentReminderNames.length > 0 ? (
                      <p className="mt-1 text-xs font-medium text-slate-700">
                        {currentReminderNames.join(', ')}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-slate-400">
                        No residents currently match this recipient group.
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setReminderModalOpen(false)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={currentReminderNames.length === 0}
                    onClick={handleConfirmSendReminders}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Send reminders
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
                    <h4 className="text-base font-bold text-[#152852]">Reminders sent</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      Renewal reminder notifications were dispatched to {sentReminderCount}{' '}
                      {sentReminderCount === 1 ? 'resident' : 'residents'}.
                    </p>
                  </div>
                </div>
                <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setReminderModalOpen(false)}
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
          MODAL 5: Edit Renewal Period
      ───────────────────────────────────────────────────────────── */}
      {editPeriodModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  {editPeriodStep === 'done' ? 'Renewal period updated' : 'Edit renewal period'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {editPeriodStep === 'done'
                    ? 'The active renewal schedule and status window have been saved.'
                    : 'Update the opening date, submission deadline, and availability status.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditPeriodModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {editPeriodStep === 'form' ? (
              <>
                <div className="space-y-4 p-5">
                  {editPeriodError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                      {editPeriodError}
                    </div>
                  )}

                  <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Active academic term
                    </span>
                    <p className="mt-1 text-xs font-bold text-slate-900">
                      {renewalPeriod.academic_term}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-800">
                        Opens <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={editOpensDate}
                        onChange={(e) => setEditOpensDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-800">
                        Deadline <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={editDeadlineDate}
                        onChange={(e) => setEditDeadlineDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-800">Status</label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setEditStatus('open')}
                        className={`flex items-center justify-center gap-2 rounded-xl border p-2.5 text-xs font-bold transition-all cursor-pointer ${
                          editStatus === 'open'
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-500'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        <span>Open</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setEditStatus('closed')}
                        className={`flex items-center justify-center gap-2 rounded-xl border p-2.5 text-xs font-bold transition-all cursor-pointer ${
                          editStatus === 'closed'
                            ? 'border-slate-500 bg-slate-100 text-slate-800 ring-1 ring-slate-500'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <XCircle className="h-4 w-4 text-slate-500" />
                        <span>Closed</span>
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F4F7FC] p-3.5 text-xs">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Status window preview
                    </span>
                    <p
                      className={`mt-1 font-bold ${
                        editStatus === 'open' ? 'text-emerald-700' : 'text-slate-600'
                      }`}
                    >
                      {computeDaysLeftLabel(editDeadlineDate, editStatus)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setEditPeriodModalOpen(false)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEditPeriod}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Save changes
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
                    <h4 className="text-base font-bold text-[#152852]">Renewal period updated</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      The updated renewal dates and status are now active.
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F4F7FC] p-3.5 text-xs">
                    <p className="font-bold text-slate-900">
                      {formatDateOnly(renewalPeriod.opens_date)} &rarr;{' '}
                      {formatDateOnly(renewalPeriod.deadline_date)}
                    </p>
                    <p className="mt-0.5 text-slate-500">
                      Status: {renewalPeriod.status === 'open' ? 'Open' : 'Closed'} ·{' '}
                      {computeDaysLeftLabel(renewalPeriod.deadline_date, renewalPeriod.status)}
                    </p>
                  </div>
                </div>
                <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setEditPeriodModalOpen(false)}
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
