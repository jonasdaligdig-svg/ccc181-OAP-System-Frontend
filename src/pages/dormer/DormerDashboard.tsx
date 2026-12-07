import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BedDouble,
  CalendarCheck,
  FileText,
  Info,
  RefreshCw,
} from 'lucide-react';
import { useOap } from '../../context/useOap';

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

function getDormFullName(buildingId?: number): string {
  switch (buildingId) {
    case 1:
      return 'Dormitory A';
    case 2:
      return 'Dormitory B';
    case 3:
      return 'Dormitory C';
    default:
      return 'Pending assignment';
  }
}

function formatDateBox(isoDate: string): { day: string; month: string } {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return { day: '06', month: 'Dec' };
  }
  const day = String(parsed.getDate()).padStart(2, '0');
  const month = parsed.toLocaleDateString('en-US', { month: 'short' });
  return { day, month };
}

function formatPrettyDate(isoDate: string): string {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatPassSlipStatusBadge(status: string): { label: string; classes: string } {
  switch (status) {
    case 'approved':
      return { label: 'Approved', classes: 'bg-emerald-100 text-emerald-800' };
    case 'out':
      return { label: 'On leave', classes: 'bg-blue-100 text-blue-800' };
    case 'returned':
      return { label: 'Returned', classes: 'bg-slate-100 text-slate-700' };
    case 'overdue':
      return { label: 'Overdue', classes: 'bg-rose-100 text-rose-800' };
    case 'rejected':
      return { label: 'Rejected', classes: 'bg-rose-100 text-rose-800' };
    default:
      return { label: 'Pending', classes: 'bg-amber-100 text-amber-800' };
  }
}

interface DashboardActivityItem {
  id: string;
  title: string;
  subtitle: string;
  dateSort: string;
  statusLabel: string;
  statusClasses: string;
  to: string;
}

export default function DormerDashboard() {
  const {
    currentUser,
    dormers,
    roomAssignments,
    beds,
    rooms,
    attendanceRecords,
    passSlips,
    renewalRequests,
    renewalPeriod,
    notifications,
  } = useOap();

  const dormer = useMemo(() => {
    if (!currentUser) return undefined;
    return dormers.find(
      (d) =>
        d.user_id === currentUser.user_id ||
        d.email.toLowerCase() === currentUser.username.toLowerCase()
    );
  }, [currentUser, dormers]);

  const assignmentInfo = useMemo(() => {
    if (!dormer) return null;
    const active = roomAssignments.find(
      (a) => a.dormer_id === dormer.dormer_id && a.assignment_status === 'active'
    );
    if (!active) return null;
    const bed = beds.find((b) => b.bed_id === active.bed_id);
    const room = bed ? rooms.find((r) => r.room_id === bed.room_id) : undefined;
    if (!room) return null;

    return {
      dormShort: getDormShortName(room.building_id),
      dormFull: getDormFullName(room.building_id),
      roomNumber: room.room_number,
      bedNumber: bed?.bed_number || 'Bed 01',
    };
  }, [dormer, roomAssignments, beds, rooms]);

  // Latest 3 announcements combining dormitory notices & live dormer notifications
  const announcements = useMemo(() => {
    const deadlineLabel = formatPrettyDate(renewalPeriod.deadline_date);
    const officialNotices = [
      {
        id: 'ann-dec-schedule',
        day: '06',
        month: 'Dec',
        title: 'Dormitory Schedule for December',
        preview: 'Nightly biometric roll call remains at 8:00 PM–9:00 PM; quiet hours start 10:00 PM.',
      },
      {
        id: 'ann-pass-slip',
        day: '01',
        month: 'Dec',
        title: 'Pass Slip Reminder',
        preview: 'Submit overnight or off-campus leave requests ahead of departure for Tita approval.',
      },
      {
        id: 'ann-renewal',
        day: '28',
        month: 'Nov',
        title: 'Renewal Application is Now Open',
        preview: `Upload your Enrollment Certificate for ${renewalPeriod.academic_term} before ${deadlineLabel}.`,
      },
    ];

    if (!dormer) return officialNotices;

    const liveNotifs = notifications
      .filter((n) => n.audience === 'dormer' && n.dormer_id === dormer.dormer_id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 1)
      .map((n) => {
        const box = formatDateBox(n.created_at);
        return {
          id: `notif-${n.notification_id}`,
          day: box.day,
          month: box.month,
          title: n.title,
          preview: n.message,
        };
      });

    if (liveNotifs.length > 0) {
      return [liveNotifs[0], officialNotices[0], officialNotices[2]].slice(0, 3);
    }
    return officialNotices;
  }, [dormer, notifications, renewalPeriod]);

  // Strict FR-04 privacy boundary: latest activities for ONLY the logged-in dormer
  const recentActivities = useMemo<DashboardActivityItem[]>(() => {
    if (!dormer) return [];
    const items: DashboardActivityItem[] = [];

    const myPassSlips = passSlips.filter((p) => p.dormer_id === dormer.dormer_id);
    for (const ps of myPassSlips) {
      const effectiveStatus = ps.status || ps.request_status;
      const badge = formatPassSlipStatusBadge(effectiveStatus);
      items.push({
        id: `ps-${ps.pass_slip_id}`,
        title: `Pass Slip · ${ps.destination}`,
        subtitle: `${ps.slip_code} · ${formatPrettyDate(ps.departure_datetime)}`,
        dateSort: ps.departure_datetime || '',
        statusLabel: badge.label,
        statusClasses: badge.classes,
        to: '/dormer/pass-slips',
      });
    }

    const myRenewals = renewalRequests.filter((r) => r.dormer_id === dormer.dormer_id);
    for (const ren of myRenewals) {
      const st = ren.status || ren.renewal_status;
      const badge =
        st === 'approved'
          ? { label: 'Approved', classes: 'bg-emerald-100 text-emerald-800' }
          : st === 'incomplete'
          ? { label: 'Incomplete', classes: 'bg-amber-100 text-amber-800' }
          : st === 'rejected'
          ? { label: 'Rejected', classes: 'bg-rose-100 text-rose-800' }
          : { label: 'Pending', classes: 'bg-amber-100 text-amber-800' };
      items.push({
        id: `ren-${ren.renewal_id}`,
        title: `Renewal Request · ${ren.academic_term}`,
        subtitle: `Submitted ${formatPrettyDate(ren.submitted_at || ren.submission_date)}`,
        dateSort: ren.submitted_at || ren.submission_date || '',
        statusLabel: badge.label,
        statusClasses: badge.classes,
        to: '/dormer/renewal',
      });
    }

    const myLatestAttendance = attendanceRecords
      .filter((a) => a.dormer_id === dormer.dormer_id)
      .sort((a, b) => b.attendance_date.localeCompare(a.attendance_date))
      .slice(0, 2);

    for (const att of myLatestAttendance) {
      const badge =
        att.attendance_status === 'present'
          ? { label: 'Present', classes: 'bg-emerald-100 text-emerald-800' }
          : att.attendance_status === 'excused'
          ? { label: 'Approved leave', classes: 'bg-blue-100 text-blue-800' }
          : { label: 'Absent', classes: 'bg-rose-100 text-rose-800' };
      items.push({
        id: `att-${att.attendance_id}`,
        title: 'Nightly Attendance Roll Call',
        subtitle: formatPrettyDate(att.attendance_date),
        dateSort: `${att.attendance_date}T${att.time_recorded || '20:00:00'}`,
        statusLabel: badge.label,
        statusClasses: badge.classes,
        to: '/dormer/attendance',
      });
    }

    return items.sort((a, b) => b.dateSort.localeCompare(a.dateSort)).slice(0, 3);
  }, [dormer, passSlips, renewalRequests, attendanceRecords]);

  return (
    <div className="space-y-6">
      {/* 1. Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-[#152852] p-6 text-white shadow-sm sm:p-8">
        <img
          src="/images/facility-2.png"
          alt="MSUN Girls Dormitory interior"
          className="pointer-events-none absolute inset-y-0 right-0 h-full w-full object-cover object-center opacity-30 sm:w-3/5 sm:opacity-45"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#152852] via-[#152852]/92 to-[#152852]/35" />

        <div className="relative z-10 max-w-xl">
          <p className="text-[11px] font-bold tracking-[0.18em] text-[#E2B743] uppercase">
            MSU AT NAAWAN · STUDENT RESIDENT PORTAL
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Welcome to <span className="text-[#E2B743]">MSUN Girls Dormitory!</span>
          </h1>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-200 sm:text-sm">
            Your resident portal is now ready. Access your information and manage your dormitory
            needs.
          </p>
          <div className="mt-5 h-1 w-14 rounded-full bg-[#E2B743]" />
        </div>
      </section>

      {/* 2. Four Clickable Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          to="/dormer/room"
          className="group rounded-2xl border border-slate-100 bg-white p-5 shadow-xs transition hover:border-[#E2B743] hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Room Assignment</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] text-[#152852] transition group-hover:bg-[#E2B743]/20">
              <BedDouble className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-xl font-bold text-[#152852]">
            {assignmentInfo ? assignmentInfo.dormShort : 'Pending'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {assignmentInfo
              ? `Room ${assignmentInfo.roomNumber} • ${assignmentInfo.bedNumber}`
              : 'Awaiting room assignment'}
          </p>
        </Link>

        <Link
          to="/dormer/attendance"
          className="group rounded-2xl border border-slate-100 bg-white p-5 shadow-xs transition hover:border-[#E2B743] hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Attendance</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] text-[#152852] transition group-hover:bg-[#E2B743]/20">
              <CalendarCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-xl font-bold text-[#152852]">View</p>
          <p className="mt-1 text-xs text-slate-500">Attendance records</p>
        </Link>

        <Link
          to="/dormer/pass-slips"
          className="group rounded-2xl border border-slate-100 bg-white p-5 shadow-xs transition hover:border-[#E2B743] hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Pass Slips</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] text-[#152852] transition group-hover:bg-[#E2B743]/20">
              <FileText className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-xl font-bold text-[#152852]">Manage</p>
          <p className="mt-1 text-xs text-slate-500">Submit and track requests</p>
        </Link>

        <Link
          to="/dormer/renewal"
          className="group rounded-2xl border border-slate-100 bg-white p-5 shadow-xs transition hover:border-[#E2B743] hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Renewal</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] text-[#152852] transition group-hover:bg-[#E2B743]/20">
              <RefreshCw className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-xl font-bold text-[#152852]">View</p>
          <p className="mt-1 text-xs text-slate-500">Dormitory renewal status</p>
        </Link>
      </section>

      {/* 3. Middle 2-Column Row */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left — Your Room Information */}
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs lg:col-span-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
              <h2 className="text-base font-bold text-[#152852]">Your Room Information</h2>
              <Link
                to="/dormer/room"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#152852] hover:text-[#1e3a75] hover:underline"
              >
                <span>View Details</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 flex flex-col gap-4 sm:flex-row">
              <img
                src="/images/facility-2.png"
                alt="Dormitory room interior"
                className="h-40 w-full rounded-xl object-cover sm:h-auto sm:w-44 shrink-0 border border-[#EFE6D2]"
              />
              <div className="flex-1 space-y-2.5">
                <div className="flex items-center justify-between rounded-xl bg-[#FEF9EE] px-3.5 py-2.5 text-xs">
                  <span className="text-slate-500">Dormitory</span>
                  <span className="font-bold text-[#152852]">
                    {assignmentInfo ? assignmentInfo.dormFull : 'Pending assignment'}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#FEF9EE] px-3.5 py-2.5 text-xs">
                  <span className="text-slate-500">Room Number</span>
                  <span className="font-bold text-[#152852]">
                    {assignmentInfo ? assignmentInfo.roomNumber : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#FEF9EE] px-3.5 py-2.5 text-xs">
                  <span className="text-slate-500">Bed Number</span>
                  <span className="font-bold text-[#152852]">
                    {assignmentInfo ? assignmentInfo.bedNumber : '—'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-3 text-xs text-[#152852]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <span>Please follow dormitory rules and report any concerns to your Tita.</span>
          </div>
        </div>

        {/* Right — Announcements */}
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
              <h2 className="text-base font-bold text-[#152852]">Announcements</h2>
              <Link
                to="/dormer/notifications"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#152852] hover:text-[#1e3a75] hover:underline"
              >
                <span>View All</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {announcements.map((item) => (
                <Link
                  key={item.id}
                  to="/dormer/notifications"
                  className="flex items-start gap-3 rounded-xl bg-[#FEF9EE] p-3 transition hover:bg-[#FFF3D6]/75"
                >
                  <div className="flex w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-[#152852] py-1.5 text-center text-white">
                    <span className="text-sm font-bold leading-none">{item.day}</span>
                    <span className="mt-0.5 text-[10px] font-semibold text-[#E2B743] uppercase">
                      {item.month}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[#152852]">{item.title}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-600">{item.preview}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Bottom 2-Column Row */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left — Recent Activities */}
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <h2 className="text-base font-bold text-[#152852]">Recent Activities</h2>
            <Link
              to="/dormer/activity"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#152852] hover:text-[#1e3a75] hover:underline"
            >
              <span>View All</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 space-y-2.5">
            {recentActivities.length > 0 ? (
              recentActivities.map((act) => (
                <Link
                  key={act.id}
                  to={act.to}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FEF9EE] px-4 py-3 transition hover:bg-[#FFF3D6]/75"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#152852]">{act.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{act.subtitle}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${act.statusClasses}`}
                  >
                    {act.statusLabel}
                  </span>
                </Link>
              ))
            ) : (
              <div className="rounded-xl bg-[#FEF9EE] px-4 py-6 text-center text-xs text-slate-500">
                No resident portal activities logged yet.
              </div>
            )}
          </div>
        </div>

        {/* Right — Warm Cream-Gold Decorative Card */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#EFE6D2] bg-gradient-to-br from-[#FEF9EE] via-[#FFF6DF] to-[#F7E7BE]/70 p-8 text-center shadow-xs lg:col-span-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#152852] shadow-sm">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-8 w-8 text-[#E2B743]"
              aria-hidden="true"
            >
              <path
                d="M3 10.5L12 3l9 7.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M5.5 9.5V19a1.5 1.5 0 001.5 1.5h10a1.5 1.5 0 001.5-1.5V9.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M12 17.5s-3.25-2.05-3.25-4.15a1.85 1.85 0 013.25-1.2 1.85 1.85 0 013.25 1.2c0 2.1-3.25 4.15-3.25 4.15z"
                fill="currentColor"
              />
            </svg>
          </div>
          <h3 className="mt-4 text-lg font-bold text-[#152852]">A Place to Call Home</h3>
          <p className="mt-1 text-xs font-medium text-slate-600">MSUN Girls Dormitory</p>
        </div>
      </section>
    </div>
  );
}
