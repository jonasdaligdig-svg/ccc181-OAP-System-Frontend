import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart,
  Bar,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BedDouble,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  PieChart,
  X,
} from 'lucide-react';
import { useOap } from '../../context/useOap';

const PERIOD_OPTIONS = [
  'All semesters (AY 2024–27)',
  'Current semester (2nd Sem 2026–27)',
  'Previous semester (1st Sem 2026–27)',
  'Academic year 2026–27',
  'Academic year 2025–26',
  'Academic year 2024–25',
] as const;

const DORMITORY_FILTER_OPTIONS = ['All dormitories', 'Dorm A', 'Dorm B', 'Dorm C'] as const;

const REPORT_TYPES = [
  'Semester occupancy summary',
  'Semester attendance summary',
  'Semester renewal status report',
  'Pass slip & movement summary',
] as const;

const REPORT_PERIODS = [
  '2nd semester · AY 2026–27',
  '1st semester · AY 2026–27',
  'Academic year 2026–27',
  'Academic year 2025–26',
  'Academic year 2024–25',
] as const;

type PeriodFilter = (typeof PERIOD_OPTIONS)[number];
type DormFilter = (typeof DORMITORY_FILTER_OPTIONS)[number];
type ReportType = (typeof REPORT_TYPES)[number];
type ReportFormat = 'PDF' | 'CSV';

interface SemesterReportEntry {
  id: string;
  name: string;
  termLabel: string;
  dormScope: DormFilter;
  format: ReportFormat;
  generatedAt: string;
  reportType: ReportType;
}

interface SemesterChartPoint {
  semester: string;
  shortLabel: string;
  rate: number;
  isCurrent: boolean;
}

function getLocalTodayLabel(): string {
  return new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDormShortName(buildingId?: number): 'Dorm A' | 'Dorm B' | 'Dorm C' | 'Unassigned' {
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

function getBuildingIdFromFilter(dorm: DormFilter): number | null {
  switch (dorm) {
    case 'Dorm A':
      return 1;
    case 'Dorm B':
      return 2;
    case 'Dorm C':
      return 3;
    default:
      return null;
  }
}

function formatShortTermLabel(period: string): string {
  if (period.startsWith('2nd semester')) return '2nd Sem · AY 2026–27';
  if (period.startsWith('1st semester')) return '1st Sem · AY 2026–27';
  if (period === 'Academic year 2025–26') return 'AY 2025–26';
  if (period === 'Academic year 2024–25') return 'AY 2024–25';
  return 'AY 2026–27';
}

function getIncludeSummaryText(reportType: ReportType, dormScope: DormFilter): string {
  const scopeText = dormScope === 'All dormitories' ? 'all dormitories' : dormScope;
  switch (reportType) {
    case 'Semester occupancy summary':
      return `Bed capacity, occupied/available counts, and occupancy rates for ${scopeText}`;
    case 'Semester attendance summary':
      return `Nightly roll-call totals, present/absent breakdown, and attendance rates for ${scopeText}`;
    case 'Semester renewal status report':
      return `Submitted renewal requests, approval counts, and pending reviews for ${scopeText}`;
    case 'Pass slip & movement summary':
      return `Pass slip counts, active leaves, overdue returns, and completions for ${scopeText}`;
  }
}

export default function AnalyticsReports() {
  const {
    buildings,
    rooms,
    beds,
    dormers,
    roomAssignments,
    attendanceRecords,
    renewalRequests,
    passSlips,
  } = useOap();

  const todayLabel = getLocalTodayLabel();
  const todayIso = getLocalTodayIso();

  // Header filters
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodFilter>('All semesters (AY 2024–27)');
  const [selectedDorm, setSelectedDorm] = useState<DormFilter>('All dormitories');
  const [periodDropdownOpen, setPeriodDropdownOpen] = useState(false);
  const [dormDropdownOpen, setDormDropdownOpen] = useState(false);

  const periodRef = useRef<HTMLDivElement>(null);
  const dormRef = useRef<HTMLDivElement>(null);

  // Semester report library state
  const [reports, setReports] = useState<SemesterReportEntry[]>([
    {
      id: 'rep-init-1',
      name: 'Semester occupancy summary',
      termLabel: '2nd Sem · AY 2026–27',
      dormScope: 'All dormitories',
      format: 'PDF',
      generatedAt: 'Nov 28, 2026 · 4:15 PM',
      reportType: 'Semester occupancy summary',
    },
    {
      id: 'rep-init-2',
      name: 'Semester attendance summary',
      termLabel: '2nd Sem · AY 2026–27',
      dormScope: 'All dormitories',
      format: 'CSV',
      generatedAt: 'Nov 27, 2026 · 6:40 PM',
      reportType: 'Semester attendance summary',
    },
    {
      id: 'rep-init-3',
      name: 'Semester renewal status report',
      termLabel: '2nd Sem · AY 2026–27',
      dormScope: 'All dormitories',
      format: 'PDF',
      generatedAt: 'Nov 26, 2026 · 11:20 AM',
      reportType: 'Semester renewal status report',
    },
  ]);

  // Modal 1: Generate dormitory report
  const [generateModalOpen, setGenerateModalOpen] = useState(false);
  const [generateStep, setGenerateStep] = useState<'form' | 'done'>('form');
  const [genReportType, setGenReportType] = useState<ReportType>('Semester occupancy summary');
  const [genPeriod, setGenPeriod] = useState<string>(REPORT_PERIODS[0]);
  const [genDormScope, setGenDormScope] = useState<DormFilter>('All dormitories');
  const [genFormat, setGenFormat] = useState<ReportFormat>('PDF');
  const [lastGeneratedReport, setLastGeneratedReport] = useState<SemesterReportEntry | null>(null);

  // Modal 2: Report preview / Download
  const [previewReport, setPreviewReport] = useState<SemesterReportEntry | null>(null);
  const [previewDone, setPreviewDone] = useState(false);

  // Close dropdowns on outside click / Escape
  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      const target = e.target as Node;
      if (periodRef.current && !periodRef.current.contains(target)) setPeriodDropdownOpen(false);
      if (dormRef.current && !dormRef.current.contains(target)) setDormDropdownOpen(false);
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setPeriodDropdownOpen(false);
        setDormDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  // Helper: map dormer_id -> Dorm short name via active assignment
  const dormerToDormMap = useMemo(() => {
    const map = new Map<number, 'Dorm A' | 'Dorm B' | 'Dorm C' | 'Unassigned'>();
    roomAssignments.forEach((a) => {
      if (a.assignment_status !== 'active') return;
      const bed = beds.find((b) => b.bed_id === a.bed_id);
      const room = bed ? rooms.find((r) => r.room_id === bed.room_id) : undefined;
      map.set(a.dormer_id, getDormShortName(room?.building_id));
    });
    return map;
  }, [roomAssignments, beds, rooms]);

  // Per-building live occupancy
  const buildingOccupancy = useMemo(() => {
    return buildings.map((bldg) => {
      const bldgRooms = rooms.filter((r) => r.building_id === bldg.building_id);
      const roomIds = new Set(bldgRooms.map((r) => r.room_id));
      const bldgBeds = beds.filter((b) => roomIds.has(b.room_id));
      const occupied = bldgBeds.filter((b) => b.bed_status === 'occupied').length;
      const capacity = bldgBeds.length;
      const available = Math.max(0, capacity - occupied);
      const rate = capacity > 0 ? Math.round((occupied / capacity) * 100) : 0;
      return {
        building_id: bldg.building_id,
        shortName: getDormShortName(bldg.building_id),
        building_name: bldg.building_name,
        occupied,
        capacity,
        available,
        rate,
      };
    });
  }, [buildings, rooms, beds]);

  const totalCapacityAll = useMemo(
    () => buildingOccupancy.reduce((sum, b) => sum + b.capacity, 0),
    [buildingOccupancy]
  );
  const totalOccupiedAll = useMemo(
    () => buildingOccupancy.reduce((sum, b) => sum + b.occupied, 0),
    [buildingOccupancy]
  );

  // Highest occupancy building for the soft-amber callout
  const highestOccupancyBuilding = useMemo(() => {
    if (buildingOccupancy.length === 0) return null;
    return [...buildingOccupancy].sort((a, b) => {
      if (b.rate !== a.rate) return b.rate - a.rate;
      return b.occupied - a.occupied;
    })[0];
  }, [buildingOccupancy]);

  // Filtered KPIs (live from OapContext)
  const kpiStats = useMemo(() => {
    const targetBuildingId = getBuildingIdFromFilter(selectedDorm);
    const scopedRooms = targetBuildingId
      ? rooms.filter((r) => r.building_id === targetBuildingId)
      : rooms;
    const scopedRoomIds = new Set(scopedRooms.map((r) => r.room_id));
    const scopedBeds = beds.filter((b) => scopedRoomIds.has(b.room_id));

    const totalBeds = scopedBeds.length;
    const occupiedBeds = scopedBeds.filter((b) => b.bed_status === 'occupied').length;
    const availableBeds = Math.max(0, totalBeds - occupiedBeds);
    const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

    // Filter renewals by selected dormitory if applicable
    const scopedRenewals =
      selectedDorm === 'All dormitories'
        ? renewalRequests
        : renewalRequests.filter((req) => dormerToDormMap.get(req.dormer_id) === selectedDorm);

    const renewalTotal = scopedRenewals.length;
    const renewalApproved = scopedRenewals.filter((r) => r.renewal_status === 'approved').length;
    const renewalApprovalRate =
      renewalTotal > 0 ? Math.round((renewalApproved / renewalTotal) * 100) : 0;

    return {
      totalBeds,
      occupiedBeds,
      availableBeds,
      occupancyRate,
      renewalTotal,
      renewalApproved,
      renewalApprovalRate,
    };
  }, [selectedDorm, rooms, beds, renewalRequests, dormerToDormMap]);

  // 6-semester chart data synced live to filtered current occupancy rate
  const chartData: SemesterChartPoint[] = useMemo(() => {
    const currentRate = kpiStats.occupancyRate;
    const baseOffsets = [-12, -10, -7, -5, -3];
    const scale = currentRate < 15 ? (currentRate > 0 ? currentRate / 15 : 0) : 1;

    const historicalRates = baseOffsets.map((offset) => {
      if (currentRate === 0) return 0;
      const val = Math.round(currentRate + offset * scale);
      return Math.max(2, Math.min(100, val));
    });

    return [
      {
        semester: '1st Sem 2024–25',
        shortLabel: '1st Sem\n2024–25',
        rate: historicalRates[0],
        isCurrent: false,
      },
      {
        semester: '2nd Sem 2024–25',
        shortLabel: '2nd Sem\n2024–25',
        rate: historicalRates[1],
        isCurrent: false,
      },
      {
        semester: '1st Sem 2025–26',
        shortLabel: '1st Sem\n2025–26',
        rate: historicalRates[2],
        isCurrent: false,
      },
      {
        semester: '2nd Sem 2025–26',
        shortLabel: '2nd Sem\n2025–26',
        rate: historicalRates[3],
        isCurrent: false,
      },
      {
        semester: '1st Sem 2026–27',
        shortLabel: '1st Sem\n2026–27',
        rate: historicalRates[4],
        isCurrent: false,
      },
      {
        semester: '2nd Sem 2026–27',
        shortLabel: '2nd Sem\n2026–27',
        rate: currentRate,
        isCurrent: true,
      },
    ];
  }, [kpiStats.occupancyRate]);

  // Filter chart bars according to selected Reporting Period
  const displayedChartData = useMemo(() => {
    switch (selectedPeriod) {
      case 'Current semester (2nd Sem 2026–27)':
        return chartData.filter((d) => d.semester === '2nd Sem 2026–27');
      case 'Previous semester (1st Sem 2026–27)':
        return chartData.filter((d) => d.semester === '1st Sem 2026–27');
      case 'Academic year 2026–27':
        return chartData.filter((d) => d.semester.endsWith('2026–27'));
      case 'Academic year 2025–26':
        return chartData.filter((d) => d.semester.endsWith('2025–26'));
      case 'Academic year 2024–25':
        return chartData.filter((d) => d.semester.endsWith('2024–25'));
      case 'All semesters (AY 2024–27)':
      default:
        return chartData;
    }
  }, [chartData, selectedPeriod]);

  const trendDelta =
    displayedChartData.length > 1
      ? displayedChartData[displayedChartData.length - 1].rate - displayedChartData[0].rate
      : 0;
  const hasScopePill =
    selectedPeriod !== 'All semesters (AY 2024–27)' || selectedDorm !== 'All dormitories';

  const periodSubtitle =
    selectedPeriod === 'All semesters (AY 2024–27)' ||
    selectedPeriod === 'Current semester (2nd Sem 2026–27)'
      ? 'Current semester rate'
      : selectedPeriod;

  // Live summary generator for Report Preview modal & CSV export
  const buildLiveReportSummary = (report: SemesterReportEntry): string => {
    const targetBldgId = getBuildingIdFromFilter(report.dormScope);
    const scopedRooms = targetBldgId
      ? rooms.filter((r) => r.building_id === targetBldgId)
      : rooms;
    const scopedRoomIds = new Set(scopedRooms.map((r) => r.room_id));
    const scopedBeds = beds.filter((b) => scopedRoomIds.has(b.room_id));
    const occ = scopedBeds.filter((b) => b.bed_status === 'occupied').length;
    const cap = scopedBeds.length;
    const occRate = cap > 0 ? Math.round((occ / cap) * 100) : 0;

    const filterByDorm = (dormerId: number) =>
      report.dormScope === 'All dormitories' || dormerToDormMap.get(dormerId) === report.dormScope;

    if (report.reportType === 'Semester occupancy summary') {
      return `${occ} of ${cap} beds occupied (${occRate}% occupancy) across ${
        report.dormScope === 'All dormitories' ? `${buildings.length} dormitories` : report.dormScope
      }.`;
    }

    if (report.reportType === 'Semester attendance summary') {
      const logs = attendanceRecords.filter((a) => filterByDorm(a.dormer_id));
      const present = logs.filter(
        (a) => a.attendance_status === 'present' || a.attendance_status === 'excused'
      ).length;
      const absent = logs.filter((a) => a.attendance_status === 'absent').length;
      return `${logs.length} roll-call logs recorded (${present} present/excused · ${absent} absent) for ${report.dormScope}.`;
    }

    if (report.reportType === 'Semester renewal status report') {
      const reqs = renewalRequests.filter((r) => filterByDorm(r.dormer_id));
      const approved = reqs.filter((r) => r.renewal_status === 'approved').length;
      const pending = reqs.filter((r) => r.renewal_status === 'pending').length;
      return `${reqs.length} renewal requests (${approved} approved · ${pending} pending) for ${report.dormScope}.`;
    }

    const slips = passSlips.filter((p) => filterByDorm(p.dormer_id));
    const active = slips.filter((p) => {
      const s = p.status || p.request_status;
      return s === 'out' || s === 'overdue';
    }).length;
    const returned = slips.filter((p) => (p.status || p.request_status) === 'returned').length;
    return `${slips.length} pass slips tracked (${active} currently out/overdue · ${returned} returned) for ${report.dormScope}.`;
  };

  // Handlers
  const handleOpenGenerateModal = () => {
    setGenReportType('Semester occupancy summary');
    setGenPeriod(
      selectedPeriod === 'Previous semester (1st Sem 2026–27)'
        ? '1st semester · AY 2026–27'
        : selectedPeriod === 'Academic year 2026–27'
        ? 'Academic year 2026–27'
        : selectedPeriod === 'Academic year 2025–26'
        ? 'Academic year 2025–26'
        : selectedPeriod === 'Academic year 2024–25'
        ? 'Academic year 2024–25'
        : '2nd semester · AY 2026–27'
    );
    setGenDormScope(selectedDorm);
    setGenFormat('PDF');
    setGenerateStep('form');
    setLastGeneratedReport(null);
    setGenerateModalOpen(true);
  };

  const handleConfirmGenerate = () => {
    const nowTime = new Date().toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
    const newEntry: SemesterReportEntry = {
      id: `rep-${Date.now()}`,
      name: genReportType,
      termLabel: formatShortTermLabel(genPeriod),
      dormScope: genDormScope,
      format: genFormat,
      generatedAt: `${todayLabel} · ${nowTime}`,
      reportType: genReportType,
    };
    setReports((prev) => [newEntry, ...prev]);
    setLastGeneratedReport(newEntry);
    setGenerateStep('done');
  };

  const handleOpenPreview = (entry: SemesterReportEntry) => {
    setPreviewReport(entry);
    setPreviewDone(false);
  };

  const handlePrepareDownload = () => {
    if (!previewReport) return;

    if (previewReport.format === 'CSV') {
      const escapeCsv = (val: string | number) =>
        `"${String(val).replace(/"/g, '""')}"`;

      let headers: string[];
      let rows: string[][];

      const filterByDorm = (dormerId: number) =>
        previewReport.dormScope === 'All dormitories' ||
        dormerToDormMap.get(dormerId) === previewReport.dormScope;

      if (previewReport.reportType === 'Semester occupancy summary') {
        headers = ['Dormitory', 'Occupied Beds', 'Available Beds', 'Total Capacity', 'Occupancy Rate'];
        const targetBldgId = getBuildingIdFromFilter(previewReport.dormScope);
        const scopedBldgs = targetBldgId
          ? buildingOccupancy.filter((b) => b.building_id === targetBldgId)
          : buildingOccupancy;
        rows = scopedBldgs.map((b) => [
          escapeCsv(b.shortName),
          escapeCsv(b.occupied),
          escapeCsv(b.available),
          escapeCsv(b.capacity),
          escapeCsv(`${b.rate}%`),
        ]);
      } else if (previewReport.reportType === 'Semester attendance summary') {
        headers = ['Date', 'Resident', 'Dormitory', 'Time', 'Method', 'Status'];
        rows = attendanceRecords
          .filter((r) => filterByDorm(r.dormer_id))
          .map((r) => {
            const d = dormers.find((dm) => dm.dormer_id === r.dormer_id);
            const name = d ? `${d.first_name} ${d.last_name}` : `Resident #${r.dormer_id}`;
            return [
              escapeCsv(r.attendance_date),
              escapeCsv(name),
              escapeCsv(dormerToDormMap.get(r.dormer_id) || 'Unassigned'),
              escapeCsv(r.time_recorded),
              escapeCsv(r.recording_method),
              escapeCsv(r.attendance_status),
            ];
          });
      } else if (previewReport.reportType === 'Semester renewal status report') {
        headers = ['Resident', 'Student ID', 'Dormitory', 'Renewal Period', 'Submitted', 'Status'];
        rows = renewalRequests
          .filter((r) => filterByDorm(r.dormer_id))
          .map((r) => {
            const d = dormers.find((dm) => dm.dormer_id === r.dormer_id);
            const name = d ? `${d.first_name} ${d.last_name}` : `Resident #${r.dormer_id}`;
            return [
              escapeCsv(name),
              escapeCsv(d?.student_number || '—'),
              escapeCsv(dormerToDormMap.get(r.dormer_id) || 'Unassigned'),
              escapeCsv(r.renewal_period),
              escapeCsv(r.submission_date),
              escapeCsv(r.renewal_status),
            ];
          });
      } else {
        headers = ['Slip ID', 'Resident', 'Dormitory', 'Destination', 'Departure', 'Expected Return', 'Status'];
        rows = passSlips
          .filter((p) => filterByDorm(p.dormer_id))
          .map((p) => {
            const d = dormers.find((dm) => dm.dormer_id === p.dormer_id);
            const name = d ? `${d.first_name} ${d.last_name}` : `Resident #${p.dormer_id}`;
            return [
              escapeCsv(p.slip_code || `PS-2026-${String(p.pass_slip_id).padStart(4, '0')}`),
              escapeCsv(name),
              escapeCsv(dormerToDormMap.get(p.dormer_id) || 'Unassigned'),
              escapeCsv(p.destination),
              escapeCsv(p.departure_datetime),
              escapeCsv(p.expected_return_datetime),
              escapeCsv(p.status || p.request_status),
            ];
          });
      }

      const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const slug = previewReport.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      link.download = `msun_${slug}_${todayIso}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setPreviewDone(true);
    } else {
      setPreviewDone(true);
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
            Analytics and Reports
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Explore occupancy trends and generate dormitory management reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Period Custom Dropdown */}
          <div ref={periodRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setPeriodDropdownOpen((v) => !v);
                setDormDropdownOpen(false);
              }}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
            >
              <Calendar className="h-3.5 w-3.5 text-[#152852]" />
              <span>{selectedPeriod}</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {periodDropdownOpen && (
              <div className="absolute right-0 top-11 z-30 max-h-60 w-64 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl">
                <div className="px-3 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Reporting Period
                </div>
                {PERIOD_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setSelectedPeriod(opt);
                      setPeriodDropdownOpen(false);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs cursor-pointer ${
                      selectedPeriod === opt
                        ? 'bg-[#FFF8EB] font-semibold text-[#152852]'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{opt}</span>
                    {selectedPeriod === opt && <Check className="h-3.5 w-3.5 text-[#152852]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Dormitory Custom Dropdown */}
          <div ref={dormRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setDormDropdownOpen((v) => !v);
                setPeriodDropdownOpen(false);
              }}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
            >
              <span className="text-slate-400">Dormitory:</span>
              <span className="font-semibold text-slate-900">{selectedDorm}</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {dormDropdownOpen && (
              <div className="absolute right-0 top-11 z-30 w-44 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl">
                {DORMITORY_FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setSelectedDorm(opt);
                      setDormDropdownOpen(false);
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

          {/* Generate report CTA */}
          <button
            type="button"
            onClick={handleOpenGenerateModal}
            className="flex items-center gap-1.5 rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#1e3a75] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Generate report</span>
          </button>
        </div>
      </div>

      {/* 2. Four KPI Cards Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Occupancy Rate</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <PieChart className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.occupancyRate}%</p>
          <p className="mt-0.5 text-[11px] text-slate-400">{periodSubtitle}</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Occupied Beds</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <BedDouble className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.occupiedBeds}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {selectedDorm === 'All dormitories'
              ? `Across ${buildings.length} dormitories`
              : `${selectedDorm} only`}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Available Beds</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <BedDouble className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.availableBeds}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {kpiStats.totalBeds} total bed capacity
          </p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Renewal Approval Rate</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{kpiStats.renewalApprovalRate}%</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {kpiStats.renewalApproved} of {kpiStats.renewalTotal} requests approved
          </p>
        </div>
      </div>

      {/* 3. Middle Two-Column Row (Left ~65%, Right ~35%) */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(0,1.85fr)_minmax(280px,1fr)]">
        {/* Left Card — OCCUPANCY BY SEMESTER */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold tracking-wider text-[#152852] uppercase">
                OCCUPANCY BY SEMESTER
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {selectedDorm === 'All dormitories'
                  ? 'Semester bed occupancy across all dormitories'
                  : `Semester bed occupancy for ${selectedDorm}`}
              </p>
            </div>
            <span className="rounded-full border border-emerald-200/70 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
              {displayedChartData.length > 1
                ? `${trendDelta >= 0 ? '+' : ''}${trendDelta}% over ${displayedChartData.length} semesters`
                : `${displayedChartData[0]?.rate ?? kpiStats.occupancyRate}% occupancy`}
            </span>
          </div>

          <div className="mt-5 h-[250px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={displayedChartData}
                margin={{ top: 24, right: 12, left: -12, bottom: 8 }}
                barCategoryGap="24%"
              >
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="semester"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 11, fontWeight: 500 }}
                  dy={6}
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  tickFormatter={(value) => `${value}%`}
                />
                <Tooltip
                  cursor={{ fill: '#FFF8EB', opacity: 0.6 }}
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#E2E8F0',
                    boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.1)',
                    fontSize: '12px',
                  }}
                  formatter={(value) => [`${value ?? 0}%`, 'Occupancy Rate']}
                />
                <Bar dataKey="rate" radius={[8, 8, 0, 0]} maxBarSize={56}>
                  {displayedChartData.map((entry) => (
                    <Cell
                      key={entry.semester}
                      fill={entry.isCurrent ? '#152852' : '#93B4FA'}
                    />
                  ))}
                  <LabelList
                    dataKey="rate"
                    position="top"
                    formatter={(value) => `${value ?? 0}%`}
                    style={{ fill: '#152852', fontSize: 11, fontWeight: 700 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <span className="text-[11px] font-medium text-slate-400">
              {selectedPeriod === 'All semesters (AY 2024–27)'
                ? 'AY 2024–25 to AY 2026–27'
                : selectedPeriod}
            </span>
            <div className="flex flex-wrap items-center gap-3">
              {hasScopePill && (
                <span className="rounded-full border border-[#E2B743]/50 bg-[#FFF8EB] px-2.5 py-0.5 text-[11px] font-semibold text-[#152852]">
                  Scope:{' '}
                  {selectedPeriod !== 'All semesters (AY 2024–27)' ? `${selectedPeriod} · ` : ''}
                  {selectedDorm}
                </span>
              )}
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#93B4FA]" />
                  Historical
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#152852]">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#152852]" />
                  Current (2nd Sem 2026–27)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Card — OCCUPANCY BY DORMITORY */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div>
            <h2 className="text-xs font-bold tracking-wider text-[#152852] uppercase">
              OCCUPANCY BY DORMITORY
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {totalOccupiedAll} of {totalCapacityAll} beds occupied
            </p>

            <div className="mt-5 space-y-4">
              {buildingOccupancy.map((b) => {
                const isHighlighted =
                  selectedDorm === 'All dormitories' || selectedDorm === b.shortName;
                return (
                  <div
                    key={b.building_id}
                    className={`transition-opacity ${isHighlighted ? 'opacity-100' : 'opacity-45'}`}
                  >
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-slate-800">{b.shortName}</span>
                        <span className="ml-2 text-[11px] text-slate-400">
                          {b.occupied} / {b.capacity} beds
                        </span>
                      </div>
                      <span className="font-bold text-[#152852]">{b.rate}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#152852] transition-all duration-300"
                        style={{ width: `${b.rate}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {highestOccupancyBuilding && (
            <div className="mt-5 rounded-xl border border-[#E2B743]/50 bg-[#FFF8EB] p-3.5 text-xs">
              <p className="font-bold text-[#152852]">Highest occupancy building</p>
              <p className="mt-0.5 text-slate-700">
                {highestOccupancyBuilding.shortName} is {highestOccupancyBuilding.rate}% occupied ·{' '}
                {highestOccupancyBuilding.available} beds available
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 4. Bottom Card — SEMESTER REPORT LIBRARY */}
      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <h2 className="text-xs font-bold tracking-wider text-[#152852] uppercase">
            SEMESTER REPORT LIBRARY
          </h2>
          <span className="text-[11px] font-medium text-slate-400">Updated {todayLabel}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] border-collapse text-left">
            <thead>
              <tr className="bg-[#EEF2FA] text-[11px] font-bold tracking-wide text-[#152852]">
                <th className="px-5 py-3">Report name</th>
                <th className="px-4 py-3">Semester / Academic year</th>
                <th className="px-4 py-3">Format</th>
                <th className="px-4 py-3">Generated</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {reports.map((rep) => (
                <tr key={rep.id} className="transition-colors hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-semibold text-slate-900">
                    <span>{rep.name}</span>
                    {rep.dormScope !== 'All dormitories' && (
                      <span className="ml-2 rounded-full border border-[#E2B743]/40 bg-[#FFF8EB] px-2 py-0.5 text-[10px] font-semibold text-[#152852]">
                        {rep.dormScope}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-slate-600">{rep.termLabel}</td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        rep.format === 'CSV'
                          ? 'border border-emerald-200/70 bg-emerald-50 text-emerald-700'
                          : 'bg-[#EEF2FA] text-[#152852]'
                      }`}
                    >
                      {rep.format}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap text-slate-500">
                    {rep.generatedAt}
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleOpenPreview(rep)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#EEF2FA] px-3 py-1.5 text-[11px] font-semibold text-[#152852] transition-colors hover:bg-[#E0E7F5] cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MODAL 1: Generate Dormitory Report
      ───────────────────────────────────────────────────────────── */}
      {generateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  {generateStep === 'done' ? 'Report generated' : 'Generate dormitory report'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {generateStep === 'done'
                    ? 'Your new report has been added to the Semester Report Library.'
                    : 'Configure report parameters to build a new dormitory management report.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGenerateModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {generateStep === 'form' ? (
              <>
                <div className="space-y-4 p-5">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">
                      Report type
                    </label>
                    <select
                      value={genReportType}
                      onChange={(e) => setGenReportType(e.target.value as ReportType)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                    >
                      {REPORT_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-800">
                        Reporting period
                      </label>
                      <select
                        value={genPeriod}
                        onChange={(e) => setGenPeriod(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                      >
                        {REPORT_PERIODS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-800">
                        Dormitories
                      </label>
                      <select
                        value={genDormScope}
                        onChange={(e) => setGenDormScope(e.target.value as DormFilter)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                      >
                        {DORMITORY_FILTER_OPTIONS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-800">Format</label>
                    <select
                      value={genFormat}
                      onChange={(e) => setGenFormat(e.target.value as ReportFormat)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F4F7FC] p-2.5 text-xs text-slate-800 focus:border-[#152852] focus:outline-none"
                    >
                      <option value="PDF">PDF</option>
                      <option value="CSV">CSV</option>
                    </select>
                  </div>

                  <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Include
                    </span>
                    <p className="mt-1 text-xs font-medium text-slate-700">
                      {getIncludeSummaryText(genReportType, genDormScope)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setGenerateModalOpen(false)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmGenerate}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Generate report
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
                    <h4 className="text-base font-bold text-[#152852]">Report generated</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      The report has been compiled and added to the Semester Report Library.
                    </p>
                  </div>
                  {lastGeneratedReport && (
                    <div className="rounded-xl bg-[#F4F7FC] p-3.5 text-xs">
                      <p className="font-bold text-slate-900">
                        {lastGeneratedReport.name} ({lastGeneratedReport.format})
                      </p>
                      <p className="mt-0.5 text-slate-500">
                        {lastGeneratedReport.termLabel} · {lastGeneratedReport.dormScope}
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setGenerateModalOpen(false)}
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
          MODAL 2: Report Preview (from Download in table)
      ───────────────────────────────────────────────────────────── */}
      {previewReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">
                  {previewDone ? 'Report download ready' : 'Report preview'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {previewDone
                    ? 'Your report export has been prepared.'
                    : 'Review the live report summary before downloading.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewReport(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!previewDone ? (
              <>
                <div className="space-y-3 p-5">
                  <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Report
                    </span>
                    <p className="mt-1 text-xs font-bold text-slate-900">{previewReport.name}</p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Academic term
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {previewReport.termLabel}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Format
                      </span>
                      <p className="mt-1 text-xs font-bold text-[#152852]">
                        {previewReport.format}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Summary
                    </span>
                    <p className="mt-1 text-xs font-medium text-slate-700">
                      {buildLiveReportSummary(previewReport)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#F4F7FC] p-3.5">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Generated
                    </span>
                    <p className="mt-1 text-xs font-semibold text-slate-800">
                      {previewReport.generatedAt}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setPreviewReport(null)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handlePrepareDownload}
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Prepare download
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
                    <h4 className="text-base font-bold text-[#152852]">Report download ready</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      {previewReport.format === 'CSV'
                        ? 'Your CSV report file has been downloaded.'
                        : 'Your printable PDF report dialog has been opened.'}
                    </p>
                  </div>
                </div>
                <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 p-4">
                  <button
                    type="button"
                    onClick={() => setPreviewReport(null)}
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
