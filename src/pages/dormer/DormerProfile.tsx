import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Pencil, RotateCcw, User, X } from 'lucide-react';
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

export default function DormerProfile() {
  const navigate = useNavigate();
  const { currentUser, dormers, roomAssignments, beds, rooms, updateDormer } = useOap();

  const dormer = useMemo(() => {
    if (!currentUser) return undefined;
    return dormers.find(
      (d) =>
        d.user_id === currentUser.user_id ||
        d.email.toLowerCase() === currentUser.username.toLowerCase()
    );
  }, [currentUser, dormers]);

  const assignmentInfo = useMemo(() => {
    if (!dormer) return 'Unassigned';
    const active = roomAssignments.find(
      (a) => a.dormer_id === dormer.dormer_id && a.assignment_status === 'active'
    );
    if (!active) return 'Pending assignment';
    const bed = beds.find((b) => b.bed_id === active.bed_id);
    const room = bed ? rooms.find((r) => r.room_id === bed.room_id) : undefined;
    if (!room) return 'Pending assignment';
    return `${getDormShortName(room.building_id)} · Room ${room.room_number} · ${
      bed?.bed_number || 'Bed 01'
    }`;
  }, [dormer, roomAssignments, beds, rooms]);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [mobileNumber, setMobileNumber] = useState(dormer?.contact_number || '');
  const [homeAddress, setHomeAddress] = useState(dormer?.address || '');
  const [nickname, setNickname] = useState(dormer?.nickname || '');
  const [socialMediaAccount, setSocialMediaAccount] = useState(
    dormer?.social_media_account || ''
  );
  const [emergencyName, setEmergencyName] = useState(dormer?.emergency_contact_name || '');
  const [emergencyRelationship, setEmergencyRelationship] = useState(
    dormer?.emergency_contact_relationship || ''
  );
  const [emergencyNumber, setEmergencyNumber] = useState(dormer?.emergency_contact_number || '');
  const [emergency2Name, setEmergency2Name] = useState(dormer?.emergency_contact_2_name || '');
  const [emergency2Relationship, setEmergency2Relationship] = useState(
    dormer?.emergency_contact_2_relationship || ''
  );
  const [emergency2Number, setEmergency2Number] = useState(
    dormer?.emergency_contact_2_number || ''
  );
  const [emergency2Address, setEmergency2Address] = useState(
    dormer?.emergency_contact_2_address || ''
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  if (!dormer) {
    return (
      <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-xs">
        <User className="mx-auto h-8 w-8 text-[#152852]" />
        <h2 className="mt-3 text-base font-bold text-[#152852]">Resident profile unavailable</h2>
        <p className="mt-1 text-xs text-slate-500">
          Please contact Dormitory Personnel to link your resident profile.
        </p>
      </div>
    );
  }

  const fullName = `${dormer.first_name} ${
    dormer.middle_name ? `${dormer.middle_name} ` : ''
  }${dormer.last_name}`.trim();

  const initials = `${dormer.first_name[0] || ''}${dormer.last_name[0] || ''}`.toUpperCase() || 'DR';

  const openEditModal = () => {
    setMobileNumber(dormer.contact_number || '');
    setHomeAddress(dormer.address || '');
    setNickname(dormer.nickname || '');
    setSocialMediaAccount(dormer.social_media_account || '');
    setEmergencyName(dormer.emergency_contact_name || '');
    setEmergencyRelationship(dormer.emergency_contact_relationship || '');
    setEmergencyNumber(dormer.emergency_contact_number || '');
    setEmergency2Name(dormer.emergency_contact_2_name || '');
    setEmergency2Relationship(dormer.emergency_contact_2_relationship || '');
    setEmergency2Number(dormer.emergency_contact_2_number || '');
    setEmergency2Address(dormer.emergency_contact_2_address || '');
    setFormError(null);
    setEditModalOpen(true);
  };

  const handleReset = () => {
    setMobileNumber(dormer.contact_number || '');
    setHomeAddress(dormer.address || '');
    setNickname(dormer.nickname || '');
    setSocialMediaAccount(dormer.social_media_account || '');
    setEmergencyName(dormer.emergency_contact_name || '');
    setEmergencyRelationship(dormer.emergency_contact_relationship || '');
    setEmergencyNumber(dormer.emergency_contact_number || '');
    setEmergency2Name(dormer.emergency_contact_2_name || '');
    setEmergency2Relationship(dormer.emergency_contact_2_relationship || '');
    setEmergency2Number(dormer.emergency_contact_2_number || '');
    setEmergency2Address(dormer.emergency_contact_2_address || '');
    setFormError(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!mobileNumber.trim()) {
      setFormError('Mobile number is required.');
      return;
    }
    if (!homeAddress.trim()) {
      setFormError('Home address is required.');
      return;
    }
    if (!emergencyName.trim()) {
      setFormError('Emergency contact name is required.');
      return;
    }
    if (!emergencyRelationship.trim()) {
      setFormError('Emergency contact relationship is required.');
      return;
    }
    if (!emergencyNumber.trim()) {
      setFormError('Emergency contact number is required.');
      return;
    }

    const res = updateDormer(dormer.dormer_id, {
      contact_number: mobileNumber.trim(),
      address: homeAddress.trim(),
      nickname: nickname.trim(),
      social_media_account: socialMediaAccount.trim(),
      emergency_contact_name: emergencyName.trim(),
      emergency_contact_relationship: emergencyRelationship.trim(),
      emergency_contact_number: emergencyNumber.trim(),
      emergency_contact_2_name: emergency2Name.trim(),
      emergency_contact_2_relationship: emergency2Relationship.trim(),
      emergency_contact_2_number: emergency2Number.trim(),
      emergency_contact_2_address: emergency2Address.trim(),
    });

    if (!res.ok) {
      setFormError(res.error || 'Could not update your profile.');
      return;
    }

    setEditModalOpen(false);
    setSaveSuccess(true);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#152852]">My Profile</h1>
        <p className="mt-1 text-xs text-slate-500">
          Your official MSUN Girls Dormitory resident record and contact details.
        </p>
      </div>

      {saveSuccess && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Your personal contact details have been updated.</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveSuccess(false)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Clean Single-Card Resident Profile */}
      <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs sm:p-7">
        {/* Top Resident Identity Header */}
        <div className="flex flex-wrap items-center gap-4 border-b border-slate-100 pb-5">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#152852] text-base font-bold text-[#E2B743]">
            {initials}
          </span>
          <div>
            <h2 className="text-lg font-bold text-[#152852]">{fullName}</h2>
            <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-xs font-semibold text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Active resident • 2nd Semester, AY 2026–2027
            </span>
          </div>
        </div>

        {/* Aligned Primary Profile Rows */}
        <div className="mt-4 divide-y divide-slate-100 text-xs">
          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-medium text-slate-500">Student ID</span>
            <span className="font-mono font-bold text-[#152852]">{dormer.student_number}</span>
          </div>

          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-medium text-slate-500">Course / Year</span>
            <span className="font-semibold text-slate-900">
              {dormer.course} · {dormer.year_level}
            </span>
          </div>

          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-medium text-slate-500">Email address</span>
            <span className="font-semibold text-slate-800">{dormer.email}</span>
          </div>

          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-medium text-slate-500">Mobile number</span>
            <span className="font-semibold text-slate-900">{dormer.contact_number}</span>
          </div>

          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-medium text-slate-500">Dormitory assignment</span>
            <span className="font-bold text-[#152852]">{assignmentInfo}</span>
          </div>

          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-medium text-slate-500">Home address</span>
            <span className="font-semibold text-slate-800">{dormer.address || '—'}</span>
          </div>

          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-medium text-slate-500">Nickname / Social media</span>
            <span className="font-semibold text-slate-800">
              {dormer.nickname || '—'} · {dormer.social_media_account || '—'}
            </span>
          </div>

          <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-medium text-slate-500">Emergency contact</span>
            <span className="font-semibold text-slate-900 sm:text-right">
              {dormer.emergency_contact_name} ({dormer.emergency_contact_relationship}) ·{' '}
              {dormer.emergency_contact_number}
            </span>
          </div>
        </div>

        {/* Compact Family & Secondary Emergency Contact Section */}
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2">
          <div className="rounded-xl bg-[#FEF9EE] p-3.5 text-xs">
            <p className="text-[10px] font-bold tracking-wider text-[#152852] uppercase">
              Family information
            </p>
            <div className="mt-2 space-y-1 text-slate-700">
              <p>
                <span className="text-slate-500">Father:</span>{' '}
                <span className="font-semibold text-slate-900">{dormer.father_name || '—'}</span>
              </p>
              <p>
                <span className="text-slate-500">Mother:</span>{' '}
                <span className="font-semibold text-slate-900">{dormer.mother_name || '—'}</span>
              </p>
              <p>
                <span className="text-slate-500">Parents&apos; contact:</span>{' '}
                <span className="font-semibold text-slate-800">
                  {dormer.parents_contact_number || '—'}
                </span>
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-[#FEF9EE] p-3.5 text-xs">
            <p className="text-[10px] font-bold tracking-wider text-[#152852] uppercase">
              Secondary emergency contact
            </p>
            <div className="mt-2 space-y-1 text-slate-700">
              <p className="font-semibold text-slate-900">
                {dormer.emergency_contact_2_name || '—'}
                {dormer.emergency_contact_2_relationship
                  ? ` (${dormer.emergency_contact_2_relationship})`
                  : ''}
              </p>
              <p>{dormer.emergency_contact_2_number || '—'}</p>
              <p className="text-[11px] text-slate-500">
                {dormer.emergency_contact_2_address || '—'}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Action Buttons */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={() => navigate('/dormer/assistance')}
            className="rounded-xl bg-[#E2B743] px-4 py-2.5 text-xs font-bold text-[#152852] shadow-2xs transition hover:bg-[#d5a934] cursor-pointer"
          >
            Contact personnel to update details
          </button>

          <button
            type="button"
            onClick={openEditModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#152852] transition hover:bg-slate-50 cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit contact info</span>
          </button>
        </div>
      </section>

      {/* FR-04 Edit Contact Info Modal */}
      {editModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-base font-bold text-[#152852]">Edit contact information</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Update your permitted personal and emergency contact details (FR-04).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} noValidate>
              <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5">
                {formError && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="edit-mobile"
                      className="mb-1 block text-xs font-bold text-[#152852]"
                    >
                      Mobile number <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="edit-mobile"
                      type="text"
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3 py-2 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="edit-address"
                      className="mb-1 block text-xs font-bold text-[#152852]"
                    >
                      Home address <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="edit-address"
                      type="text"
                      value={homeAddress}
                      onChange={(e) => setHomeAddress(e.target.value)}
                      className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3 py-2 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="edit-nickname"
                      className="mb-1 block text-xs font-bold text-[#152852]"
                    >
                      Nickname
                    </label>
                    <input
                      id="edit-nickname"
                      type="text"
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3 py-2 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="edit-social"
                      className="mb-1 block text-xs font-bold text-[#152852]"
                    >
                      Social media account
                    </label>
                    <input
                      id="edit-social"
                      type="text"
                      value={socialMediaAccount}
                      onChange={(e) => setSocialMediaAccount(e.target.value)}
                      className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3 py-2 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <p className="mb-2.5 text-[11px] font-bold tracking-wider text-[#152852] uppercase">
                    Primary emergency contact
                  </p>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="edit-ec1-name"
                        className="mb-1 block text-xs font-bold text-[#152852]"
                      >
                        Full name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="edit-ec1-name"
                        type="text"
                        value={emergencyName}
                        onChange={(e) => setEmergencyName(e.target.value)}
                        className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3 py-2 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="edit-ec1-rel"
                        className="mb-1 block text-xs font-bold text-[#152852]"
                      >
                        Relationship <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="edit-ec1-rel"
                        type="text"
                        value={emergencyRelationship}
                        onChange={(e) => setEmergencyRelationship(e.target.value)}
                        className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3 py-2 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="edit-ec1-phone"
                        className="mb-1 block text-xs font-bold text-[#152852]"
                      >
                        Phone <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="edit-ec1-phone"
                        type="text"
                        value={emergencyNumber}
                        onChange={(e) => setEmergencyNumber(e.target.value)}
                        className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3 py-2 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <p className="mb-2.5 text-[11px] font-bold tracking-wider text-[#152852] uppercase">
                    Secondary emergency contact
                  </p>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="edit-ec2-name"
                        className="mb-1 block text-xs font-bold text-[#152852]"
                      >
                        Full name
                      </label>
                      <input
                        id="edit-ec2-name"
                        type="text"
                        value={emergency2Name}
                        onChange={(e) => setEmergency2Name(e.target.value)}
                        className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3 py-2 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="edit-ec2-rel"
                        className="mb-1 block text-xs font-bold text-[#152852]"
                      >
                        Relationship
                      </label>
                      <input
                        id="edit-ec2-rel"
                        type="text"
                        value={emergency2Relationship}
                        onChange={(e) => setEmergency2Relationship(e.target.value)}
                        className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3 py-2 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="edit-ec2-phone"
                        className="mb-1 block text-xs font-bold text-[#152852]"
                      >
                        Phone
                      </label>
                      <input
                        id="edit-ec2-phone"
                        type="text"
                        value={emergency2Number}
                        onChange={(e) => setEmergency2Number(e.target.value)}
                        className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3 py-2 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="edit-ec2-addr"
                        className="mb-1 block text-xs font-bold text-[#152852]"
                      >
                        Address
                      </label>
                      <input
                        id="edit-ec2-addr"
                        type="text"
                        value={emergency2Address}
                        onChange={(e) => setEmergency2Address(e.target.value)}
                        className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3 py-2 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 p-4">
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditModalOpen(false)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#152852] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
                  >
                    Save changes
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
