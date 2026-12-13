import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BedDouble, Info } from 'lucide-react';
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
      return 'Pending assignment';
  }
}

function formatDate(iso?: string): string {
  if (!iso) return '—';
  const parsed = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function DormerRoom() {
  const { currentUser, dormers, roomAssignments, beds, rooms } = useOap();

  const dormer = useMemo(() => {
    if (!currentUser) return undefined;
    return dormers.find(
      (d) =>
        d.user_id === currentUser.user_id ||
        d.email.toLowerCase() === currentUser.username.toLowerCase()
    );
  }, [currentUser, dormers]);

  const assignmentDetails = useMemo(() => {
    if (!dormer) return null;
    const active = roomAssignments.find(
      (a) => a.dormer_id === dormer.dormer_id && a.assignment_status === 'active'
    );
    if (!active) return null;
    const bed = beds.find((b) => b.bed_id === active.bed_id);
    const room = bed ? rooms.find((r) => r.room_id === bed.room_id) : undefined;
    if (!room) return null;

    return {
      dormitory: getDormFullName(room.building_id),
      roomNumber: room.room_number,
      bedNumber: bed?.bed_number || 'Bed 01',
      capacity: room.capacity || 4,
      floor: room.floor || '1st floor',
      residentSince: formatDate(active.start_date),
    };
  }, [dormer, roomAssignments, beds, rooms]);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#152852]">My Room</h1>
        <p className="mt-1 text-xs text-slate-500">
          View your assigned dormitory building, room, and bed details.
        </p>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-xs">
        {/* Room Photo Header */}
        <div className="relative h-52 w-full sm:h-60">
          <img
            src="/images/facility-2.png"
            alt="MSUN Girls Dormitory room"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#152852]/80 via-[#152852]/20 to-transparent" />
          <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-2 text-white">
            <div>
              <p className="text-[11px] font-bold tracking-wider text-[#E2B743] uppercase">
                {assignmentDetails ? assignmentDetails.dormitory : 'MSUN Girls Dormitory'}
              </p>
              <h2 className="mt-0.5 text-xl font-bold">
                {assignmentDetails
                  ? `Room ${assignmentDetails.roomNumber} · ${assignmentDetails.bedNumber}`
                  : 'Pending Room Assignment'}
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/90 px-3 py-1 text-[11px] font-semibold text-white">
              <BedDouble className="h-3.5 w-3.5" />
              {assignmentDetails ? 'Assigned / Active' : 'Pending'}
            </span>
          </div>
        </div>

        {/* Details Body */}
        <div className="p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-[#FEF9EE] p-3.5 text-xs">
              <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Dormitory
              </span>
              <p className="mt-1 font-bold text-[#152852]">
                {assignmentDetails ? assignmentDetails.dormitory : 'Pending assignment'}
              </p>
            </div>

            <div className="rounded-xl bg-[#FEF9EE] p-3.5 text-xs">
              <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Room number
              </span>
              <p className="mt-1 font-bold text-[#152852]">
                {assignmentDetails ? `${assignmentDetails.roomNumber} (${assignmentDetails.floor})` : '—'}
              </p>
            </div>

            <div className="rounded-xl bg-[#FEF9EE] p-3.5 text-xs">
              <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Bed number
              </span>
              <p className="mt-1 font-bold text-[#152852]">
                {assignmentDetails ? assignmentDetails.bedNumber : '—'}
              </p>
            </div>

            <div className="rounded-xl bg-[#FEF9EE] p-3.5 text-xs">
              <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Room type
              </span>
              <p className="mt-1 font-bold text-slate-900">
                Shared • {assignmentDetails ? assignmentDetails.capacity : 4} residents
              </p>
            </div>

            <div className="rounded-xl bg-[#FEF9EE] p-3.5 text-xs">
              <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Occupancy status
              </span>
              <p className="mt-1 font-bold text-emerald-700">
                {assignmentDetails ? 'Assigned / Active' : 'Pending assignment'}
              </p>
            </div>

            <div className="rounded-xl bg-[#FEF9EE] p-3.5 text-xs">
              <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Resident since
              </span>
              <p className="mt-1 font-bold text-slate-900">
                {assignmentDetails ? assignmentDetails.residentSince : '—'}
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs text-[#152852]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <span>
              Please keep your assigned area tidy, observe nightly quiet hours, and report any room
              or facility concerns directly to your Houseparent.
            </span>
          </div>

          <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
            <Link
              to="/dormer/assistance"
              className="inline-flex items-center justify-center rounded-xl bg-[#E2B743] px-5 py-2.5 text-xs font-bold text-[#152852] shadow-2xs transition hover:bg-[#d5a934]"
            >
              Contact dormitory personnel
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
