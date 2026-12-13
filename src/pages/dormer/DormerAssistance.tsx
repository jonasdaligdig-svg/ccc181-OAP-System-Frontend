import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Building2, Clock, HelpCircle, PhoneCall, ShieldAlert } from 'lucide-react';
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

export default function DormerAssistance() {
  const { currentUser, dormers, roomAssignments, beds, rooms } = useOap();

  const dormer = useMemo(() => {
    if (!currentUser) return undefined;
    return dormers.find(
      (d) =>
        d.user_id === currentUser.user_id ||
        d.email.toLowerCase() === currentUser.username.toLowerCase()
    );
  }, [currentUser, dormers]);

  const assignmentSummary = useMemo(() => {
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
    };
  }, [dormer, roomAssignments, beds, rooms]);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#152852]">Need Assistance</h1>
        <p className="mt-1 text-xs text-slate-500">
          Reach the MSUN Girls Dormitory office or duty Houseparent for help with your room, records, or
          requests.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] text-[#152852]">
            <HelpCircle className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#152852]">Contact dormitory personnel</h2>
            <p className="text-xs text-slate-500">
              Official support channels for MSUN Girls Dormitory residents.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="rounded-xl bg-[#FEF9EE] p-4 text-xs">
            <div className="flex items-center gap-2 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              <Building2 className="h-3.5 w-3.5 text-[#152852]" />
              <span>Dormitory office</span>
            </div>
            <p className="mt-1.5 font-bold text-[#152852]">
              MSUN Girls Dormitory • Ground floor
            </p>
          </div>

          <div className="rounded-xl bg-[#FEF9EE] p-4 text-xs">
            <div className="flex items-center gap-2 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              <Clock className="h-3.5 w-3.5 text-[#152852]" />
              <span>Office hours</span>
            </div>
            <p className="mt-1.5 font-bold text-[#152852]">Monday–Friday • 8:00 AM–5:00 PM</p>
          </div>

          <div className="rounded-xl bg-[#FEF9EE] p-4 text-xs sm:col-span-2">
            <div className="flex items-center gap-2 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              <PhoneCall className="h-3.5 w-3.5 text-[#152852]" />
              <span>After-hours support</span>
            </div>
            <p className="mt-1.5 font-semibold text-slate-800">
              Speak with the duty Houseparent at the dormitory front desk
            </p>
          </div>

          <div className="rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] p-4 text-xs sm:col-span-2">
            <p className="text-[10px] font-bold tracking-wider text-[#152852] uppercase">
              When reporting a concern
            </p>
            <p className="mt-1.5 leading-relaxed text-slate-700">
              {assignmentSummary ? (
                <>
                  Please include your resident assignment (
                  <span className="font-bold text-[#152852]">
                    {assignmentSummary.dormitory} · Room {assignmentSummary.roomNumber} ·{' '}
                    {assignmentSummary.bedNumber}
                  </span>
                  ){dormer?.student_number ? ` and Student ID (${dormer.student_number})` : ''} so
                  dormitory personnel can assist you quickly.
                </>
              ) : (
                <>
                  Please include your full name
                  {dormer?.student_number ? ` and Student ID (${dormer.student_number})` : ''} so
                  dormitory personnel can verify your resident record and assist you quickly.
                </>
              )}
            </p>
          </div>
        </div>

        {/* Emergency Note */}
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/75 px-4 py-3.5 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold text-amber-900 flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Emergency note</span>
            </p>
            <p className="mt-0.5 leading-relaxed text-amber-900/90">
              For urgent medical, safety, or security emergencies at any hour, immediately notify
              the duty Houseparent at the front desk or contact MSU at Naawan Campus Security.
            </p>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <Link
            to="/dormer/dashboard"
            className="inline-flex items-center justify-center rounded-xl bg-[#E2B743] px-5 py-2.5 text-xs font-bold text-[#152852] shadow-2xs transition hover:bg-[#d5a934]"
          >
            Back to dashboard
          </Link>
        </div>
      </section>
    </div>
  );
}
