import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileUp,
  Lock,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { useOap } from '../../context/useOap';
import type { RenewalRequest, RenewalStatus } from '../../types/oap';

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

function formatShortRoom(roomNumber?: string): string {
  if (!roomNumber) return '—';
  return roomNumber.replace(/^[A-Z]-/, '');
}

function formatTermSubtitle(term: string): string {
  if (term.startsWith('2nd Sem')) return '2nd semester · AY 2026–27';
  if (term.startsWith('1st Sem')) return '1st semester · AY 2026–27';
  return term;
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
  if (status === 'closed') return 'Deadline passed';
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

function formatDateTime(isoStr?: string | null): string {
  if (!isoStr) return '—';
  const hasTime = isoStr.includes('T') || isoStr.includes(':');
  const parsed = new Date(hasTime ? isoStr : `${isoStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoStr;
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

function getEffectiveStatus(req: RenewalRequest): RenewalStatus {
  return (req.status || req.renewal_status || 'pending') as RenewalStatus;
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

function getStatusPillClasses(status: RenewalStatus): string {
  switch (status) {
    case 'pending':
      return 'border border-amber-200/70 bg-amber-50 text-amber-700';
    case 'approved':
      return 'border border-emerald-200/70 bg-emerald-50 text-emerald-700';
    case 'incomplete':
      return 'border border-rose-200/70 bg-rose-50 text-rose-700';
    case 'rejected':
      return 'border border-slate-200 bg-slate-100 text-slate-600';
  }
}

export default function DormerRenewal() {
  const navigate = useNavigate();
  const {
    currentUser,
    dormers,
    roomAssignments,
    beds,
    rooms,
    renewalRequests,
    renewalPeriod,
    submitDormerRenewal,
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
    if (!active) return 'Pending assignment';
    const bed = beds.find((b) => b.bed_id === active.bed_id);
    const room = bed ? rooms.find((r) => r.room_id === bed.room_id) : undefined;
    if (!room) return 'Pending assignment';
    return `${getDormShortName(room.building_id)} · Room ${formatShortRoom(room.room_number)} · ${
      bed?.bed_number || 'Bed'
    }`;
  }, [dormer, roomAssignments, beds, rooms]);

  // Strict privacy: find ONLY this logged-in dormer's renewal request for the active term
  const myActiveRenewal = useMemo(() => {
    if (!dormer) return undefined;
    return renewalRequests.find(
      (r) =>
        r.dormer_id === dormer.dormer_id &&
        (r.academic_term || r.renewal_period) === renewalPeriod.academic_term
    );
  }, [dormer, renewalRequests, renewalPeriod.academic_term]);

  const [viewMode, setViewMode] = useState<'form' | 'status'>('form');
  const [certFileName, setCertFileName] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [submittedRenewalModalTerm, setSubmittedRenewalModalTerm] = useState<string | null>(null);

  const fullName = dormer
    ? `${dormer.first_name} ${dormer.middle_name ? `${dormer.middle_name} ` : ''}${
        dormer.last_name
      }`.trim()
    : currentUser?.username || 'Resident';

  const isPeriodOpen = renewalPeriod.status === 'open';
  const formattedOpens = formatDateOnly(renewalPeriod.opens_date);
  const formattedDeadline = formatDateOnly(renewalPeriod.deadline_date);
  const daysLeftLabel = computeDaysLeftLabel(
    renewalPeriod.deadline_date,
    renewalPeriod.status
  );
  const existingStatus = myActiveRenewal ? getEffectiveStatus(myActiveRenewal) : null;
  const isApproved = existingStatus === 'approved';
  const canSubmitOrResubmit = isPeriodOpen && !isApproved;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCertFileName(file.name);
      if (formError) setFormError(null);
    }
  };

  const handleSubmitRenewal = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitMessage(null);

    if (!dormer) {
      setFormError('Resident profile not found.');
      return;
    }
    if (!isPeriodOpen) {
      setFormError('The renewal submission window is currently closed.');
      return;
    }
    if (isApproved) {
      setFormError('Your renewal for this term has been Approved.');
      return;
    }

    const fileToSubmit =
      certFileName.trim() ||
      (existingStatus === 'pending' ? myActiveRenewal?.enrollment_certificate_file || '' : '');

    if (!fileToSubmit) {
      setFormError('Please attach your current enrollment certificate.');
      return;
    }
    if (!confirmed) {
      setFormError('Please confirm your details and request continued residency.');
      return;
    }

    const res = submitDormerRenewal({
      dormer_id: dormer.dormer_id,
      academic_term: renewalPeriod.academic_term,
      enrollment_certificate_file: fileToSubmit,
      confirmed,
    });

    if (!res.ok) {
      setFormError(res.error || 'Unable to submit renewal request.');
      return;
    }

    setSubmitMessage(
      existingStatus === 'pending'
        ? 'Your renewal request has been updated and sent for Dormitory Personnel review.'
        : 'Your renewal request has been submitted for Dormitory Personnel review.'
    );
    setCertFileName('');
    setConfirmed(false);
    setViewMode('status');
    setSubmittedRenewalModalTerm(renewalPeriod.academic_term);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#152852]">
            Renew your residency
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {formatTermSubtitle(renewalPeriod.academic_term)} · Submit by{' '}
            {formatDateOnly(renewalPeriod.deadline_date)}
          </p>
        </div>

        <span
          className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-2xs ${
            isPeriodOpen
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span>
            {isPeriodOpen
              ? `Open · Deadline: ${formattedDeadline} (${daysLeftLabel})`
              : 'Closed · Deadline passed'}
          </span>
        </span>
      </div>

      {/* Closed Period Banner */}
      {!isPeriodOpen && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-700 shadow-2xs">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <div>
            <p className="font-bold text-[#152852]">Renewal window is currently closed</p>
            <p className="mt-0.5 text-slate-500">
              Submissions for {renewalPeriod.academic_term} are closed. You can still review your
              existing renewal request status below.
            </p>
          </div>
        </div>
      )}

      {viewMode === 'form' ? (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(270px,1fr)]">
          {/* Left Card — Renewal details */}
          <form
            onSubmit={handleSubmitRenewal}
            noValidate
            className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs"
          >
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-base font-bold text-[#152852]">Renewal details</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Verify your resident information and upload your current enrollment certificate.
              </p>
            </div>

            {formError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{formError}</span>
              </div>
            )}

            {existingStatus === 'incomplete' && myActiveRenewal?.review_note && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700">
                <p className="font-bold">Action requested by Dormitory Personnel</p>
                <p className="mt-0.5">{myActiveRenewal.review_note}</p>
              </div>
            )}

            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-[#FEF9EE] p-4">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Resident
                  </span>
                  <p className="mt-1 text-xs font-bold text-[#152852]">{fullName}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                    {dormer?.student_number || '—'}
                  </p>
                </div>

                <div className="rounded-xl bg-[#FEF9EE] p-4">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Current assignment
                  </span>
                  <p className="mt-1 text-xs font-bold text-[#152852]">{assignmentLabel}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {renewalPeriod.academic_term}
                  </p>
                </div>
              </div>

              {/* Required documents */}
              <div className="space-y-3 pt-1">
                <h3 className="text-xs font-bold tracking-wider text-[#152852] uppercase">
                  Required documents
                </h3>

                {/* Enrollment certificate upload */}
                <div className="rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#152852]">Enrollment certificate</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Upload your Certificate of Registration (PDF, JPG, or PNG).
                      </p>
                    </div>
                    {isApproved ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                        ✓ Submitted ·{' '}
                        {myActiveRenewal?.enrollment_certificate_file ||
                          'Enrollment certificate.pdf'}
                      </span>
                    ) : (
                      <label
                        className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#152852] shadow-2xs ${
                          canSubmitOrResubmit
                            ? 'hover:bg-slate-50 cursor-pointer'
                            : 'opacity-50 cursor-not-allowed'
                        }`}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>
                          {certFileName || myActiveRenewal?.enrollment_certificate_file
                            ? 'Replace file'
                            : 'Choose File'}
                        </span>
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={handleFileChange}
                          disabled={!canSubmitOrResubmit}
                          className="sr-only"
                        />
                      </label>
                    )}
                  </div>

                  {!isApproved && certFileName ? (
                    <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-700">
                      <FileUp className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{certFileName}</span>
                    </div>
                  ) : !isApproved && myActiveRenewal?.enrollment_certificate_file ? (
                    <p className="mt-2 text-[11px] text-slate-500">
                      Previously submitted: {myActiveRenewal.enrollment_certificate_file}
                    </p>
                  ) : null}
                </div>

                {/* Dormitory clearance */}
                <div className="rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] p-4">
                  <p className="text-xs font-bold text-[#152852]">Dormitory clearance</p>
                  <p
                    className={`mt-1 text-xs font-semibold ${
                      myActiveRenewal?.dormitory_clearance_status === 'pending'
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                    }`}
                  >
                    {myActiveRenewal?.dormitory_clearance_status === 'pending'
                      ? 'Pending clearance verification by dormitory personnel'
                      : 'Verified · No outstanding clearance items'}
                  </p>
                </div>
              </div>

              {/* Confirmation checkbox */}
              <label
                className={`flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs text-slate-700 ${
                  canSubmitOrResubmit ? 'cursor-pointer' : 'cursor-not-allowed opacity-80'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isApproved ? true : confirmed}
                  disabled={!canSubmitOrResubmit}
                  onChange={(e) => {
                    setConfirmed(e.target.checked);
                    if (formError) setFormError(null);
                  }}
                  className="mt-0.5 h-3.5 w-3.5 rounded accent-[#152852]"
                />
                <span>I confirm these details and request continued residency.</span>
              </label>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
              {isApproved ? (
                <p className="text-xs font-medium text-emerald-700">
                  Your renewal for this term has been Approved.
                </p>
              ) : existingStatus === 'pending' ? (
                <p className="text-xs font-medium text-slate-500">
                  Status:{' '}
                  <span className="font-bold text-[#152852]">Pending review</span> · You can
                  replace your file and update your submission.
                </p>
              ) : (
                <span />
              )}

              <button
                type="submit"
                disabled={!canSubmitOrResubmit}
                className="rounded-xl bg-[#152852] px-5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                {existingStatus === 'pending'
                  ? 'Update renewal'
                  : existingStatus === 'incomplete'
                  ? 'Resubmit renewal'
                  : 'Submit renewal'}
              </button>
            </div>
          </form>

          {/* Right Card — Before submitting */}
          <aside className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-[#152852]">Before submitting</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Complete these steps to renew your slot.
            </p>

            {/* Live Renewal Window Summary */}
            <div className="mt-4 space-y-2 rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Opens:</span>
                <span className="font-semibold text-slate-800">{formattedOpens}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Deadline:</span>
                <span className="font-bold text-[#152852]">{formattedDeadline}</span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[#EFE6D2]/80 pt-2">
                <span className="text-slate-500">Time remaining:</span>
                <span
                  className={`font-bold ${
                    isPeriodOpen ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {daysLeftLabel}
                </span>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#EFE6D2] bg-[#FEF9EE] text-xs font-bold text-[#152852]">
                  1
                </span>
                <div>
                  <p className="text-xs font-bold text-[#152852]">Confirm your resident details</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Review your room and bed assignment before submitting.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#EFE6D2] bg-[#FEF9EE] text-xs font-bold text-[#152852]">
                  2
                </span>
                <div>
                  <p className="text-xs font-bold text-[#152852]">
                    Provide enrollment and clearance requirements
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Attach your current Certificate of Registration.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#EFE6D2] bg-[#FEF9EE] text-xs font-bold text-[#152852]">
                  3
                </span>
                <div>
                  <p className="text-xs font-bold text-[#152852]">Await personnel review</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Track review updates directly from your portal notifications.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setViewMode('status')}
              className="mt-6 w-full rounded-xl bg-[#EEF2FA] px-4 py-2 text-xs font-semibold text-[#152852] transition hover:bg-[#E0E7F5] cursor-pointer"
            >
              View request status
            </button>
          </aside>
        </div>
      ) : (
        /* My Renewal Request Status View */
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-[#152852]">My renewal request status</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {renewalPeriod.academic_term}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setViewMode('form')}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#152852] hover:bg-slate-50 cursor-pointer"
            >
              Back to renewal
            </button>
          </div>

          {submitMessage && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{submitMessage}</span>
            </div>
          )}

          {myActiveRenewal ? (
            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-[#FEF9EE] p-4">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Status
                  </span>
                  <div className="mt-1.5">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getStatusPillClasses(
                        getEffectiveStatus(myActiveRenewal)
                      )}`}
                    >
                      {getStatusLabel(getEffectiveStatus(myActiveRenewal))}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#FEF9EE] p-4">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Resident
                  </span>
                  <p className="mt-1 text-xs font-bold text-[#152852]">{fullName}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{assignmentLabel}</p>
                </div>

                <div className="rounded-xl bg-[#FEF9EE] p-4">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Submitted
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-900">
                    {formatDateTime(
                      myActiveRenewal.submitted_at || myActiveRenewal.submission_date
                    )}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#FEF9EE] p-4">
                <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Requirements summary
                </span>
                <div className="mt-1.5 space-y-1 text-xs">
                  <p className="font-semibold text-slate-800">
                    Enrollment certificate:{' '}
                    <span
                      className={
                        myActiveRenewal.enrollment_certificate_status === 'verified'
                          ? 'text-emerald-700'
                          : 'text-rose-600'
                      }
                    >
                      {myActiveRenewal.enrollment_certificate_status === 'verified'
                        ? `Submitted (${
                            myActiveRenewal.enrollment_certificate_file ||
                            'Enrollment certificate.pdf'
                          })`
                        : 'Missing — please upload an updated certificate'}
                    </span>
                  </p>
                  <p className="font-semibold text-slate-800">
                    Dormitory clearance:{' '}
                    <span
                      className={
                        myActiveRenewal.dormitory_clearance_status === 'verified'
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }
                    >
                      {myActiveRenewal.dormitory_clearance_status === 'verified'
                        ? 'Verified'
                        : 'Pending clearance'}
                    </span>
                  </p>
                </div>
              </div>

              {(myActiveRenewal.review_note || myActiveRenewal.assessment_notes) && (
                <div
                  className={`rounded-xl border p-4 text-xs ${
                    getEffectiveStatus(myActiveRenewal) === 'incomplete'
                      ? 'border-rose-200 bg-rose-50 text-rose-800'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  <p className="font-bold">Dormitory Personnel Note</p>
                  <p className="mt-1">
                    {myActiveRenewal.review_note || myActiveRenewal.assessment_notes}
                  </p>
                  {getEffectiveStatus(myActiveRenewal) === 'incomplete' && isPeriodOpen && (
                    <button
                      type="button"
                      onClick={() => setViewMode('form')}
                      className="mt-3 rounded-lg bg-[#152852] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1e3a75] cursor-pointer"
                    >
                      Upload updated certificate &amp; resubmit
                    </button>
                  )}
                </div>
              )}

              {/* Workflow step line */}
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-[11px]">
                {['Submitted', 'Under review', 'Decision'].map((step, idx) => {
                  const st = getEffectiveStatus(myActiveRenewal);
                  const reached =
                    idx === 0 ||
                    (idx === 1 && st !== 'rejected') ||
                    (idx === 2 && (st === 'approved' || st === 'incomplete' || st === 'rejected'));
                  return (
                    <div key={step} className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          reached
                            ? 'bg-[#EEF2FA] text-[#152852]'
                            : 'bg-slate-100 text-slate-400'
                        }`}
                      >
                        {step}
                      </span>
                      {idx < 2 && <span className="text-slate-300">&rarr;</span>}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="py-10 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF9EE] text-[#152852]">
                <RefreshCw className="h-5 w-5" />
              </span>
              <h3 className="mt-3 text-sm font-bold text-[#152852]">
                No renewal submission yet
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                You have not submitted a renewal request for {renewalPeriod.academic_term}.
              </p>
              <button
                type="button"
                onClick={() => setViewMode('form')}
                className="mt-4 rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3a75] cursor-pointer"
              >
                Go to renewal form
              </button>
            </div>
          )}
        </div>
      )}

      {/* Submission Confirmation Modal */}
      {submittedRenewalModalTerm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-6 text-center shadow-2xl">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#EFE6D2] bg-[#FEF9EE] text-[#152852]">
              <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            </span>

            <h3 className="mt-4 text-lg font-bold text-[#152852]">
              Renewal application submitted
            </h3>
            <p className="mt-1 text-xs font-semibold text-amber-600">
              Pending personnel review
            </p>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              Your renewal application for {submittedRenewalModalTerm} has been recorded and sent to
              dormitory personnel for review.
            </p>

            <div className="mt-6 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setSubmittedRenewalModalTerm(null);
                  navigate('/dormer/dashboard');
                }}
                className="w-full rounded-xl bg-[#E2B743] px-4 py-2.5 text-xs font-bold text-[#152852] shadow-2xs transition hover:bg-[#d5a934] cursor-pointer"
              >
                Return to dashboard
              </button>
              <button
                type="button"
                onClick={() => setSubmittedRenewalModalTerm(null)}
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
