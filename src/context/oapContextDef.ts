import { createContext } from 'react';
import type { OapContextValue } from '../types/oap';

export type {
  ActivateDormerResult,
  AddDormerData,
  AddRoomPayload,
  Applicant,
  ApplicantChecklist,
  ApplicantDocument,
  Bed,
  CreatePassSlipPayload,
  LoginResult,
  MonitoringRecord,
  OapContextValue,
  PassSlip,
  PassSlipStatus,
  PublicUploadFileInfo,
  RecordAttendancePayload,
  RecordResidentMovementPayload,
  ResidentMovementType,
  Room,
  SaveResidentFollowUpPayload,
  SubmitPassSlipPayload,
  SubmitPublicApplicationPayload,
  SubmitPublicApplicationResult,
  UpdateRoomPayload,
  User,
  UserAccount,
  UserAccountStatus,
} from '../types/oap';
export const OapContext = createContext<OapContextValue | null>(null);
