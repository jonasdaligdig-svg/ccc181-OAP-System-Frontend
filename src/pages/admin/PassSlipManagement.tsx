import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  FileText,
  LogOut,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useOap } from '../../context/useOap';
import type { Dormer, PassSlip, PassSlipStatus } from '../../types/oap';

const DORMITORY_OPTIONS = ['All', 'Dorm A', 'Dorm B', 'Dorm C'] as const;
const STATUS_OPTIONS = [
  'All',
  'Pending',
  'Approved',
  'Out',
  'Overdue',
  'Returned',
  'Rejected',
] as const;
const FOLLOWUP_METHODS = [
  'Contact resident',
  'Contact emergency guardian',
  'Dormitory check',
] as const;
const ITEMS_PER_PAGE = 6;

function getLocalTodayDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLocalNowTime(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getDormName(buildingId?: number): string {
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

function formatDateOnly(dateStr: string): string {
  if (!dateStr || dateStr === 'All') return 'All dates';
  const parsed = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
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

function formatShortDueDate(isoStr?: string | null): string {
  if (!isoStr) return '—';
  const parsed = new Date(isoStr);
  if (Number.isNaN(parsed.getTime())) return isoStr.slice(0, 10);
  const datePart = parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  const timePart = parsed.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${datePart} · ${timePart}`;
}

function getStatusBadgeClasses(status: PassSlipStatus): string {
  switch (status) {
    case 'pending':
      return 'bg-amber-50 text-amber-700 border border-amber-200/70';
    case 'approved':
      return 'bg-blue-50 text-blue-700 border border-blue-200/70';
    case 'out':
      return 'bg-indigo-50 text-indigo-700 border border-indigo-200/70';
    case 'overdue':
      return 'bg-rose-50 text-rose-700 border border-rose-200/70';
    case 'returned':
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200/70';
    case 'rejected':
      return 'bg-slate-100 text-slate-600 border border-slate-200';
    default:
      return 'bg-slate-100 text-slate-600 border border-slate-200';
  }
}

function getStatusLabel(status: PassSlipStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

interface ActiveResidentOption {
  dormer: Dormer;
  fullName: string;
  dormName: string;
  roomNumber: string;
  dormRoomLabel: string;
}

interface EnrichedPassSlip {
  slip: PassSlip;
  slipCode: string;
  effectiveStatus: PassSlipStatus;
  dormer?: Dormer;
  residentName: string;
  studentNumber: string;
  dormName: string;
  roomNumber: string;
  dormRoomLabel: string;
  reviewerName: string;
  departureDate: string;
}

export default function PassSlipManagement() {
  const {
    passSlips,
    dormers,
    rooms,
    beds,
    roomAssignments,
    personnel,
    createPassSlip,
    reviewPassSlip,
    markPassSlipOut,
    recordPassSlipReturn,
    recordPassSlipFollowUp,
  } = useOap();

  const todayDate = getLocalTodayDate();

  // Filter & pagination state
  const [selectedDate, setSelectedDate] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDorm, setSelectedDorm] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [currentPage, setCurrentPage] = useState(1);

  // Header & toolbar dropdown state
  const [dateDropdownOpen, setDateDropdownOpen] = useState(false);
  const [dormDropdownOpen, setDormDropdownOpen] = useState(false);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);

  const dateRef = useRef<HTMLDivElement>(null);
  const dormRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const residentComboRef = useRef<HTMLDivElement>(null);

  // Export modal state
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<'csv' | 'pdf'>('csv');

  // Toast banner state
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  // Modal 1: Create pass slip
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createStep, setCreateStep] = useState<'form' | 'done'>('form');
  const [createdSlipCode, setCreatedSlipCode] = useState('');
  const [createDormerId, setCreateDormerId] = useState<number>(0);
  const [residentSearch, setResidentSearch] = useState('');
  const [residentDropdownOpen, setResidentDropdownOpen] = useState(false);
  const [createDestination, setCreateDestination] = useState('');
  const [createPurpose, setCreatePurpose] = useState('');
  const [createDepartureDate, setCreateDepartureDate] = useState(todayDate);
  const [createDepartureTime, setCreateDepartureTime] = useState('08:00');
  const [createReturnDate, setCreateReturnDate] = useState(todayDate);
  const [createReturnTime, setCreateReturnTime] = useState('18:00');
  const [createContact, setCreateContact] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  // Modal 2: Review pass slip request
  const [reviewSlipId, setReviewSlipId] = useState<number | null>(null);
  const [reviewStep, setReviewStep] = useState<
    'review' | 'reject_confirm' | 'approved_done' | 'rejected_done'
  >('review');
  const [reviewNotes, setReviewNotes] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Modal 3: Record resident return
  const [returnSlipId, setReturnSlipId] = useState<number | null>(null);
  const [returnStep, setReturnStep] = useState<'form' | 'done'>('form');
  const [returnDate, setReturnDate] = useState(todayDate);
  const [returnTime, setReturnTime] = useState(getLocalNowTime());
  const [returnRemarks, setReturnRemarks] = useState('Resident checked in at the front desk');
  const [returnError, setReturnError] = useState<string | null>(null);

  // Modal 4: Overdue return follow-up
  const [followUpSlipId, setFollowUpSlipId] = useState<number | null>(null);
  const [followUpStep, setFollowUpStep] = useState<'form' | 'done'>('form');
  const [followUpMethod, setFollowUpMethod] = useState<string>(FOLLOWUP_METHODS[0]);
  const [followUpNote, setFollowUpNote] = useState('');
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  // Modal 5: Pass slip details
  const [detailSlipId, setDetailSlipId] = useState<number | null>(null);
  const [detailDepartedDone, setDetailDepartedDone] = useState(false);

  // Close dropdowns on outside click or Escape
  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      const target = e.target as Node;
      if (dateRef.current && !dateRef.current.contains(target)) setDateDropdownOpen(false);
      if (dormRef.current && !dormRef.current.contains(target)) setDormDropdownOpen(false);
      if (statusRef.current && !statusRef.current.contains(target)) setStatusDropdownOpen(false);
      if (residentComboRef.current && !residentComboRef.current.contains(target)) {
        setResidentDropdownOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setDateDropdownOpen(false);
        setDormDropdownOpen(false);
        setStatusDropdownOpen(false);
        setResidentDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  // Map active residents with dorm/room info
  const activeResidents: ActiveResidentOption[] = useMemo(() => {
    const activeAssignments = roomAssignments.filter((a) => a.assignment_status === 'active');
    return activeAssignments
      .map((assignment) => {
        const dormer = dormers.find((d) => d.dormer_id === assignment.dormer_id);
        if (!dormer) return null;
        const bed = beds.find((b) => b.bed_id === assignment.bed_id);
        const room = bed ? rooms.find((r) => r.room_id === bed.room_id) : undefined;
        const dormName = getDormName(room?.building_id);
        const roomNumber = room?.room_number || 'Unassigned';
        const fullName = `${dormer.first_name} ${
          dormer.middle_name ? `${dormer.middle_name} ` : ''
        }${dormer.last_name}`.trim();
        return {
          dormer,
          fullName,
          dormName,
          roomNumber,
          dormRoomLabel: `${dormName} / ${roomNumber}`,
        };
      })
      .filter((item): item is ActiveResidentOption => item !== null)
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [roomAssignments, dormers, beds, rooms]);

  // Filtered active residents for Create Pass Slip searchable combobox
  const filteredResidentOptions = useMemo(() => {
    const q = residentSearch.trim().toLowerCase();
    if (!q) return activeResidents;
    // If the input already matches the currently selected resident's display label, show all options when reopened
    const selectedOpt = activeResidents.find((r) => r.dormer.dormer_id === createDormerId);
    if (selectedOpt) {
      const selectedLabel =
        `${selectedOpt.fullName} · ${selectedOpt.dormer.student_number} · ${selectedOpt.dormRoomLabel}`.toLowerCase();
      if (q === selectedLabel) return activeResidents;
    }
    return activeResidents.filter((opt) => {
      const matchesName = opt.fullName.toLowerCase().includes(q);
      const matchesId = opt.dormer.student_number.toLowerCase().includes(q);
      const matchesDormRoom = opt.dormRoomLabel.toLowerCase().includes(q);
      const matchesRoom = opt.roomNumber.toLowerCase().includes(q);
      return matchesName || matchesId || matchesDormRoom || matchesRoom;
    });
  }, [activeResidents, residentSearch, createDormerId]);

  // Enrich pass slips with resident, room, and reviewer info
  const enrichedPassSlips: EnrichedPassSlip[] = useMemo(() => {
    return passSlips
      .map((slip) => {
        const dormer = dormers.find((d) => d.dormer_id === slip.dormer_id);
        const activeAssignment = roomAssignments.find(
          (a) => a.dormer_id === slip.dormer_id && a.assignment_status === 'active'
        );
        const bed = activeAssignment
          ? beds.find((b) => b.bed_id === activeAssignment.bed_id)
          : undefined;
        const room = bed ? rooms.find((r) => r.room_id === bed.room_id) : undefined;
        const dormName = room ? getDormName(room.building_id) : 'Unassigned';
        const roomNumber = room?.room_number || 'Unassigned';
        const residentName = dormer
          ? `${dormer.first_name} ${dormer.middle_name ? `${dormer.middle_name} ` : ''}${
              dormer.last_name
            }`.trim()
          : `Resident #${slip.dormer_id}`;
        const reviewer = slip.reviewed_by
          ? personnel.find((p) => p.personnel_id === slip.reviewed_by)
          : undefined;
        const reviewerName = reviewer
          ? `${reviewer.first_name} ${reviewer.last_name}`
          : 'Dormitory Personnel';
        return {
          slip,
          slipCode: getSlipCode(slip),
          effectiveStatus: getEffectiveStatus(slip),
          dormer,
          residentName,
          studentNumber: dormer?.student_number || '—',
          dormName,
          roomNumber,
          dormRoomLabel: room ? `${dormName} / ${roomNumber}` : 'Unassigned',
          reviewerName,
          departureDate: slip.departure_datetime.slice(0, 10),
        };
      })
      .sort((a, b) => b.slip.pass_slip_id - a.slip.pass_slip_id);
  }, [passSlips, dormers, roomAssignments, beds, rooms, personnel]);

  // Unique departure dates sorted newest first
  const availableDepartureDates = useMemo(() => {
    const datesSet = new Set<string>();
    enrichedPassSlips.forEach((item) => {
      if (item.departureDate) datesSet.add(item.departureDate);
    });
    return Array.from(datesSet).sort((a, b) => b.localeCompare(a));
  }, [enrichedPassSlips]);

  // Live 4 KPI stats computed from passSlips
  const kpiStats = useMemo(() => {
    const pendingCount = enrichedPassSlips.filter((p) => p.effectiveStatus === 'pending').length;
    const currentlyOutCount = enrichedPassSlips.filter(
      (p) => p.effectiveStatus === 'out' || p.effectiveStatus === 'overdue'
    ).length;
    const returnedTodayCount = enrichedPassSlips.filter(
      (p) =>
        p.effectiveStatus === 'returned' &&
        (!p.slip.actual_return_datetime || p.slip.actual_return_datetime.slice(0, 10) === todayDate)
    ).length;
    const overdueCount = enrichedPassSlips.filter((p) => p.effectiveStatus === 'overdue').length;

    return {
      pendingCount,
      currentlyOutCount,
      returnedTodayCount,
      overdueCount,
    };
  }, [enrichedPassSlips, todayDate]);

  const overdueList = useMemo(
    () => enrichedPassSlips.filter((p) => p.effectiveStatus === 'overdue'),
    [enrichedPassSlips]
  );

  // Filtered pass slips
  const filteredPassSlips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedPassSlips.filter((item) => {
      if (selectedDate !== 'All' && item.departureDate !== selectedDate) return false;
      if (selectedDorm !== 'All' && item.dormName !== selectedDorm) return false;
      if (
        selectedStatus !== 'All' &&
        item.effectiveStatus !== selectedStatus.toLowerCase()
      ) {
        return false;
      }
      if (q) {
        const matchesResident = item.residentName.toLowerCase().includes(q);
        const matchesSlipId = item.slipCode.toLowerCase().includes(q);
        const matchesDest = item.slip.destination.toLowerCase().includes(q);
        const matchesPurpose = item.slip.purpose.toLowerCase().includes(q);
        if (!matchesResident && !matchesSlipId && !matchesDest && !matchesPurpose) {
          return false;
        }
      }
      return true;
    });
  }, [enrichedPassSlips, selectedDate, selectedDorm, selectedStatus, searchQuery]);

  // Pagination (6 rows per page)
  const totalPages = Math.max(1, Math.ceil(filteredPassSlips.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedSlips = filteredPassSlips.slice(startIdx, startIdx + ITEMS_PER_PAGE);

  const hasActiveFilters =
    selectedDate !== 'All' ||
    selectedDorm !== 'All' ||
    selectedStatus !== 'All' ||
    searchQuery.trim() !== '';

  const handleResetFilters = () => {
    setSelectedDate('All');
    setSelectedDorm('All');
    setSelectedStatus('All');
    setSearchQuery('');
    setCurrentPage(1);
  };

  // Active modal entities looked up live from enriched list
  const reviewItem = useMemo(
    () => enrichedPassSlips.find((p) => p.slip.pass_slip_id === reviewSlipId) || null,
    [enrichedPassSlips, reviewSlipId]
  );
  const returnItem = useMemo(
    () => enrichedPassSlips.find((p) => p.slip.pass_slip_id === returnSlipId) || null,
    [enrichedPassSlips, returnSlipId]
  );
  const followUpItem = useMemo(
    () => enrichedPassSlips.find((p) => p.slip.pass_slip_id === followUpSlipId) || null,
    [enrichedPassSlips, followUpSlipId]
  );
  const detailItem = useMemo(
    () => enrichedPassSlips.find((p) => p.slip.pass_slip_id === detailSlipId) || null,
    [enrichedPassSlips, detailSlipId]
  );

  // Modal Open Handlers
  const handleOpenCreateModal = () => {
    setCreateDormerId(0);
    setResidentSearch('');
    setResidentDropdownOpen(false);
    setCreateContact('');
    setCreateDestination('');
    setCreatePurpose('');
    setCreateDepartureDate(todayDate);
    setCreateDepartureTime('08:00');
    setCreateReturnDate(todayDate);
    setCreateReturnTime('18:00');
    setCreateError(null);
    setCreateStep('form');
    setCreatedSlipCode('');
    setCreateModalOpen(true);
  };

  const handleSelectResident = (opt: ActiveResidentOption) => {
    setCreateDormerId(opt.dormer.dormer_id);
    setResidentSearch(`${opt.fullName} · ${opt.dormer.student_number} · ${opt.dormRoomLabel}`);
    setCreateContact(opt.dormer.contact_number || '');
    setResidentDropdownOpen(false);
    setCreateError(null);
  };

  const handleResidentInputChange = (value: string) => {
    setResidentSearch(value);
    setResidentDropdownOpen(true);
    if (createDormerId) {
      setCreateDormerId(0);
      setCreateContact('');
    }
  };

  const handleClearResident = () => {
    setCreateDormerId(0);
    setResidentSearch('');
    setCreateContact('');
    setResidentDropdownOpen(true);
  };

  const handleSubmitCreate = () => {
    setCreateError(null);
    if (!createDormerId || !activeResidents.some((r) => r.dormer.dormer_id === createDormerId)) {
      setCreateError('Please select a valid active resident from the list.');
      return;
    }
    const departureDt = `${createDepartureDate}T${createDepartureTime}`;
    const returnDt = `${createReturnDate}T${createReturnTime}`;
    const res = createPassSlip({
      dormer_id: createDormerId,
      destination: createDestination,
      purpose: createPurpose,
      departure_datetime: departureDt,
      expected_return_datetime: returnDt,
      contact_during_leave: createContact,
    });
    if (!res.ok) {
      setCreateError(res.error || 'Could not create pass slip.');
      return;
    }
    setCreatedSlipCode(res.data?.slip_code || '');
    setCreateStep('done');
  };

  const handleOpenReviewModal = (item: EnrichedPassSlip) => {
    setReviewSlipId(item.slip.pass_slip_id);
    setReviewNotes(item.slip.review_notes || '');
    setRejectReason('');
    setReviewError(null);
    setReviewStep('review');
  };

  const handleApproveSlip = () => {
    if (!reviewItem) return;
    setReviewError(null);
    const res = reviewPassSlip(
      reviewItem.slip.pass_slip_id,
      'approved',
      reviewNotes || 'Approved by Dormitory Personnel.'
    );
    if (!res.ok) {
      setReviewError(res.error || 'Unable to approve request.');
      return;
    }
    setReviewStep('approved_done');
  };

  const handleConfirmReject = () => {
    if (!reviewItem) return;
    if (!rejectReason.trim()) {
      setReviewError('Please enter a reason for rejecting this request.');
      return;
    }
    setReviewError(null);
    const res = reviewPassSlip(reviewItem.slip.pass_slip_id, 'rejected', rejectReason.trim());
    if (!res.ok) {
      setReviewError(res.error || 'Unable to reject request.');
      return;
    }
    setReviewStep('rejected_done');
  };

  const handleOpenReturnModal = (item: EnrichedPassSlip) => {
    setReturnSlipId(item.slip.pass_slip_id);
    setReturnDate(getLocalTodayDate());
    setReturnTime(getLocalNowTime());
    setReturnRemarks('Resident checked in at the front desk');
    setReturnError(null);
    setReturnStep('form');
  };

  const handleConfirmReturn = () => {
    if (!returnItem) return;
    if (!returnDate || !returnTime) {
      setReturnError('Return date and time are required.');
      return;
    }
    setReturnError(null);
    const res = recordPassSlipReturn(
      returnItem.slip.pass_slip_id,
      `${returnDate}T${returnTime}`,
      returnRemarks
    );
    if (!res.ok) {
      setReturnError(res.error || 'Unable to record return.');
      return;
    }
    setReturnStep('done');
  };

  const handleOpenFollowUpModal = (item: EnrichedPassSlip) => {
    setFollowUpSlipId(item.slip.pass_slip_id);
    setFollowUpMethod(item.slip.followup_method || FOLLOWUP_METHODS[0]);
    setFollowUpNote(item.slip.followup_notes || '');
    setFollowUpError(null);
    setFollowUpStep('form');
  };

  const handleSaveFollowUp = () => {
    if (!followUpItem) return;
    if (!followUpNote.trim()) {
      setFollowUpError('Please enter a case note describing the follow-up.');
      return;
    }
    setFollowUpError(null);
    const res = recordPassSlipFollowUp(
      followUpItem.slip.pass_slip_id,
      followUpMethod,
      followUpNote
    );
    if (!res.ok) {
      setFollowUpError(res.error || 'Unable to save follow-up.');
      return;
    }
    setFollowUpStep('done');
  };

  const handleSwitchFollowUpToReturn = () => {
    if (!followUpItem) return;
    setFollowUpSlipId(null);
    handleOpenReturnModal(followUpItem);
  };

  const handleOpenDetailsModal = (item: EnrichedPassSlip) => {
    setDetailSlipId(item.slip.pass_slip_id);
    setDetailDepartedDone(false);
  };

  const handleMarkDeparted = () => {
    if (!detailItem) return;
    const res = markPassSlipOut(detailItem.slip.pass_slip_id);
    if (res.ok) {
      setDetailDepartedDone(true);
    }
  };

  // Export CSV / Print PDF
  const handlePrepareExport = () => {
    if (exportFormat === 'csv') {
      const headers = [
        'Slip ID',
        'Resident Name',
        'Student ID',
        'Dorm / Room',
        'Destination',
        'Purpose',
        'Departure',
        'Expected Return',
        'Actual Return',
        'Contact During Leave',
        'Status',
        'Review Notes',
      ];
      const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
      const rows = filteredPassSlips.map((item) => [
        escapeCsv(item.slipCode),
        escapeCsv(item.residentName),
        escapeCsv(item.studentNumber),
        escapeCsv(item.dormRoomLabel),
        escapeCsv(item.slip.destination),
        escapeCsv(item.slip.purpose),
        escapeCsv(formatDateTime(item.slip.departure_datetime)),
        escapeCsv(formatDateTime(item.slip.expected_return_datetime)),
        escapeCsv(
          item.slip.actual_return_datetime
            ? formatDateTime(item.slip.actual_return_datetime)
            : 'Not returned'
        ),
        escapeCsv(item.slip.contact_during_leave || item.dormer?.contact_number || '—'),
        escapeCsv(getStatusLabel(item.effectiveStatus)),
        escapeCsv(item.slip.review_notes || item.slip.remarks || ''),
      ]);

      const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `msun_pass_slip_report_${todayDate}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setExportModalOpen(false);
      showToast('Pass slip report exported to CSV successfully.');
    } else {
      setExportModalOpen(false);
      showToast('Opening print dialog for pass slip report...');
      window.setTimeout(() => {
        window.print();
      }, 250);
    }
  };

  const renderRowAction = (item: EnrichedPassSlip) => {
    switch (item.effectiveStatus) {
      case 'pending':
        return (
          <button
            type="button"
            onClick={() => handleOpenReviewModal(item)}
            className="rounded-lg bg-[#152852] px-3 py-1.5 text-[11px] font-semibold text-white shadow-2xs transition-colors hover:bg-[#1e3a75] cursor-pointer"
          >
            Review request
          </button>
        );
      case 'out':
        return (
          <button
            type="button"
            onClick={() => handleOpenReturnModal(item)}
            className="rounded-lg bg-[#EEF2FA] px-3 py-1.5 text-[11px] font-semibold text-[#152852] transition-colors hover:bg-[#E0E7F5] cursor-pointer"
          >
            Record return
          </button>
        );
      case 'overdue':
        return (
          <button
            type="button"
            onClick={() => handleOpenFollowUpModal(item)}
            className="rounded-lg bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-700 transition-colors hover:bg-rose-100 cursor-pointer"
          >
            Follow up
          </button>
        );
      case 'approved':
      case 'returned':
      case 'rejected':
      default:
        return (
          <button
            type="button"
            onClick={() => handleOpenDetailsModal(item)}
            className="rounded-lg bg-[#EEF2FA] px-3 py-1.5 text-[11px] font-semibold text-[#152852] transition-colors hover:bg-[#E0E7F5] cursor-pointer"
          >
            View slip
          </button>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-xl bg-[#152852] px-4 py-3 text-xs font-medium text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-[#E2B743]" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="ml-2 text-slate-300 hover:text-white cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 1. Header & Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#152852]">
            Pass Slip Management
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Review requests, track departures, and monitor resident returns.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date Filter Dropdown */}
          <div ref={dateRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setDateDropdownOpen((v) => !v);
                setDormDropdownOpen(false);
                setStatusDropdownOpen(false);
              }}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
            >
              <Calendar className="h-3.5 w-3.5 text-[#152852]" />
              <span>{formatDateOnly(selectedDate)}</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {dateDropdownOpen && (
              <div className="absolute right-0 top-11 z-30 w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl">
                <div className="px-3 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Departure Date
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate('All');
                    setDateDropdownOpen(false);
                    setCurrentPage(1);
                  }}
                  className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs cursor-pointer ${
                    selectedDate === 'All'
                      ? 'bg-[#FFF8EB] font-semibold text-[#152852]'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>All dates</span>
                  {selectedDate === 'All' && <Check className="h-3.5 w-3.5 text-[#152852]" />}
                </button>
                {availableDepartureDates.slice(0, 5).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setSelectedDate(d);
                      setDateDropdownOpen(false);
                      setCurrentPage(1);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs cursor-pointer ${
                      selectedDate === d
                        ? 'bg-[#FFF8EB] font-semibold text-[#152852]'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{formatDateOnly(d)}</span>
                    {selectedDate === d && <Check className="h-3.5 w-3.5 text-[#152852]" />}
                  </button>
                ))}
                <div className="mt-1.5 border-t border-slate-100 px-3 pb-1.5 pt-2">
                  <label
                    htmlFor="pass-slip-pick-any-date"
                    className="mb-1.5 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase"
                  >
                    PICK ANY DATE
                  </label>
                  <input
                    id="pass-slip-pick-any-date"
                    type="date"
                    value={selectedDate === 'All' ? '' : selectedDate}
                    onChange={(e) => {
                      setSelectedDate(e.target.value || 'All');
                      setDateDropdownOpen(false);
                      setCurrentPage(1);
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-[#F4F7FC] px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Export Report Button */}
          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            <span>Export report</span>
          </button>

          {/* + Create pass slip CTA */}
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="flex items-center gap-1.5 rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#1e3a75] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Create pass slip</span>
          </button>
        </div>
      </div>

      {/* 2. 4 KPI Cards Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Pending Approval</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.pendingCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Requests awaiting review</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Currently Out</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.currentlyOutCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Residents with active passes</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Returned Today</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.returnedTodayCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Residents checked back in</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Overdue Returns</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <XCircle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.overdueCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Follow-up required</p>
        </div>
      </div>

      {/* 3. Two-Column Workspace (Left ~72%, Right ~28%) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,2.55fr)_minmax(280px,1fr)] items-start">
        {/* Left Card — PASS SLIP REQUESTS */}
        <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-xs">
          <div>
            {/* Card Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
              <h2 className="text-xs font-bold tracking-wider text-[#152852] uppercase">
                PASS SLIP REQUESTS
              </h2>
              <span className="text-[11px] font-medium text-slate-400">
                Today · {formatDateOnly(todayDate)}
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
                  placeholder="Search by resident, slip ID, or destination..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 shadow-2xs focus:border-[#152852] focus:outline-none focus:ring-1 focus:ring-[#152852]"
                />
              </div>

              {/* Dormitory Dropdown */}
              <div ref={dormRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setDormDropdownOpen((v) => !v);
                    setStatusDropdownOpen(false);
                    setDateDropdownOpen(false);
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

              {/* Status Dropdown */}
              <div ref={statusRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setStatusDropdownOpen((v) => !v);
                    setDormDropdownOpen(false);
                    setDateDropdownOpen(false);
                  }}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                >
                  <span className="text-slate-400">Status:</span>
                  <span className="font-semibold text-slate-900">{selectedStatus}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>
                {statusDropdownOpen && (
                  <div className="absolute left-0 top-11 z-30 w-44 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl">
                    {STATUS_OPTIONS.map((opt) => (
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

              {/* Reset filters button */}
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
                    <th className="px-5 py-3">Resident / Slip ID</th>
                    <th className="px-4 py-3">Destination / Purpose</th>
                    <th className="px-4 py-3">Departure</th>
                    <th className="px-4 py-3">Expected return</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {paginatedSlips.length > 0 ? (
                    paginatedSlips.map((item) => (
                      <tr key={item.slip.pass_slip_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-3.5 align-top">
                          <p className="font-semibold text-slate-900">{item.residentName}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                            {item.slipCode} · {item.dormRoomLabel}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 align-top max-w-[220px]">
                          <p className="font-medium text-slate-800">{item.slip.destination}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">
                            {item.slip.purpose}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 align-top whitespace-nowrap text-slate-600">
                          {formatDateTime(item.slip.departure_datetime)}
                        </td>
                        <td className="px-4 py-3.5 align-top whitespace-nowrap text-slate-600">
                          {formatDateTime(item.slip.expected_return_datetime)}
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
                          {renderRowAction(item)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF8EB] text-[#152852]">
                            <FileText className="h-5 w-5" />
                          </span>
                          <p className="mt-3 text-sm font-semibold text-slate-800">
                            No pass slips match your filters
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            Try clearing your search query or adjusting the dormitory, status, or
                            date filters.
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
              {filteredPassSlips.length === 0
                ? 'Showing 0 results'
                : `Showing ${startIdx + 1}–${Math.min(
                    startIdx + ITEMS_PER_PAGE,
                    filteredPassSlips.length
                  )} of ${filteredPassSlips.length} pass slips`}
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

        {/* Right Column — 2 Stacked White Cards */}
        <div className="space-y-5">
          {/* Card 1 — Overdue Returns */}
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#152852]">Overdue Returns</h2>
                <p
                  className={`mt-0.5 text-xs font-medium ${
                    overdueList.length > 0 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  {overdueList.length === 0
                    ? '0 residents overdue'
                    : overdueList.length === 1
                    ? '1 resident needs follow-up'
                    : `${overdueList.length} residents need follow-up`}
                </p>
              </div>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                  overdueList.length > 0
                    ? 'bg-rose-50 text-rose-600'
                    : 'bg-emerald-50 text-emerald-600'
                }`}
              >
                {overdueList.length > 0 ? (
                  <AlertCircle className="h-4 w-4" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
              </span>
            </div>

            {overdueList.length === 0 ? (
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-3.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>No overdue returns. All active residents are accounted for.</span>
              </div>
            ) : (
              <>
                <div className="mt-4 space-y-2.5">
                  {overdueList.map((item) => (
                    <button
                      key={item.slip.pass_slip_id}
                      type="button"
                      onClick={() => handleOpenFollowUpModal(item)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-100 bg-[#F4F7FC] px-3.5 py-2.5 text-left transition hover:border-rose-200 hover:bg-rose-50/50 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900">
                          {item.residentName}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          {item.dormRoomLabel}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold text-rose-600">
                        Due {formatShortDueDate(item.slip.expected_return_datetime)}
                      </span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedStatus('Overdue');
                    setCurrentPage(1);
                  }}
                  className="mt-4 w-full rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 cursor-pointer"
                >
                  View all overdue
                </button>
              </>
            )}
          </div>

          {/* Card 2 — Pass Slip Guidelines */}
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-[#152852]">Pass Slip Guidelines</h2>
            <div className="mt-3.5 space-y-3">
              <div className="flex items-start gap-3 rounded-xl bg-[#F4F7FC] p-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF8EB] text-[#152852] border border-[#EFE6D2]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">Approve before departure</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Verify destination and return time.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl bg-[#F4F7FC] p-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF8EB] text-[#152852] border border-[#EFE6D2]">
                  <Clock className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">Record every return</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Check residents back in on arrival.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MODAL 1: Create Pass Slip
      ───────────────────────────────────────────────────────────── */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  {createStep === 'done' ? 'Pass slip created' : 'Create pass slip'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {createStep === 'done'
                    ? 'The pass slip record has been updated.'
                    : 'Issue an approved pass slip for a dormitory resident.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {createStep === 'form' ? (
              <>
                <div className="max-h-[72vh] space-y-4 overflow-y-auto p-5">
                  {createError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                      {createError}
                    </div>
                  )}

                  <div ref={residentComboRef} className="relative">
                    <label
                      htmlFor="create-pass-slip-resident"
                      className="mb-1 block text-xs font-bold text-slate-800"
                    >
                      Resident <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        id="create-pass-slip-resident"
                        type="text"
                        role="combobox"
                        aria-expanded={residentDropdownOpen}
                        aria-autocomplete="list"
                        autoComplete="off"
                        value={residentSearch}
                        onFocus={() => setResidentDropdownOpen(true)}
                        onChange={(e) => handleResidentInputChange(e.target.value)}
                        placeholder="Search by name, Student ID, or Dorm/Room..."
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] py-2.5 pl-9 pr-14 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#152852] focus:bg-white focus:outline-none"
                      />
                      <div className="absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
                        {residentSearch && (
                          <button
                            type="button"
                            onClick={handleClearResident}
                            aria-label="Clear resident selection"
                            className="rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setResidentDropdownOpen((prev) => !prev)}
                          aria-label="Toggle resident list"
                          className="rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600 cursor-pointer"
                        >
                          <ChevronDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {residentDropdownOpen && (
                      <div
                        role="listbox"
                        className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl"
                      >
                        {filteredResidentOptions.length > 0 ? (
                          filteredResidentOptions.map((opt) => {
                            const isSelected = opt.dormer.dormer_id === createDormerId;
                            return (
                              <button
                                key={opt.dormer.dormer_id}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => handleSelectResident(opt)}
                                className={`flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#FFF8EB] font-semibold text-[#152852]'
                                    : 'text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <span className="truncate">
                                  {opt.fullName} · {opt.dormer.student_number} · {opt.dormRoomLabel}
                                </span>
                                {isSelected && (
                                  <Check className="h-3.5 w-3.5 shrink-0 text-[#152852]" />
                                )}
                              </button>
                            );
                          })
                        ) : (
                          <div className="px-3.5 py-3 text-center text-xs text-slate-400">
                            No matching residents found
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">
                      Destination <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={createDestination}
                      onChange={(e) => setCreateDestination(e.target.value)}
                      placeholder="e.g. Iligan City, Cagayan de Oro City"
                      className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">
                      Purpose <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      rows={2}
                      value={createPurpose}
                      onChange={(e) => setCreatePurpose(e.target.value)}
                      placeholder="State the reason for leaving the dormitory"
                      className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-800">
                        Departure date <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={createDepartureDate}
                        onChange={(e) => setCreateDepartureDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-800">
                        Departure time <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="time"
                        value={createDepartureTime}
                        onChange={(e) => setCreateDepartureTime(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-800">
                        Expected return date <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={createReturnDate}
                        onChange={(e) => setCreateReturnDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-800">
                        Expected return time <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="time"
                        value={createReturnTime}
                        onChange={(e) => setCreateReturnTime(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">
                      Contact during leave
                    </label>
                    <input
                      type="text"
                      value={createContact}
                      onChange={(e) => setCreateContact(e.target.value)}
                      placeholder="Mobile number while away"
                      className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(false)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSubmitCreate}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Create pass slip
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
                    <h4 className="text-base font-bold text-[#152852]">Pass slip created</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      The pass slip record has been updated and added to the requests table.
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F4F7FC] p-3.5 text-xs">
                    <p className="font-mono font-bold text-[#152852]">{createdSlipCode}</p>
                    <p className="mt-0.5 text-slate-600">
                      {createDestination} · Departure {formatDateTime(`${createDepartureDate}T${createDepartureTime}`)}
                    </p>
                  </div>
                </div>
                <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(false)}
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
          MODAL 2: Review Pass Slip Request
      ───────────────────────────────────────────────────────────── */}
      {reviewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  {reviewStep === 'approved_done'
                    ? 'Pass slip approved'
                    : reviewStep === 'rejected_done'
                    ? 'Pass slip rejected'
                    : reviewStep === 'reject_confirm'
                    ? 'Reject pass slip request'
                    : 'Review pass slip request'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {reviewStep === 'approved_done' || reviewStep === 'rejected_done'
                    ? 'The pass slip record has been updated.'
                    : 'Verify resident leave details before making a decision.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewSlipId(null)}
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
                        Resident / Slip ID
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {reviewItem.residentName}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {reviewItem.slipCode} · {reviewItem.dormRoomLabel}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Destination / Purpose
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {reviewItem.slip.destination}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{reviewItem.slip.purpose}</p>
                    </div>

                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Departure
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {formatDateTime(reviewItem.slip.departure_datetime)}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Expected return
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {formatDateTime(reviewItem.slip.expected_return_datetime)}
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">
                      Review notes
                    </label>
                    <textarea
                      rows={3}
                      value={reviewNotes}
                      onChange={(e) => setReviewNotes(e.target.value)}
                      placeholder="Add optional approval instructions or gate verification notes..."
                      className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => {
                      setRejectReason(reviewNotes);
                      setReviewError(null);
                      setReviewStep('reject_confirm');
                    }}
                    className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    Reject request
                  </button>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setReviewSlipId(null)}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleApproveSlip}
                      className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                    >
                      Approve request
                    </button>
                  </div>
                </div>
              </>
            )}

            {reviewStep === 'reject_confirm' && (
              <>
                <div className="space-y-4 p-5">
                  {reviewError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                      {reviewError}
                    </div>
                  )}

                  <div className="rounded-xl bg-[#F4F7FC] p-3.5 text-xs">
                    <p className="font-bold text-slate-900">
                      {reviewItem.residentName} · {reviewItem.slipCode}
                    </p>
                    <p className="mt-0.5 text-slate-500">
                      Destination: {reviewItem.slip.destination}
                    </p>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">
                      Reason for rejection <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      rows={3}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Explain why this pass slip request is being declined..."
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
                    onClick={handleConfirmReject}
                    className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-rose-700 cursor-pointer"
                  >
                    Confirm rejection
                  </button>
                </div>
              </>
            )}

            {(reviewStep === 'approved_done' || reviewStep === 'rejected_done') && (
              <>
                <div className="space-y-4 p-6 text-center">
                  <div
                    className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
                      reviewStep === 'approved_done'
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-rose-50 text-rose-600'
                    }`}
                  >
                    {reviewStep === 'approved_done' ? (
                      <CheckCircle2 className="h-6 w-6" />
                    ) : (
                      <XCircle className="h-6 w-6" />
                    )}
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-[#152852]">
                      {reviewStep === 'approved_done' ? 'Pass slip approved' : 'Pass slip rejected'}
                    </h4>
                    <p className="mt-1 text-xs text-slate-500">
                      The pass slip record has been updated and the resident has been notified.
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F4F7FC] p-3.5 text-xs">
                    <p className="font-bold text-slate-900">
                      {reviewItem.residentName} · {reviewItem.slipCode}
                    </p>
                    <p className="mt-0.5 text-slate-500">{reviewItem.slip.destination}</p>
                  </div>
                </div>
                <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setReviewSlipId(null)}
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
          MODAL 3: Record Resident Return
      ───────────────────────────────────────────────────────────── */}
      {returnItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  {returnStep === 'done' ? 'Resident return recorded' : 'Record resident return'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {returnStep === 'done'
                    ? 'The pass slip record has been updated.'
                    : 'Log the resident check-in time upon arrival at the dormitory.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReturnSlipId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {returnStep === 'form' ? (
              <>
                <div className="space-y-4 p-5">
                  {returnError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                      {returnError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Resident / Slip ID
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {returnItem.residentName}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {returnItem.slipCode} · {returnItem.dormRoomLabel}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Destination
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {returnItem.slip.destination}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Expected: {formatShortDueDate(returnItem.slip.expected_return_datetime)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-800">
                        Return date <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={returnDate}
                        onChange={(e) => setReturnDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-800">
                        Return time <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="time"
                        value={returnTime}
                        onChange={(e) => setReturnTime(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">Remarks</label>
                    <input
                      type="text"
                      value={returnRemarks}
                      onChange={(e) => setReturnRemarks(e.target.value)}
                      placeholder="Resident checked in at the front desk"
                      className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setReturnSlipId(null)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmReturn}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Confirm return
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
                    <h4 className="text-base font-bold text-[#152852]">Resident return recorded</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      The pass slip record has been updated and marked as returned.
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F4F7FC] p-3.5 text-xs">
                    <p className="font-bold text-slate-900">
                      {returnItem.residentName} · {returnItem.slipCode}
                    </p>
                    <p className="mt-0.5 text-slate-500">
                      Checked in at {formatDateTime(`${returnDate}T${returnTime}`)}
                    </p>
                  </div>
                </div>
                <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setReturnSlipId(null)}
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
          MODAL 4: Overdue Return Follow-Up
      ───────────────────────────────────────────────────────────── */}
      {followUpItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  {followUpStep === 'done' ? 'Follow-up recorded' : 'Overdue return follow-up'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {followUpStep === 'done'
                    ? 'The pass slip record has been updated.'
                    : 'Document contact attempts or checks for an overdue resident.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFollowUpSlipId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {followUpStep === 'form' ? (
              <>
                <div className="max-h-[72vh] space-y-4 overflow-y-auto p-5">
                  {followUpError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                      {followUpError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Resident
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {followUpItem.residentName}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {followUpItem.slipCode} · {followUpItem.dormRoomLabel}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Expected return
                      </span>
                      <p className="mt-1 text-xs font-bold text-rose-600">
                        {formatDateTime(followUpItem.slip.expected_return_datetime)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Destination: {followUpItem.slip.destination}
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">
                      Follow-up method <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={followUpMethod}
                      onChange={(e) => setFollowUpMethod(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                    >
                      {FOLLOWUP_METHODS.map((method) => (
                        <option key={method} value={method}>
                          {method}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">
                      Case note <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      rows={3}
                      value={followUpNote}
                      onChange={(e) => setFollowUpNote(e.target.value)}
                      placeholder="Record details of call, guardian confirmation, or dorm check..."
                      className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#FFF8EB]/70 px-3.5 py-2.5 text-xs">
                    <span className="text-slate-600">Did the resident already arrive?</span>
                    <button
                      type="button"
                      onClick={handleSwitchFollowUpToReturn}
                      className="font-semibold text-[#152852] underline-offset-2 hover:underline cursor-pointer"
                    >
                      Record return instead
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setFollowUpSlipId(null)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveFollowUp}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Save follow-up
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
                    <h4 className="text-base font-bold text-[#152852]">Follow-up recorded</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      The pass slip record has been updated with your follow-up note.
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F4F7FC] p-3.5 text-xs">
                    <p className="font-bold text-slate-900">
                      {followUpItem.residentName} · {followUpMethod}
                    </p>
                    <p className="mt-0.5 text-slate-500">{followUpNote}</p>
                  </div>
                </div>
                <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setFollowUpSlipId(null)}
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
          MODAL 5: Pass Slip Details
      ───────────────────────────────────────────────────────────── */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-[#152852]">Pass slip details</h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                      detailItem.effectiveStatus
                    )}`}
                  >
                    {getStatusLabel(detailItem.effectiveStatus)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {detailDepartedDone
                    ? 'The pass slip record has been updated.'
                    : 'Complete record of resident pass slip authorization and timestamps.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailSlipId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[72vh] space-y-3 overflow-y-auto p-5">
              {detailDepartedDone && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>The pass slip record has been updated and marked as Out.</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Resident
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-900">
                    {detailItem.residentName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{detailItem.dormRoomLabel}</p>
                </div>

                <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Slip ID
                  </span>
                  <p className="mt-1 font-mono text-xs font-bold text-[#152852]">
                    {detailItem.slipCode}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Contact:{' '}
                    {detailItem.slip.contact_during_leave ||
                      detailItem.dormer?.contact_number ||
                      '—'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Destination / Purpose
                </span>
                <p className="mt-1 text-xs font-bold text-slate-900">
                  {detailItem.slip.destination}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">{detailItem.slip.purpose}</p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Departure
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-900">
                    {formatDateTime(detailItem.slip.departure_datetime)}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Expected return
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-900">
                    {formatDateTime(detailItem.slip.expected_return_datetime)}
                  </p>
                </div>
              </div>

              {detailItem.slip.actual_return_datetime && (
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/70 p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-emerald-700 uppercase">
                    Actual return
                  </span>
                  <p className="mt-1 text-xs font-bold text-emerald-900">
                    {formatDateTime(detailItem.slip.actual_return_datetime)}
                  </p>
                </div>
              )}

              <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Authorization / Review notes
                </span>
                <p className="mt-1 text-xs font-semibold text-slate-800">
                  {detailItem.slip.reviewed_by
                    ? `Reviewed by ${detailItem.reviewerName}`
                    : 'Pending personnel review'}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {detailItem.slip.review_notes || detailItem.slip.remarks || 'No notes recorded.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
              {detailItem.effectiveStatus === 'approved' && (
                <button
                  type="button"
                  onClick={handleMarkDeparted}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E2B743] px-3.5 py-2 text-xs font-semibold text-[#152852] shadow-2xs hover:bg-[#d5a934] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Mark as Out (Departed)</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailSlipId(null)}
                className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
              >
                Back to pass slips
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 6: Export Pass Slip Report
      ───────────────────────────────────────────────────────────── */}
      {exportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">Export pass slip report</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Review the current filter scope and choose your export format.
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

            <div className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Departure Date Scope
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-900">
                    {formatDateOnly(selectedDate)}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Filter Summary
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-900">
                    {selectedDorm} · {selectedStatus} ({filteredPassSlips.length} slips)
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold text-slate-800">Format</label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
                        Printable formal pass slip log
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
                onClick={handlePrepareExport}
                className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
              >
                Prepare report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
