import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'tutor' | 'parent';
export type BillingScheme = 'per_bulan' | 'per_pertemuan';
export type StudentStatus = 'aktif' | 'cuti' | 'nonaktif';
export type AttendanceStatus = 'hadir' | 'izin' | 'sakit' | 'alpa';
export type TutorAttendanceStatus = 'hadir' | 'terlambat' | 'izin' | 'sakit';
export type TutorAttendanceMethod = 'qr_scan' | 'manual';
export type AssessmentType = 'latihan' | 'kuis' | 'evaluasi_bulanan' | 'tryout';
export type SppStatus = 'belum_lunas' | 'cicilan' | 'lunas';
export type PaymentMethod = 'tunai' | 'transfer' | 'qris' | 'belum_bayar';

export const FIELD_LIMITS = {
  bimbelName: 100,
  tagline: 180,
  city: 80,
  address: 250,
  whatsapp: 25,
  operatingHours: 120,
  description: 600,
  displayName: 100,
  email: 160,
  occupation: 100,
  notes: 400,
  programName: 100,
  level: 60,
  scheduleSummary: 160,
  subject: 120,
  bio: 400,
  gradeLevel: 50,
  schoolName: 100,
  topic: 200,
  title: 120,
  feedback: 500,
  periodLabel: 80,
  summary: 600,
  recommendation: 500,
  sppNotes: 300,
  sessionNote: 300,
} as const;

export interface BimbelSettings {
  id?: string;
  bimbelName: string;
  tagline: string;
  city: string;
  address: string;
  adminWhatsapp: string;
  operatingHours: string;
  description: string;
  updatedAt?: Timestamp;
}

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  whatsapp: string;
  address: string;
  occupation: string;
  notes: string;
  tutorId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RoleAssignment {
  id: string;
  email: string;
  role: UserRole;
  name: string;
  whatsapp: string;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Program {
  id: string;
  name: string;
  level: string;
  description: string;
  billingScheme: BillingScheme;
  feeAmount: number;
  sessionsCount: number;
  scheduleSummary: string;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Tutor {
  id: string;
  name: string;
  subject: string;
  whatsapp: string;
  email: string;
  bio: string;
  schedule: string;
  active: boolean;
  userId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TutorCard {
  id: string;
  name: string;
  subject: string;
  bio: string;
  schedule: string;
  active: boolean;
  updatedAt?: Timestamp;
}

export interface Student {
  id: string;
  name: string;
  gradeLevel: string;
  schoolName: string;
  programId: string;
  programName: string;
  tutorId: string;
  tutorName: string;
  tutorWhatsapp: string;
  parentName: string;
  parentEmail: string;
  parentUid: string;
  parentWhatsapp: string;
  billingScheme: BillingScheme;
  sppAmount: number;
  status: StudentStatus;
  notes: string;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  programId: string;
  programName: string;
  tutorId: string;
  tutorName: string;
  parentEmail: string;
  parentUid: string;
  date: string;
  status: AttendanceStatus;
  topic: string;
  notes: string;
  recordedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TutorAttendanceRecord {
  id: string;
  tutorId: string;
  tutorName: string;
  tutorEmail: string;
  subject: string;
  date: string;
  checkInTime: string;
  status: TutorAttendanceStatus;
  method: TutorAttendanceMethod;
  sessionNote: string;
  recordedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AssessmentRecord {
  id: string;
  studentId: string;
  studentName: string;
  programId: string;
  programName: string;
  tutorId: string;
  tutorName: string;
  parentEmail: string;
  parentUid: string;
  subject: string;
  assessmentType: AssessmentType;
  title: string;
  score: number;
  maxScore: number;
  date: string;
  feedback: string;
  recordedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ProgressReport {
  id: string;
  studentId: string;
  studentName: string;
  programId: string;
  programName: string;
  tutorId: string;
  tutorName: string;
  parentEmail: string;
  parentUid: string;
  periodLabel: string;
  date: string;
  comprehensionRating: number;
  participationRating: number;
  disciplineRating: number;
  summary: string;
  recommendation: string;
  recordedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SppRecord {
  id: string;
  studentId: string;
  studentName: string;
  programId: string;
  programName: string;
  tutorId: string;
  tutorName: string;
  parentEmail: string;
  parentUid: string;
  billingScheme: BillingScheme;
  periodLabel: string;
  dueDate: string;
  amountDue: number;
  amountPaid: number;
  status: SppStatus;
  paidDate: string;
  paymentMethod: PaymentMethod;
  notes: string;
  recordedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type WorkspaceTab =
  | 'overview'
  | 'students'
  | 'attendance'
  | 'tutorAttendance'
  | 'assessments'
  | 'progress'
  | 'spp'
  | 'programs'
  | 'tutors'
  | 'settings'
  | 'profile';
