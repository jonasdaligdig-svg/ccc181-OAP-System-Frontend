// ─── OAP Dormitory Management System – Entity Interfaces ───
// Aligned with mockData.js snake_case schema (OAP SRS Ch.5 & Ch.8)

export type UserRole = "administrator" | "personnel" | "dormer";
export type UserAccountStatus = "active" | "pending_activation" | "inactive";

export interface User {
  user_id: number;
  full_name?: string;
  username: string;
  password_hash: string;
  role: UserRole;
  assigned_dormitory?: string;
  account_status: UserAccountStatus;
  status?: UserAccountStatus;
  last_sign_in?: string;
  student_number?: string;
}

export type UserAccount = User;

export interface CreateUserAccountPayload {
  full_name: string;
  email: string;
  role: UserRole;
  assigned_dormitory: string;
}

export interface CreateUserAccountResult {
  success: boolean;
  tempPassword?: string;
  error?: string;
  user?: UserAccount;
}

export interface UpdateUserAccountPayload {
  full_name?: string;
  username?: string;
  email?: string;
  role?: UserRole;
  assigned_dormitory?: string;
}

export interface ResetUserPasswordResult {
  success: boolean;
  tempPassword?: string;
  error?: string;
}

export interface Personnel {
  personnel_id: number;
  user_id: number;
  first_name: string;
  middle_name: string;
  last_name: string;
  position: string;
}

export interface Building {
  building_id: number;
  building_name: string;
}

export interface Room {
  room_id: number;
  building_id: number;
  room_number: string;
  floor: string;
  capacity: number;
  status: "available" | "full" | "maintenance";
  room_status?: "available" | "unavailable";
  last_reviewed?: string;
}

export interface Bed {
  bed_id: number;
  room_id: number;
  bed_number: string;
  bed_status: "available" | "occupied";
}

export interface AddRoomPayload {
  building_id: number;
  room_number: string;
  floor: string;
  capacity: number;
  status?: "available" | "maintenance";
}

export interface UpdateRoomPayload {
  building_id?: number;
  room_number?: string;
  floor?: string;
  capacity?: number;
  status?: "available" | "full" | "maintenance";
}

export interface Dormer {
  dormer_id: number;
  user_id: number | null;
  student_number: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  email: string;
  course: string;
  year_level: string;
  contact_number: string;
  address: string;
  distance_km?: number;
  emergency_contact_name: string;
  emergency_contact_relationship: string;
  emergency_contact_number: string;
  status?: 'Active Resident' | 'On Leave' | 'Pending Assignment' | string;

  // Extended fields synced from official application form
  nickname?: string;
  sex?: string;
  age?: string;
  birthdate?: string;
  social_media_account?: string;
  father_name?: string;
  mother_name?: string;
  parents_address?: string;
  parents_contact_number?: string;
  emergency_contact_address?: string;
  emergency_contact_2_name?: string;
  emergency_contact_2_address?: string;
  emergency_contact_2_relationship?: string;
  emergency_contact_2_number?: string;
}

export interface AttendanceCredential {
  credential_id: number;
  dormer_id: number;
  fingerprint_user_id: string;
  pin_hash: string;
  credential_status: "active" | "inactive";
}

export interface ApplicantDocument {
  id: string;
  title: string;
  file_type: string;
  submitted_at: string;
  file_name: string;
}

export interface ApplicantChecklist {
  enrollment_confirmed: boolean;
  valid_student_id: boolean;
  completed_application: boolean;
}

export interface Applicant {
  applicant_id: number;
  dormer_id: number;
  application_code?: string;
  submitted_at?: string;
  status?: "pending" | "approved" | "waitlisted" | "rejected";
  is_scholar?: boolean;
  home_address?: string;
  distance_km: number;

  // 01 Personal Information (Official Application Form)
  first_name?: string;
  middle_name?: string;
  family_name?: string;
  nickname?: string;
  sex?: string;
  age?: string;
  birthdate?: string;
  social_media_account?: string;
  house_lot_no?: string;
  street?: string;
  barangay_town?: string;
  city_province?: string;

  // 02 Family Information
  father_name?: string;
  mother_name?: string;
  parents_address?: string;
  parents_contact_number?: string;

  // 03 Emergency Contacts
  emergency_contact_name?: string;
  emergency_contact_address?: string;
  emergency_contact_relationship?: string;
  emergency_contact_number?: string;
  emergency_contact_2_name?: string;
  emergency_contact_2_address?: string;
  emergency_contact_2_relationship?: string;
  emergency_contact_2_number?: string;

  // 05 Parent / Guardian Consent
  parent_guardian_name?: string;
  parent_guardian_signature_file?: string;

  decision_notes?: string;
  reviewed_at?: string | null;
  checklist?: ApplicantChecklist;
  documents?: ApplicantDocument[];

  // Legacy / DB Schema fields
  evaluated_by?: number | null;
  application_date?: string;
  scholarship_status?: boolean;
  address?: string;
  consent_confirmed?: boolean;
  evaluation_notes?: string;
  application_status?: "pending" | "approved" | "rejected" | "waitlisted";
}

export interface RoomAssignment {
  assignment_id: number;
  dormer_id: number;
  bed_id: number;
  start_date: string;
  end_date: string | null;
  assignment_status: "active" | "transferred" | "ended";
}

export interface AttendanceRecord {
  attendance_id: number;
  dormer_id: number;
  attendance_date: string;
  time_recorded: string;
  recording_method: "fingerprint" | "numeric_id_pin" | "manual";
  attendance_status: "present" | "absent" | "excused";
}

export type PassSlipStatus =
  | "pending"
  | "approved"
  | "out"
  | "overdue"
  | "returned"
  | "rejected";

export interface PassSlip {
  pass_slip_id: number;
  slip_code: string;
  dormer_id: number;
  reviewed_by?: number | null;
  departure_datetime: string;
  expected_return_datetime: string;
  actual_return_datetime?: string | null;
  destination: string;
  purpose: string;
  contact_during_leave?: string;
  status: PassSlipStatus;
  request_status: PassSlipStatus;
  review_notes?: string;
  remarks: string;
  followup_method?: string;
  followup_notes?: string;
  followup_date?: string;
}

export type RenewalAcademicTerm = '2nd Sem · AY 2026–27' | '1st Sem · AY 2026–27';
export type RenewalStatus = 'pending' | 'approved' | 'incomplete' | 'rejected';

export interface RenewalRequirementDetails {
  enrollmentNote?: string;
  clearanceNote?: string;
  missingEnrollment?: boolean;
  pendingClearance?: boolean;
}

export interface RenewalPeriodConfig {
  academic_term: string;
  opens_date: string;
  deadline_date: string;
  status: 'open' | 'closed';
}

export interface UpdateRenewalPeriodPayload {
  academic_term?: string;
  opens_date: string;
  deadline_date: string;
  status: 'open' | 'closed';
}

export interface RenewalRequest {
  renewal_id: number;
  dormer_id: number;
  academic_term: RenewalAcademicTerm | string;
  submitted_at: string;
  status: RenewalStatus;
  enrollment_certificate_status: 'verified' | 'missing';
  enrollment_certificate_file?: string;
  dormitory_clearance_status: 'verified' | 'pending';
  review_note?: string;
  reviewed_by: number | null;
  reviewed_at?: string | null;

  // Compatibility fields used across Dashboard / AdminLayout / DormerDashboard
  submission_date: string;
  renewal_period: string;
  consent_confirmed: boolean;
  assessment_notes: string;
  review_date: string | null;
  renewal_status: RenewalStatus;
}

export type ResidentMovementType = 'returned' | 'departed' | 'checkin' | 'followup';

export interface MonitoringRecord {
  monitoring_id: number;
  dormer_id: number;
  recorded_by: number;
  record_date: string;
  monitoring_type: string;
  description: string;
  movement_type?: ResidentMovementType;
  movement_time?: string;
  pass_slip_id?: number;
  next_action?: string;
}

export interface RecordResidentMovementPayload {
  dormer_id: number;
  movement_type: ResidentMovementType;
  movement_time: string;
  pass_slip_id?: number;
  remarks: string;
}

export interface SaveResidentFollowUpPayload {
  dormer_id: number;
  next_action: string;
  note: string;
}

export type NotificationAudience = 'personnel' | 'dormer';
export type NotificationCategory =
  | 'application'
  | 'pass_slip'
  | 'renewal'
  | 'attendance'
  | 'system';

export interface NotificationItem {
  notification_id: number;
  audience: NotificationAudience;
  dormer_id?: number;
  category: NotificationCategory;
  title: string;
  message: string;
  created_at: string;
  is_read: boolean;
  target_route: string;

  // Legacy compatibility fields
  user_id?: number;
  notification_type?: string;
  date_created?: string;
  read_status?: boolean;
}

export type Notification = NotificationItem;

export interface OccupancyTrend {
  semester: string;
  occupancyRate: number;
}

// ─── Application State ───

export interface OapState {
  users: User[];
  personnel: Personnel[];
  buildings: Building[];
  rooms: Room[];
  beds: Bed[];
  dormers: Dormer[];
  credentials: AttendanceCredential[];
  applicants: Applicant[];
  roomAssignments: RoomAssignment[];
  attendanceRecords: AttendanceRecord[];
  passSlips: PassSlip[];
  renewalRequests: RenewalRequest[];
  renewalPeriod: RenewalPeriodConfig;
  monitoringRecords: MonitoringRecord[];
  notifications: NotificationItem[];
  currentUser: User | null;
}

// ─── Computed types ───

export interface AbsenceAlert {
  dormer: Dormer;
  consecutiveAbsences: number;
}

export interface BuildingOccupancy extends Building {
  totalRooms: number;
  totalBeds: number;
  occupiedBeds: number;
  availableBeds: number;
  occupancyRate: number;
}

export interface OccupancyStats {
  totalBeds: number;
  occupiedBeds: number;
  availableBeds: number;
  overallRate: number;
  byBuilding: BuildingOccupancy[];
}

// ─── Result types ───

export interface LoginResult {
  success: boolean;
  error?: string;
  requiresActivation?: boolean;
  user?: UserAccount;
}

export interface ActivateDormerResult {
  success: boolean;
  error?: string;
  user?: UserAccount;
}

export interface ActionResult<T = unknown> {
  ok: boolean;
  error?: string;
  user?: T;
  applicant?: T;
  room?: T;
  data?: T;
}

// ─── Full context value ───

export interface SubmitApplicationData {
  student_number: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  email: string;
  course: string;
  year_level: string;
  contact_number: string;
  address: string;
  distance_km?: number;
  emergency_contact_name: string;
  emergency_contact_relationship: string;
  emergency_contact_number: string;
  scholarship_status: boolean;
  consent_confirmed: boolean;
}

export interface PublicUploadFileInfo {
  name: string;
  type: string;
}

export interface SubmitPublicApplicationPayload {
  // 01 Personal Information
  firstName: string;
  middleName?: string;
  familyName: string;
  nickname?: string;
  sex: string;
  age?: string;
  birthdate?: string;
  socialMediaAccount?: string;
  email: string;
  contactNumber: string;
  houseLotNo?: string;
  street?: string;
  barangayTown?: string;
  cityProvince: string;
  isScholar: boolean;
  course: string;
  yearLevel: string;
  studentNumber: string;
  distance_km: number;

  // 02 Family Information
  fatherName?: string;
  motherName?: string;
  parentsAddress?: string;
  parentsContactNumber?: string;

  // 03 Emergency Contacts
  emergencyContactName: string;
  emergencyContactAddress: string;
  emergencyContactNumber: string;
  emergencyContactRelationship: string;
  emergencyContact2Name?: string;
  emergencyContact2Address?: string;
  emergencyContact2Number?: string;
  emergencyContact2Relationship?: string;

  // 04 Supporting Documents
  idPictureFile: PublicUploadFileInfo;
  corFile: PublicUploadFileInfo;
  scholarshipFile?: PublicUploadFileInfo | null;

  // 05 Parent / Guardian Consent
  parentGuardianName: string;
  parentGuardianSignatureFile: PublicUploadFileInfo;
  consentConfirmed: boolean;
}

export interface SubmitPublicApplicationResult {
  success: boolean;
  error?: string;
  applicationCode?: string;
}

export interface SubmitPassSlipPayload {
  departure_datetime: string;
  expected_return_datetime: string;
  destination: string;
  purpose: string;
  contact_during_leave?: string;
}

export interface SubmitDormerPassSlipPayload {
  dormer_id: number;
  departure_datetime: string;
  expected_return_datetime: string;
  destination: string;
  purpose: string;
}

export interface SubmitDormerRenewalPayload {
  dormer_id: number;
  academic_term: string;
  enrollment_certificate_file: string;
  confirmed: boolean;
}

export interface CreatePassSlipPayload {
  dormer_id: number;
  destination: string;
  purpose: string;
  departure_datetime: string;
  expected_return_datetime: string;
  contact_during_leave?: string;
  status?: PassSlipStatus;
  review_notes?: string;
}

export interface RecordAttendancePayload {
  dormer_id: number;
  date?: string;
  attendance_date?: string;
  time_recorded?: string;
  status?: "present" | "absent" | "excused";
  attendance_status?: "present" | "absent" | "excused";
  method?: "biometric" | "pin" | "manual" | null;
  recording_method?: "fingerprint" | "numeric_id_pin" | "manual";
  remarks?: string;
}

export interface AddDormerData {
  student_number: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  email: string;
  course: string;
  year_level: string;
  contact_number: string;
  address?: string;
  emergency_contact_name: string;
  emergency_contact_relationship?: string;
  emergency_contact_number: string;
  status?: 'Active Resident' | 'On Leave' | 'Pending Assignment' | string;
}

export interface OapContextValue extends OapState {
  absenceAlerts: AbsenceAlert[];
  occupancyStats: OccupancyStats;
  login: (identifier: string, password: string, portal: 'dormer' | 'personnel') => LoginResult;
  activateDormerAccount: (
    identifier: string,
    tempPassword: string,
    newPassword: string,
    portal?: 'dormer' | 'personnel'
  ) => ActivateDormerResult;
  logout: () => void;
  addDormer: (dormerData: AddDormerData) => ActionResult<Dormer>;
  updateDormer: (dormerId: number, updates: Partial<Dormer>) => ActionResult<Dormer>;
  submitApplication: (formData: SubmitApplicationData) => ActionResult<Applicant>;
  submitPublicApplication: (payload: SubmitPublicApplicationPayload) => SubmitPublicApplicationResult;
  evaluateApplicant: (applicantId: number, status: string, evaluationNotes: string) => void;
  reviewApplicant: (
    applicantId: number,
    decision: 'approved' | 'waitlisted' | 'rejected',
    notes?: string,
    notifyApplicant?: boolean,
    checklist?: ApplicantChecklist
  ) => ActionResult<Applicant>;
  updateApplicantDistance: (applicantId: number, distanceKm: number) => ActionResult<Applicant>;
  addRoom: (payload: AddRoomPayload) => ActionResult<Room>;
  updateRoom: (roomId: number, payload: UpdateRoomPayload) => ActionResult<Room>;
  assignResidentToBed: (
    bedId: number,
    dormerId: number,
    effectiveDate?: string,
    notes?: string
  ) => ActionResult;
  unassignBed: (bedId: number) => ActionResult;
  assignStudentToBed: (dormerId: number, bedId: number) => ActionResult;
  recordAttendance: (payload: RecordAttendancePayload) => ActionResult;
  submitPassSlip: (dormerId: number, payload: SubmitPassSlipPayload) => ActionResult;
  submitDormerPassSlip: (payload: SubmitDormerPassSlipPayload) => ActionResult<PassSlip>;
  createPassSlip: (payload: CreatePassSlipPayload) => ActionResult<PassSlip>;
  reviewPassSlip: (
    passSlipId: number,
    decision: 'approved' | 'rejected' | string,
    notes?: string,
    actualReturn?: string | null
  ) => ActionResult<PassSlip>;
  markPassSlipOut: (passSlipId: number) => ActionResult<PassSlip>;
  recordPassSlipReturn: (
    passSlipId: number,
    returnDatetime: string,
    remarks?: string
  ) => ActionResult<PassSlip>;
  recordPassSlipFollowUp: (
    passSlipId: number,
    method: string,
    note: string
  ) => ActionResult<PassSlip>;
  recordResidentMovement: (
    payload: RecordResidentMovementPayload
  ) => ActionResult<MonitoringRecord>;
  saveResidentFollowUp: (
    payload: SaveResidentFollowUpPayload
  ) => ActionResult<MonitoringRecord>;
  submitRenewal: (dormerId: number, renewalPeriod: string, profileUpdates: Partial<Dormer>) => ActionResult;
  submitDormerRenewal: (payload: SubmitDormerRenewalPayload) => ActionResult<RenewalRequest>;
  reviewRenewal: (renewalId: number, status: string, assessmentNotes: string) => void;
  reviewRenewalRequest: (
    renewalId: number,
    decision: 'approved' | 'incomplete' | 'rejected',
    note: string,
    requirementDetails?: RenewalRequirementDetails
  ) => ActionResult<RenewalRequest>;
  sendRenewalReminders: (
    term: string,
    targetGroup: 'incomplete' | 'not_applied' | 'all_pending'
  ) => number;
  updateRenewalPeriod: (
    payload: UpdateRenewalPeriodPayload
  ) => ActionResult<RenewalPeriodConfig>;
  createUserAccount: (payload: CreateUserAccountPayload) => CreateUserAccountResult;
  updateUserAccount: (
    userId: number,
    payload: UpdateUserAccountPayload
  ) => ActionResult<UserAccount>;
  toggleUserStatus: (
    userId: number,
    newStatus: 'active' | 'inactive'
  ) => ActionResult<UserAccount>;
  resetUserPassword: (userId: number) => ResetUserPasswordResult;
  changePassword: (currentPassword: string, newPassword: string) => ActionResult<UserAccount>;
  markNotificationRead: (notificationId: number) => void;
  markAllNotificationsRead: (audience: NotificationAudience, dormerId?: number) => void;
  resetDemoData: () => void;
}
