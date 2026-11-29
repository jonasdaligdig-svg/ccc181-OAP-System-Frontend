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
  Plus,
  Printer,
  RotateCcw,
  Search,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useOap } from '../../context/useOap';
import type {
  Bed,
  Dormer,
  MonitoringRecord,
  PassSlip,
  PassSlipStatus,
  ResidentMovementType,
  Room,
  RoomAssignment,
} from '../../types/oap';

type PresenceStatus = 'Inside' | 'On pass' | 'Overdue';

const DORMITORY_OPTIONS = ['All', 'Dorm A', 'Dorm B', 'Dorm C'] as const;
const STATUS_OPTIONS = ['All', 'Inside', 'On pass', 'Overdue'] as const;
const MOVEMENT_TYPE_OPTIONS: { value: ResidentMovementType; label: string }[] = [
  { value: 'returned', label: 'Returned to dormitory' },
  { value: 'departed', label: 'Departed on pass' },
  { value: 'checkin', label: 'Front desk check-in' },
  { value: 'followup', label: 'Follow-up note' },
];
const FOLLOWUP_NEXT_ACTIONS = [
  'Contact resident and verify location',
  'Contact emergency guardian',
  'Dormitory room check',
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

function formatDateOnly(dateStr: string): string {
  if (!dateStr) return '—';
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

function formatShortDue(isoStr?: string | null): string {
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

function formatCurrentTimeLabel(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getEffectivePassStatus(slip: PassSlip): PassSlipStatus {
  return (slip.status || slip.request_status || 'pending') as PassSlipStatus;
}

function getSlipCode(slip: PassSlip): string {
  return slip.slip_code || `PS-2026-${String(slip.pass_slip_id).padStart(4, '0')}`;
}

function getPresenceBadgeClasses(status: PresenceStatus): string {
  switch (status) {
    case 'Inside':
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200/70';
    case 'On pass':
      return 'bg-amber-50 text-amber-700 border border-amber-200/70';
    case 'Overdue':
      return 'bg-rose-50 text-rose-700 border border-rose-200/70';
  }
}

interface ResidentActivityItem {
  id: string;
  timestamp: string;
  title: string;
  detail: string;
  badge?: string;
}

interface MonitoredResident {
  dormer: Dormer;
  fullName: string;
  assignment: RoomAssignment;
  bed: Bed | undefined;
  room: Room | undefined;
  buildingId: number;
  dormName: string;
  roomNumber: string;
  roomShort: string;
  bedNumber: string;
  dormRoomDisplay: string;
  fullAssignmentLabel: string;
  presenceStatus: PresenceStatus;
  activePassSlip: PassSlip | null;
  relatedPassSlip: PassSlip | null;
  expectedReturnDatetime: string | null;
  lastMovementLabel: string;
  lastMovementTimestamp: string;
  activityHistory: ResidentActivityItem[];
}

export default function ResidentMonitoring() {
  const {
    dormers,
    buildings,
    rooms,
    beds,
    roomAssignments,
    passSlips,
    monitoringRecords,
    personnel,
    recordResidentMovement,
    saveResidentFollowUp,
  } = useOap();

  const todayDate = getLocalTodayDate();
  const [selectedDate, setSelectedDate] = useState<string>(todayDate);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDorm, setSelectedDorm] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [currentPage, setCurrentPage] = useState(1);

  // Dropdown visibility
  const [dateDropdownOpen, setDateDropdownOpen] = useState(false);
  const [dormDropdownOpen, setDormDropdownOpen] = useState(false);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);

  const dateRef = useRef<HTMLDivElement>(null);
  const dormRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const residentComboRef = useRef<HTMLDivElement>(null);

  // Modal 1: Record resident movement
  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const [movementStep, setMovementStep] = useState<'form' | 'done'>('form');
  const [movementDormerId, setMovementDormerId] = useState<number>(0);
  const [residentSearch, setResidentSearch] = useState('');
  const [residentDropdownOpen, setResidentDropdownOpen] = useState(false);
  const [movementType, setMovementType] = useState<ResidentMovementType>('returned');
  const [movementDate, setMovementDate] = useState(todayDate);
  const [movementTime, setMovementTime] = useState(getLocalNowTime());
  const [movementRemarks, setMovementRemarks] = useState('');
  const [movementError, setMovementError] = useState<string | null>(null);

  // Modal 2: Resident profile
  const [profileDormerId, setProfileDormerId] = useState<number | null>(null);

  // Modal 3: Priority resident follow-ups
  const [followUpModalOpen, setFollowUpModalOpen] = useState(false);
  const [followUpStep, setFollowUpStep] = useState<'form' | 'done'>('form');
  const [followUpDormerId, setFollowUpDormerId] = useState<number>(0);
  const [followUpNextAction, setFollowUpNextAction] = useState<string>(FOLLOWUP_NEXT_ACTIONS[0]);
  const [followUpNote, setFollowUpNote] = useState('');
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  // Modal 4: Export resident monitoring report
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportStep, setExportStep] = useState<'form' | 'done'>('form');
  const [exportFormat, setExportFormat] = useState<'csv' | 'pdf'>('csv');

  // Close dropdowns on outside click / Escape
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

  // Available dates for selector pill
  const availableDates = useMemo(() => {
    const set = new Set<string>([todayDate]);
    monitoringRecords.forEach((m) => {
      if (m.record_date) set.add(m.record_date.slice(0, 10));
    });
    passSlips.forEach((p) => {
      if (p.departure_datetime) set.add(p.departure_datetime.slice(0, 10));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [todayDate, monitoringRecords, passSlips]);

  // Build live list of active assigned residents with presence, pass slips & movement history
  const monitoredResidents: MonitoredResident[] = useMemo(() => {
    const activeAssignments = roomAssignments.filter((a) => a.assignment_status === 'active');

    return activeAssignments
      .map((assignment): MonitoredResident | null => {
        const dormer = dormers.find((d) => d.dormer_id === assignment.dormer_id);
        if (!dormer) return null;

        const bed = beds.find((b) => b.bed_id === assignment.bed_id);
        const room = bed ? rooms.find((r) => r.room_id === bed.room_id) : undefined;
        const buildingId = room?.building_id || 0;
        const dormName = getDormShortName(buildingId);
        const roomNumber = room?.room_number || 'Unassigned';
        const roomShort = formatShortRoomNumber(roomNumber);
        const bedNumber = bed?.bed_number || '—';
        const fullName = `${dormer.first_name} ${
          dormer.middle_name ? `${dormer.middle_name} ` : ''
        }${dormer.last_name}`.trim();

        const residentSlips = passSlips
          .filter((p) => p.dormer_id === dormer.dormer_id)
          .sort((a, b) => b.pass_slip_id - a.pass_slip_id);

        const overdueSlip =
          residentSlips.find((p) => getEffectivePassStatus(p) === 'overdue') || null;
        const outSlip = residentSlips.find((p) => getEffectivePassStatus(p) === 'out') || null;
        const approvedSlip =
          residentSlips.find((p) => getEffectivePassStatus(p) === 'approved') || null;

        let presenceStatus: PresenceStatus = 'Inside';
        let activePassSlip: PassSlip | null = null;
        let expectedReturnDatetime: string | null = null;

        if (overdueSlip) {
          presenceStatus = 'Overdue';
          activePassSlip = overdueSlip;
          expectedReturnDatetime = overdueSlip.expected_return_datetime;
        } else if (outSlip) {
          presenceStatus = 'On pass';
          activePassSlip = outSlip;
          expectedReturnDatetime = outSlip.expected_return_datetime;
        }

        const relatedPassSlip = activePassSlip || approvedSlip || null;

        // Collect movement / monitoring history + pass slip events for this resident
        const residentLogs = monitoringRecords
          .filter((m) => m.dormer_id === dormer.dormer_id)
          .sort((a, b) => b.monitoring_id - a.monitoring_id);

        const historyItems: ResidentActivityItem[] = [];

        residentLogs.forEach((log: MonitoringRecord) => {
          const staff = personnel.find((p) => p.personnel_id === log.recorded_by);
          const staffLabel = staff ? `${staff.first_name} ${staff.last_name}` : 'Staff';
          const ts = log.movement_time || log.record_date;
          historyItems.push({
            id: `mon-${log.monitoring_id}`,
            timestamp: ts,
            title: log.monitoring_type,
            detail: `${log.description} (Recorded by ${staffLabel})`,
            badge: log.movement_type ? log.monitoring_type : 'Monitoring',
          });
        });

        residentSlips.forEach((slip) => {
          const status = getEffectivePassStatus(slip);
          const code = getSlipCode(slip);
          if (status === 'returned' && slip.actual_return_datetime) {
            historyItems.push({
              id: `ps-ret-${slip.pass_slip_id}`,
              timestamp: slip.actual_return_datetime,
              title: `Returned (${code})`,
              detail: `Returned from ${slip.destination} — ${slip.purpose}`,
              badge: 'Pass Slip',
            });
          } else if (status === 'out' || status === 'overdue') {
            historyItems.push({
              id: `ps-out-${slip.pass_slip_id}`,
              timestamp: slip.departure_datetime,
              title: `Departed on pass (${code})`,
              detail: `${slip.destination} · Due ${formatShortDue(slip.expected_return_datetime)}`,
              badge: status === 'overdue' ? 'Overdue' : 'On pass',
            });
          } else if (status === 'approved') {
            historyItems.push({
              id: `ps-app-${slip.pass_slip_id}`,
              timestamp: slip.departure_datetime,
              title: `Approved pass (${code})`,
              detail: `${slip.destination} — ${slip.purpose}`,
              badge: 'Approved',
            });
          }
        });

        // Sort newest timestamp first
        historyItems.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

        const latestEvent = historyItems[0];
        const lastMovementLabel = latestEvent
          ? `${latestEvent.title.replace(/\s*\(PS-[^)]+\)/, '')} · ${formatShortDue(
              latestEvent.timestamp
            )}`
          : `Checked in · ${formatDateOnly(assignment.start_date)}`;

        return {
          dormer,
          fullName,
          assignment,
          bed,
          room,
          buildingId,
          dormName,
          roomNumber,
          roomShort,
          bedNumber,
          dormRoomDisplay: `${dormName} / ${roomShort}`,
          fullAssignmentLabel: `${dormName} / ${roomShort} / ${bedNumber}`,
          presenceStatus,
          activePassSlip,
          relatedPassSlip,
          expectedReturnDatetime,
          lastMovementLabel,
          lastMovementTimestamp: latestEvent?.timestamp || assignment.start_date,
          activityHistory: historyItems,
        };
      })
      .filter((item): item is MonitoredResident => item !== null)
      .sort((a, b) => {
        // Put Overdue first, then On pass, then Inside alphabetically
        const order: Record<PresenceStatus, number> = { Overdue: 0, 'On pass': 1, Inside: 2 };
        if (order[a.presenceStatus] !== order[b.presenceStatus]) {
          return order[a.presenceStatus] - order[b.presenceStatus];
        }
        return a.fullName.localeCompare(b.fullName);
      });
  }, [roomAssignments, dormers, beds, rooms, passSlips, monitoringRecords, personnel]);

  // 4 Live KPI Metrics
  const kpiStats = useMemo(() => {
    const total = monitoredResidents.length;
    const insideCount = monitoredResidents.filter((r) => r.presenceStatus === 'Inside').length;
    const onPassCount = monitoredResidents.filter((r) => r.presenceStatus === 'On pass').length;
    const overdueCount = monitoredResidents.filter((r) => r.presenceStatus === 'Overdue').length;
    const insidePct = total > 0 ? Math.round((insideCount / total) * 100) : 0;

    return {
      total,
      insideCount,
      onPassCount,
      overdueCount,
      insidePct,
    };
  }, [monitoredResidents]);

  // Presence by Dormitory card rows
  const presenceByDormitory = useMemo(() => {
    return buildings.map((bldg) => {
      const residentsInBldg = monitoredResidents.filter((r) => r.buildingId === bldg.building_id);
      const total = residentsInBldg.length;
      const inside = residentsInBldg.filter((r) => r.presenceStatus === 'Inside').length;
      const pct = total > 0 ? Math.round((inside / total) * 100) : 0;
      return {
        building_id: bldg.building_id,
        building_name: bldg.building_name,
        inside,
        total,
        pct,
      };
    });
  }, [buildings, monitoredResidents]);

  // Overdue residents for Priority Follow-ups card & modal
  const overdueResidents = useMemo(
    () => monitoredResidents.filter((r) => r.presenceStatus === 'Overdue'),
    [monitoredResidents]
  );

  // Filtered table rows
  const filteredResidents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monitoredResidents.filter((r) => {
      if (selectedDorm !== 'All' && r.dormName !== selectedDorm) return false;
      if (selectedStatus !== 'All' && r.presenceStatus !== selectedStatus) return false;
      if (q) {
        const matchesName = r.fullName.toLowerCase().includes(q);
        const matchesId = r.dormer.student_number.toLowerCase().includes(q);
        const matchesRoom =
          r.roomNumber.toLowerCase().includes(q) ||
          r.roomShort.toLowerCase().includes(q) ||
          r.dormRoomDisplay.toLowerCase().includes(q);
        if (!matchesName && !matchesId && !matchesRoom) return false;
      }
      return true;
    });
  }, [monitoredResidents, selectedDorm, selectedStatus, searchQuery]);

  // Pagination (6 per page)
  const totalPages = Math.max(1, Math.ceil(filteredResidents.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedResidents = filteredResidents.slice(startIdx, startIdx + ITEMS_PER_PAGE);

  const hasActiveFilters =
    selectedDorm !== 'All' || selectedStatus !== 'All' || searchQuery.trim() !== '';

  const handleResetFilters = () => {
    setSelectedDorm('All');
    setSelectedStatus('All');
    setSearchQuery('');
    setCurrentPage(1);
  };

  // Searchable Resident Combobox filtering for Record Movement modal
  const filteredComboboxResidents = useMemo(() => {
    const q = residentSearch.trim().toLowerCase();
    if (!q) return monitoredResidents;
    const selectedOpt = monitoredResidents.find((r) => r.dormer.dormer_id === movementDormerId);
    if (selectedOpt) {
      const selectedLabel =
        `${selectedOpt.fullName} · ${selectedOpt.dormer.student_number} · ${selectedOpt.dormRoomDisplay}`.toLowerCase();
      if (q === selectedLabel) return monitoredResidents;
    }
    return monitoredResidents.filter((r) => {
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.dormer.student_number.toLowerCase().includes(q) ||
        r.roomNumber.toLowerCase().includes(q) ||
        r.roomShort.toLowerCase().includes(q) ||
        r.dormRoomDisplay.toLowerCase().includes(q)
      );
    });
  }, [monitoredResidents, residentSearch, movementDormerId]);

  const selectedMovementResident = useMemo(
    () => monitoredResidents.find((r) => r.dormer.dormer_id === movementDormerId) || null,
    [monitoredResidents, movementDormerId]
  );

  const profileResident = useMemo(
    () => monitoredResidents.find((r) => r.dormer.dormer_id === profileDormerId) || null,
    [monitoredResidents, profileDormerId]
  );

  const selectedFollowUpResident = useMemo(
    () => overdueResidents.find((r) => r.dormer.dormer_id === followUpDormerId) || null,
    [overdueResidents, followUpDormerId]
  );

  // Modal Handlers
  const handleOpenMovementModal = () => {
    setMovementDormerId(0);
    setResidentSearch('');
    setResidentDropdownOpen(false);
    setMovementType('returned');
    setMovementDate(getLocalTodayDate());
    setMovementTime(getLocalNowTime());
    setMovementRemarks('');
    setMovementError(null);
    setMovementStep('form');
    setMovementModalOpen(true);
  };

  const handleSelectComboboxResident = (resItem: MonitoredResident) => {
    setMovementDormerId(resItem.dormer.dormer_id);
    setResidentSearch(
      `${resItem.fullName} · ${resItem.dormer.student_number} · ${resItem.dormRoomDisplay}`
    );
    setResidentDropdownOpen(false);
    setMovementError(null);
    // Suggest natural default movement type based on current presence
    if (resItem.presenceStatus === 'On pass' || resItem.presenceStatus === 'Overdue') {
      setMovementType('returned');
    } else if (
      resItem.relatedPassSlip &&
      getEffectivePassStatus(resItem.relatedPassSlip) === 'approved'
    ) {
      setMovementType('departed');
    } else {
      setMovementType('checkin');
    }
  };

  const handleComboboxInputChange = (val: string) => {
    setResidentSearch(val);
    setResidentDropdownOpen(true);
    if (movementDormerId) {
      setMovementDormerId(0);
    }
  };

  const handleSaveMovement = () => {
    setMovementError(null);
    if (!selectedMovementResident) {
      setMovementError('Please select a valid resident from the list.');
      return;
    }
    if (!movementDate || !movementTime) {
      setMovementError('Movement date and time are required.');
      return;
    }
    const res = recordResidentMovement({
      dormer_id: selectedMovementResident.dormer.dormer_id,
      movement_type: movementType,
      movement_time: `${movementDate}T${movementTime}`,
      pass_slip_id: selectedMovementResident.relatedPassSlip?.pass_slip_id,
      remarks: movementRemarks,
    });
    if (!res.ok) {
      setMovementError(res.error || 'Could not record resident movement.');
      return;
    }
    setMovementStep('done');
  };

  const handleOpenFollowUpModal = (targetDormerId?: number) => {
    const initialId = targetDormerId ?? overdueResidents[0]?.dormer.dormer_id ?? 0;
    setFollowUpDormerId(initialId);
    setFollowUpNextAction(FOLLOWUP_NEXT_ACTIONS[0]);
    setFollowUpNote('');
    setFollowUpError(null);
    setFollowUpStep('form');
    setFollowUpModalOpen(true);
  };

  const handleSaveFollowUp = () => {
    setFollowUpError(null);
    if (!followUpDormerId) {
      setFollowUpError('Please select an overdue resident.');
      return;
    }
    if (!followUpNote.trim()) {
      setFollowUpError('Follow-up note is required.');
      return;
    }
    const res = saveResidentFollowUp({
      dormer_id: followUpDormerId,
      next_action: followUpNextAction,
      note: followUpNote,
    });
    if (!res.ok) {
      setFollowUpError(res.error || 'Unable to save follow-up.');
      return;
    }
    setFollowUpStep('done');
  };

  const handleOpenExportModal = () => {
    setExportFormat('csv');
    setExportStep('form');
    setExportModalOpen(true);
  };

  const handlePrepareReport = () => {
    if (exportFormat === 'csv') {
      const headers = [
        'Resident Name',
        'Student ID',
        'Dorm / Room / Bed',
        'Current Status',
        'Last Movement',
        'Expected Return',
        'Related Pass Slip',
      ];
      const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
      const rows = filteredResidents.map((r) => [
        escapeCsv(r.fullName),
        escapeCsv(r.dormer.student_number),
        escapeCsv(r.fullAssignmentLabel),
        escapeCsv(r.presenceStatus),
        escapeCsv(r.lastMovementLabel),
        escapeCsv(r.expectedReturnDatetime ? formatDateTime(r.expectedReturnDatetime) : '—'),
        escapeCsv(r.relatedPassSlip ? getSlipCode(r.relatedPassSlip) : 'None'),
      ]);

      const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `msun_resident_monitoring_${selectedDate}.csv`;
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

  return (
    <div className="space-y-6">
      {/* 1. Header & Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#152852]">
            Resident Monitoring
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Track resident presence, movements, and follow-ups across dormitories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date display/selector pill */}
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
              <span>
                {selectedDate === todayDate
                  ? `Today · ${formatDateOnly(selectedDate)}`
                  : formatDateOnly(selectedDate)}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {dateDropdownOpen && (
              <div className="absolute right-0 top-11 z-30 w-52 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl">
                <div className="px-3 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Monitoring Date
                </div>
                {availableDates.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setSelectedDate(d);
                      setDateDropdownOpen(false);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs cursor-pointer ${
                      selectedDate === d
                        ? 'bg-[#FFF8EB] font-semibold text-[#152852]'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>
                      {d === todayDate ? `Today · ${formatDateOnly(d)}` : formatDateOnly(d)}
                    </span>
                    {selectedDate === d && <Check className="h-3.5 w-3.5 text-[#152852]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Export report */}
          <button
            type="button"
            onClick={handleOpenExportModal}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            <span>Export report</span>
          </button>

          {/* + Record movement */}
          <button
            type="button"
            onClick={handleOpenMovementModal}
            className="flex items-center gap-1.5 rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#1e3a75] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Record movement</span>
          </button>
        </div>
      </div>

      {/* 2. 4 KPI Cards Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Residents</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.total}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Across 3 dormitories</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Inside Dormitory</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.insideCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {kpiStats.insidePct}% of all residents
          </p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">On Approved Pass</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.onPassCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Away with valid permission</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Overdue Returns</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <XCircle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.overdueCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Immediate follow-up needed</p>
        </div>
      </div>

      {/* 3. Two-Column Workspace (Left ~72%, Right ~28%) */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,2.55fr)_minmax(280px,1fr)]">
        {/* Left Card — RESIDENT OVERVIEW */}
        <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-xs">
          <div>
            {/* Card Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
              <h2 className="text-xs font-bold tracking-wider text-[#152852] uppercase">
                RESIDENT OVERVIEW
              </h2>
              <span className="text-[11px] font-medium text-slate-400">
                Updated {formatCurrentTimeLabel()}
              </span>
            </div>

            {/* Filter Toolbar */}
            <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50/40 px-5 py-4">
              {/* Search Input */}
              <div className="relative min-w-[210px] flex-1">
                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search by resident name, student ID, or room..."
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

              {/* Status Custom Dropdown */}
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
                  <div className="absolute left-0 top-11 z-30 w-40 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl">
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
                    <th className="px-5 py-3">Resident / Student ID</th>
                    <th className="px-4 py-3">Dorm / Room / Bed</th>
                    <th className="px-4 py-3">Current status</th>
                    <th className="px-4 py-3">Last movement</th>
                    <th className="px-4 py-3">Expected return</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {paginatedResidents.length > 0 ? (
                    paginatedResidents.map((resItem) => (
                      <tr
                        key={resItem.dormer.dormer_id}
                        className="transition-colors hover:bg-slate-50/70"
                      >
                        <td className="px-5 py-3.5 align-top">
                          <p className="font-semibold text-slate-900">{resItem.fullName}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                            {resItem.dormer.student_number}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <p className="font-medium text-slate-800">{resItem.dormRoomDisplay}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">{resItem.bedNumber}</p>
                        </td>
                        <td className="px-4 py-3.5 align-top whitespace-nowrap">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getPresenceBadgeClasses(
                              resItem.presenceStatus
                            )}`}
                          >
                            {resItem.presenceStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 align-top text-slate-600">
                          {resItem.lastMovementLabel}
                        </td>
                        <td className="px-4 py-3.5 align-top whitespace-nowrap">
                          {resItem.presenceStatus === 'Inside' ? (
                            <span className="text-slate-400">—</span>
                          ) : resItem.presenceStatus === 'Overdue' ? (
                            <span className="font-semibold text-rose-600">
                              {formatDateTime(resItem.expectedReturnDatetime)}
                            </span>
                          ) : (
                            <span className="font-medium text-slate-700">
                              {formatDateTime(resItem.expectedReturnDatetime)}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setProfileDormerId(resItem.dormer.dormer_id)}
                            className="rounded-lg bg-[#EEF2FA] px-3 py-1.5 text-[11px] font-semibold text-[#152852] transition-colors hover:bg-[#E0E7F5] cursor-pointer"
                          >
                            View profile
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF8EB] text-[#152852]">
                            <Users className="h-5 w-5" />
                          </span>
                          <p className="mt-3 text-sm font-semibold text-slate-800">
                            No residents match your filters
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
              {filteredResidents.length === 0
                ? 'Showing 0 residents'
                : `Showing ${startIdx + 1}–${Math.min(
                    startIdx + ITEMS_PER_PAGE,
                    filteredResidents.length
                  )} of ${filteredResidents.length} residents`}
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
          {/* Card 1 — Presence by Dormitory */}
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-[#152852]">Presence by Dormitory</h2>
            <p className="mt-0.5 text-xs text-slate-500">Residents currently inside</p>

            <div className="mt-4 space-y-3.5">
              {presenceByDormitory.map((row) => (
                <div key={row.building_id}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">{row.building_name}</span>
                    <span className="font-bold text-[#152852]">
                      {row.inside} / {row.total}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#152852] transition-all duration-300"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Card 2 — Priority Follow-ups */}
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#152852]">Priority Follow-ups</h2>
                <p
                  className={`mt-0.5 text-xs font-medium ${
                    overdueResidents.length > 0 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  {overdueResidents.length === 0
                    ? '0 residents past return time'
                    : overdueResidents.length === 1
                    ? '1 resident past return time'
                    : `${overdueResidents.length} residents past return time`}
                </p>
              </div>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                  overdueResidents.length > 0
                    ? 'bg-rose-50 text-rose-600'
                    : 'bg-emerald-50 text-emerald-600'
                }`}
              >
                {overdueResidents.length > 0 ? (
                  <AlertCircle className="h-4 w-4" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
              </span>
            </div>

            {overdueResidents.length === 0 ? (
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-3.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>No overdue follow-ups. All residents have checked in on time.</span>
              </div>
            ) : (
              <>
                <div className="mt-4 space-y-2.5">
                  {overdueResidents.map((resItem) => (
                    <button
                      key={resItem.dormer.dormer_id}
                      type="button"
                      onClick={() => handleOpenFollowUpModal(resItem.dormer.dormer_id)}
                      className="flex w-full flex-col rounded-xl border border-slate-100 bg-[#F4F7FC] px-3.5 py-2.5 text-left transition hover:border-rose-200 hover:bg-rose-50/50 cursor-pointer"
                    >
                      <span className="truncate text-xs font-bold text-slate-900">
                        {resItem.fullName}
                      </span>
                      <span className="mt-0.5 truncate text-[11px] font-medium text-rose-600">
                        {resItem.dormRoomDisplay} · Due{' '}
                        {formatShortDue(resItem.expectedReturnDatetime)}
                      </span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenFollowUpModal()}
                  className="mt-4 w-full rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 cursor-pointer"
                >
                  View follow-up list
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MODAL 1: Record Resident Movement
      ───────────────────────────────────────────────────────────── */}
      {movementModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  {movementStep === 'done' ? 'Movement recorded' : 'Record resident movement'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {movementStep === 'done'
                    ? 'The resident movement record has been saved.'
                    : 'Log resident arrival, departure, desk check-in, or follow-up note.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMovementModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {movementStep === 'form' ? (
              <>
                <div className="max-h-[72vh] space-y-4 overflow-y-auto p-5">
                  {movementError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                      {movementError}
                    </div>
                  )}

                  {/* Searchable Resident Combobox */}
                  <div ref={residentComboRef} className="relative">
                    <label
                      htmlFor="monitoring-resident-combobox"
                      className="mb-1 block text-xs font-bold text-slate-800"
                    >
                      Resident <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        id="monitoring-resident-combobox"
                        type="text"
                        role="combobox"
                        aria-expanded={residentDropdownOpen}
                        aria-autocomplete="list"
                        autoComplete="off"
                        value={residentSearch}
                        onFocus={() => setResidentDropdownOpen(true)}
                        onChange={(e) => handleComboboxInputChange(e.target.value)}
                        placeholder="Search by name, Student ID, or room..."
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] py-2.5 pl-9 pr-14 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#152852] focus:bg-white focus:outline-none"
                      />
                      <div className="absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
                        {residentSearch && (
                          <button
                            type="button"
                            onClick={() => {
                              setMovementDormerId(0);
                              setResidentSearch('');
                              setResidentDropdownOpen(true);
                            }}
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
                        {filteredComboboxResidents.length > 0 ? (
                          filteredComboboxResidents.map((opt) => {
                            const isSelected = opt.dormer.dormer_id === movementDormerId;
                            return (
                              <button
                                key={opt.dormer.dormer_id}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => handleSelectComboboxResident(opt)}
                                className={`flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#FFF8EB] font-semibold text-[#152852]'
                                    : 'text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <span className="truncate">
                                  {opt.fullName} · {opt.dormer.student_number} ·{' '}
                                  {opt.dormRoomDisplay}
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

                  {/* Movement type */}
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">
                      Movement type <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={movementType}
                      onChange={(e) => setMovementType(e.target.value as ResidentMovementType)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                    >
                      {MOVEMENT_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Movement time (Date + Time) */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-800">
                        Movement date <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={movementDate}
                        onChange={(e) => setMovementDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-800">
                        Movement time <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="time"
                        value={movementTime}
                        onChange={(e) => setMovementTime(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Related pass slip (read-only auto display) */}
                  <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Related pass slip
                    </span>
                    <p className="mt-1 text-xs font-bold text-slate-900">
                      {selectedMovementResident?.relatedPassSlip
                        ? `${getSlipCode(selectedMovementResident.relatedPassSlip)} · ${
                            selectedMovementResident.relatedPassSlip.destination
                          } (${getEffectivePassStatus(
                            selectedMovementResident.relatedPassSlip
                          ).toUpperCase()})`
                        : 'None'}
                    </p>
                  </div>

                  {/* Remarks */}
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">Remarks</label>
                    <textarea
                      rows={2}
                      value={movementRemarks}
                      onChange={(e) => setMovementRemarks(e.target.value)}
                      placeholder="Optional note about arrival, departure, or check-in..."
                      className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setMovementModalOpen(false)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveMovement}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Save movement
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
                    <h4 className="text-base font-bold text-[#152852]">Movement recorded</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      Resident presence and monitoring records have been updated.
                    </p>
                  </div>
                  {selectedMovementResident && (
                    <div className="rounded-xl bg-[#F4F7FC] p-3.5 text-xs">
                      <p className="font-bold text-slate-900">
                        {selectedMovementResident.fullName} ·{' '}
                        {MOVEMENT_TYPE_OPTIONS.find((m) => m.value === movementType)?.label}
                      </p>
                      <p className="mt-0.5 text-slate-500">
                        {formatDateTime(`${movementDate}T${movementTime}`)}
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setMovementModalOpen(false)}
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
          MODAL 2: Resident Profile — {Name}
      ───────────────────────────────────────────────────────────── */}
      {profileResident && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  Resident profile — {profileResident.fullName}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {profileResident.dormer.course} · {profileResident.dormer.year_level}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProfileDormerId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[72vh] space-y-4 overflow-y-auto p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Student ID
                  </span>
                  <p className="mt-1 font-mono text-xs font-bold text-slate-900">
                    {profileResident.dormer.student_number}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Assignment
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-900">
                    {profileResident.fullAssignmentLabel}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Current status
                  </span>
                  <div className="mt-1.5">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getPresenceBadgeClasses(
                        profileResident.presenceStatus
                      )}`}
                    >
                      {profileResident.presenceStatus}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Last movement
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-900">
                    {profileResident.lastMovementLabel}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Expected return
                </span>
                <p
                  className={`mt-1 text-xs font-bold ${
                    profileResident.presenceStatus === 'Overdue'
                      ? 'text-rose-600'
                      : 'text-slate-900'
                  }`}
                >
                  {profileResident.expectedReturnDatetime
                    ? formatDateTime(profileResident.expectedReturnDatetime)
                    : 'Not applicable'}
                </p>
              </div>

              <div>
                <p className="mb-2 text-xs font-bold text-[#152852]">Activity history</p>
                {profileResident.activityHistory.length > 0 ? (
                  <div className="space-y-2">
                    {profileResident.activityHistory.slice(0, 6).map((act) => (
                      <div
                        key={act.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-[#F4F7FC] p-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900">{act.title}</p>
                          <p className="mt-0.5 text-[11px] text-slate-600">{act.detail}</p>
                        </div>
                        <span className="shrink-0 text-[11px] font-medium text-slate-400">
                          {formatShortDue(act.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-400">
                    No recent activity recorded for this resident.
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
              <button
                type="button"
                onClick={() => setProfileDormerId(null)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setProfileDormerId(null)}
                className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
              >
                Back to residents
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 3: Priority Resident Follow-ups
      ───────────────────────────────────────────────────────────── */}
      {followUpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  {followUpStep === 'done'
                    ? 'Resident follow-up saved'
                    : 'Priority resident follow-ups'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {followUpStep === 'done'
                    ? 'The follow-up note has been added to the resident activity history.'
                    : 'Review overdue residents and document your follow-up action.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFollowUpModalOpen(false)}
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

                  {overdueResidents.length === 0 ? (
                    <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-4 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span>All residents have returned or been accounted for.</span>
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-slate-800">
                          Overdue residents ({overdueResidents.length})
                        </label>
                        <div className="space-y-2">
                          {overdueResidents.map((item) => {
                            const isSelected = item.dormer.dormer_id === followUpDormerId;
                            return (
                              <button
                                key={item.dormer.dormer_id}
                                type="button"
                                onClick={() => setFollowUpDormerId(item.dormer.dormer_id)}
                                className={`flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                                  isSelected
                                    ? 'border-[#152852] bg-[#FFF8EB] ring-1 ring-[#152852]'
                                    : 'border-slate-200 bg-[#F4F7FC] hover:bg-slate-100/70'
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-slate-900">
                                    {item.fullName}
                                  </p>
                                  <p className="mt-0.5 text-[11px] text-slate-500">
                                    {item.dormRoomDisplay} · {item.dormer.contact_number} ·
                                    Guardian: {item.dormer.emergency_contact_number}
                                  </p>
                                </div>
                                <span className="shrink-0 text-[11px] font-semibold text-rose-600">
                                  Due {formatShortDue(item.expectedReturnDatetime)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-800">
                          Next action <span className="text-rose-500">*</span>
                        </label>
                        <select
                          value={followUpNextAction}
                          onChange={(e) => setFollowUpNextAction(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                        >
                          {FOLLOWUP_NEXT_ACTIONS.map((act) => (
                            <option key={act} value={act}>
                              {act}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-800">
                          Follow-up note <span className="text-rose-500">*</span>
                        </label>
                        <textarea
                          rows={3}
                          value={followUpNote}
                          onChange={(e) => setFollowUpNote(e.target.value)}
                          placeholder="Record call outcome, guardian update, or room check findings..."
                          className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                        />
                      </div>
                    </>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setFollowUpModalOpen(false)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  {overdueResidents.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSaveFollowUp}
                      className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                    >
                      Save follow-up
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="space-y-4 p-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-[#152852]">Resident follow-up saved</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      The follow-up note has been recorded in Resident Monitoring.
                    </p>
                  </div>
                  {selectedFollowUpResident && (
                    <div className="rounded-xl bg-[#F4F7FC] p-3.5 text-xs">
                      <p className="font-bold text-slate-900">
                        {selectedFollowUpResident.fullName} · {followUpNextAction}
                      </p>
                      <p className="mt-0.5 text-slate-500">{followUpNote}</p>
                    </div>
                  )}
                </div>
                <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setFollowUpModalOpen(false)}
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
          MODAL 4: Export Resident Monitoring Report
      ───────────────────────────────────────────────────────────── */}
      {exportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  {exportStep === 'done'
                    ? 'Resident report ready'
                    : 'Export resident monitoring report'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {exportStep === 'done'
                    ? 'Your resident monitoring report has been generated.'
                    : 'Review the report scope and choose an export format.'}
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
                        Date
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {formatDateOnly(selectedDate)}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Scope
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {selectedDorm === 'All' ? 'All Dormitories' : selectedDorm} ·{' '}
                        {selectedStatus} ({filteredResidents.length} residents)
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Include
                    </span>
                    <p className="mt-1 text-xs font-bold text-[#152852]">
                      Presence, movement history, overdue returns
                    </p>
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
                            Printable formal monitoring report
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
                    <h4 className="text-base font-bold text-[#152852]">Resident report ready</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      {exportFormat === 'csv'
                        ? 'Your CSV report has been downloaded.'
                        : 'Your printable PDF report dialog has been opened.'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F4F7FC] p-3.5 text-xs">
                    <p className="font-bold text-slate-900">
                      {selectedDorm === 'All' ? 'All Dormitories' : selectedDorm} · {selectedStatus}
                    </p>
                    <p className="mt-0.5 text-slate-500">
                      {filteredResidents.length} residents included · {formatDateOnly(selectedDate)}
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
