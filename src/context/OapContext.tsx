import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type {
  OapState,
  AbsenceAlert,
  OccupancyStats,
  User,
  UserRole,
  CreateUserAccountPayload,
  CreateUserAccountResult,
  UpdateUserAccountPayload,
  ResetUserPasswordResult,
  Applicant,
  Dormer,
  Room,
  Bed,
  AddRoomPayload,
  UpdateRoomPayload,
  ActionResult,
  LoginResult,
  ActivateDormerResult,
  SubmitApplicationData,
  SubmitPublicApplicationPayload,
  SubmitPublicApplicationResult,
  SubmitPassSlipPayload,
  SubmitDormerPassSlipPayload,
  SubmitDormerRenewalPayload,
  CreatePassSlipPayload,
  PassSlip,
  PassSlipStatus,
  MonitoringRecord,
  RecordResidentMovementPayload,
  SaveResidentFollowUpPayload,
  RenewalRequest,
  RenewalPeriodConfig,
  UpdateRenewalPeriodPayload,
  RenewalStatus,
  RenewalRequirementDetails,
  RecordAttendancePayload,
  AttendanceRecord,
  AddDormerData,
  ApplicantChecklist,
  ApplicantDocument,
  NotificationAudience,
  NotificationCategory,
  NotificationItem,
} from '../types/oap';
import {
  INITIAL_APPLICANTS,
  INITIAL_ATTENDANCE_CREDENTIALS,
  INITIAL_ATTENDANCE_RECORDS,
  INITIAL_BEDS,
  INITIAL_BUILDINGS,
  INITIAL_DORMERS,
  INITIAL_MONITORING_RECORDS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PASS_SLIPS,
  INITIAL_PERSONNEL,
  INITIAL_RENEWAL_REQUESTS,
  INITIAL_ROOM_ASSIGNMENTS,
  INITIAL_ROOMS,
  INITIAL_USERS,
} from '../data/mockData';
import { OapContext } from './oapContextDef';

const STORAGE_KEY = 'msun_oap_state_v26';
const ABSENCE_ALERT_THRESHOLD = 3; // Configured consecutive-night absence threshold (FR-18)

const DEFAULT_RENEWAL_PERIOD: RenewalPeriodConfig = {
  academic_term: '2nd Sem · AY 2026–27',
  opens_date: '2026-11-16',
  deadline_date: '2026-12-18',
  status: 'open',
};

function getDormerDisplayName(dormer?: Dormer): string {
  if (!dormer) return 'Resident';
  return `${dormer.first_name} ${dormer.middle_name ? `${dormer.middle_name} ` : ''}${dormer.last_name}`.trim();
}

function buildNotificationItem(
  existing: NotificationItem[],
  params: {
    audience: NotificationAudience;
    dormer_id?: number;
    user_id?: number;
    category: NotificationCategory;
    title: string;
    message: string;
    target_route: string;
    created_at?: string;
    offsetIndex?: number;
  }
): NotificationItem {
  const nextId =
    Math.max(0, ...existing.map((n) => n.notification_id)) + 1 + (params.offsetIndex || 0);
  const createdAt = params.created_at || new Date().toISOString().slice(0, 19);
  return {
    notification_id: nextId,
    audience: params.audience,
    ...(params.dormer_id !== undefined ? { dormer_id: params.dormer_id } : {}),
    ...(params.user_id !== undefined ? { user_id: params.user_id } : {}),
    category: params.category,
    title: params.title,
    message: params.message,
    created_at: createdAt,
    is_read: false,
    target_route: params.target_route,
    notification_type: params.category,
    date_created: createdAt,
    read_status: false,
  };
}

function normalizeNotification(n: NotificationItem): NotificationItem {
  const createdAt = n.created_at || n.date_created || new Date().toISOString().slice(0, 19);
  const isRead = typeof n.is_read === 'boolean' ? n.is_read : Boolean(n.read_status);
  return {
    ...n,
    audience: n.audience || 'dormer',
    category: n.category || 'system',
    title: n.title || 'Notification',
    created_at: createdAt,
    is_read: isRead,
    read_status: isRead,
    target_route:
      n.target_route || (n.audience === 'personnel' ? '/admin/dashboard' : '/dormer/pass-slips'),
  };
}

function mergeSeededUsers(savedUsers?: User[]): User[] {
  if (!savedUsers || savedUsers.length === 0) return INITIAL_USERS;
  const existingUsernames = new Set(
    savedUsers.map((u) => u.username.trim().toLowerCase())
  );
  const missingSeeded = INITIAL_USERS.filter(
    (seed) => !existingUsernames.has(seed.username.trim().toLowerCase())
  );
  if (missingSeeded.length === 0) return savedUsers;

  const merged = [...savedUsers];
  const usedIds = new Set(merged.map((u) => u.user_id));
  for (const seed of missingSeeded) {
    const nextId = usedIds.has(seed.user_id)
      ? Math.max(0, ...merged.map((u) => u.user_id)) + 1
      : seed.user_id;
    usedIds.add(nextId);
    merged.push({ ...seed, user_id: nextId });
  }
  return merged;
}

function loadInitialState(): OapState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<OapState>;
      return {
        users: mergeSeededUsers(parsed.users),
        personnel: parsed.personnel || INITIAL_PERSONNEL,
        buildings: parsed.buildings || INITIAL_BUILDINGS,
        rooms: parsed.rooms || INITIAL_ROOMS,
        beds: parsed.beds || INITIAL_BEDS,
        dormers: parsed.dormers || INITIAL_DORMERS,
        credentials: parsed.credentials || INITIAL_ATTENDANCE_CREDENTIALS,
        applicants: parsed.applicants
          ? parsed.applicants.map((a) => ({
              ...a,
              distance_km:
                typeof a.distance_km === 'number' && !Number.isNaN(a.distance_km)
                  ? a.distance_km
                  : 0,
            }))
          : INITIAL_APPLICANTS,
        roomAssignments: parsed.roomAssignments || INITIAL_ROOM_ASSIGNMENTS,
        attendanceRecords: parsed.attendanceRecords || INITIAL_ATTENDANCE_RECORDS,
        passSlips: parsed.passSlips || INITIAL_PASS_SLIPS,
        renewalRequests: parsed.renewalRequests || INITIAL_RENEWAL_REQUESTS,
        renewalPeriod: parsed.renewalPeriod || DEFAULT_RENEWAL_PERIOD,
        monitoringRecords: parsed.monitoringRecords || INITIAL_MONITORING_RECORDS,
        notifications: parsed.notifications
          ? parsed.notifications.map(normalizeNotification)
          : INITIAL_NOTIFICATIONS,
        currentUser: parsed.currentUser ?? null,
      };
    }
  } catch {
    // Fallback to initial mock data if localStorage is unavailable
  }
  return {
    users: INITIAL_USERS,
    personnel: INITIAL_PERSONNEL,
    buildings: INITIAL_BUILDINGS,
    rooms: INITIAL_ROOMS,
    beds: INITIAL_BEDS,
    dormers: INITIAL_DORMERS,
    credentials: INITIAL_ATTENDANCE_CREDENTIALS,
    applicants: INITIAL_APPLICANTS,
    roomAssignments: INITIAL_ROOM_ASSIGNMENTS,
    attendanceRecords: INITIAL_ATTENDANCE_RECORDS,
    passSlips: INITIAL_PASS_SLIPS,
    renewalRequests: INITIAL_RENEWAL_REQUESTS,
    renewalPeriod: DEFAULT_RENEWAL_PERIOD,
    monitoringRecords: INITIAL_MONITORING_RECORDS,
    notifications: INITIAL_NOTIFICATIONS,
    currentUser: null,
  };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function OapProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<OapState>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // --- FR-01: User Authentication & First-Time Activation ---
  const findUserByEmail = (email: string): User | undefined => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return undefined;
    return state.users.find((u) => u.username.toLowerCase() === cleanEmail);
  };

  const formatSignInTimestamp = (): string => {
    const now = new Date();
    const datePart = now.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const timePart = now.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
    return `${datePart} · ${timePart}`;
  };

  const generateTempPassword = (): string => {
    const num = Math.floor(1000 + Math.random() * 9000);
    return `MSUN-${num}`;
  };

  const login = (
    email: string,
    password: string,
    portal: 'dormer' | 'personnel'
  ): LoginResult => {
    const cleanEmail = email.trim().toLowerCase();
    const stateUser = findUserByEmail(email);
    const seedFallback =
      !stateUser && cleanEmail
        ? INITIAL_USERS.find(
            (u) =>
              u.username.toLowerCase() === cleanEmail &&
              !state.users.some((su) => su.user_id === u.user_id)
          )
        : undefined;
    const user = stateUser || seedFallback;
    const isStaffRole =
      Boolean(user) &&
      (user!.role === 'administrator' ||
        user!.role === 'personnel' ||
        (user!.role as string) === 'management');
    if (
      !user ||
      user.password_hash !== password ||
      (portal === 'dormer' && user.role !== 'dormer') ||
      (portal === 'personnel' && !isStaffRole)
    ) {
      return {
        success: false,
        error: 'Invalid email or password.',
      };
    }

    const effectiveStatus = user.status || user.account_status;
    if (effectiveStatus === 'inactive') {
      return {
        success: false,
        error: 'This account is inactive. Please contact Dormitory Management.',
      };
    }

    if (effectiveStatus === 'pending_activation') {
      return {
        success: false,
        requiresActivation: true,
        error: 'Your account requires first-time activation. Please set your personal password.',
      };
    }

    const resolvedUserId =
      stateUser || !state.users.some((u) => u.user_id === user.user_id)
        ? user.user_id
        : Math.max(0, ...state.users.map((u) => u.user_id)) + 1;

    const signedInUser: User = {
      ...user,
      user_id: resolvedUserId,
      last_sign_in: formatSignInTimestamp(),
    };
    setState((prev) => ({
      ...prev,
      users: prev.users.some(
        (u) => u.username.toLowerCase() === signedInUser.username.toLowerCase()
      )
        ? prev.users.map((u) => (u.user_id === signedInUser.user_id ? signedInUser : u))
        : [...prev.users, signedInUser],
      currentUser: signedInUser,
    }));
    return { success: true, user: signedInUser };
  };

  const activateDormerAccount = (
    email: string,
    tempPassword: string,
    newPassword: string,
    portal?: 'dormer' | 'personnel'
  ): ActivateDormerResult => {
    const user = findUserByEmail(email);
    const isStaffRole =
      Boolean(user) &&
      (user!.role === 'administrator' ||
        user!.role === 'personnel' ||
        (user!.role as string) === 'management');

    if (
      !user ||
      (portal === 'dormer' && user.role !== 'dormer') ||
      (portal === 'personnel' && !isStaffRole)
    ) {
      return {
        success: false,
        error: 'No pending account found matching that email address.',
      };
    }

    const effectiveStatus = user.status || user.account_status;
    if (effectiveStatus === 'inactive') {
      return {
        success: false,
        error: 'This account is inactive. Please contact Dormitory Management.',
      };
    }
    if (effectiveStatus !== 'pending_activation') {
      return {
        success: false,
        error: 'This account is already active. Please log in with your password.',
      };
    }

    if (user.password_hash !== tempPassword) {
      return {
        success: false,
        error: 'Incorrect temporary password. Please check the temporary password issued by the Dormitory Office.',
      };
    }

    if (newPassword.length < 8) {
      return {
        success: false,
        error: 'New password must be at least 8 characters long.',
      };
    }

    const activatedUser: User = {
      ...user,
      password_hash: newPassword,
      account_status: 'active',
      status: 'active',
      last_sign_in: formatSignInTimestamp(),
    };

    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.user_id === user.user_id ? activatedUser : u)),
      currentUser: activatedUser,
    }));

    return { success: true, user: activatedUser };
  };

  const logout = () => setState((prev) => ({ ...prev, currentUser: null }));

  // --- FR-05: Public Application Submission (reuses student profile by student_number) ---
  const submitApplication = (formData: SubmitApplicationData): ActionResult<Applicant> => {
    const cleanNum = formData.student_number.trim();
    const existingDormer = state.dormers.find((d) => d.student_number === cleanNum);
    let targetDormerId: number;
    let nextDormers = state.dormers;

    if (existingDormer) {
      targetDormerId = existingDormer.dormer_id;
    } else {
      targetDormerId = Math.max(0, ...state.dormers.map((d) => d.dormer_id)) + 1;
      nextDormers = [
        ...state.dormers,
        {
          dormer_id: targetDormerId,
          user_id: null,
          student_number: cleanNum,
          first_name: formData.first_name.trim(),
          middle_name: formData.middle_name?.trim() || '',
          last_name: formData.last_name.trim(),
          email: formData.email.trim(),
          course: formData.course.trim(),
          year_level: formData.year_level,
          contact_number: formData.contact_number.trim(),
          address: formData.address.trim(),
          emergency_contact_name: formData.emergency_contact_name.trim(),
          emergency_contact_relationship: formData.emergency_contact_relationship.trim(),
          emergency_contact_number: formData.emergency_contact_number.trim(),
        },
      ];
    }

    const newApplicantId = Math.max(260, ...state.applicants.map((a) => a.applicant_id)) + 1;
    const nowIso = new Date().toISOString();
    const newApplicant: Applicant = {
      applicant_id: newApplicantId,
      dormer_id: targetDormerId,
      application_code: `APP-${String(newApplicantId).padStart(4, '0')}`,
      submitted_at: nowIso,
      application_date: nowIso.slice(0, 10),
      status: 'pending',
      application_status: 'pending',
      is_scholar: Boolean(formData.scholarship_status),
      scholarship_status: Boolean(formData.scholarship_status),
      home_address: formData.address.trim(),
      address: formData.address.trim(),
      distance_km:
        typeof formData.distance_km === 'number' &&
        !Number.isNaN(formData.distance_km) &&
        formData.distance_km >= 0
          ? Math.round(formData.distance_km)
          : 0,
      emergency_contact_name: formData.emergency_contact_name?.trim() || '',
      emergency_contact_relationship: formData.emergency_contact_relationship?.trim() || '',
      emergency_contact_number: formData.emergency_contact_number?.trim() || '',
      consent_confirmed: Boolean(formData.consent_confirmed),
      decision_notes: '',
      evaluation_notes: '',
      evaluated_by: null,
      reviewed_at: null,
      checklist: {
        enrollment_confirmed: true,
        valid_student_id: true,
        completed_application: true,
      },
      documents: [
        {
          id: `doc-${newApplicantId}-1`,
          title: 'Enrollment Confirmation',
          file_type: 'PDF',
          submitted_at: nowIso.slice(0, 16).replace('T', ' '),
          file_name: `enrollment_${cleanNum}.pdf`,
        },
      ],
    };

    setState((prev) => ({
      ...prev,
      dormers: nextDormers,
      applicants: [newApplicant, ...prev.applicants],
    }));

    return { ok: true, applicant: newApplicant };
  };

  const submitPublicApplication = (
    payload: SubmitPublicApplicationPayload
  ): SubmitPublicApplicationResult => {
    const cleanNum = payload.studentNumber.trim();
    const firstName = payload.firstName.trim();
    const middleName = payload.middleName?.trim() || '';
    const lastName = payload.familyName.trim();
    const cleanFullName = [firstName, middleName, lastName].filter(Boolean).join(' ');

    if (!cleanNum || !firstName || !lastName) {
      return { success: false, error: 'First name, Family name, and Student ID are required.' };
    }
    if (
      typeof payload.distance_km !== 'number' ||
      Number.isNaN(payload.distance_km) ||
      payload.distance_km < 0
    ) {
      return { success: false, error: 'Distance from MSU at Naawan (km) is required.' };
    }

    const matchingDormer = state.dormers.find(
      (d) => d.student_number.trim().toLowerCase() === cleanNum.toLowerCase()
    );
    if (matchingDormer) {
      const hasPending = state.applicants.some(
        (a) =>
          a.dormer_id === matchingDormer.dormer_id &&
          (a.status || a.application_status || 'pending').toLowerCase() === 'pending'
      );
      if (hasPending) {
        return {
          success: false,
          error: `A pending application already exists for Student ID ${cleanNum}. Please wait for the dormitory office review.`,
        };
      }
    }

    const composedAddress =
      [
        payload.houseLotNo?.trim(),
        payload.street?.trim(),
        payload.barangayTown?.trim(),
        payload.cityProvince.trim(),
      ]
        .filter(Boolean)
        .join(', ') || payload.cityProvince.trim();

    let targetDormerId: number;
    let nextDormers: Dormer[];
    if (matchingDormer) {
      targetDormerId = matchingDormer.dormer_id;
      nextDormers = state.dormers.map((d) =>
        d.dormer_id === targetDormerId
          ? {
              ...d,
              first_name: firstName,
              middle_name: middleName,
              last_name: lastName,
              email: payload.email.trim(),
              course: payload.course.trim(),
              year_level: payload.yearLevel,
              contact_number: payload.contactNumber.trim(),
              address: composedAddress,
              nickname: payload.nickname?.trim() || '',
              sex: payload.sex || 'Female',
              age: payload.age?.trim() || '',
              birthdate: payload.birthdate || '',
              social_media_account: payload.socialMediaAccount?.trim() || '',
              father_name: payload.fatherName?.trim() || '',
              mother_name: payload.motherName?.trim() || '',
              parents_address: payload.parentsAddress?.trim() || '',
              parents_contact_number: payload.parentsContactNumber?.trim() || '',
              emergency_contact_name: payload.emergencyContactName.trim(),
              emergency_contact_address: payload.emergencyContactAddress.trim(),
              emergency_contact_relationship: payload.emergencyContactRelationship.trim(),
              emergency_contact_number: payload.emergencyContactNumber.trim(),
              emergency_contact_2_name: payload.emergencyContact2Name?.trim() || '',
              emergency_contact_2_address: payload.emergencyContact2Address?.trim() || '',
              emergency_contact_2_relationship:
                payload.emergencyContact2Relationship?.trim() || '',
              emergency_contact_2_number: payload.emergencyContact2Number?.trim() || '',
            }
          : d
      );
    } else {
      targetDormerId = Math.max(0, ...state.dormers.map((d) => d.dormer_id)) + 1;
      const newDormer: Dormer = {
        dormer_id: targetDormerId,
        user_id: null,
        student_number: cleanNum,
        first_name: firstName,
        middle_name: middleName,
        last_name: lastName,
        email: payload.email.trim(),
        course: payload.course.trim(),
        year_level: payload.yearLevel,
        contact_number: payload.contactNumber.trim(),
        address: composedAddress,
        nickname: payload.nickname?.trim() || '',
        sex: payload.sex || 'Female',
        age: payload.age?.trim() || '',
        birthdate: payload.birthdate || '',
        social_media_account: payload.socialMediaAccount?.trim() || '',
        father_name: payload.fatherName?.trim() || '',
        mother_name: payload.motherName?.trim() || '',
        parents_address: payload.parentsAddress?.trim() || '',
        parents_contact_number: payload.parentsContactNumber?.trim() || '',
        emergency_contact_name: payload.emergencyContactName.trim(),
        emergency_contact_address: payload.emergencyContactAddress.trim(),
        emergency_contact_relationship: payload.emergencyContactRelationship.trim(),
        emergency_contact_number: payload.emergencyContactNumber.trim(),
        emergency_contact_2_name: payload.emergencyContact2Name?.trim() || '',
        emergency_contact_2_address: payload.emergencyContact2Address?.trim() || '',
        emergency_contact_2_relationship: payload.emergencyContact2Relationship?.trim() || '',
        emergency_contact_2_number: payload.emergencyContact2Number?.trim() || '',
        status: 'Pending Assignment',
      };
      nextDormers = [...state.dormers, newDormer];
    }

    const newApplicantId = Math.max(260, ...state.applicants.map((a) => a.applicant_id)) + 1;
    const applicationCode = `APP-${String(newApplicantId).padStart(4, '0')}`;
    const now = new Date();
    const nowIso = now.toISOString();
    const submittedDisplay = now.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }) +
      ' · ' +
      now.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      });

    const getDocExtension = (fileName: string, mimeType: string) => {
      const dotIdx = fileName.lastIndexOf('.');
      if (dotIdx !== -1 && dotIdx < fileName.length - 1) {
        return fileName.slice(dotIdx + 1).toUpperCase();
      }
      if (mimeType.includes('pdf')) return 'PDF';
      if (mimeType.includes('png')) return 'PNG';
      if (mimeType.includes('jpeg') || mimeType.includes('jpg')) return 'JPG';
      return 'FILE';
    };

    const documents: ApplicantDocument[] = [
      {
        id: `doc-${newApplicantId}-id-pic`,
        title: 'Recent 1×1 ID Picture',
        file_type: getDocExtension(payload.idPictureFile.name, payload.idPictureFile.type),
        submitted_at: submittedDisplay,
        file_name: payload.idPictureFile.name,
      },
      {
        id: `doc-${newApplicantId}-cor`,
        title: 'Certificate of Registration (COR)',
        file_type: getDocExtension(payload.corFile.name, payload.corFile.type),
        submitted_at: submittedDisplay,
        file_name: payload.corFile.name,
      },
    ];

    if (payload.isScholar && payload.scholarshipFile) {
      documents.push({
        id: `doc-${newApplicantId}-scholarship`,
        title: 'Proof of Scholarship',
        file_type: getDocExtension(payload.scholarshipFile.name, payload.scholarshipFile.type),
        submitted_at: submittedDisplay,
        file_name: payload.scholarshipFile.name,
      });
    }

    documents.push({
      id: `doc-${newApplicantId}-signature`,
      title: 'Parent / Guardian Signature',
      file_type: getDocExtension(
        payload.parentGuardianSignatureFile.name,
        payload.parentGuardianSignatureFile.type
      ),
      submitted_at: submittedDisplay,
      file_name: payload.parentGuardianSignatureFile.name,
    });

    const newApplicant: Applicant = {
      applicant_id: newApplicantId,
      dormer_id: targetDormerId,
      application_code: applicationCode,
      submitted_at: nowIso,
      application_date: nowIso.slice(0, 10),
      status: 'pending',
      application_status: 'pending',
      is_scholar: Boolean(payload.isScholar),
      scholarship_status: Boolean(payload.isScholar),
      first_name: firstName,
      middle_name: middleName,
      family_name: lastName,
      nickname: payload.nickname?.trim() || '',
      sex: payload.sex || 'Female',
      age: payload.age?.trim() || '',
      birthdate: payload.birthdate || '',
      social_media_account: payload.socialMediaAccount?.trim() || '',
      house_lot_no: payload.houseLotNo?.trim() || '',
      street: payload.street?.trim() || '',
      barangay_town: payload.barangayTown?.trim() || '',
      city_province: payload.cityProvince.trim(),
      home_address: composedAddress,
      address: composedAddress,
      distance_km: Math.round(payload.distance_km),
      father_name: payload.fatherName?.trim() || '',
      mother_name: payload.motherName?.trim() || '',
      parents_address: payload.parentsAddress?.trim() || '',
      parents_contact_number: payload.parentsContactNumber?.trim() || '',
      emergency_contact_name: payload.emergencyContactName.trim(),
      emergency_contact_address: payload.emergencyContactAddress.trim(),
      emergency_contact_relationship: payload.emergencyContactRelationship.trim(),
      emergency_contact_number: payload.emergencyContactNumber.trim(),
      emergency_contact_2_name: payload.emergencyContact2Name?.trim() || '',
      emergency_contact_2_address: payload.emergencyContact2Address?.trim() || '',
      emergency_contact_2_relationship: payload.emergencyContact2Relationship?.trim() || '',
      emergency_contact_2_number: payload.emergencyContact2Number?.trim() || '',
      parent_guardian_name: payload.parentGuardianName.trim(),
      parent_guardian_signature_file: payload.parentGuardianSignatureFile.name,
      consent_confirmed: Boolean(payload.consentConfirmed),
      decision_notes: '',
      evaluation_notes: '',
      evaluated_by: null,
      reviewed_at: null,
      checklist: {
        enrollment_confirmed: true,
        valid_student_id: true,
        completed_application: true,
      },
      documents,
    };

    setState((prev) => ({
      ...prev,
      dormers: nextDormers,
      applicants: [newApplicant, ...prev.applicants],
      notifications: [
        buildNotificationItem(prev.notifications, {
          audience: 'personnel',
          category: 'application',
          title: 'New Dormitory Application',
          message: `${cleanFullName} (${applicationCode}) submitted a new dormitory application.`,
          target_route: '/admin/applicants',
          created_at: nowIso.slice(0, 19),
        }),
        ...prev.notifications,
      ],
    }));

    return { success: true, applicationCode };
  };

  // --- FR-07: Applicant Evaluation (human decision only) ---
  const evaluateApplicant = (applicantId: number, status: string, evaluationNotes: string) => {
    reviewApplicant(
      applicantId,
      status as 'approved' | 'waitlisted' | 'rejected',
      evaluationNotes,
      true
    );
  };

  const reviewApplicant = (
    applicantId: number,
    decision: 'approved' | 'waitlisted' | 'rejected',
    notes?: string,
    notifyApplicant = true,
    checklist?: ApplicantChecklist
  ): ActionResult<Applicant> => {
    const reviewerId =
      state.personnel.find((p) => p.user_id === state.currentUser?.user_id)?.personnel_id || 1;
    const applicant = state.applicants.find((a) => a.applicant_id === applicantId);
    if (!applicant) return { ok: false, error: 'Applicant not found.' };

    const dormer = state.dormers.find((d) => d.dormer_id === applicant.dormer_id);
    const nowIso = new Date().toISOString();

    const updatedApplicant: Applicant = {
      ...applicant,
      status: decision,
      application_status: decision,
      decision_notes: notes ?? applicant.decision_notes ?? '',
      evaluation_notes: notes ?? applicant.evaluation_notes ?? '',
      reviewed_at: nowIso,
      evaluated_by: reviewerId,
      checklist: checklist || applicant.checklist,
    };

    let nextDormers = state.dormers;
    if (decision === 'approved') {
      if (dormer) {
        const hasActiveAssignment = state.roomAssignments.some(
          (r) => r.dormer_id === dormer.dormer_id && r.assignment_status === 'active'
        );
        nextDormers = state.dormers.map((d) =>
          d.dormer_id === dormer.dormer_id
            ? {
                ...d,
                ...(!hasActiveAssignment ? { status: 'Pending Assignment' } : {}),
                nickname: d.nickname || applicant.nickname || '',
                sex: d.sex || applicant.sex || 'Female',
                age: d.age || applicant.age || '',
                birthdate: d.birthdate || applicant.birthdate || '',
                social_media_account:
                  d.social_media_account || applicant.social_media_account || '',
                father_name: d.father_name || applicant.father_name || '',
                mother_name: d.mother_name || applicant.mother_name || '',
                parents_address: d.parents_address || applicant.parents_address || '',
                parents_contact_number:
                  d.parents_contact_number || applicant.parents_contact_number || '',
                emergency_contact_address:
                  d.emergency_contact_address || applicant.emergency_contact_address || '',
                emergency_contact_2_name:
                  d.emergency_contact_2_name || applicant.emergency_contact_2_name || '',
                emergency_contact_2_address:
                  d.emergency_contact_2_address || applicant.emergency_contact_2_address || '',
                emergency_contact_2_relationship:
                  d.emergency_contact_2_relationship ||
                  applicant.emergency_contact_2_relationship ||
                  '',
                emergency_contact_2_number:
                  d.emergency_contact_2_number || applicant.emergency_contact_2_number || '',
              }
            : d
        );
      }
    }

    let nextNotifications = state.notifications;
    if (notifyApplicant) {
      const notifCode = applicant.application_code || `APP-${String(applicant.applicant_id).padStart(4, '0')}`;
      const newNotification = buildNotificationItem(state.notifications, {
        audience: 'dormer',
        dormer_id: applicant.dormer_id,
        user_id: dormer?.user_id || 0,
        category: 'application',
        title: 'Application Status Updated',
        message: `Your dormitory application (${notifCode}) was ${decision.toUpperCase()}.${notes ? ` Decision note: ${notes}` : ''}`,
        target_route: '/dormer/pass-slips',
        created_at: nowIso.slice(0, 19),
      });
      nextNotifications = [newNotification, ...state.notifications];
    }

    setState((prev) => ({
      ...prev,
      dormers: nextDormers,
      notifications: nextNotifications,
      applicants: prev.applicants.map((a) => (a.applicant_id === applicantId ? updatedApplicant : a)),
    }));

    return { ok: true, applicant: updatedApplicant };
  };

  const updateApplicantDistance = (
    applicantId: number,
    distanceKm: number
  ): ActionResult<Applicant> => {
    const existing = state.applicants.find((a) => a.applicant_id === applicantId);
    if (!existing) {
      return { ok: false, error: 'Applicant not found.' };
    }
    if (
      typeof distanceKm !== 'number' ||
      Number.isNaN(distanceKm) ||
      distanceKm < 0 ||
      distanceKm > 2000
    ) {
      return { ok: false, error: 'Please enter a valid road distance between 0 and 2000 km.' };
    }

    const updatedApplicant: Applicant = {
      ...existing,
      distance_km: Math.round(distanceKm),
    };

    setState((prev) => ({
      ...prev,
      applicants: prev.applicants.map((a) =>
        a.applicant_id === applicantId ? updatedApplicant : a
      ),
    }));

    return { ok: true, applicant: updatedApplicant };
  };

  // --- Room & Bed Management Actions ---
  const addRoom = (payload: AddRoomPayload): ActionResult<Room> => {
    const cleanRoomNum = payload.room_number.trim();
    if (!cleanRoomNum) {
      return { ok: false, error: 'Room number is required.' };
    }
    const duplicate = state.rooms.some(
      (r) =>
        r.building_id === payload.building_id &&
        r.room_number.toLowerCase() === cleanRoomNum.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, error: 'Room number already exists in this dormitory.' };
    }
    const cap = Math.min(4, Math.max(1, payload.capacity || 4));
    const nextRoomId = Math.max(0, ...state.rooms.map((r) => r.room_id)) + 1;
    const today = new Date().toISOString().slice(0, 10);
    const status = payload.status || 'available';
    const newRoom: Room = {
      room_id: nextRoomId,
      building_id: payload.building_id,
      room_number: cleanRoomNum,
      floor: payload.floor.trim() || '1st floor',
      capacity: cap,
      status,
      room_status: status === 'maintenance' ? 'unavailable' : 'available',
      last_reviewed: today,
    };

    let nextBedId = Math.max(0, ...state.beds.map((b) => b.bed_id)) + 1;
    const newBeds: Bed[] = Array.from({ length: cap }, (_, i) => ({
      bed_id: nextBedId++,
      room_id: nextRoomId,
      bed_number: `Bed ${String(i + 1).padStart(2, '0')}`,
      bed_status: 'available',
    }));

    setState((prev) => ({
      ...prev,
      rooms: [...prev.rooms, newRoom],
      beds: [...prev.beds, ...newBeds],
    }));

    return { ok: true, room: newRoom };
  };

  const updateRoom = (roomId: number, payload: UpdateRoomPayload): ActionResult<Room> => {
    const room = state.rooms.find((r) => r.room_id === roomId);
    if (!room) return { ok: false, error: 'Room not found.' };

    const targetBldg = payload.building_id ?? room.building_id;
    const targetNum = payload.room_number ? payload.room_number.trim() : room.room_number;

    if (
      (targetBldg !== room.building_id || targetNum.toLowerCase() !== room.room_number.toLowerCase()) &&
      state.rooms.some(
        (r) =>
          r.room_id !== roomId &&
          r.building_id === targetBldg &&
          r.room_number.toLowerCase() === targetNum.toLowerCase()
      )
    ) {
      return { ok: false, error: 'Room number already exists in this dormitory.' };
    }

    const currentOccupiedBeds = state.beds.filter(
      (b) => b.room_id === roomId && b.bed_status === 'occupied'
    ).length;

    let targetCapacity = room.capacity;
    if (payload.capacity !== undefined) {
      if (payload.capacity < currentOccupiedBeds) {
        return {
          ok: false,
          error: `Cannot reduce bed capacity below currently occupied beds (${currentOccupiedBeds}).`,
        };
      }
      targetCapacity = Math.min(4, Math.max(1, payload.capacity));
    }

    const today = new Date().toISOString().slice(0, 10);
    let nextStatus = payload.status ?? room.status;
    if (nextStatus !== 'maintenance') {
      nextStatus = currentOccupiedBeds >= targetCapacity ? 'full' : 'available';
    }

    const updatedRoom: Room = {
      ...room,
      building_id: targetBldg,
      room_number: targetNum,
      floor: payload.floor ? payload.floor.trim() : room.floor,
      capacity: targetCapacity,
      status: nextStatus,
      room_status: nextStatus === 'maintenance' ? 'unavailable' : 'available',
      last_reviewed: today,
    };

    let updatedBeds = [...state.beds];
    const currentRoomBeds = updatedBeds.filter((b) => b.room_id === roomId);
    if (targetCapacity > currentRoomBeds.length) {
      let nextBedId = Math.max(0, ...state.beds.map((b) => b.bed_id)) + 1;
      const addCount = targetCapacity - currentRoomBeds.length;
      for (let i = 0; i < addCount; i++) {
        const bedIndex = currentRoomBeds.length + i + 1;
        updatedBeds.push({
          bed_id: nextBedId++,
          room_id: roomId,
          bed_number: `Bed ${String(bedIndex).padStart(2, '0')}`,
          bed_status: 'available',
        });
      }
    } else if (targetCapacity < currentRoomBeds.length) {
      let toRemove = currentRoomBeds.length - targetCapacity;
      const bedsToRemoveIds = new Set<number>();
      for (let i = currentRoomBeds.length - 1; i >= 0 && toRemove > 0; i--) {
        if (currentRoomBeds[i].bed_status !== 'occupied') {
          bedsToRemoveIds.add(currentRoomBeds[i].bed_id);
          toRemove--;
        }
      }
      updatedBeds = updatedBeds.filter((b) => !bedsToRemoveIds.has(b.bed_id));
    }

    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => (r.room_id === roomId ? updatedRoom : r)),
      beds: updatedBeds,
    }));

    return { ok: true, room: updatedRoom };
  };

  const assignResidentToBed = (
    bedId: number,
    dormerId: number,
    effectiveDate?: string,
    notes?: string
  ): ActionResult => {
    const bed = state.beds.find((b) => b.bed_id === bedId);
    if (!bed || bed.bed_status !== 'available') {
      return { ok: false, error: 'Selected bed is not available.' };
    }
    const room = state.rooms.find((r) => r.room_id === bed.room_id);
    if (!room) return { ok: false, error: 'Room not found.' };

    const dormer = state.dormers.find((d) => d.dormer_id === dormerId);
    if (!dormer) return { ok: false, error: 'Resident not found.' };

    const today = effectiveDate || new Date().toISOString().slice(0, 10);
    const nextAssignmentId = Math.max(0, ...state.roomAssignments.map((r) => r.assignment_id)) + 1;

    setState((prev) => {
      const previousActive = prev.roomAssignments.find(
        (r) => r.dormer_id === dormerId && r.assignment_status === 'active'
      );
      const updatedAssignments = prev.roomAssignments.map((r) =>
        r.dormer_id === dormerId && r.assignment_status === 'active'
          ? { ...r, assignment_status: 'transferred' as const, end_date: today }
          : r
      );

      const updatedBeds = prev.beds.map((b) => {
        if (previousActive && b.bed_id === previousActive.bed_id) {
          return { ...b, bed_status: 'available' as const };
        }
        if (b.bed_id === bedId) {
          return { ...b, bed_status: 'occupied' as const };
        }
        return b;
      });

      const occupiedInRoom = updatedBeds.filter(
        (b) => b.room_id === room.room_id && b.bed_status === 'occupied'
      ).length;

      const updatedRooms = prev.rooms.map((r) => {
        if (r.room_id === room.room_id) {
          const newStatus: 'available' | 'full' | 'maintenance' =
            r.status === 'maintenance'
              ? 'maintenance'
              : occupiedInRoom >= r.capacity
              ? 'full'
              : 'available';
          return { ...r, status: newStatus, last_reviewed: today };
        }
        return r;
      });

      const updatedDormers = prev.dormers.map((d) =>
        d.dormer_id === dormerId ? { ...d, status: 'Active Resident' } : d
      );

      const noteMessage = notes ? ` Note: ${notes}` : '';
      const newNotif = buildNotificationItem(prev.notifications, {
        audience: 'dormer',
        dormer_id: dormerId,
        user_id: dormer.user_id || 0,
        category: 'system',
        title: 'Room Assignment Updated',
        message: `Assigned to ${room.room_number} (${bed.bed_number}).${noteMessage}`,
        target_route: '/dormer/profile',
      });

      return {
        ...prev,
        beds: updatedBeds,
        rooms: updatedRooms,
        dormers: updatedDormers,
        notifications: [newNotif, ...prev.notifications],
        roomAssignments: [
          ...updatedAssignments,
          {
            assignment_id: nextAssignmentId,
            dormer_id: dormerId,
            bed_id: bedId,
            start_date: today,
            end_date: null,
            assignment_status: 'active' as const,
          },
        ],
      };
    });

    return { ok: true };
  };

  const unassignBed = (bedId: number): ActionResult => {
    const bed = state.beds.find((b) => b.bed_id === bedId);
    if (!bed || bed.bed_status !== 'occupied') {
      return { ok: false, error: 'Bed is not currently occupied.' };
    }
    const room = state.rooms.find((r) => r.room_id === bed.room_id);
    const assignment = state.roomAssignments.find(
      (r) => r.bed_id === bedId && r.assignment_status === 'active'
    );

    const today = new Date().toISOString().slice(0, 10);

    setState((prev) => {
      const updatedBeds = prev.beds.map((b) =>
        b.bed_id === bedId ? { ...b, bed_status: 'available' as const } : b
      );

      const updatedAssignments = prev.roomAssignments.map((r) =>
        r.bed_id === bedId && r.assignment_status === 'active'
          ? { ...r, assignment_status: 'ended' as const, end_date: today }
          : r
      );

      const updatedDormers = assignment
        ? prev.dormers.map((d) =>
            d.dormer_id === assignment.dormer_id
              ? { ...d, status: 'Pending Assignment' }
              : d
          )
        : prev.dormers;

      const occupiedInRoom = updatedBeds.filter(
        (b) => b.room_id === bed.room_id && b.bed_status === 'occupied'
      ).length;

      const updatedRooms = prev.rooms.map((r) => {
        if (room && r.room_id === room.room_id) {
          const newStatus: 'available' | 'full' | 'maintenance' =
            r.status === 'maintenance'
              ? 'maintenance'
              : occupiedInRoom >= r.capacity
              ? 'full'
              : 'available';
          return { ...r, status: newStatus, last_reviewed: today };
        }
        return r;
      });

      return {
        ...prev,
        beds: updatedBeds,
        rooms: updatedRooms,
        dormers: updatedDormers,
        roomAssignments: updatedAssignments,
      };
    });

    return { ok: true };
  };

  // Backwards compatible wrapper for assignStudentToBed
  const assignStudentToBed = (dormerId: number, bedId: number): ActionResult => {
    return assignResidentToBed(bedId, dormerId);
  };

  // --- FR-11: Record / Import Attendance (upsert: updates if exists for dormer + date, otherwise inserts; does NOT alter bed occupancy) ---
  const recordAttendance = (payload: RecordAttendancePayload): ActionResult => {
    const targetDate = payload.date || payload.attendance_date || new Date().toISOString().slice(0, 10);
    const targetStatus = payload.status || payload.attendance_status || 'present';
    const targetTime = payload.time_recorded || new Date().toTimeString().slice(0, 8);

    let method: 'fingerprint' | 'numeric_id_pin' | 'manual' = 'manual';
    if (payload.recording_method) {
      method = payload.recording_method;
    } else if (payload.method === 'pin') {
      method = 'numeric_id_pin';
    } else if (payload.method === 'manual') {
      method = 'manual';
    } else if (payload.method === 'biometric') {
      method = 'fingerprint';
    } else if (targetStatus === 'present') {
      method = 'fingerprint';
    }

    setState((prev) => {
      const existingIdx = prev.attendanceRecords.findIndex(
        (r) => r.dormer_id === payload.dormer_id && r.attendance_date === targetDate
      );

      if (existingIdx >= 0) {
        const updated = [...prev.attendanceRecords];
        updated[existingIdx] = {
          ...updated[existingIdx],
          attendance_status: targetStatus,
          time_recorded: targetTime,
          recording_method: method,
        };
        return { ...prev, attendanceRecords: updated };
      } else {
        const nextId = Math.max(0, ...prev.attendanceRecords.map((a) => a.attendance_id)) + 1;
        const newRecord: AttendanceRecord = {
          attendance_id: nextId,
          dormer_id: payload.dormer_id,
          attendance_date: targetDate,
          time_recorded: targetTime,
          recording_method: method,
          attendance_status: targetStatus,
        };
        return {
          ...prev,
          attendanceRecords: [newRecord, ...prev.attendanceRecords],
        };
      }
    });
    return { ok: true };
  };

  // --- FR-13: Submit Pass Slip Request (validates return >= departure) ---
  const submitPassSlip = (dormerId: number, payload: SubmitPassSlipPayload): ActionResult => {
    if (new Date(payload.expected_return_datetime) < new Date(payload.departure_datetime)) {
      return { ok: false, error: 'Expected return date/time cannot be earlier than departure.' };
    }
    const nextId = Math.max(145, ...state.passSlips.map((p) => p.pass_slip_id)) + 1;
    const slipCode = `PS-2026-${String(nextId).padStart(4, '0')}`;
    const dormer = state.dormers.find((d) => d.dormer_id === dormerId);
    const newSlip: PassSlip = {
      pass_slip_id: nextId,
      slip_code: slipCode,
      dormer_id: dormerId,
      reviewed_by: null,
      departure_datetime: payload.departure_datetime,
      expected_return_datetime: payload.expected_return_datetime,
      actual_return_datetime: null,
      destination: payload.destination.trim(),
      purpose: payload.purpose.trim(),
      contact_during_leave: payload.contact_during_leave?.trim() || dormer?.contact_number || '',
      status: 'pending',
      request_status: 'pending',
      review_notes: '',
      remarks: '',
    };
    setState((prev) => ({
      ...prev,
      passSlips: [newSlip, ...prev.passSlips],
      notifications: [
        buildNotificationItem(prev.notifications, {
          audience: 'personnel',
          category: 'pass_slip',
          title: 'New Pass Slip Request',
          message: `${getDormerDisplayName(dormer)} requested leave permission (${slipCode}) to ${newSlip.destination}.`,
          target_route: '/admin/pass-slips',
        }),
        ...prev.notifications,
      ],
    }));
    return { ok: true };
  };

  // --- Dormer Portal: Submit Pass Slip Request ---
  const submitDormerPassSlip = (
    payload: SubmitDormerPassSlipPayload
  ): ActionResult<PassSlip> => {
    const destination = payload.destination.trim();
    const purpose = payload.purpose.trim();

    if (!payload.dormer_id) {
      return { ok: false, error: 'Resident profile not found.' };
    }
    if (!payload.departure_datetime || !payload.expected_return_datetime) {
      return { ok: false, error: 'Departure and expected return date/time are required.' };
    }
    if (new Date(payload.expected_return_datetime) < new Date(payload.departure_datetime)) {
      return { ok: false, error: 'Expected return date/time cannot be earlier than departure.' };
    }
    if (!destination) {
      return { ok: false, error: 'Destination is required.' };
    }
    if (!purpose) {
      return { ok: false, error: 'Purpose of leave is required.' };
    }

    const dormer = state.dormers.find((d) => d.dormer_id === payload.dormer_id);
    if (!dormer) {
      return { ok: false, error: 'Resident record not found.' };
    }

    const nextId = Math.max(145, ...state.passSlips.map((p) => p.pass_slip_id)) + 1;
    const slipCode = `PS-2026-${String(nextId).padStart(4, '0')}`;
    const newSlip: PassSlip = {
      pass_slip_id: nextId,
      slip_code: slipCode,
      dormer_id: payload.dormer_id,
      reviewed_by: null,
      departure_datetime: payload.departure_datetime,
      expected_return_datetime: payload.expected_return_datetime,
      actual_return_datetime: null,
      destination,
      purpose,
      contact_during_leave: dormer.contact_number || '',
      status: 'pending',
      request_status: 'pending',
      review_notes: '',
      remarks: '',
    };

    setState((prev) => ({
      ...prev,
      passSlips: [newSlip, ...prev.passSlips],
      notifications: [
        buildNotificationItem(prev.notifications, {
          audience: 'personnel',
          category: 'pass_slip',
          title: 'New Pass Slip Request',
          message: `${getDormerDisplayName(dormer)} requested leave permission (${slipCode}) to ${destination}.`,
          target_route: '/admin/pass-slips',
        }),
        ...prev.notifications,
      ],
    }));

    return { ok: true, data: newSlip };
  };

  // --- Admin/Dormer Create Pass Slip ---
  const createPassSlip = (payload: CreatePassSlipPayload): ActionResult<PassSlip> => {
    const destination = payload.destination.trim();
    const purpose = payload.purpose.trim();
    if (!payload.dormer_id) {
      return { ok: false, error: 'Please select a resident.' };
    }
    if (!destination) {
      return { ok: false, error: 'Destination is required.' };
    }
    if (!purpose) {
      return { ok: false, error: 'Purpose is required.' };
    }
    if (!payload.departure_datetime || !payload.expected_return_datetime) {
      return { ok: false, error: 'Departure and expected return date/time are required.' };
    }
    if (new Date(payload.expected_return_datetime) < new Date(payload.departure_datetime)) {
      return { ok: false, error: 'Expected return date/time cannot be earlier than departure.' };
    }

    const dormer = state.dormers.find((d) => d.dormer_id === payload.dormer_id);
    if (!dormer) {
      return { ok: false, error: 'Selected resident not found.' };
    }

    const defaultStatus: PassSlipStatus =
      payload.status ?? (state.currentUser?.role === 'dormer' ? 'pending' : 'approved');
    const reviewerId =
      defaultStatus === 'approved'
        ? state.personnel.find((p) => p.user_id === state.currentUser?.user_id)?.personnel_id || 1
        : null;

    const nextId = Math.max(145, ...state.passSlips.map((p) => p.pass_slip_id)) + 1;
    const slipCode = `PS-2026-${String(nextId).padStart(4, '0')}`;
    const defaultNotes =
      payload.review_notes?.trim() ||
      (defaultStatus === 'approved' ? 'Issued by Dormitory Personnel.' : '');

    const newSlip: PassSlip = {
      pass_slip_id: nextId,
      slip_code: slipCode,
      dormer_id: payload.dormer_id,
      reviewed_by: reviewerId,
      departure_datetime: payload.departure_datetime,
      expected_return_datetime: payload.expected_return_datetime,
      actual_return_datetime: null,
      destination,
      purpose,
      contact_during_leave: payload.contact_during_leave?.trim() || dormer.contact_number || '',
      status: defaultStatus,
      request_status: defaultStatus,
      review_notes: defaultNotes,
      remarks: defaultNotes,
    };

    setState((prev) => ({
      ...prev,
      passSlips: [newSlip, ...prev.passSlips],
      notifications:
        defaultStatus === 'pending'
          ? [
              buildNotificationItem(prev.notifications, {
                audience: 'personnel',
                category: 'pass_slip',
                title: 'New Pass Slip Request',
                message: `${getDormerDisplayName(dormer)} requested leave permission (${slipCode}) to ${destination}.`,
                target_route: '/admin/pass-slips',
              }),
              ...prev.notifications,
            ]
          : prev.notifications,
    }));

    return { ok: true, data: newSlip };
  };

  // --- FR-14 & FR-21: Review Pass Slip & Notify Dormer ---
  const reviewPassSlip = (
    passSlipId: number,
    decision: 'approved' | 'rejected' | string,
    notes = '',
    actualReturn: string | null = null
  ): ActionResult<PassSlip> => {
    const slip = state.passSlips.find((p) => p.pass_slip_id === passSlipId);
    if (!slip) {
      return { ok: false, error: 'Pass slip not found.' };
    }
    const nextStatus = decision as PassSlipStatus;
    const cleanNotes = notes.trim();
    if (nextStatus === 'rejected' && !cleanNotes) {
      return { ok: false, error: 'Please provide a reason for rejecting this pass slip.' };
    }

    const reviewerId =
      state.personnel.find((p) => p.user_id === state.currentUser?.user_id)?.personnel_id || 1;
    const dormer = state.dormers.find((d) => d.dormer_id === slip.dormer_id);
    const slipLabel = slip.slip_code || `PS-2026-${String(passSlipId).padStart(4, '0')}`;

    const updatedSlip: PassSlip = {
      ...slip,
      status: nextStatus,
      request_status: nextStatus,
      reviewed_by: reviewerId,
      review_notes: cleanNotes || slip.review_notes || '',
      remarks: cleanNotes || slip.remarks,
      actual_return_datetime: actualReturn ?? slip.actual_return_datetime ?? null,
    };

    setState((prev) => {
      const notifTitle =
        nextStatus === 'approved'
          ? 'Pass Slip Approved'
          : nextStatus === 'rejected'
          ? 'Pass Slip Rejected'
          : 'Pass Slip Updated';
      const newNotif = buildNotificationItem(prev.notifications, {
        audience: 'dormer',
        dormer_id: slip.dormer_id,
        user_id: dormer?.user_id ?? 0,
        category: 'pass_slip',
        title: notifTitle,
        message: `Pass Slip ${slipLabel} was ${nextStatus.toUpperCase()}${
          cleanNotes ? `: ${cleanNotes}` : '.'
        }`,
        target_route: '/dormer/pass-slips?view=list',
      });

      return {
        ...prev,
        notifications: [newNotif, ...prev.notifications],
        passSlips: prev.passSlips.map((p) => (p.pass_slip_id === passSlipId ? updatedSlip : p)),
      };
    });

    return { ok: true, data: updatedSlip };
  };

  // --- Transition Approved Pass Slip to Out ---
  const markPassSlipOut = (passSlipId: number): ActionResult<PassSlip> => {
    const slip = state.passSlips.find((p) => p.pass_slip_id === passSlipId);
    if (!slip) {
      return { ok: false, error: 'Pass slip not found.' };
    }
    const reviewerId =
      state.personnel.find((p) => p.user_id === state.currentUser?.user_id)?.personnel_id ||
      slip.reviewed_by ||
      1;
    const updatedSlip: PassSlip = {
      ...slip,
      status: 'out',
      request_status: 'out',
      reviewed_by: reviewerId,
    };
    setState((prev) => ({
      ...prev,
      passSlips: prev.passSlips.map((p) => (p.pass_slip_id === passSlipId ? updatedSlip : p)),
    }));
    return { ok: true, data: updatedSlip };
  };

  // --- Record Resident Return on Out or Overdue Slip ---
  const recordPassSlipReturn = (
    passSlipId: number,
    returnDatetime: string,
    remarks = ''
  ): ActionResult<PassSlip> => {
    const slip = state.passSlips.find((p) => p.pass_slip_id === passSlipId);
    if (!slip) {
      return { ok: false, error: 'Pass slip not found.' };
    }
    if (!returnDatetime) {
      return { ok: false, error: 'Return date and time is required.' };
    }
    const cleanRemarks = remarks.trim();
    const reviewerId =
      state.personnel.find((p) => p.user_id === state.currentUser?.user_id)?.personnel_id ||
      slip.reviewed_by ||
      1;
    const dormer = state.dormers.find((d) => d.dormer_id === slip.dormer_id);
    const slipLabel = slip.slip_code || `PS-2026-${String(passSlipId).padStart(4, '0')}`;

    const updatedSlip: PassSlip = {
      ...slip,
      status: 'returned',
      request_status: 'returned',
      reviewed_by: reviewerId,
      actual_return_datetime: returnDatetime,
      review_notes: cleanRemarks || slip.review_notes || 'Resident checked in at the front desk.',
      remarks: cleanRemarks || slip.remarks || 'Resident checked in at the front desk.',
    };

    setState((prev) => {
      const newNotif = buildNotificationItem(prev.notifications, {
        audience: 'dormer',
        dormer_id: slip.dormer_id,
        user_id: dormer?.user_id ?? 0,
        category: 'pass_slip',
        title: 'Pass Slip Return Recorded',
        message: `Pass Slip ${slipLabel} marked as RETURNED.`,
        target_route: '/dormer/pass-slips?view=list',
      });

      return {
        ...prev,
        notifications: [newNotif, ...prev.notifications],
        passSlips: prev.passSlips.map((p) => (p.pass_slip_id === passSlipId ? updatedSlip : p)),
      };
    });

    return { ok: true, data: updatedSlip };
  };

  // --- Record Follow-Up on Overdue Pass Slip ---
  const recordPassSlipFollowUp = (
    passSlipId: number,
    method: string,
    note: string
  ): ActionResult<PassSlip> => {
    const slip = state.passSlips.find((p) => p.pass_slip_id === passSlipId);
    if (!slip) {
      return { ok: false, error: 'Pass slip not found.' };
    }
    const cleanMethod = method.trim();
    const cleanNote = note.trim();
    if (!cleanMethod) {
      return { ok: false, error: 'Please select a follow-up method.' };
    }
    if (!cleanNote) {
      return { ok: false, error: 'Case note is required.' };
    }

    const updatedSlip: PassSlip = {
      ...slip,
      followup_method: cleanMethod,
      followup_notes: cleanNote,
      followup_date: new Date().toISOString().slice(0, 16),
    };

    setState((prev) => ({
      ...prev,
      passSlips: prev.passSlips.map((p) => (p.pass_slip_id === passSlipId ? updatedSlip : p)),
    }));

    return { ok: true, data: updatedSlip };
  };

  // --- Resident Monitoring: Record Resident Movement & Sync Active Pass Slip ---
  const recordResidentMovement = (
    payload: RecordResidentMovementPayload
  ): ActionResult<MonitoringRecord> => {
    if (!payload.dormer_id) {
      return { ok: false, error: 'Please select a resident.' };
    }
    if (!payload.movement_time) {
      return { ok: false, error: 'Movement date and time are required.' };
    }
    const dormer = state.dormers.find((d) => d.dormer_id === payload.dormer_id);
    if (!dormer) {
      return { ok: false, error: 'Selected resident not found.' };
    }

    const recorderId =
      state.personnel.find((p) => p.user_id === state.currentUser?.user_id)?.personnel_id || 1;

    const movementLabelMap: Record<RecordResidentMovementPayload['movement_type'], string> = {
      returned: 'Returned to dormitory',
      departed: 'Departed on pass',
      checkin: 'Front desk check-in',
      followup: 'Follow-up note',
    };

    const monitoringType = movementLabelMap[payload.movement_type];
    const cleanRemarks = payload.remarks.trim();

    // Find matching pass slip to sync if applicable
    const targetSlip =
      (payload.pass_slip_id
        ? state.passSlips.find((p) => p.pass_slip_id === payload.pass_slip_id)
        : undefined) ||
      (payload.movement_type === 'returned'
        ? state.passSlips.find(
            (p) =>
              p.dormer_id === payload.dormer_id &&
              ((p.status || p.request_status) === 'overdue' ||
                (p.status || p.request_status) === 'out')
          )
        : payload.movement_type === 'departed'
        ? state.passSlips.find(
            (p) =>
              p.dormer_id === payload.dormer_id &&
              (p.status || p.request_status) === 'approved'
          )
        : undefined);

    const nextId = Math.max(0, ...state.monitoringRecords.map((m) => m.monitoring_id)) + 1;
    const newRecord: MonitoringRecord = {
      monitoring_id: nextId,
      dormer_id: payload.dormer_id,
      recorded_by: recorderId,
      record_date: payload.movement_time.slice(0, 10),
      monitoring_type: monitoringType,
      description: cleanRemarks || `${monitoringType} logged at ${payload.movement_time.replace('T', ' ')}.`,
      movement_type: payload.movement_type,
      movement_time: payload.movement_time,
      pass_slip_id: targetSlip?.pass_slip_id,
    };

    setState((prev) => {
      let updatedPassSlips = prev.passSlips;
      let updatedNotifications = prev.notifications;

      if (targetSlip && payload.movement_type === 'returned') {
        const currentStatus = targetSlip.status || targetSlip.request_status;
        if (currentStatus === 'out' || currentStatus === 'overdue') {
          const slipLabel =
            targetSlip.slip_code || `PS-2026-${String(targetSlip.pass_slip_id).padStart(4, '0')}`;
          updatedPassSlips = prev.passSlips.map((p) =>
            p.pass_slip_id === targetSlip.pass_slip_id
              ? {
                  ...p,
                  status: 'returned',
                  request_status: 'returned',
                  actual_return_datetime: payload.movement_time,
                  review_notes: cleanRemarks || p.review_notes || 'Resident returned to dormitory.',
                  remarks: cleanRemarks || p.remarks || 'Resident returned to dormitory.',
                }
              : p
          );
          updatedNotifications = [
            buildNotificationItem(prev.notifications, {
              audience: 'dormer',
              dormer_id: dormer.dormer_id,
              user_id: dormer.user_id ?? 0,
              category: 'pass_slip',
              title: 'Pass Slip Return Recorded',
              message: `Pass Slip ${slipLabel} marked as RETURNED.`,
              target_route: '/dormer/pass-slips?view=list',
            }),
            ...prev.notifications,
          ];
        }
      } else if (targetSlip && payload.movement_type === 'departed') {
        const currentStatus = targetSlip.status || targetSlip.request_status;
        if (currentStatus === 'approved') {
          updatedPassSlips = prev.passSlips.map((p) =>
            p.pass_slip_id === targetSlip.pass_slip_id
              ? {
                  ...p,
                  status: 'out',
                  request_status: 'out',
                }
              : p
          );
        }
      }

      return {
        ...prev,
        monitoringRecords: [newRecord, ...prev.monitoringRecords],
        passSlips: updatedPassSlips,
        notifications: updatedNotifications,
      };
    });

    return { ok: true, data: newRecord };
  };

  // --- Resident Monitoring: Save Priority Follow-Up ---
  const saveResidentFollowUp = (
    payload: SaveResidentFollowUpPayload
  ): ActionResult<MonitoringRecord> => {
    if (!payload.dormer_id) {
      return { ok: false, error: 'Please select an overdue resident.' };
    }
    const nextAction = payload.next_action.trim();
    const note = payload.note.trim();
    if (!nextAction) {
      return { ok: false, error: 'Please select a next action.' };
    }
    if (!note) {
      return { ok: false, error: 'Follow-up note is required.' };
    }

    const recorderId =
      state.personnel.find((p) => p.user_id === state.currentUser?.user_id)?.personnel_id || 1;
    const nowIso = new Date().toISOString();
    const nextId = Math.max(0, ...state.monitoringRecords.map((m) => m.monitoring_id)) + 1;
    const overdueSlip = state.passSlips.find(
      (p) => p.dormer_id === payload.dormer_id && (p.status || p.request_status) === 'overdue'
    );

    const newRecord: MonitoringRecord = {
      monitoring_id: nextId,
      dormer_id: payload.dormer_id,
      recorded_by: recorderId,
      record_date: nowIso.slice(0, 10),
      monitoring_type: 'Follow-up note',
      description: `${nextAction} — ${note}`,
      movement_type: 'followup',
      movement_time: nowIso.slice(0, 16),
      pass_slip_id: overdueSlip?.pass_slip_id,
      next_action: nextAction,
    };

    setState((prev) => ({
      ...prev,
      monitoringRecords: [newRecord, ...prev.monitoringRecords],
      passSlips: overdueSlip
        ? prev.passSlips.map((p) =>
            p.pass_slip_id === overdueSlip.pass_slip_id
              ? {
                  ...p,
                  followup_method: nextAction,
                  followup_notes: note,
                  followup_date: nowIso.slice(0, 16),
                }
              : p
          )
        : prev.passSlips,
    }));

    return { ok: true, data: newRecord };
  };

  // --- FR-15: Submit Renewal Request (prevents duplicate per period) ---
  const submitRenewal = (dormerId: number, renewalPeriod: string, profileUpdates: Partial<Dormer>): ActionResult => {
    const duplicate = state.renewalRequests.some(
      (r) => r.dormer_id === dormerId && (r.academic_term === renewalPeriod || r.renewal_period === renewalPeriod)
    );
    if (duplicate) {
      return { ok: false, error: `A renewal request for ${renewalPeriod} already exists.` };
    }
    const nextId = Math.max(0, ...state.renewalRequests.map((r) => r.renewal_id)) + 1;
    const nowIso = new Date().toISOString();
    const newReq: RenewalRequest = {
      renewal_id: nextId,
      dormer_id: dormerId,
      academic_term: renewalPeriod,
      submitted_at: nowIso.slice(0, 19),
      status: 'pending',
      enrollment_certificate_status: 'verified',
      enrollment_certificate_file: 'Enrollment certificate.pdf',
      dormitory_clearance_status: 'verified',
      review_note: '',
      reviewed_by: null,
      reviewed_at: null,
      submission_date: nowIso.slice(0, 10),
      renewal_period: renewalPeriod,
      consent_confirmed: true,
      assessment_notes: '',
      review_date: null,
      renewal_status: 'pending',
    };
    const dormer = state.dormers.find((d) => d.dormer_id === dormerId);
    setState((prev) => ({
      ...prev,
      dormers: prev.dormers.map((d) => (d.dormer_id === dormerId ? { ...d, ...profileUpdates } : d)),
      renewalRequests: [newReq, ...prev.renewalRequests],
      notifications: [
        buildNotificationItem(prev.notifications, {
          audience: 'personnel',
          category: 'renewal',
          title: 'New Renewal Request',
          message: `${getDormerDisplayName(dormer)} submitted a renewal request for ${renewalPeriod}.`,
          target_route: '/admin/renewals',
          created_at: nowIso.slice(0, 19),
        }),
        ...prev.notifications,
      ],
    }));
    return { ok: true };
  };

  // --- Dormer Portal: Submit / Resubmit Renewal Request ---
  const submitDormerRenewal = (
    payload: SubmitDormerRenewalPayload
  ): ActionResult<RenewalRequest> => {
    if (!payload.dormer_id) {
      return { ok: false, error: 'Resident profile not found.' };
    }
    const cleanFile = payload.enrollment_certificate_file.trim();
    if (!cleanFile) {
      return { ok: false, error: 'Please upload your current enrollment certificate.' };
    }
    if (!payload.confirmed) {
      return {
        ok: false,
        error: 'Please confirm your details to request continued residency.',
      };
    }

    const dormer = state.dormers.find((d) => d.dormer_id === payload.dormer_id);
    const dormerName = getDormerDisplayName(dormer);
    const nowIso = new Date().toISOString();
    const existing = state.renewalRequests.find(
      (r) =>
        r.dormer_id === payload.dormer_id &&
        (r.academic_term || r.renewal_period) === payload.academic_term
    );

    if (existing) {
      const currentStatus = existing.status || existing.renewal_status;
      if (currentStatus === 'approved') {
        return {
          ok: false,
          error: 'Your renewal for this term has been Approved.',
        };
      }

      // Update pending or resubmit incomplete/rejected request back to pending review
      const isUpdatingPending = currentStatus === 'pending';
      const updatedReq: RenewalRequest = {
        ...existing,
        academic_term: payload.academic_term,
        renewal_period: payload.academic_term,
        submitted_at: nowIso.slice(0, 19),
        submission_date: nowIso.slice(0, 10),
        status: 'pending',
        renewal_status: 'pending',
        enrollment_certificate_status: 'verified',
        enrollment_certificate_file: cleanFile,
        consent_confirmed: true,
        review_note: '',
        assessment_notes: '',
        reviewed_by: null,
        reviewed_at: null,
        review_date: null,
      };

      setState((prev) => ({
        ...prev,
        renewalRequests: prev.renewalRequests.map((r) =>
          r.renewal_id === existing.renewal_id ? updatedReq : r
        ),
        notifications: [
          buildNotificationItem(prev.notifications, {
            audience: 'personnel',
            category: 'renewal',
            title: isUpdatingPending ? 'Renewal Request Updated' : 'New Renewal Request',
            message: `${dormerName} ${
              isUpdatingPending ? 'updated' : 'resubmitted'
            } a renewal request for ${payload.academic_term}.`,
            target_route: '/admin/renewals',
            created_at: nowIso.slice(0, 19),
          }),
          ...prev.notifications,
        ],
      }));

      return { ok: true, data: updatedReq };
    }

    const nextId = Math.max(0, ...state.renewalRequests.map((r) => r.renewal_id)) + 1;
    const newReq: RenewalRequest = {
      renewal_id: nextId,
      dormer_id: payload.dormer_id,
      academic_term: payload.academic_term,
      submitted_at: nowIso.slice(0, 19),
      status: 'pending',
      enrollment_certificate_status: 'verified',
      enrollment_certificate_file: cleanFile,
      dormitory_clearance_status: 'verified',
      review_note: '',
      reviewed_by: null,
      reviewed_at: null,
      submission_date: nowIso.slice(0, 10),
      renewal_period: payload.academic_term,
      consent_confirmed: true,
      assessment_notes: '',
      review_date: null,
      renewal_status: 'pending',
    };

    setState((prev) => ({
      ...prev,
      renewalRequests: [newReq, ...prev.renewalRequests],
      notifications: [
        buildNotificationItem(prev.notifications, {
          audience: 'personnel',
          category: 'renewal',
          title: 'New Renewal Request',
          message: `${dormerName} submitted a renewal request for ${payload.academic_term}.`,
          target_route: '/admin/renewals',
          created_at: nowIso.slice(0, 19),
        }),
        ...prev.notifications,
      ],
    }));

    return { ok: true, data: newReq };
  };

  // --- FR-16 & FR-21: Review Renewal Request + Notify Dormer ---
  const reviewRenewal = (renewalId: number, status: string, assessmentNotes: string) => {
    const reviewerId =
      state.personnel.find((p) => p.user_id === state.currentUser?.user_id)?.personnel_id || 1;
    const req = state.renewalRequests.find((r) => r.renewal_id === renewalId);
    const dormer = state.dormers.find((d) => d.dormer_id === req?.dormer_id);
    const nowIso = new Date().toISOString().slice(0, 19);

    setState((prev) => {
      const notifications = req
        ? [
            buildNotificationItem(prev.notifications, {
              audience: 'dormer',
              dormer_id: req.dormer_id,
              user_id: dormer?.user_id ?? 0,
              category: 'renewal',
              title:
                status === 'approved'
                  ? 'Renewal Approved'
                  : status === 'incomplete'
                  ? 'Renewal Action Needed'
                  : 'Renewal Update',
              message: `Your renewal for ${req.academic_term || req.renewal_period} was ${status.toUpperCase()}.`,
              target_route: '/dormer/renewal',
              created_at: nowIso,
            }),
            ...prev.notifications,
          ]
        : prev.notifications;

      return {
        ...prev,
        notifications,
        renewalRequests: prev.renewalRequests.map((r) =>
          r.renewal_id === renewalId
            ? {
                ...r,
                status: status as RenewalStatus,
                renewal_status: status as RenewalStatus,
                review_note: assessmentNotes,
                assessment_notes: assessmentNotes,
                reviewed_by: reviewerId,
                reviewed_at: nowIso,
                review_date: nowIso,
              }
            : r
        ),
      };
    });
  };

  // --- Renewal Management: Structured Review & Completion Request ---
  const reviewRenewalRequest = (
    renewalId: number,
    decision: 'approved' | 'incomplete' | 'rejected',
    note: string,
    requirementDetails?: RenewalRequirementDetails
  ): ActionResult<RenewalRequest> => {
    const req = state.renewalRequests.find((r) => r.renewal_id === renewalId);
    if (!req) {
      return { ok: false, error: 'Renewal request not found.' };
    }
    const cleanNote = note.trim();
    if ((decision === 'incomplete' || decision === 'rejected') && !cleanNote) {
      return { ok: false, error: 'Please include a clear note explaining what is required.' };
    }

    const reviewerId =
      state.personnel.find((p) => p.user_id === state.currentUser?.user_id)?.personnel_id || 1;
    const dormer = state.dormers.find((d) => d.dormer_id === req.dormer_id);
    const nowIso = new Date().toISOString().slice(0, 19);

    const detailParts: string[] = [];
    if (cleanNote) detailParts.push(cleanNote);
    if (requirementDetails?.enrollmentNote?.trim()) {
      detailParts.push(`Enrollment certificate: ${requirementDetails.enrollmentNote.trim()}`);
    }
    if (requirementDetails?.clearanceNote?.trim()) {
      detailParts.push(`Dormitory clearance: ${requirementDetails.clearanceNote.trim()}`);
    }
    const finalNote = detailParts.join(' · ') || req.review_note || '';

    const updatedRequest: RenewalRequest = {
      ...req,
      status: decision,
      renewal_status: decision,
      enrollment_certificate_status:
        decision === 'approved'
          ? 'verified'
          : requirementDetails?.missingEnrollment
          ? 'missing'
          : req.enrollment_certificate_status,
      dormitory_clearance_status:
        decision === 'approved'
          ? 'verified'
          : requirementDetails?.pendingClearance
          ? 'pending'
          : req.dormitory_clearance_status,
      review_note: finalNote,
      assessment_notes: finalNote,
      reviewed_by: reviewerId,
      reviewed_at: nowIso,
      review_date: nowIso,
    };

    const statusText =
      decision === 'approved'
        ? 'APPROVED'
        : decision === 'incomplete'
        ? 'MARKED INCOMPLETE'
        : 'REJECTED';

    const notifTitle =
      decision === 'approved'
        ? 'Renewal Approved'
        : decision === 'incomplete'
        ? 'Renewal Action Needed'
        : 'Renewal Update';

    setState((prev) => {
      const newNotif = buildNotificationItem(prev.notifications, {
        audience: 'dormer',
        dormer_id: req.dormer_id,
        user_id: dormer?.user_id ?? 0,
        category: 'renewal',
        title: notifTitle,
        message: `Your dormitory renewal for ${req.academic_term || req.renewal_period} was ${statusText}${
          finalNote ? `: ${finalNote}` : '.'
        }`,
        target_route: '/dormer/renewal',
        created_at: nowIso,
      });

      return {
        ...prev,
        notifications: [newNotif, ...prev.notifications],
        renewalRequests: prev.renewalRequests.map((r) =>
          r.renewal_id === renewalId ? updatedRequest : r
        ),
      };
    });

    return { ok: true, data: updatedRequest };
  };

  // --- Renewal Management: Send Batch Renewal Reminders ---
  const sendRenewalReminders = (
    term: string,
    targetGroup: 'incomplete' | 'not_applied' | 'all_pending'
  ): number => {
    const termRequests = state.renewalRequests.filter(
      (r) => (r.academic_term || r.renewal_period) === term
    );
    const activeAssignedDormerIds = new Set(
      state.roomAssignments
        .filter((a) => a.assignment_status === 'active')
        .map((a) => a.dormer_id)
    );

    const targetDormerIds: number[] =
      targetGroup === 'incomplete'
        ? termRequests
            .filter((r) => (r.status || r.renewal_status) === 'incomplete')
            .map((r) => r.dormer_id)
        : targetGroup === 'not_applied'
        ? Array.from(activeAssignedDormerIds).filter((id) => !new Set(termRequests.map((r) => r.dormer_id)).has(id))
        : termRequests
            .filter((r) => {
              const s = r.status || r.renewal_status;
              return s === 'pending' || s === 'incomplete';
            })
            .map((r) => r.dormer_id);

    const uniqueTargetIds = Array.from(new Set(targetDormerIds));
    const nowIso = new Date().toISOString().slice(0, 19);

    const reminderMessage =
      targetGroup === 'incomplete'
        ? `Reminder: Please complete your missing requirements for ${term} dormitory renewal.`
        : targetGroup === 'not_applied'
        ? `Reminder: Please submit your dormitory renewal request for ${term} before the deadline.`
        : `Reminder: Your ${term} dormitory renewal is pending completion or review.`;

    setState((prev) => {
      const newNotifications: NotificationItem[] = uniqueTargetIds.map((dormerId, index) => {
        const dormer = prev.dormers.find((d) => d.dormer_id === dormerId);
        return buildNotificationItem(prev.notifications, {
          audience: 'dormer',
          dormer_id: dormerId,
          user_id: dormer?.user_id ?? 0,
          category: 'renewal',
          title: 'Renewal Deadline Reminder',
          message: reminderMessage,
          target_route: '/dormer/renewal',
          created_at: nowIso,
          offsetIndex: index,
        });
      });

      return {
        ...prev,
        notifications: [...newNotifications, ...prev.notifications],
      };
    });

    return uniqueTargetIds.length;
  };

  // --- Renewal Management: Update Active Renewal Period Configuration ---
  const updateRenewalPeriod = (
    payload: UpdateRenewalPeriodPayload
  ): ActionResult<RenewalPeriodConfig> => {
    if (!payload.opens_date || !payload.deadline_date) {
      return { ok: false, error: 'Opening date and deadline date are required.' };
    }
    if (payload.deadline_date < payload.opens_date) {
      return { ok: false, error: 'Deadline date cannot be earlier than the opening date.' };
    }

    const updated: RenewalPeriodConfig = {
      academic_term: payload.academic_term || state.renewalPeriod.academic_term,
      opens_date: payload.opens_date,
      deadline_date: payload.deadline_date,
      status: payload.status,
    };

    setState((prev) => ({
      ...prev,
      renewalPeriod: updated,
    }));

    return { ok: true, data: updated };
  };

  // --- FR-18: Computed Absence Alerts (derived from attendance records, separate from occupancy) ---
  const absenceAlerts: AbsenceAlert[] = useMemo(() => {
    return state.dormers
      .map((dormer) => {
        const logs = state.attendanceRecords
          .filter((r) => r.dormer_id === dormer.dormer_id)
          .sort((a, b) => b.attendance_date.localeCompare(a.attendance_date));
        let consecutiveAbsences = 0;
        for (const log of logs) {
          if (log.attendance_status === 'absent') consecutiveAbsences += 1;
          else break;
        }
        return { dormer, consecutiveAbsences };
      })
      .filter((item) => item.consecutiveAbsences >= ABSENCE_ALERT_THRESHOLD);
  }, [state.dormers, state.attendanceRecords]);

  // --- FR-10: Computed Occupancy Stats by Building ---
  const occupancyStats: OccupancyStats = useMemo(() => {
    const totalBeds = state.beds.length;
    const occupiedBeds = state.beds.filter((b) => b.bed_status === 'occupied').length;
    const availableBeds = state.beds.filter((b) => b.bed_status === 'available').length;
    const byBuilding = state.buildings.map((bldg) => {
      const bldgRooms = state.rooms.filter((r) => r.building_id === bldg.building_id);
      const roomIds = new Set(bldgRooms.map((r) => r.room_id));
      const bldgBeds = state.beds.filter((b) => roomIds.has(b.room_id));
      const occupied = bldgBeds.filter((b) => b.bed_status === 'occupied').length;
      const available = bldgBeds.filter((b) => b.bed_status === 'available').length;
      return {
        ...bldg,
        totalRooms: bldgRooms.length,
        totalBeds: bldgBeds.length,
        occupiedBeds: occupied,
        availableBeds: available,
        occupancyRate: bldgBeds.length ? Math.round((occupied / bldgBeds.length) * 100) : 0,
      };
    });
    return {
      totalBeds,
      occupiedBeds,
      availableBeds,
      overallRate: totalBeds ? Math.round((occupiedBeds / totalBeds) * 100) : 0,
      byBuilding,
    };
  }, [state.buildings, state.rooms, state.beds]);

  const markNotificationRead = (notificationId: number) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.notification_id === notificationId ? { ...n, is_read: true, read_status: true } : n
      ),
    }));
  };

  const markAllNotificationsRead = (audience: NotificationAudience, dormerId?: number) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => {
        const matchesAudience =
          audience === 'personnel'
            ? n.audience === 'personnel'
            : n.audience === 'dormer' && (dormerId === undefined || n.dormer_id === dormerId);
        return matchesAudience ? { ...n, is_read: true, read_status: true } : n;
      }),
    }));
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(loadInitialState());
  };

  const addDormer = (dormerData: AddDormerData): ActionResult<Dormer> => {
    const cleanNum = dormerData.student_number.trim();
    if (state.dormers.some((d) => d.student_number.toLowerCase() === cleanNum.toLowerCase())) {
      return { ok: false, error: 'Student ID already exists.' };
    }
    const nextId = Math.max(0, ...state.dormers.map((d) => d.dormer_id)) + 1;
    const newDormer: Dormer = {
      dormer_id: nextId,
      user_id: null,
      student_number: cleanNum,
      first_name: dormerData.first_name.trim(),
      middle_name: dormerData.middle_name?.trim() || '',
      last_name: dormerData.last_name.trim(),
      email: dormerData.email.trim(),
      course: dormerData.course,
      year_level: dormerData.year_level,
      contact_number: dormerData.contact_number.trim(),
      address: dormerData.address?.trim() || '',
      emergency_contact_name: dormerData.emergency_contact_name.trim(),
      emergency_contact_relationship: dormerData.emergency_contact_relationship?.trim() || 'Parent/Guardian',
      emergency_contact_number: dormerData.emergency_contact_number.trim(),
      status: dormerData.status || 'Pending Assignment',
    };
    setState((prev) => ({
      ...prev,
      dormers: [...prev.dormers, newDormer],
    }));
    return { ok: true, user: undefined };
  };

  const updateDormer = (dormerId: number, updates: Partial<Dormer>): ActionResult<Dormer> => {
    const existing = state.dormers.find((d) => d.dormer_id === dormerId);
    if (!existing) return { ok: false, error: 'Student not found.' };

    if (
      updates.student_number &&
      updates.student_number.trim().toLowerCase() !== existing.student_number.toLowerCase() &&
      state.dormers.some(
        (d) =>
          d.dormer_id !== dormerId &&
          d.student_number.toLowerCase() === updates.student_number!.trim().toLowerCase()
      )
    ) {
      return { ok: false, error: 'Student ID already in use.' };
    }

    setState((prev) => ({
      ...prev,
      dormers: prev.dormers.map((d) => (d.dormer_id === dormerId ? { ...d, ...updates } : d)),
    }));
    return { ok: true };
  };

  // --- User Management Actions ---
  const createUserAccount = (payload: CreateUserAccountPayload): CreateUserAccountResult => {
    const cleanName = payload.full_name.trim();
    const cleanEmail = payload.email.trim().toLowerCase();

    if (!cleanName) {
      return { success: false, error: 'Full name is required.' };
    }
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      return { success: false, error: 'Please enter a valid email address.' };
    }
    if (state.users.some((u) => u.username.toLowerCase() === cleanEmail)) {
      return { success: false, error: 'An account with this email address already exists.' };
    }

    const tempPassword = generateTempPassword();
    const nextId = Math.max(0, ...state.users.map((u) => u.user_id)) + 1;
    const resolvedDorm =
      payload.role === 'administrator' ? 'All dorms' : payload.assigned_dormitory || 'Dorm A';

    const newUser: User = {
      user_id: nextId,
      full_name: cleanName,
      username: cleanEmail,
      password_hash: tempPassword,
      role: payload.role,
      assigned_dormitory: resolvedDorm,
      account_status: 'pending_activation',
      status: 'pending_activation',
      last_sign_in: 'Never',
    };

    setState((prev) => ({
      ...prev,
      users: [newUser, ...prev.users],
    }));

    return { success: true, tempPassword, user: newUser };
  };

  const updateUserAccount = (
    userId: number,
    payload: UpdateUserAccountPayload
  ): ActionResult<User> => {
    const existing = state.users.find((u) => u.user_id === userId);
    if (!existing) {
      return { ok: false, error: 'User account not found.' };
    }
    const cleanName = payload.full_name !== undefined ? payload.full_name.trim() : existing.full_name;
    if (payload.full_name !== undefined && !cleanName) {
      return { ok: false, error: 'Full name cannot be empty.' };
    }

    const rawEmailInput = payload.email !== undefined ? payload.email : payload.username;
    let nextUsername = existing.username;
    if (rawEmailInput !== undefined) {
      const cleanEmail = rawEmailInput.trim().toLowerCase();
      if (!cleanEmail) {
        return { ok: false, error: 'Email address cannot be empty.' };
      }
      if (!EMAIL_REGEX.test(cleanEmail)) {
        return { ok: false, error: 'Please enter a valid email address.' };
      }
      const duplicate = state.users.some(
        (u) => u.user_id !== userId && u.username.toLowerCase() === cleanEmail
      );
      if (duplicate) {
        return { ok: false, error: 'An account with this email address already exists.' };
      }
      nextUsername = cleanEmail;
    }

    const nextRole: UserRole = payload.role ?? existing.role;
    const nextDorm =
      nextRole === 'administrator'
        ? 'All dorms'
        : payload.assigned_dormitory ?? existing.assigned_dormitory ?? 'Dorm A';

    const updatedUser: User = {
      ...existing,
      full_name: cleanName,
      username: nextUsername,
      role: nextRole,
      assigned_dormitory: nextDorm,
    };

    const oldEmailLower = existing.username.toLowerCase();
    const emailChanged = nextUsername.toLowerCase() !== oldEmailLower;
    const isStudentAccount = existing.role === 'dormer' || nextRole === 'dormer';

    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.user_id === userId ? updatedUser : u)),
      dormers:
        emailChanged && isStudentAccount
          ? prev.dormers.map((d) =>
              d.user_id === userId || d.email.toLowerCase() === oldEmailLower
                ? { ...d, email: nextUsername, user_id: d.user_id ?? userId }
                : d
            )
          : prev.dormers,
      currentUser: prev.currentUser?.user_id === userId ? updatedUser : prev.currentUser,
    }));

    return { ok: true, user: updatedUser };
  };

  const toggleUserStatus = (
    userId: number,
    newStatus: 'active' | 'inactive'
  ): ActionResult<User> => {
    const existing = state.users.find((u) => u.user_id === userId);
    if (!existing) {
      return { ok: false, error: 'User account not found.' };
    }
    if (newStatus === 'inactive' && state.currentUser?.user_id === userId) {
      return {
        ok: false,
        error: 'You cannot deactivate the currently logged-in administrator account.',
      };
    }

    const updatedUser: User = {
      ...existing,
      account_status: newStatus,
      status: newStatus,
    };

    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.user_id === userId ? updatedUser : u)),
    }));

    return { ok: true, user: updatedUser };
  };

  const resetUserPassword = (userId: number): ResetUserPasswordResult => {
    const existing = state.users.find((u) => u.user_id === userId);
    if (!existing) {
      return { success: false, error: 'User account not found.' };
    }

    const tempPassword = generateTempPassword();
    const shouldRequireActivation = existing.role === 'dormer';
    const nextStatus = shouldRequireActivation
      ? 'pending_activation'
      : existing.status || existing.account_status;

    const updatedUser: User = {
      ...existing,
      password_hash: tempPassword,
      account_status: nextStatus,
      status: nextStatus,
    };

    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.user_id === userId ? updatedUser : u)),
    }));

    return { success: true, tempPassword };
  };

  const changePassword = (
    currentPassword: string,
    newPassword: string
  ): ActionResult<User> => {
    const activeUser = state.currentUser;
    if (!activeUser) {
      return { ok: false, error: 'Please sign in first to update your password.' };
    }
    const existing =
      state.users.find((u) => u.user_id === activeUser.user_id) || activeUser;

    if (!currentPassword) {
      return { ok: false, error: 'Current password is required.' };
    }
    if (existing.password_hash !== currentPassword) {
      return { ok: false, error: 'Current password is incorrect.' };
    }
    if (newPassword.length < 8) {
      return { ok: false, error: 'New password must be at least 8 characters long.' };
    }

    const updatedUser: User = {
      ...existing,
      password_hash: newPassword,
    };

    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.user_id === updatedUser.user_id ? updatedUser : u)),
      currentUser:
        prev.currentUser?.user_id === updatedUser.user_id ? updatedUser : prev.currentUser,
    }));

    return { ok: true, user: updatedUser };
  };

  const value = {
    ...state,
    absenceAlerts,
    occupancyStats,
    login,
    activateDormerAccount,
    logout,
    addDormer,
    updateDormer,
    submitApplication,
    submitPublicApplication,
    evaluateApplicant,
    reviewApplicant,
    updateApplicantDistance,
    addRoom,
    updateRoom,
    assignResidentToBed,
    unassignBed,
    assignStudentToBed,
    recordAttendance,
    submitPassSlip,
    submitDormerPassSlip,
    createPassSlip,
    reviewPassSlip,
    markPassSlipOut,
    recordPassSlipReturn,
    recordPassSlipFollowUp,
    recordResidentMovement,
    saveResidentFollowUp,
    submitRenewal,
    submitDormerRenewal,
    reviewRenewal,
    reviewRenewalRequest,
    sendRenewalReminders,
    updateRenewalPeriod,
    createUserAccount,
    updateUserAccount,
    toggleUserStatus,
    resetUserPassword,
    changePassword,
    markNotificationRead,
    markAllNotificationsRead,
    resetDemoData,
  };

  return <OapContext.Provider value={value}>{children}</OapContext.Provider>;
}
