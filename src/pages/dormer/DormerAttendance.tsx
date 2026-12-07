import { useMemo } from 'react';
import { CalendarCheck, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { useOap } from '../../context/useOap';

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
  if (!timeStr) return '8:00 PM';
  const parts = timeStr.split(':');
  const h = Number(parts[0]);
  const m = Number(parts[1] ?? 0);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

interface AttendanceLogRow {
  id: string;
  dateKey: string;
  dateLabel: string;
  detailText: string;
  status: 'present' | 'absent' | 'leave';
}

export default function DormerAttendance() {
  const { currentUser, dormers, attendanceRecords, passSlips } = useOap();

  const dormer = useMemo(() => {
    if (!currentUser) return undefined;
    return dormers.find(
      (d) =>
        d.user_id === currentUser.user_id ||
        d.email.toLowerCase() === currentUser.username.toLowerCase()
    );
  }, [currentUser, dormers]);

  const { rows, presentCount, absentCount, approvedLeaveCount } = useMemo(() => {
    if (!dormer) {
      return { rows: [] as AttendanceLogRow[], presentCount: 0, absentCount: 0, approvedLeaveCount: 0 };
    }

    const myAttendance = attendanceRecords.filter((r) => r.dormer_id === dormer.dormer_id);
    const myApprovedSlips = passSlips.filter((p) => {
      if (p.dormer_id !== dormer.dormer_id) return false;
      const st = p.status || p.request_status;
      return st === 'approved' || st === 'out' || st === 'returned';
    });

    const mapByDate = new Map<string, AttendanceLogRow>();

    for (const rec of myAttendance) {
      if (rec.attendance_status === 'present') {
        mapByDate.set(rec.attendance_date, {
          id: `att-${rec.attendance_id}`,
          dateKey: rec.attendance_date,
          dateLabel: formatPrettyDate(rec.attendance_date),
          detailText: `${formatTime12Hour(rec.time_recorded)} • Present`,
          status: 'present',
        });
      } else if (rec.attendance_status === 'excused') {
        mapByDate.set(rec.attendance_date, {
          id: `att-${rec.attendance_id}`,
          dateKey: rec.attendance_date,
          dateLabel: formatPrettyDate(rec.attendance_date),
          detailText: 'Approved pass slip • Approved leave',
          status: 'leave',
        });
      } else {
        mapByDate.set(rec.attendance_date, {
          id: `att-${rec.attendance_id}`,
          dateKey: rec.attendance_date,
          dateLabel: formatPrettyDate(rec.attendance_date),
          detailText: 'Absent',
          status: 'absent',
        });
      }
    }

    for (const slip of myApprovedSlips) {
      const slipDate = (slip.departure_datetime || '').slice(0, 10);
      if (!slipDate) continue;
      const existing = mapByDate.get(slipDate);
      if (!existing || existing.status === 'absent') {
        mapByDate.set(slipDate, {
          id: `slip-${slip.pass_slip_id}`,
          dateKey: slipDate,
          dateLabel: formatPrettyDate(slipDate),
          detailText: 'Approved pass slip • Approved leave',
          status: 'leave',
        });
      }
    }

    const sortedRows = Array.from(mapByDate.values()).sort((a, b) =>
      b.dateKey.localeCompare(a.dateKey)
    );

    const present = sortedRows.filter((r) => r.status === 'present').length;
    const absent = sortedRows.filter((r) => r.status === 'absent').length;
    const leave = sortedRows.filter((r) => r.status === 'leave').length;

    return {
      rows: sortedRows,
      presentCount: present,
      absentCount: absent,
      approvedLeaveCount: leave,
    };
  }, [dormer, attendanceRecords, passSlips]);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#152852]">Attendance</h1>
        <p className="mt-1 text-xs text-slate-500">
          Review your nightly dormitory roll call logs and approved leave entries.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] text-[#152852]">
              <CalendarCheck className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#152852]">
                December 2026 • Attendance record
              </h2>
              <p className="text-xs text-slate-500">
                Synced automatically from dormitory check-in and approved pass slips.
              </p>
            </div>
          </div>
        </div>

        {/* 3 Warm Cream Summary Boxes */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Present</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#152852]">{presentCount}</p>
          </div>

          <div className="rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Absent</span>
              <XCircle className="h-4 w-4 text-rose-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#152852]">{absentCount}</p>
          </div>

          <div className="rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Approved leave</span>
              <Clock className="h-4 w-4 text-blue-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#152852]">{approvedLeaveCount}</p>
          </div>
        </div>

        {/* Chronological Log Rows */}
        <div className="mt-6 divide-y divide-slate-100 rounded-xl border border-slate-100">
          {rows.length > 0 ? (
            rows.map((row) => (
              <div
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-xs"
              >
                <div>
                  <p className="font-bold text-[#152852]">{row.dateLabel}</p>
                  <p className="mt-0.5 text-slate-600">{row.detailText}</p>
                </div>

                {row.status === 'present' && (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                    Present
                  </span>
                )}
                {row.status === 'leave' && (
                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
                    Approved leave
                  </span>
                )}
                {row.status === 'absent' && (
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
                    Absent
                  </span>
                )}
              </div>
            ))
          ) : (
            <div className="px-4 py-8 text-center text-xs text-slate-500">
              No attendance logs recorded for your account yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
