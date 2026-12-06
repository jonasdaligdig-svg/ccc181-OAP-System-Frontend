import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, RotateCcw, User } from 'lucide-react';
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

function formatShortRoom(roomNumber?: string): string {
  if (!roomNumber) return '—';
  return roomNumber.replace(/^[A-Z]-/, '');
}

export default function DormerProfile() {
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
    return `${getDormShortName(room.building_id)} · Room ${formatShortRoom(room.room_number)} · ${
      bed?.bed_number || 'Bed'
    }`;
  }, [dormer, roomAssignments, beds, rooms]);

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
    setSaveSuccess(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaveSuccess(false);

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

    setSaveSuccess(true);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#152852]">My profile</h1>
        <p className="mt-1 text-xs text-slate-500">
          View your resident assignment and keep your contact information up to date.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        {/* Read-only Resident Information Card */}
        <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs">
          <h2 className="text-base font-bold text-[#152852]">Resident record</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Official academic and dormitory room details.
          </p>

          <div className="mt-5 space-y-3">
            <div className="rounded-xl bg-[#FEF9EE] p-3.5">
              <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Full name
              </span>
              <p className="mt-1 text-xs font-bold text-[#152852]">{fullName}</p>
            </div>

            <div className="rounded-xl bg-[#FEF9EE] p-3.5">
              <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Student ID
              </span>
              <p className="mt-1 font-mono text-xs font-bold text-slate-900">
                {dormer.student_number}
              </p>
            </div>

            <div className="rounded-xl bg-[#FEF9EE] p-3.5">
              <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Student email
              </span>
              <p className="mt-1 text-xs font-semibold text-slate-800">{dormer.email}</p>
            </div>

            <div className="rounded-xl bg-[#FEF9EE] p-3.5">
              <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Course &amp; year level
              </span>
              <p className="mt-1 text-xs font-bold text-slate-900">
                {dormer.course} · {dormer.year_level}
              </p>
            </div>

            <div className="rounded-xl bg-[#FEF9EE] p-3.5">
              <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Dormitory assignment
              </span>
              <p className="mt-1 text-xs font-bold text-[#152852]">{assignmentInfo}</p>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <p className="mb-2.5 text-[10px] font-bold tracking-wider text-[#152852] uppercase">
                Family information
              </p>
              <div className="space-y-2.5">
                <div className="rounded-xl bg-[#FEF9EE] p-3">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Father&apos;s name
                  </span>
                  <p className="mt-0.5 text-xs font-semibold text-slate-800">
                    {dormer.father_name || '—'}
                  </p>
                </div>

                <div className="rounded-xl bg-[#FEF9EE] p-3">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Mother&apos;s name
                  </span>
                  <p className="mt-0.5 text-xs font-semibold text-slate-800">
                    {dormer.mother_name || '—'}
                  </p>
                </div>

                <div className="rounded-xl bg-[#FEF9EE] p-3">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Parents&apos; address &amp; contact
                  </span>
                  <p className="mt-0.5 text-xs font-medium text-slate-700">
                    {dormer.parents_address || dormer.parents_contact_number
                      ? `${dormer.parents_address || '—'} · ${
                          dormer.parents_contact_number || '—'
                        }`
                      : '—'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Editable Contact & Emergency Details Form */}
        <form
          onSubmit={handleSave}
          noValidate
          className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs"
        >
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-bold text-[#152852]">
              Personal &amp; emergency contact
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Update your mobile number, home address, and guardian contact information.
            </p>
          </div>

          {formError && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{formError}</span>
            </div>
          )}

          {saveSuccess && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>Your contact details have been saved.</span>
            </div>
          )}

          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-mobile"
                  className="mb-1.5 block text-xs font-bold text-[#152852]"
                >
                  Mobile number <span className="text-rose-500">*</span>
                </label>
                <input
                  id="profile-mobile"
                  type="text"
                  value={mobileNumber}
                  onChange={(e) => {
                    setMobileNumber(e.target.value);
                    setSaveSuccess(false);
                    if (formError) setFormError(null);
                  }}
                  placeholder="0917-555-0101"
                  className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3.5 py-2.5 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-address"
                  className="mb-1.5 block text-xs font-bold text-[#152852]"
                >
                  Home address <span className="text-rose-500">*</span>
                </label>
                <input
                  id="profile-address"
                  type="text"
                  value={homeAddress}
                  onChange={(e) => {
                    setHomeAddress(e.target.value);
                    setSaveSuccess(false);
                    if (formError) setFormError(null);
                  }}
                  placeholder="City / Municipality, Province"
                  className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3.5 py-2.5 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-nickname"
                  className="mb-1.5 block text-xs font-bold text-[#152852]"
                >
                  Nickname
                </label>
                <input
                  id="profile-nickname"
                  type="text"
                  value={nickname}
                  onChange={(e) => {
                    setNickname(e.target.value);
                    setSaveSuccess(false);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Optional nickname"
                  className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3.5 py-2.5 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-social-media"
                  className="mb-1.5 block text-xs font-bold text-[#152852]"
                >
                  Social media account
                </label>
                <input
                  id="profile-social-media"
                  type="text"
                  value={socialMediaAccount}
                  onChange={(e) => {
                    setSocialMediaAccount(e.target.value);
                    setSaveSuccess(false);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Facebook / other account"
                  className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3.5 py-2.5 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h3 className="mb-3 text-xs font-bold tracking-wider text-[#152852] uppercase">
                Emergency Contact
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="profile-emergency-name"
                    className="mb-1.5 block text-xs font-bold text-[#152852]"
                  >
                    Contact name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="profile-emergency-name"
                    type="text"
                    value={emergencyName}
                    onChange={(e) => {
                      setEmergencyName(e.target.value);
                      setSaveSuccess(false);
                      if (formError) setFormError(null);
                    }}
                    className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3.5 py-2.5 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-emergency-rel"
                    className="mb-1.5 block text-xs font-bold text-[#152852]"
                  >
                    Relationship <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="profile-emergency-rel"
                    type="text"
                    value={emergencyRelationship}
                    onChange={(e) => {
                      setEmergencyRelationship(e.target.value);
                      setSaveSuccess(false);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Mother / Father / Guardian"
                    className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3.5 py-2.5 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-emergency-num"
                    className="mb-1.5 block text-xs font-bold text-[#152852]"
                  >
                    Contact number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="profile-emergency-num"
                    type="text"
                    value={emergencyNumber}
                    onChange={(e) => {
                      setEmergencyNumber(e.target.value);
                      setSaveSuccess(false);
                      if (formError) setFormError(null);
                    }}
                    placeholder="0917-555-0199"
                    className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3.5 py-2.5 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h3 className="mb-3 text-xs font-bold tracking-wider text-[#152852] uppercase">
                Secondary Emergency Contact
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="profile-emergency2-name"
                    className="mb-1.5 block text-xs font-bold text-[#152852]"
                  >
                    Contact name
                  </label>
                  <input
                    id="profile-emergency2-name"
                    type="text"
                    value={emergency2Name}
                    onChange={(e) => {
                      setEmergency2Name(e.target.value);
                      setSaveSuccess(false);
                    }}
                    placeholder="Full name (optional)"
                    className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3.5 py-2.5 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-emergency2-rel"
                    className="mb-1.5 block text-xs font-bold text-[#152852]"
                  >
                    Relationship
                  </label>
                  <input
                    id="profile-emergency2-rel"
                    type="text"
                    value={emergency2Relationship}
                    onChange={(e) => {
                      setEmergency2Relationship(e.target.value);
                      setSaveSuccess(false);
                    }}
                    placeholder="Aunt / Sibling"
                    className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3.5 py-2.5 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-emergency2-num"
                    className="mb-1.5 block text-xs font-bold text-[#152852]"
                  >
                    Contact number
                  </label>
                  <input
                    id="profile-emergency2-num"
                    type="text"
                    value={emergency2Number}
                    onChange={(e) => {
                      setEmergency2Number(e.target.value);
                      setSaveSuccess(false);
                    }}
                    placeholder="0919-555-0191"
                    className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3.5 py-2.5 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-emergency2-addr"
                    className="mb-1.5 block text-xs font-bold text-[#152852]"
                  >
                    Address
                  </label>
                  <input
                    id="profile-emergency2-addr"
                    type="text"
                    value={emergency2Address}
                    onChange={(e) => {
                      setEmergency2Address(e.target.value);
                      setSaveSuccess(false);
                    }}
                    placeholder="City / Municipality, Province"
                    className="w-full rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3.5 py-2.5 text-xs text-slate-800 focus:border-[#152852] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#152852] px-5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1e3a75] cursor-pointer"
            >
              Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
