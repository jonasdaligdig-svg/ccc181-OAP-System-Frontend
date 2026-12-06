import { useRef, useState, type DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Info,
  PenTool,
  UploadCloud,
  X,
} from 'lucide-react';
import { useOap } from '../../context/useOap';
import type { PublicUploadFileInfo } from '../../context/oapContextDef';

const MSU_COURSES = [
  'BSIT',
  'BS Fisheries',
  'BS Marine Science',
  'DFT - Aquaculture',
  'DFT - Fish Processing',
  'BS Agriculture - Agronomy',
  'BS Agriculture - Animal Science',
  'BS Forestry',
  'BS Environmental Science',
  'BS Nursing',
  'BEEd',
  'BSEd - English',
  'BSEd - Mathematics',
  'BSEd - Sciences',
  'BSBA - HRM',
  'BSBA - Marketing',
  'BSHM',
];

const YEAR_LEVELS = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
const MAX_SIGNATURE_BYTES = 5 * 1024 * 1024; // 5 MB

type UploadTarget = 'idPicture' | 'cor' | 'scholarship' | 'signature';

function isValidImageFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.png');
}

function isValidDocOrImageFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return lower.endsWith('.pdf') || isValidImageFile(file);
}

interface FormErrors {
  firstName?: string;
  familyName?: string;
  email?: string;
  contactNumber?: string;
  cityProvince?: string;
  course?: string;
  yearLevel?: string;
  studentNumber?: string;
  distanceKm?: string;
  emergencyContactName?: string;
  emergencyContactAddress?: string;
  emergencyContactNumber?: string;
  emergencyContactRelationship?: string;
  idPictureFile?: string;
  corFile?: string;
  scholarshipFile?: string;
  parentGuardianName?: string;
  parentGuardianSignatureFile?: string;
  consentConfirmed?: string;
}

export default function PublicApply() {
  const navigate = useNavigate();
  const { submitPublicApplication } = useOap();

  // 01 Personal Information
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [nickname, setNickname] = useState('');
  const [sex, setSex] = useState<'Female' | 'Male'>('Female');
  const [age, setAge] = useState('');
  const [birthdate, setBirthdate] = useState('');
  const [socialMediaAccount, setSocialMediaAccount] = useState('');
  const [email, setEmail] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [houseLotNo, setHouseLotNo] = useState('');
  const [street, setStreet] = useState('');
  const [barangayTown, setBarangayTown] = useState('');
  const [cityProvince, setCityProvince] = useState('');
  const [scholarshipOption, setScholarshipOption] = useState<'paying' | 'scholar'>('paying');
  const [course, setCourse] = useState('');
  const [yearLevel, setYearLevel] = useState('');
  const [studentNumber, setStudentNumber] = useState('');
  const [distanceKm, setDistanceKm] = useState('');

  // 02 Family Information
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [parentsAddress, setParentsAddress] = useState('');
  const [parentsContactNumber, setParentsContactNumber] = useState('');

  // 03 Emergency Contacts
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactAddress, setEmergencyContactAddress] = useState('');
  const [emergencyContactNumber, setEmergencyContactNumber] = useState('');
  const [emergencyContactRelationship, setEmergencyContactRelationship] = useState('');
  const [emergencyContact2Name, setEmergencyContact2Name] = useState('');
  const [emergencyContact2Address, setEmergencyContact2Address] = useState('');
  const [emergencyContact2Number, setEmergencyContact2Number] = useState('');
  const [emergencyContact2Relationship, setEmergencyContact2Relationship] = useState('');

  // 04 Supporting Documents & 05 Parent / Guardian Consent
  const [idPictureFile, setIdPictureFile] = useState<PublicUploadFileInfo | null>(null);
  const [corFile, setCorFile] = useState<PublicUploadFileInfo | null>(null);
  const [scholarshipFile, setScholarshipFile] = useState<PublicUploadFileInfo | null>(null);
  const [parentGuardianName, setParentGuardianName] = useState('');
  const [parentGuardianSignatureFile, setParentGuardianSignatureFile] =
    useState<PublicUploadFileInfo | null>(null);
  const [consentConfirmed, setConsentConfirmed] = useState(false);

  const [dragTarget, setDragTarget] = useState<UploadTarget | null>(null);
  const idPictureInputRef = useRef<HTMLInputElement>(null);
  const corInputRef = useRef<HTMLInputElement>(null);
  const scholInputRef = useRef<HTMLInputElement>(null);
  const signatureInputRef = useRef<HTMLInputElement>(null);

  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState('');

  const isScholar = scholarshipOption === 'scholar';

  const handleFileSelect = (file: File | undefined, target: UploadTarget) => {
    if (!file) return;

    if (target === 'idPicture') {
      if (!isValidImageFile(file)) {
        setErrors((p) => ({
          ...p,
          idPictureFile: 'Accepted image formats are JPG, JPEG, or PNG.',
        }));
        return;
      }
      setIdPictureFile({ name: file.name, type: file.type || 'image/jpeg' });
      setErrors((p) => ({ ...p, idPictureFile: undefined }));
      return;
    }

    if (target === 'signature') {
      if (!isValidImageFile(file)) {
        setErrors((p) => ({
          ...p,
          parentGuardianSignatureFile: 'Accepted image formats are PNG, JPG, or JPEG.',
        }));
        return;
      }
      if (file.size > MAX_SIGNATURE_BYTES) {
        setErrors((p) => ({
          ...p,
          parentGuardianSignatureFile: 'Signature image must not exceed 5 MB.',
        }));
        return;
      }
      setParentGuardianSignatureFile({ name: file.name, type: file.type || 'image/png' });
      setErrors((p) => ({ ...p, parentGuardianSignatureFile: undefined }));
      return;
    }

    if (!isValidDocOrImageFile(file)) {
      setErrors((p) => ({
        ...p,
        [target === 'cor' ? 'corFile' : 'scholarshipFile']:
          'Accepted file formats are PDF, JPG, JPEG, or PNG.',
      }));
      return;
    }

    const info: PublicUploadFileInfo = {
      name: file.name,
      type: file.type || 'application/octet-stream',
    };
    if (target === 'cor') {
      setCorFile(info);
      setErrors((p) => ({ ...p, corFile: undefined }));
    } else {
      setScholarshipFile(info);
      setErrors((p) => ({ ...p, scholarshipFile: undefined }));
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>, target: UploadTarget) => {
    e.preventDefault();
    setDragTarget(null);
    handleFileSelect(e.dataTransfer.files?.[0], target);
  };

  const validate = (): boolean => {
    const next: FormErrors = {};

    if (!firstName.trim()) next.firstName = 'First name is required.';
    if (!familyName.trim()) next.familyName = 'Family name is required.';

    if (!email.trim()) {
      next.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Please enter a valid email address.';
    }

    if (!contactNumber.trim()) next.contactNumber = 'Contact number is required.';
    if (!cityProvince.trim()) next.cityProvince = 'City / Province is required.';
    if (!course) next.course = 'Please select your course.';
    if (!yearLevel) next.yearLevel = 'Please select your year level.';
    if (!studentNumber.trim()) next.studentNumber = 'Student ID is required.';

    const parsedDistance = Number(distanceKm);
    if (!distanceKm.trim()) {
      next.distanceKm = 'Distance from MSU at Naawan is required.';
    } else if (Number.isNaN(parsedDistance) || parsedDistance < 0 || parsedDistance > 2000) {
      next.distanceKm = 'Please enter a valid road distance (0–2000 km).';
    }

    if (!emergencyContactName.trim()) next.emergencyContactName = 'Contact 1 name is required.';
    if (!emergencyContactAddress.trim())
      next.emergencyContactAddress = 'Contact 1 address is required.';
    if (!emergencyContactNumber.trim()) next.emergencyContactNumber = 'Contact 1 phone is required.';
    if (!emergencyContactRelationship.trim())
      next.emergencyContactRelationship = 'Contact 1 relationship is required.';

    if (!idPictureFile) next.idPictureFile = 'Recent 1×1 ID picture is required.';
    if (!corFile) next.corFile = 'Certificate of Registration (COR) is required.';
    if (isScholar && !scholarshipFile) {
      next.scholarshipFile = 'Proof of scholarship is required when Scholarship Grant is selected.';
    }

    if (!parentGuardianName.trim()) {
      next.parentGuardianName = 'Name of parent / guardian is required.';
    }
    if (!parentGuardianSignatureFile) {
      next.parentGuardianSignatureFile = 'Parent / guardian signature image is required.';
    }
    if (!consentConfirmed) {
      next.consentConfirmed = 'Please confirm that the information provided is accurate.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!validate() || !idPictureFile || !corFile || !parentGuardianSignatureFile) {
      return;
    }

    const applicantFullName = [firstName.trim(), middleName.trim(), familyName.trim()]
      .filter(Boolean)
      .join(' ');

    const result = submitPublicApplication({
      firstName,
      middleName,
      familyName,
      nickname,
      sex,
      age,
      birthdate,
      socialMediaAccount,
      email,
      contactNumber,
      houseLotNo,
      street,
      barangayTown,
      cityProvince,
      isScholar,
      course,
      yearLevel,
      studentNumber,
      distance_km: Math.max(0, Math.round(Number(distanceKm))),
      fatherName,
      motherName,
      parentsAddress,
      parentsContactNumber,
      emergencyContactName,
      emergencyContactAddress,
      emergencyContactNumber,
      emergencyContactRelationship,
      emergencyContact2Name,
      emergencyContact2Address,
      emergencyContact2Number,
      emergencyContact2Relationship,
      idPictureFile,
      corFile,
      scholarshipFile: isScholar ? scholarshipFile : null,
      parentGuardianName,
      parentGuardianSignatureFile,
      consentConfirmed,
    });

    if (!result.success) {
      setSubmitError(result.error || 'Unable to submit application. Please try again.');
      return;
    }

    navigate('/apply/confirmation', {
      state: {
        applicantName: applicantFullName,
        studentNumber: studentNumber.trim(),
        applicationCode: result.applicationCode,
      },
    });
  };

  const inputBaseClass =
    'mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#152852] placeholder:text-slate-400 focus:outline-none focus:ring-2 transition';

  const getFieldBorder = (hasError?: string) =>
    hasError
      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
      : 'border-slate-200 focus:border-[#D4A537] focus:ring-[#D4A537]/25';

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-[#152852] p-8 text-white shadow-md">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#D4A537]/10 blur-2xl" />
        <div className="relative z-10">
          <p className="text-[11px] font-extrabold tracking-widest text-[#E2B743] uppercase">
            MSUN GIRLS DORMITORY · STUDENT APPLICATION
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Students&apos; Dormitory Application Form
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm text-slate-200 sm:text-base">
            Complete all required information and upload the supporting documents for your
            application.
          </p>
        </div>
      </section>

      {/* Two-Column Layout */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12"
      >
        {/* Left: 5 Official Form Sections */}
        <div className="space-y-6 lg:col-span-8">
          {submitError && (
            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 shadow-2xs">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <p className="font-bold">Submission blocked</p>
                <p className="mt-0.5 text-xs">{submitError}</p>
              </div>
            </div>
          )}

          {/* 01 Personal Information */}
          <section className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm sm:p-7">
            <div className="border-b border-slate-100 pb-4">
              <p className="text-xs font-extrabold tracking-widest text-[#D4A537] uppercase">
                01 Personal Information
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Please provide the details exactly as shown in your school records.
              </p>
            </div>

            <div className="mt-5 space-y-4">
              {/* Row 1 (3 cols) */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="first-name" className="block text-xs font-semibold text-[#152852]">
                    First name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="first-name"
                    type="text"
                    value={firstName}
                    onChange={(e) => {
                      setFirstName(e.target.value);
                      if (errors.firstName) setErrors((p) => ({ ...p, firstName: undefined }));
                    }}
                    placeholder="e.g., Juana"
                    className={`${inputBaseClass} ${getFieldBorder(errors.firstName)}`}
                  />
                  {errors.firstName && (
                    <p className="mt-1 text-xs font-medium text-rose-600">{errors.firstName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="middle-name" className="block text-xs font-semibold text-[#152852]">
                    Middle name
                  </label>
                  <input
                    id="middle-name"
                    type="text"
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value)}
                    placeholder="e.g., M."
                    className={`${inputBaseClass} ${getFieldBorder()}`}
                  />
                </div>

                <div>
                  <label htmlFor="family-name" className="block text-xs font-semibold text-[#152852]">
                    Family name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="family-name"
                    type="text"
                    value={familyName}
                    onChange={(e) => {
                      setFamilyName(e.target.value);
                      if (errors.familyName) setErrors((p) => ({ ...p, familyName: undefined }));
                    }}
                    placeholder="e.g., Dela Cruz"
                    className={`${inputBaseClass} ${getFieldBorder(errors.familyName)}`}
                  />
                  {errors.familyName && (
                    <p className="mt-1 text-xs font-medium text-rose-600">{errors.familyName}</p>
                  )}
                </div>
              </div>

              {/* Row 2 (4 cols) */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div>
                  <label htmlFor="nickname" className="block text-xs font-semibold text-[#152852]">
                    Nickname
                  </label>
                  <input
                    id="nickname"
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="e.g., Juaning"
                    className={`${inputBaseClass} ${getFieldBorder()}`}
                  />
                </div>

                <div>
                  <label htmlFor="sex" className="block text-xs font-semibold text-[#152852]">
                    Sex
                  </label>
                  <select
                    id="sex"
                    value={sex}
                    onChange={(e) => setSex(e.target.value as 'Female' | 'Male')}
                    className={`${inputBaseClass} ${getFieldBorder()}`}
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="age" className="block text-xs font-semibold text-[#152852]">
                    Age
                  </label>
                  <input
                    id="age"
                    type="number"
                    min={15}
                    max={60}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="e.g., 19"
                    className={`${inputBaseClass} ${getFieldBorder()}`}
                  />
                </div>

                <div>
                  <label htmlFor="birthdate" className="block text-xs font-semibold text-[#152852]">
                    Birthdate
                  </label>
                  <input
                    id="birthdate"
                    type="date"
                    value={birthdate}
                    onChange={(e) => setBirthdate(e.target.value)}
                    className={`${inputBaseClass} ${getFieldBorder()}`}
                  />
                </div>
              </div>

              {/* Row 3 (3 cols) */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="social-media"
                    className="block text-xs font-semibold text-[#152852]"
                  >
                    Social media account
                  </label>
                  <input
                    id="social-media"
                    type="text"
                    value={socialMediaAccount}
                    onChange={(e) => setSocialMediaAccount(e.target.value)}
                    placeholder="Facebook / other account"
                    className={`${inputBaseClass} ${getFieldBorder()}`}
                  />
                </div>

                <div>
                  <label
                    htmlFor="email-address"
                    className="block text-xs font-semibold text-[#152852]"
                  >
                    Email address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="email-address"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
                    }}
                    placeholder="e.g., name@msunaawan.edu.ph"
                    className={`${inputBaseClass} ${getFieldBorder(errors.email)}`}
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs font-medium text-rose-600">{errors.email}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="contact-number"
                    className="block text-xs font-semibold text-[#152852]"
                  >
                    Contact number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="contact-number"
                    type="tel"
                    value={contactNumber}
                    onChange={(e) => {
                      setContactNumber(e.target.value);
                      if (errors.contactNumber)
                        setErrors((p) => ({ ...p, contactNumber: undefined }));
                    }}
                    placeholder="e.g., 0917-555-0142"
                    className={`${inputBaseClass} ${getFieldBorder(errors.contactNumber)}`}
                  />
                  {errors.contactNumber && (
                    <p className="mt-1 text-xs font-medium text-rose-600">{errors.contactNumber}</p>
                  )}
                </div>
              </div>

              {/* Row 4 (2 cols) */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="house-lot-no"
                    className="block text-xs font-semibold text-[#152852]"
                  >
                    House / lot no.
                  </label>
                  <input
                    id="house-lot-no"
                    type="text"
                    value={houseLotNo}
                    onChange={(e) => setHouseLotNo(e.target.value)}
                    placeholder="e.g., Lot 12, Blk 4"
                    className={`${inputBaseClass} ${getFieldBorder()}`}
                  />
                </div>

                <div>
                  <label htmlFor="street" className="block text-xs font-semibold text-[#152852]">
                    Street
                  </label>
                  <input
                    id="street"
                    type="text"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="e.g., Mabini St."
                    className={`${inputBaseClass} ${getFieldBorder()}`}
                  />
                </div>
              </div>

              {/* Row 5 (2 cols) */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="barangay-town"
                    className="block text-xs font-semibold text-[#152852]"
                  >
                    Barangay / Town
                  </label>
                  <input
                    id="barangay-town"
                    type="text"
                    value={barangayTown}
                    onChange={(e) => setBarangayTown(e.target.value)}
                    placeholder="e.g., Brgy. Poblacion"
                    className={`${inputBaseClass} ${getFieldBorder()}`}
                  />
                </div>

                <div>
                  <label
                    htmlFor="city-province"
                    className="block text-xs font-semibold text-[#152852]"
                  >
                    City / Province <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="city-province"
                    type="text"
                    value={cityProvince}
                    onChange={(e) => {
                      setCityProvince(e.target.value);
                      if (errors.cityProvince)
                        setErrors((p) => ({ ...p, cityProvince: undefined }));
                    }}
                    placeholder="e.g., Iligan City, Lanao del Norte"
                    className={`${inputBaseClass} ${getFieldBorder(errors.cityProvince)}`}
                  />
                  {errors.cityProvince && (
                    <p className="mt-1 text-xs font-medium text-rose-600">{errors.cityProvince}</p>
                  )}
                </div>
              </div>

              {/* Row 6 (3 cols) */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="scholarship-type"
                    className="block text-xs font-semibold text-[#152852]"
                  >
                    Scholarship (grant or paying) <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="scholarship-type"
                    value={scholarshipOption}
                    onChange={(e) => {
                      const nextVal = e.target.value as 'paying' | 'scholar';
                      setScholarshipOption(nextVal);
                      if (nextVal === 'paying') {
                        setErrors((p) => ({ ...p, scholarshipFile: undefined }));
                      }
                    }}
                    className={`${inputBaseClass} ${getFieldBorder()}`}
                  >
                    <option value="paying">Paying (Non-scholar)</option>
                    <option value="scholar">Scholarship Grant</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="course-program"
                    className="block text-xs font-semibold text-[#152852]"
                  >
                    Course <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="course-program"
                    value={course}
                    onChange={(e) => {
                      setCourse(e.target.value);
                      if (errors.course) setErrors((p) => ({ ...p, course: undefined }));
                    }}
                    className={`${inputBaseClass} ${getFieldBorder(errors.course)}`}
                  >
                    <option value="">Select course</option>
                    {MSU_COURSES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  {errors.course && (
                    <p className="mt-1 text-xs font-medium text-rose-600">{errors.course}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="year-level" className="block text-xs font-semibold text-[#152852]">
                    Year level <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="year-level"
                    value={yearLevel}
                    onChange={(e) => {
                      setYearLevel(e.target.value);
                      if (errors.yearLevel) setErrors((p) => ({ ...p, yearLevel: undefined }));
                    }}
                    className={`${inputBaseClass} ${getFieldBorder(errors.yearLevel)}`}
                  >
                    <option value="">Select year level</option>
                    {YEAR_LEVELS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                  {errors.yearLevel && (
                    <p className="mt-1 text-xs font-medium text-rose-600">{errors.yearLevel}</p>
                  )}
                </div>
              </div>

              {/* Row 7 (2 cols) */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="student-number"
                    className="block text-xs font-semibold text-[#152852]"
                  >
                    Student ID <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="student-number"
                    type="text"
                    value={studentNumber}
                    onChange={(e) => {
                      setStudentNumber(e.target.value);
                      if (errors.studentNumber)
                        setErrors((p) => ({ ...p, studentNumber: undefined }));
                    }}
                    placeholder="e.g., 2026-0412"
                    className={`${inputBaseClass} ${getFieldBorder(errors.studentNumber)}`}
                  />
                  {errors.studentNumber && (
                    <p className="mt-1 text-xs font-medium text-rose-600">
                      {errors.studentNumber}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="distance-km"
                    className="block text-xs font-semibold text-[#152852]"
                  >
                    Distance from MSU at Naawan (km) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="distance-km"
                    type="number"
                    min={0}
                    max={2000}
                    value={distanceKm}
                    onChange={(e) => {
                      setDistanceKm(e.target.value);
                      if (errors.distanceKm) setErrors((p) => ({ ...p, distanceKm: undefined }));
                    }}
                    placeholder="e.g., 45"
                    className={`${inputBaseClass} ${getFieldBorder(errors.distanceKm)}`}
                  />
                  {errors.distanceKm ? (
                    <p className="mt-1 text-xs font-medium text-rose-600">{errors.distanceKm}</p>
                  ) : (
                    <p className="mt-1 text-[11px] text-slate-400">
                      Approximate road distance from your home address (verified by dormitory
                      personnel).
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* 02 Family Information */}
          <section className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm sm:p-7">
            <div className="border-b border-slate-100 pb-4">
              <p className="text-xs font-extrabold tracking-widest text-[#D4A537] uppercase">
                02 Family Information
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Parent or guardian details from the official application form.
              </p>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="father-name" className="block text-xs font-semibold text-[#152852]">
                  Father&apos;s name
                </label>
                <input
                  id="father-name"
                  type="text"
                  value={fatherName}
                  onChange={(e) => setFatherName(e.target.value)}
                  placeholder="Full name"
                  className={`${inputBaseClass} ${getFieldBorder()}`}
                />
              </div>

              <div>
                <label htmlFor="mother-name" className="block text-xs font-semibold text-[#152852]">
                  Mother&apos;s name
                </label>
                <input
                  id="mother-name"
                  type="text"
                  value={motherName}
                  onChange={(e) => setMotherName(e.target.value)}
                  placeholder="Full name"
                  className={`${inputBaseClass} ${getFieldBorder()}`}
                />
              </div>

              <div>
                <label
                  htmlFor="parents-address"
                  className="block text-xs font-semibold text-[#152852]"
                >
                  Address of parents
                </label>
                <input
                  id="parents-address"
                  type="text"
                  value={parentsAddress}
                  onChange={(e) => setParentsAddress(e.target.value)}
                  placeholder="Street, Barangay, City / Province"
                  className={`${inputBaseClass} ${getFieldBorder()}`}
                />
              </div>

              <div>
                <label
                  htmlFor="parents-contact"
                  className="block text-xs font-semibold text-[#152852]"
                >
                  Contact number
                </label>
                <input
                  id="parents-contact"
                  type="tel"
                  value={parentsContactNumber}
                  onChange={(e) => setParentsContactNumber(e.target.value)}
                  placeholder="e.g., 0918-555-0190"
                  className={`${inputBaseClass} ${getFieldBorder()}`}
                />
              </div>
            </div>
          </section>

          {/* 03 Emergency Contacts */}
          <section className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm sm:p-7">
            <div className="border-b border-slate-100 pb-4">
              <p className="text-xs font-extrabold tracking-widest text-[#D4A537] uppercase">
                03 Emergency Contacts
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Provide two people who can be contacted in case of emergency.
              </p>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Contact 1 */}
              <div>
                <label htmlFor="ec1-name" className="block text-xs font-semibold text-[#152852]">
                  Contact 1 &middot; Name <span className="text-rose-500">*</span>
                </label>
                <input
                  id="ec1-name"
                  type="text"
                  value={emergencyContactName}
                  onChange={(e) => {
                    setEmergencyContactName(e.target.value);
                    if (errors.emergencyContactName)
                      setErrors((p) => ({ ...p, emergencyContactName: undefined }));
                  }}
                  placeholder="Full name"
                  className={`${inputBaseClass} ${getFieldBorder(errors.emergencyContactName)}`}
                />
                {errors.emergencyContactName && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {errors.emergencyContactName}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="ec1-address" className="block text-xs font-semibold text-[#152852]">
                  Contact 1 &middot; Address <span className="text-rose-500">*</span>
                </label>
                <input
                  id="ec1-address"
                  type="text"
                  value={emergencyContactAddress}
                  onChange={(e) => {
                    setEmergencyContactAddress(e.target.value);
                    if (errors.emergencyContactAddress)
                      setErrors((p) => ({ ...p, emergencyContactAddress: undefined }));
                  }}
                  placeholder="City / Municipality, Province"
                  className={`${inputBaseClass} ${getFieldBorder(errors.emergencyContactAddress)}`}
                />
                {errors.emergencyContactAddress && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {errors.emergencyContactAddress}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="ec1-phone" className="block text-xs font-semibold text-[#152852]">
                  Contact 1 &middot; Phone <span className="text-rose-500">*</span>
                </label>
                <input
                  id="ec1-phone"
                  type="tel"
                  value={emergencyContactNumber}
                  onChange={(e) => {
                    setEmergencyContactNumber(e.target.value);
                    if (errors.emergencyContactNumber)
                      setErrors((p) => ({ ...p, emergencyContactNumber: undefined }));
                  }}
                  placeholder="e.g., 0918-555-0190"
                  className={`${inputBaseClass} ${getFieldBorder(errors.emergencyContactNumber)}`}
                />
                {errors.emergencyContactNumber && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {errors.emergencyContactNumber}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="ec1-rel" className="block text-xs font-semibold text-[#152852]">
                  Contact 1 &middot; Relationship <span className="text-rose-500">*</span>
                </label>
                <input
                  id="ec1-rel"
                  type="text"
                  value={emergencyContactRelationship}
                  onChange={(e) => {
                    setEmergencyContactRelationship(e.target.value);
                    if (errors.emergencyContactRelationship)
                      setErrors((p) => ({ ...p, emergencyContactRelationship: undefined }));
                  }}
                  placeholder="e.g., Mother / Father / Guardian"
                  className={`${inputBaseClass} ${getFieldBorder(
                    errors.emergencyContactRelationship
                  )}`}
                />
                {errors.emergencyContactRelationship && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {errors.emergencyContactRelationship}
                  </p>
                )}
              </div>

              {/* Contact 2 */}
              <div>
                <label htmlFor="ec2-name" className="block text-xs font-semibold text-[#152852]">
                  Contact 2 &middot; Name
                </label>
                <input
                  id="ec2-name"
                  type="text"
                  value={emergencyContact2Name}
                  onChange={(e) => setEmergencyContact2Name(e.target.value)}
                  placeholder="Full name (optional)"
                  className={`${inputBaseClass} ${getFieldBorder()}`}
                />
              </div>

              <div>
                <label htmlFor="ec2-address" className="block text-xs font-semibold text-[#152852]">
                  Contact 2 &middot; Address
                </label>
                <input
                  id="ec2-address"
                  type="text"
                  value={emergencyContact2Address}
                  onChange={(e) => setEmergencyContact2Address(e.target.value)}
                  placeholder="City / Municipality, Province"
                  className={`${inputBaseClass} ${getFieldBorder()}`}
                />
              </div>

              <div>
                <label htmlFor="ec2-phone" className="block text-xs font-semibold text-[#152852]">
                  Contact 2 &middot; Phone
                </label>
                <input
                  id="ec2-phone"
                  type="tel"
                  value={emergencyContact2Number}
                  onChange={(e) => setEmergencyContact2Number(e.target.value)}
                  placeholder="e.g., 0919-555-0191"
                  className={`${inputBaseClass} ${getFieldBorder()}`}
                />
              </div>

              <div>
                <label htmlFor="ec2-rel" className="block text-xs font-semibold text-[#152852]">
                  Contact 2 &middot; Relationship
                </label>
                <input
                  id="ec2-rel"
                  type="text"
                  value={emergencyContact2Relationship}
                  onChange={(e) => setEmergencyContact2Relationship(e.target.value)}
                  placeholder="e.g., Aunt / Sibling"
                  className={`${inputBaseClass} ${getFieldBorder()}`}
                />
              </div>
            </div>
          </section>

          {/* 04 Supporting Documents */}
          <section className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm sm:p-7">
            <div className="border-b border-slate-100 pb-4">
              <p className="text-xs font-extrabold tracking-widest text-[#D4A537] uppercase">
                04 Supporting Documents
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Upload clear and readable files. Add scholarship proof when applicable.
              </p>
            </div>

            <div className="mt-5 space-y-4">
              <input
                ref={idPictureInputRef}
                type="file"
                accept=".jpg,.jpeg,.png"
                className="hidden"
                onChange={(e) => {
                  handleFileSelect(e.target.files?.[0], 'idPicture');
                  e.target.value = '';
                }}
              />
              <input
                ref={corInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                className="hidden"
                onChange={(e) => {
                  handleFileSelect(e.target.files?.[0], 'cor');
                  e.target.value = '';
                }}
              />
              <input
                ref={scholInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                className="hidden"
                onChange={(e) => {
                  handleFileSelect(e.target.files?.[0], 'scholarship');
                  e.target.value = '';
                }}
              />

              {/* Top 2-column upload grid */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Recent 1x1 ID picture */}
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#152852]">
                    Recent 1&times;1 ID picture <span className="text-rose-500">*</span>
                  </p>
                  {!idPictureFile ? (
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragTarget('idPicture');
                      }}
                      onDragLeave={() => setDragTarget(null)}
                      onDrop={(e) => handleDrop(e, 'idPicture')}
                      className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition ${
                        dragTarget === 'idPicture'
                          ? 'border-[#D4A537] bg-[#FFF8EB]'
                          : errors.idPictureFile
                          ? 'border-rose-300 bg-rose-50/40'
                          : 'border-slate-300 bg-[#FFF8EB]/50'
                      }`}
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#152852]/10 text-[#152852]">
                        <ImageIcon className="h-5 w-5" />
                      </div>
                      <p className="mt-2.5 text-xs font-semibold text-[#152852]">
                        JPG or PNG &middot; recent photo
                      </p>
                      <button
                        type="button"
                        onClick={() => idPictureInputRef.current?.click()}
                        className="mt-3 rounded-lg bg-[#D4A537] px-4 py-1.5 text-xs font-bold text-[#152852] shadow-2xs transition hover:bg-[#c2942c] cursor-pointer"
                      >
                        Choose file
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#152852]">
                            {idPictureFile.name}
                          </p>
                          <p className="text-[11px] text-emerald-700">1&times;1 ID picture attached</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIdPictureFile(null)}
                        aria-label="Remove 1x1 ID picture"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                        <span>Remove</span>
                      </button>
                    </div>
                  )}
                  {errors.idPictureFile && (
                    <p className="mt-1.5 text-xs font-medium text-rose-600">
                      {errors.idPictureFile}
                    </p>
                  )}
                </div>

                {/* Certificate of Registration (COR) */}
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#152852]">
                    Certificate of Registration (COR) <span className="text-rose-500">*</span>
                  </p>
                  {!corFile ? (
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragTarget('cor');
                      }}
                      onDragLeave={() => setDragTarget(null)}
                      onDrop={(e) => handleDrop(e, 'cor')}
                      className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition ${
                        dragTarget === 'cor'
                          ? 'border-[#D4A537] bg-[#FFF8EB]'
                          : errors.corFile
                          ? 'border-rose-300 bg-rose-50/40'
                          : 'border-slate-300 bg-[#FFF8EB]/50'
                      }`}
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#152852]/10 text-[#152852]">
                        <FileText className="h-5 w-5" />
                      </div>
                      <p className="mt-2.5 text-xs font-semibold text-[#152852]">
                        PDF, JPG or PNG
                      </p>
                      <button
                        type="button"
                        onClick={() => corInputRef.current?.click()}
                        className="mt-3 rounded-lg bg-[#D4A537] px-4 py-1.5 text-xs font-bold text-[#152852] shadow-2xs transition hover:bg-[#c2942c] cursor-pointer"
                      >
                        Choose file
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#152852]">{corFile.name}</p>
                          <p className="text-[11px] text-emerald-700">COR attached</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCorFile(null)}
                        aria-label="Remove COR file"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                        <span>Remove</span>
                      </button>
                    </div>
                  )}
                  {errors.corFile && (
                    <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.corFile}</p>
                  )}
                </div>
              </div>

              {/* Full-width Proof of Scholarship */}
              <div>
                <p className="mb-2 text-xs font-semibold text-[#152852]">
                  Proof of scholarship{' '}
                  {isScholar && <span className="text-rose-500">*</span>}
                </p>
                {!scholarshipFile ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragTarget('scholarship');
                    }}
                    onDragLeave={() => setDragTarget(null)}
                    onDrop={(e) => handleDrop(e, 'scholarship')}
                    className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition sm:flex-row sm:justify-between sm:text-left ${
                      dragTarget === 'scholarship'
                        ? 'border-[#D4A537] bg-[#FFF8EB]'
                        : errors.scholarshipFile
                        ? 'border-rose-300 bg-rose-50/40'
                        : 'border-slate-300 bg-[#FFF8EB]/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#152852]/10 text-[#152852]">
                        <UploadCloud className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[#152852]">
                          Required only if you selected a scholarship grant
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Accepted formats: PDF, JPG, JPEG, PNG
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => scholInputRef.current?.click()}
                      className="mt-3 rounded-lg bg-[#D4A537] px-4 py-1.5 text-xs font-bold text-[#152852] shadow-2xs transition hover:bg-[#c2942c] sm:mt-0 cursor-pointer"
                    >
                      Choose file
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#152852]">
                          {scholarshipFile.name}
                        </p>
                        <p className="text-[11px] text-emerald-700">Proof of scholarship attached</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setScholarshipFile(null)}
                      aria-label="Remove Proof of Scholarship file"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                      <span>Remove</span>
                    </button>
                  </div>
                )}
                {errors.scholarshipFile && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600">
                    {errors.scholarshipFile}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* 05 Parent / Guardian Consent */}
          <section className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm sm:p-7">
            <div className="border-b border-slate-100 pb-4">
              <p className="text-xs font-extrabold tracking-widest text-[#D4A537] uppercase">
                05 Parent / Guardian Consent
              </p>
              <p className="mt-1 text-sm text-slate-600">
                The parent or guardian must review the consent statement and upload a handwritten
                signature.
              </p>
            </div>

            <div className="mt-5 space-y-5">
              <blockquote className="rounded-xl border border-[#EFE6D2] bg-[#FFF8EB]/80 p-4 text-xs leading-relaxed font-medium text-[#152852]">
                &ldquo;I give permission for my son/daughter/ward to stay in the MSU at Naawan
                Dormitory during the specified period.&rdquo;
              </blockquote>

              <input
                ref={signatureInputRef}
                type="file"
                accept=".png,.jpg,.jpeg"
                className="hidden"
                onChange={(e) => {
                  handleFileSelect(e.target.files?.[0], 'signature');
                  e.target.value = '';
                }}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-start">
                <div>
                  <label
                    htmlFor="parent-guardian-name"
                    className="block text-xs font-semibold text-[#152852]"
                  >
                    Name of parent / guardian <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="parent-guardian-name"
                    type="text"
                    value={parentGuardianName}
                    onChange={(e) => {
                      setParentGuardianName(e.target.value);
                      if (errors.parentGuardianName)
                        setErrors((p) => ({ ...p, parentGuardianName: undefined }));
                    }}
                    placeholder="Enter parent or guardian full name"
                    className={`${inputBaseClass} ${getFieldBorder(errors.parentGuardianName)}`}
                  />
                  {errors.parentGuardianName && (
                    <p className="mt-1 text-xs font-medium text-rose-600">
                      {errors.parentGuardianName}
                    </p>
                  )}
                </div>

                <div>
                  <p className="block text-xs font-semibold text-[#152852]">
                    Parent / guardian signature <span className="text-rose-500">*</span>
                  </p>
                  {!parentGuardianSignatureFile ? (
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragTarget('signature');
                      }}
                      onDragLeave={() => setDragTarget(null)}
                      onDrop={(e) => handleDrop(e, 'signature')}
                      className={`mt-1.5 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-4 text-center transition ${
                        dragTarget === 'signature'
                          ? 'border-[#D4A537] bg-[#FFF8EB]'
                          : errors.parentGuardianSignatureFile
                          ? 'border-rose-300 bg-rose-50/40'
                          : 'border-slate-300 bg-[#FFF8EB]/50'
                      }`}
                    >
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#152852]/10 text-[#152852]">
                        <PenTool className="h-4 w-4" />
                      </div>
                      <p className="mt-2 text-[11px] font-medium leading-relaxed text-slate-600">
                        Upload a clear image of the handwritten parent / guardian signature.
                      </p>
                      <p className="mt-0.5 text-[10px] font-semibold text-slate-400">
                        PNG, JPG or JPEG &middot; Max 5 MB
                      </p>
                      <button
                        type="button"
                        onClick={() => signatureInputRef.current?.click()}
                        className="mt-3 rounded-lg bg-[#D4A537] px-4 py-1.5 text-xs font-bold text-[#152852] shadow-2xs transition hover:bg-[#c2942c] cursor-pointer"
                      >
                        Choose file
                      </button>
                    </div>
                  ) : (
                    <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#152852]">
                            {parentGuardianSignatureFile.name}
                          </p>
                          <p className="text-[11px] text-emerald-700">Signature attached</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setParentGuardianSignatureFile(null)}
                        aria-label="Remove signature image"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                        <span>Remove</span>
                      </button>
                    </div>
                  )}
                  {errors.parentGuardianSignatureFile && (
                    <p className="mt-1.5 text-xs font-medium text-rose-600">
                      {errors.parentGuardianSignatureFile}
                    </p>
                  )}
                </div>
              </div>

              <p className="rounded-xl border border-slate-200/80 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
                &ldquo;I hereby pledge to obey and observe the rules and regulations of the MSU
                Naawan Dormitory and to pay the rentals / fees in the manner prescribed by the
                proper authorities.&rdquo;
              </p>

              <div>
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={consentConfirmed}
                    onChange={(e) => {
                      setConsentConfirmed(e.target.checked);
                      if (e.target.checked && errors.consentConfirmed) {
                        setErrors((p) => ({ ...p, consentConfirmed: undefined }));
                      }
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#152852]"
                  />
                  <span className="text-sm leading-snug text-slate-700">
                    I confirm that the information provided is accurate.
                  </span>
                </label>
                {errors.consentConfirmed && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600">
                    {errors.consentConfirmed}
                  </p>
                )}
              </div>

              <div className="flex justify-end border-t border-slate-100 pt-5">
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4A537] px-6 py-3 text-xs font-extrabold tracking-wide text-[#152852] uppercase shadow-sm transition hover:bg-[#c2942c] sm:w-auto cursor-pointer"
                >
                  <span>SUBMIT APPLICATION</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Right Sticky Sidebar */}
        <aside className="lg:col-span-4 lg:sticky lg:top-28">
          <div className="space-y-6 rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <div>
              <p className="text-[11px] font-extrabold tracking-widest text-[#D4A537] uppercase">
                Before you apply
              </p>
              <h2 className="mt-1 text-lg font-bold text-[#152852]">Have these details ready</h2>
              <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
                <li className="flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4A537]" />
                  <span>Personal and school information</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4A537]" />
                  <span>Parent / guardian details</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4A537]" />
                  <span>Two emergency contacts</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4A537]" />
                  <span>Recent 1&times;1 ID picture</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4A537]" />
                  <span>COR and scholarship proof, if applicable</span>
                </li>
              </ul>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h3 className="text-sm font-bold text-[#152852]">What happens next?</h3>
              <ol className="mt-4 space-y-3.5">
                <li className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#152852] text-xs font-bold text-white">
                    1
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#152852]">Submit your application</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      The dormitory office receives your details.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#152852] text-xs font-bold text-white">
                    2
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#152852]">Application review</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Personnel review the submitted information and room availability.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#152852] text-xs font-bold text-white">
                    3
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#152852]">Room assignment</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Wait for official confirmation from the dormitory office.
                    </p>
                  </div>
                </li>
              </ol>
            </div>

            <div className="rounded-xl border border-[#EFE6D2] bg-[#FFF8EB] p-4">
              <div className="flex items-start gap-2.5">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#D4A537]" />
                <div>
                  <p className="text-xs font-bold text-[#152852]">For dormitory personnel only</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                    Endorsement, approval, accommodated room, beginning / ending dates, payment per
                    month, and remarks are completed by authorized dormitory personnel—not by the
                    applicant.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
