import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BedDouble, CalendarCheck, Clock, FileText, RefreshCw } from 'lucide-react';
import { useOap } from '../../context/useOap';

function getDormFullName(buildingId?: number): string {
  switch (buildingId) {
    case 1:
      return 'Dormitory A';
    case 2:
      return 'Dormitory B';
    case 3:
      return 'Dormitory C';
    default:
      return 'Dormitory';
  }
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

function formatTime12Hour(timeStr?: string): string {
  if (!timeStr) return '';
  const parts = timeStr.split(':');
  const h = Number(parts[0]);
  const m = Number(parts[1] ?? 0);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

interface ActivityEntry {
  id: string;
  kind: 'pass_slip' | 'attendance' | 'renewal' | 'room';
  title: string;
  description: string;
  dateLabel: string;
  sortKey: string;
  badgeLabel: string;
  badgeClasses: string;
}

export default function DormerActivity() {
  const {
    currentUser,
    dormers,
    roomAssignments,
    beds,
    rooms,
    attendanceRecords,
    passSlips,
    renewalRequests,
  } = useOap();

  const dormer = useMemo(() => {
    if (!currentUser) return undefined;
    return dormers.find(
      (d) =>
        d.user_id === currentUser.user_id ||
        d.email.toLowerCase() === currentUser.username.toLowerCase()
    );
  }, [currentUser, dormers]);

  const timeline = useMemo<ActivityEntry[]>(() => {
    if (!dormer) return [];
    const items: ActivityEntry[] = [];

    // Pass slips
    const myPassSlips = passSlips.filter((p) => p.dormer_id === dormer.dormer_id);
    for (const ps of myPassSlips) {
      const st = ps.status || ps.request_status;
      const badge =
        st === 'approved'
          ? { label: 'Approved', classes: 'bg-emerald-100 text-emerald-800' }
          : st === 'out'
          ? { label: 'On leave', classes: 'bg-blue-100 text-blue-800' }
          : st === 'returned'
          ? { label: 'Returned', classes: 'bg-slate-100 text-slate-700' }
          : st === 'overdue'
          ? { label: 'Overdue', classes: 'bg-rose-100 text-rose-800' }
          : st === 'rejected'
          ? { label: 'Rejected', classes: 'bg-rose-100 text-rose-800' }
          : { label: 'Pending', classes: 'bg-amber-100 text-amber-800' };

      items.push({
        id: `ps-${ps.pass_slip_id}`,
        kind: 'pass_slip',
        title: `Pass Slip Request (${ps.slip_code})`,
        description: `${ps.destination} — ${ps.purpose}`,
        dateLabel: formatPrettyDate(ps.departure_datetime),
        sortKey: ps.departure_datetime || '',
        badgeLabel: badge.label,
        badgeClasses: badge.classes,
      });
    }

    // Renewals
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
          : { label: 'Pending review', classes: 'bg-amber-100 text-amber-800' };

      items.push({
        id: `ren-${ren.renewal_id}`,
        kind: 'renewal',
        title: `Dormitory Renewal · ${ren.academic_term}`,
        description: ren.enrollment_certificate_file
          ? `Uploaded ${ren.enrollment_certificate_file}`
          : 'Renewal application submitted for personnel review.',
        dateLabel: formatPrettyDate(ren.submitted_at || ren.submission_date),
        sortKey: ren.submitted_at || ren.submission_date || '',
        badgeLabel: badge.label,
        badgeClasses: badge.classes,
      });
    }

    // Attendance records
    const myAttendance = attendanceRecords.filter((a) => a.dormer_id === dormer.dormer_id);
    for (const att of myAttendance) {
      const badge =
        att.attendance_status === 'present'
          ? { label: 'Present', classes: 'bg-emerald-100 text-emerald-800' }
          : att.attendance_status === 'excused'
          ? { label: 'Approved leave', classes: 'bg-blue-100 text-blue-800' }
          : { label: 'Absent', classes: 'bg-rose-100 text-rose-800' };

      const description =
        att.attendance_status === 'present'
          ? `Checked in at ${formatTime12Hour(att.time_recorded)}`
          : att.attendance_status === 'excused'
          ? 'Covered by approved pass slip'
          : 'Marked absent during nightly roll call';

      items.push({
        id: `att-${att.attendance_id}`,
        kind: 'attendance',
        title: 'Nightly Attendance Roll Call',
        description,
        dateLabel: formatPrettyDate(att.attendance_date),
        sortKey: `${att.attendance_date}T${att.time_recorded || '20:00:00'}`,
        badgeLabel: badge.label,
        badgeClasses: badge.classes,
      });
    }

    // Room assignments
    const myAssignments = roomAssignments.filter((a) => a.dormer_id === dormer.dormer_id);
    for (const assign of myAssignments) {
      const bed = beds.find((b) => b.bed_id === assign.bed_id);
      const room = bed ? rooms.find((r) => r.room_id === bed.room_id) : undefined;
      const loc = room
        ? `${getDormFullName(room.building_id)} · Room ${room.room_number} · ${
            bed?.bed_number || 'Bed 01'
          }`
        : 'Dormitory room assignment';

      items.push({
        id: `assign-${assign.assignment_id}`,
        kind: 'room',
        title: 'Room & Bed Assignment Confirmed',
        description: loc,
        dateLabel: formatPrettyDate(assign.start_date),
        sortKey: `${assign.start_date}T08:00:00`,
        badgeLabel: assign.assignment_status === 'active' ? 'Active' : assign.assignment_status,
        badgeClasses: 'bg-emerald-100 text-emerald-800',
      });
    }

    return items.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
  }, [dormer, passSlips, renewalRequests, attendanceRecords, roomAssignments, beds, rooms]);

  const renderIcon = (kind: ActivityEntry['kind']) => {
    switch (kind) {
      case 'pass_slip':
        return <FileText className="h-4 w-4 text-[#152852]" />;
      case 'renewal':
        return <RefreshCw className="h-4 w-4 text-[#152852]" />;
      case 'attendance':
        return <CalendarCheck className="h-4 w-4 text-[#152852]" />;
      default:
        return <BedDouble className="h-4 w-4 text-[#152852]" />;
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#152852]">Activity History</h1>
        <p className="mt-1 text-xs text-slate-500">
          Chronological record of your pass slips, attendance logs, renewals, and room assignment.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] text-[#152852]">
            <Clock className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#152852]">Your resident portal activity</h2>
            <p className="text-xs text-slate-500">{timeline.length} recorded entries</p>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {timeline.length > 0 ? (
            timeline.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-[#FEF9EE] p-4"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white border border-[#EFE6D2]">
                    {renderIcon(item.kind)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#152852]">{item.title}</p>
                    <p className="mt-0.5 text-xs text-slate-600">{item.description}</p>
                    <p className="mt-1 text-[10px] font-medium text-slate-400">{item.dateLabel}</p>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${item.badgeClasses}`}
                >
                  {item.badgeLabel}
                </span>
              </div>
            ))
          ) : (
            <div className="rounded-xl bg-[#FEF9EE] px-4 py-8 text-center text-xs text-slate-500">
              No activity entries recorded yet.
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
          <Link
            to="/dormer/pass-slips"
            className="inline-flex items-center justify-center rounded-xl bg-[#E2B743] px-5 py-2.5 text-xs font-bold text-[#152852] shadow-2xs transition hover:bg-[#d5a934]"
          >
            View my pass slip
          </Link>
        </div>
      </section>
    </div>
  );
}
