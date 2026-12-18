import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  emailToAssignmentId,
  formatDateId,
  formatMonthId,
  generateDocId,
  sanitizeText,
  sanitizeWhatsapp,
  todayIsoDate,
} from '../lib/utils';

export class DuplicateRecordError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DuplicateRecordError';
  }
}
import {
  AssessmentRecord,
  AttendanceRecord,
  BillingScheme,
  BimbelSettings,
  FIELD_LIMITS,
  Program,
  ProgressReport,
  RoleAssignment,
  SppRecord,
  Student,
  Tutor,
  TutorAttendanceRecord,
  TutorCard,
  UserAccount,
  UserRole,
} from '../types/bimbel';

export const DEFAULT_BIMBEL_SETTINGS: BimbelSettings = {
  bimbelName: 'Bimble Easy',
  tagline: 'Belajar jadi seru dan mudah untuk jenjang Pra Calistung, TK, SD, hingga SMP.',
  city: 'Kota Cirebon',
  address: 'Jl. Perjuangan, Kesambi',
  adminWhatsapp: '081323768698',
  operatingHours: 'Senin - Sabtu, 08.30 - 19.00 WIB',
  description:
    'Bimble Easy menghadirkan pendampingan belajar yang ceria dan terarah untuk Pra Calistung, TK, SD, dan SMP dengan laporan absensi harian, penilaian, perkembangan anak, serta pembukuan SPP yang transparan.',
};

// --- Public Settings & Catalog ---
export async function fetchBimbelSettings(): Promise<BimbelSettings> {
  const path = 'settings/bimbel';
  try {
    const snap = await getDoc(doc(db, 'settings', 'bimbel'));
    if (snap.exists()) {
      const data = snap.data() as BimbelSettings;
      const isLegacyAddress = data.address === 'Jl. Pendidikan No. 14, Kebayoran Baru';
      const isLegacyCity = data.city === 'Jakarta Selatan';
      const isLegacyWa = data.adminWhatsapp === '081234567890';
      return {
        id: snap.id,
        ...data,
        address: isLegacyAddress ? DEFAULT_BIMBEL_SETTINGS.address : data.address,
        city: isLegacyCity ? DEFAULT_BIMBEL_SETTINGS.city : data.city,
        adminWhatsapp: isLegacyWa ? DEFAULT_BIMBEL_SETTINGS.adminWhatsapp : data.adminWhatsapp,
      };
    }
    return DEFAULT_BIMBEL_SETTINGS;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveBimbelSettings(
  input: Omit<BimbelSettings, 'id' | 'updatedAt'>
): Promise<void> {
  const path = 'settings/bimbel';
  try {
    await setDoc(doc(db, 'settings', 'bimbel'), {
      bimbelName: sanitizeText(input.bimbelName, FIELD_LIMITS.bimbelName) || 'Bimble Easy',
      tagline: sanitizeText(input.tagline, FIELD_LIMITS.tagline),
      city: sanitizeText(input.city, FIELD_LIMITS.city),
      address: sanitizeText(input.address, FIELD_LIMITS.address),
      adminWhatsapp: sanitizeWhatsapp(input.adminWhatsapp),
      operatingHours: sanitizeText(input.operatingHours, FIELD_LIMITS.operatingHours),
      description: sanitizeText(input.description, FIELD_LIMITS.description),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPrograms(): Promise<Program[]> {
  const path = 'programs';
  try {
    const q = query(collection(db, path), orderBy('name', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Program, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveProgram(
  input: Omit<Program, 'id' | 'createdAt' | 'updatedAt'>,
  existingProgram?: Program | null
): Promise<string> {
  const id = existingProgram?.id || generateDocId('prog');
  const path = `programs/${id}`;
  try {
    if (existingProgram) {
      await updateDoc(doc(db, 'programs', id), {
        name: sanitizeText(input.name, FIELD_LIMITS.programName),
        level: sanitizeText(input.level, FIELD_LIMITS.level),
        description: sanitizeText(input.description, FIELD_LIMITS.description),
        billingScheme: input.billingScheme,
        feeAmount: Math.max(0, Number(input.feeAmount) || 0),
        sessionsCount: Math.min(100, Math.max(1, Number(input.sessionsCount) || 1)),
        scheduleSummary: sanitizeText(input.scheduleSummary, FIELD_LIMITS.scheduleSummary),
        active: Boolean(input.active),
        createdAt: existingProgram.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'programs', id), {
        name: sanitizeText(input.name, FIELD_LIMITS.programName),
        level: sanitizeText(input.level, FIELD_LIMITS.level),
        description: sanitizeText(input.description, FIELD_LIMITS.description),
        billingScheme: input.billingScheme,
        feeAmount: Math.max(0, Number(input.feeAmount) || 0),
        sessionsCount: Math.min(100, Math.max(1, Number(input.sessionsCount) || 1)),
        scheduleSummary: sanitizeText(input.scheduleSummary, FIELD_LIMITS.scheduleSummary),
        active: Boolean(input.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingProgram ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeProgram(programId: string): Promise<void> {
  const path = `programs/${programId}`;
  try {
    await deleteDoc(doc(db, 'programs', programId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Public Tutor Cards ---
export async function fetchTutorCards(): Promise<TutorCard[]> {
  const path = 'tutorCards';
  try {
    const q = query(collection(db, path), orderBy('name', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TutorCard, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// --- Tutors (Admin & Tutor only) ---
export async function fetchTutors(): Promise<Tutor[]> {
  const path = 'tutors';
  try {
    const q = query(collection(db, path), orderBy('name', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Tutor, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveTutor(
  input: Omit<Tutor, 'id' | 'createdAt' | 'updatedAt'>,
  currentUid: string,
  isAdminUser: boolean,
  existingTutor?: Tutor | null
): Promise<string> {
  const id = existingTutor?.id || generateDocId('tutor');
  const path = `tutors/${id}`;
  const cleanName = sanitizeText(input.name, FIELD_LIMITS.displayName);
  const cleanSubject = sanitizeText(input.subject, FIELD_LIMITS.subject);
  const cleanWhatsapp = sanitizeWhatsapp(input.whatsapp);
  const cleanEmail = sanitizeText(input.email, FIELD_LIMITS.email).toLowerCase();
  const cleanBio = sanitizeText(input.bio, FIELD_LIMITS.bio);
  const cleanSchedule = sanitizeText(input.schedule, FIELD_LIMITS.scheduleSummary);

  try {
    if (existingTutor) {
      if (isAdminUser) {
        await updateDoc(doc(db, 'tutors', id), {
          name: cleanName,
          subject: cleanSubject,
          whatsapp: cleanWhatsapp,
          email: cleanEmail,
          bio: cleanBio,
          schedule: cleanSchedule,
          active: Boolean(input.active),
          userId: sanitizeText(input.userId, 128),
          createdAt: existingTutor.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'tutors', id), {
          name: cleanName,
          subject: cleanSubject,
          whatsapp: cleanWhatsapp,
          bio: cleanBio,
          schedule: cleanSchedule,
          userId: currentUid,
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      await setDoc(doc(db, 'tutors', id), {
        name: cleanName,
        subject: cleanSubject,
        whatsapp: cleanWhatsapp,
        email: cleanEmail,
        bio: cleanBio,
        schedule: cleanSchedule,
        active: Boolean(input.active),
        userId: sanitizeText(input.userId, 128),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await setDoc(doc(db, 'tutorCards', id), {
      name: cleanName,
      subject: cleanSubject,
      bio: cleanBio,
      schedule: cleanSchedule,
      active: existingTutor && !isAdminUser ? existingTutor.active : Boolean(input.active),
      updatedAt: serverTimestamp(),
    });

    if (isAdminUser && cleanEmail.includes('@')) {
      const assignId = emailToAssignmentId(cleanEmail);
      const assignRef = doc(db, 'roleAssignments', assignId);
      const existingAssign = await getDoc(assignRef);
      if (existingAssign.exists()) {
        await updateDoc(assignRef, {
          role: 'tutor',
          name: cleanName,
          whatsapp: cleanWhatsapp,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(assignRef, {
          email: cleanEmail,
          role: 'tutor',
          name: cleanName,
          whatsapp: cleanWhatsapp,
          createdBy: currentUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    return id;
  } catch (error) {
    handleFirestoreError(error, existingTutor ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeTutor(tutorId: string): Promise<void> {
  const path = `tutors/${tutorId}`;
  try {
    await deleteDoc(doc(db, 'tutors', tutorId));
    await deleteDoc(doc(db, 'tutorCards', tutorId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Users & Role Assignments ---
export async function fetchAllUsers(): Promise<UserAccount[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), orderBy('displayName', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserAccount);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchRoleAssignments(): Promise<RoleAssignment[]> {
  const path = 'roleAssignments';
  try {
    const q = query(collection(db, path), orderBy('email', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RoleAssignment, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function ensureTutorProfileForAccount(input: {
  email: string;
  displayName: string;
  whatsapp?: string;
  uid?: string;
}): Promise<string> {
  const cleanEmail = sanitizeText(input.email, FIELD_LIMITS.email).toLowerCase();
  const cleanUid = sanitizeText(input.uid || '', 128);
  const rawName = sanitizeText(
    input.displayName || cleanEmail.split('@')[0] || 'Tutor Bimble Easy',
    FIELD_LIMITS.displayName
  );
  const cleanName = rawName.length >= 2 ? rawName : `${rawName} Tutor`;
  const cleanWhatsapp = sanitizeWhatsapp(input.whatsapp || '');
  const path = 'tutors/auto';

  try {
    if (cleanEmail) {
      const byEmailSnap = await getDocs(
        query(collection(db, 'tutors'), where('email', '==', cleanEmail), limit(1))
      );
      if (!byEmailSnap.empty) {
        const docSnap = byEmailSnap.docs[0];
        const data = docSnap.data() as Tutor;
        if (cleanUid && !data.userId) {
          await updateDoc(doc(db, 'tutors', docSnap.id), {
            userId: cleanUid,
            updatedAt: serverTimestamp(),
          });
        }
        return docSnap.id;
      }
    }

    if (cleanUid) {
      const byUidSnap = await getDocs(
        query(collection(db, 'tutors'), where('userId', '==', cleanUid), limit(1))
      );
      if (!byUidSnap.empty) {
        return byUidSnap.docs[0].id;
      }
    }

    const id = generateDocId('tutor');
    await setDoc(doc(db, 'tutors', id), {
      name: cleanName,
      subject: 'Pengajar Bimbel',
      whatsapp: cleanWhatsapp,
      email: cleanEmail,
      bio: 'Pengajar aktif Bimble Easy.',
      schedule: 'Sesuai jadwal bimbel',
      active: true,
      userId: cleanUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'tutorCards', id), {
      name: cleanName,
      subject: 'Pengajar Bimbel',
      bio: 'Pengajar aktif Bimble Easy.',
      schedule: 'Sesuai jadwal bimbel',
      active: true,
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveRoleAssignment(
  email: string,
  role: UserRole,
  name: string,
  whatsapp: string,
  adminUid: string
): Promise<void> {
  const cleanEmail = sanitizeText(email, FIELD_LIMITS.email).toLowerCase();
  const id = emailToAssignmentId(cleanEmail);
  const path = `roleAssignments/${id}`;
  try {
    const ref = doc(db, 'roleAssignments', id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        role,
        name: sanitizeText(name, FIELD_LIMITS.displayName),
        whatsapp: sanitizeWhatsapp(whatsapp),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        email: cleanEmail,
        role,
        name: sanitizeText(name, FIELD_LIMITS.displayName),
        whatsapp: sanitizeWhatsapp(whatsapp),
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    if (role === 'tutor' && cleanEmail) {
      await ensureTutorProfileForAccount({
        email: cleanEmail,
        displayName: name || cleanEmail.split('@')[0] || 'Tutor',
        whatsapp,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeRoleAssignment(assignmentId: string): Promise<void> {
  const path = `roleAssignments/${assignmentId}`;
  try {
    await deleteDoc(doc(db, 'roleAssignments', assignmentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateUserRoleByAdmin(
  targetUser: UserAccount,
  newRole: UserRole
): Promise<void> {
  const path = `users/${targetUser.uid}`;
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), {
      role: newRole,
      updatedAt: serverTimestamp(),
    });
    if (newRole === 'admin') {
      await setDoc(doc(db, 'admins', targetUser.uid), {
        uid: targetUser.uid,
        email: targetUser.email.toLowerCase(),
        displayName: targetUser.displayName,
        createdAt: serverTimestamp(),
      });
    } else {
      const adminSnap = await getDoc(doc(db, 'admins', targetUser.uid));
      if (adminSnap.exists()) {
        await deleteDoc(doc(db, 'admins', targetUser.uid));
      }
      if (newRole === 'tutor') {
        await ensureTutorProfileForAccount({
          email: targetUser.email,
          displayName: targetUser.displayName,
          whatsapp: targetUser.whatsapp,
          uid: targetUser.uid,
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateOwnProfile(
  uid: string,
  input: {
    displayName: string;
    whatsapp: string;
    address: string;
    occupation: string;
    notes: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: sanitizeText(input.displayName, FIELD_LIMITS.displayName),
      whatsapp: sanitizeWhatsapp(input.whatsapp),
      address: sanitizeText(input.address, FIELD_LIMITS.address),
      occupation: sanitizeText(input.occupation, FIELD_LIMITS.occupation),
      notes: sanitizeText(input.notes, FIELD_LIMITS.notes),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Students ---
export async function fetchStudents(role: UserRole, userEmail: string): Promise<Student[]> {
  const path = 'students';
  try {
    const q =
      role === 'parent'
        ? query(
            collection(db, path),
            where('parentEmail', '==', userEmail.toLowerCase()),
            limit(50)
          )
        : query(collection(db, path), orderBy('name', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Student, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveStudent(
  input: Omit<Student, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  currentUid: string,
  existingStudent?: Student | null
): Promise<string> {
  const id = existingStudent?.id || generateDocId('stu');
  const path = `students/${id}`;
  try {
    const payload = {
      name: sanitizeText(input.name, FIELD_LIMITS.displayName),
      gradeLevel: sanitizeText(input.gradeLevel, FIELD_LIMITS.gradeLevel),
      schoolName: sanitizeText(input.schoolName, FIELD_LIMITS.schoolName),
      programId: sanitizeText(input.programId, 128),
      programName: sanitizeText(input.programName, FIELD_LIMITS.programName),
      tutorId: sanitizeText(input.tutorId, 128),
      tutorName: sanitizeText(input.tutorName, FIELD_LIMITS.displayName),
      tutorWhatsapp: sanitizeWhatsapp(input.tutorWhatsapp),
      parentName: sanitizeText(input.parentName, FIELD_LIMITS.displayName),
      parentEmail: sanitizeText(input.parentEmail, FIELD_LIMITS.email).toLowerCase(),
      parentUid: sanitizeText(input.parentUid || '', 128),
      parentWhatsapp: sanitizeWhatsapp(input.parentWhatsapp),
      billingScheme: input.billingScheme,
      sppAmount: Math.max(0, Number(input.sppAmount) || 0),
      status: input.status,
      notes: sanitizeText(input.notes, FIELD_LIMITS.notes),
      createdBy: existingStudent ? existingStudent.createdBy : currentUid,
      createdAt: existingStudent?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (existingStudent) {
      await updateDoc(doc(db, 'students', id), payload);
    } else {
      await setDoc(doc(db, 'students', id), payload);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingStudent ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeStudent(studentId: string): Promise<void> {
  const path = `students/${studentId}`;
  try {
    await deleteDoc(doc(db, 'students', studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Attendance ---
export async function fetchAttendance(
  role: UserRole,
  userEmail: string
): Promise<AttendanceRecord[]> {
  const path = 'attendance';
  try {
    const q =
      role === 'parent'
        ? query(
            collection(db, path),
            where('parentEmail', '==', userEmail.toLowerCase()),
            limit(200)
          )
        : query(collection(db, path), orderBy('date', 'desc'), limit(500));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AttendanceRecord, 'id'>),
    }));
    return items.sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAttendance(
  student: Student,
  input: {
    date: string;
    status: AttendanceRecord['status'];
    topic: string;
    notes: string;
  },
  currentUid: string,
  existingRecord?: AttendanceRecord | null
): Promise<string> {
  const id = existingRecord?.id || generateDocId('att');
  const path = `attendance/${id}`;
  try {
    if (!existingRecord) {
      const existingSnap = await getDocs(
        query(collection(db, 'attendance'), where('studentId', '==', student.id), limit(120))
      );
      const duplicate = existingSnap.docs.find(
        (d) => (d.data() as AttendanceRecord).date === input.date
      );
      if (duplicate) {
        throw new DuplicateRecordError(
          `${student.name} sudah diabsen pada ${formatDateId(input.date)}. Gunakan tombol Edit pada baris tersebut jika ingin mengubah absensi.`
        );
      }
    }

    const payload = {
      studentId: student.id,
      studentName: sanitizeText(student.name, FIELD_LIMITS.displayName),
      programId: student.programId,
      programName: sanitizeText(student.programName, FIELD_LIMITS.programName),
      tutorId: student.tutorId,
      tutorName: sanitizeText(student.tutorName, FIELD_LIMITS.displayName),
      parentEmail: sanitizeText(student.parentEmail, FIELD_LIMITS.email).toLowerCase(),
      parentUid: student.parentUid || '',
      date: input.date,
      status: input.status,
      topic: sanitizeText(input.topic, FIELD_LIMITS.topic),
      notes: sanitizeText(input.notes, FIELD_LIMITS.notes),
      recordedBy: existingRecord ? existingRecord.recordedBy : currentUid,
      createdAt: existingRecord?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (existingRecord) {
      await updateDoc(doc(db, 'attendance', id), payload);
    } else {
      await setDoc(doc(db, 'attendance', id), payload);
    }
    return id;
  } catch (error) {
    if (error instanceof DuplicateRecordError) throw error;
    handleFirestoreError(error, existingRecord ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveBatchAttendance(
  entries: Array<{
    student: Student;
    status: AttendanceRecord['status'];
    notes: string;
  }>,
  date: string,
  topic: string,
  currentUid: string
): Promise<void> {
  if (entries.length === 0) return;
  const path = 'attendance/batch';
  try {
    const existingDateSnap = await getDocs(
      query(collection(db, 'attendance'), where('date', '==', date), limit(150))
    );
    const alreadyRecordedIds = new Set(
      existingDateSnap.docs.map((d) => (d.data() as AttendanceRecord).studentId)
    );
    const newEntries = entries.filter((e) => !alreadyRecordedIds.has(e.student.id));
    if (newEntries.length === 0) {
      throw new DuplicateRecordError(
        `Semua siswa terpilih sudah diabsen pada ${formatDateId(date)}. Tidak ada data ganda yang dibuat.`
      );
    }

    const batch = writeBatch(db);
    const now = serverTimestamp();
    for (const entry of newEntries.slice(0, 50)) {
      const id = generateDocId('att');
      batch.set(doc(db, 'attendance', id), {
        studentId: entry.student.id,
        studentName: sanitizeText(entry.student.name, FIELD_LIMITS.displayName),
        programId: entry.student.programId,
        programName: sanitizeText(entry.student.programName, FIELD_LIMITS.programName),
        tutorId: entry.student.tutorId,
        tutorName: sanitizeText(entry.student.tutorName, FIELD_LIMITS.displayName),
        parentEmail: sanitizeText(entry.student.parentEmail, FIELD_LIMITS.email).toLowerCase(),
        parentUid: entry.student.parentUid || '',
        date,
        status: entry.status,
        topic: sanitizeText(topic, FIELD_LIMITS.topic),
        notes: sanitizeText(entry.notes, FIELD_LIMITS.notes),
        recordedBy: currentUid,
        createdAt: now,
        updatedAt: now,
      });
    }
    await batch.commit();
  } catch (error) {
    if (error instanceof DuplicateRecordError) throw error;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeAttendance(attendanceId: string): Promise<void> {
  const path = `attendance/${attendanceId}`;
  try {
    await deleteDoc(doc(db, 'attendance', attendanceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Tutor Attendance (QR Scan & Manual) ---
export async function fetchTutorAttendance(
  role: UserRole,
  userEmail: string
): Promise<TutorAttendanceRecord[]> {
  const path = 'tutorAttendance';
  if (role === 'parent') return [];
  try {
    const q =
      role === 'tutor'
        ? query(
            collection(db, path),
            where('tutorEmail', '==', userEmail.toLowerCase()),
            limit(300)
          )
        : query(collection(db, path), orderBy('date', 'desc'), limit(500));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TutorAttendanceRecord, 'id'>),
    }));
    return items.sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return b.checkInTime.localeCompare(a.checkInTime);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveTutorAttendance(
  tutor: Tutor,
  input: {
    date: string;
    checkInTime: string;
    status: TutorAttendanceRecord['status'];
    method: TutorAttendanceRecord['method'];
    sessionNote: string;
  },
  currentUid: string,
  isAdminUser: boolean,
  existingRecord?: TutorAttendanceRecord | null,
  currentUserEmail?: string
): Promise<string> {
  const id = existingRecord?.id || generateDocId('tatt');
  const path = `tutorAttendance/${id}`;
  const resolvedTutorEmail = (
    !isAdminUser && currentUserEmail
      ? currentUserEmail
      : tutor.email || currentUserEmail || ''
  )
    .trim()
    .toLowerCase();

  try {
    if (existingRecord) {
      if (isAdminUser) {
        await updateDoc(doc(db, 'tutorAttendance', id), {
          tutorId: existingRecord.tutorId,
          tutorName: sanitizeText(tutor.name, FIELD_LIMITS.displayName) || existingRecord.tutorName,
          tutorEmail: sanitizeText(resolvedTutorEmail, FIELD_LIMITS.email).toLowerCase(),
          subject: sanitizeText(tutor.subject, FIELD_LIMITS.subject),
          date: input.date,
          checkInTime: sanitizeText(input.checkInTime, 10),
          status: input.status,
          method: input.method,
          sessionNote: sanitizeText(input.sessionNote, FIELD_LIMITS.sessionNote),
          recordedBy: existingRecord.recordedBy,
          createdAt: existingRecord.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'tutorAttendance', id), {
          checkInTime: sanitizeText(input.checkInTime, 10),
          status: input.status,
          sessionNote: sanitizeText(input.sessionNote, FIELD_LIMITS.sessionNote),
          updatedAt: serverTimestamp(),
        });
      }
      return id;
    }

    if (!existingRecord) {
      const dupQuery = isAdminUser
        ? query(collection(db, 'tutorAttendance'), where('tutorId', '==', tutor.id), limit(100))
        : query(
            collection(db, 'tutorAttendance'),
            where('tutorEmail', '==', resolvedTutorEmail),
            limit(100)
          );
      const dupSnap = await getDocs(dupQuery);
      const existingToday = dupSnap.docs
        .map((d) => d.data() as TutorAttendanceRecord)
        .find((r) => r.date === input.date && r.tutorId === tutor.id);
      if (existingToday) {
        throw new DuplicateRecordError(
          `${tutor.name} sudah tercatat absen pada ${formatDateId(input.date)} (${existingToday.checkInTime} WIB). Tidak perlu absen ulang agar data tidak ganda.`
        );
      }
    }

    await setDoc(doc(db, 'tutorAttendance', id), {
      tutorId: tutor.id,
      tutorName: sanitizeText(tutor.name, FIELD_LIMITS.displayName),
      tutorEmail: sanitizeText(resolvedTutorEmail, FIELD_LIMITS.email).toLowerCase(),
      subject: sanitizeText(tutor.subject, FIELD_LIMITS.subject),
      date: input.date,
      checkInTime: sanitizeText(input.checkInTime, 10),
      status: input.status,
      method: input.method,
      sessionNote: sanitizeText(input.sessionNote, FIELD_LIMITS.sessionNote),
      recordedBy: currentUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    if (error instanceof DuplicateRecordError) throw error;
    handleFirestoreError(error, existingRecord ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeTutorAttendance(tutorAttendanceId: string): Promise<void> {
  const path = `tutorAttendance/${tutorAttendanceId}`;
  try {
    await deleteDoc(doc(db, 'tutorAttendance', tutorAttendanceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Assessments ---
export async function fetchAssessments(
  role: UserRole,
  userEmail: string
): Promise<AssessmentRecord[]> {
  const path = 'assessments';
  try {
    const q =
      role === 'parent'
        ? query(
            collection(db, path),
            where('parentEmail', '==', userEmail.toLowerCase()),
            limit(80)
          )
        : query(collection(db, path), orderBy('date', 'desc'), limit(120));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AssessmentRecord, 'id'>),
    }));
    return items.sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAssessment(
  student: Student,
  input: {
    subject: string;
    assessmentType: AssessmentRecord['assessmentType'];
    title: string;
    score: number;
    maxScore: number;
    date: string;
    feedback: string;
  },
  currentUid: string,
  existingRecord?: AssessmentRecord | null
): Promise<string> {
  const id = existingRecord?.id || generateDocId('nilai');
  const path = `assessments/${id}`;
  const cleanSubject = sanitizeText(input.subject, FIELD_LIMITS.subject);
  const cleanTitle = sanitizeText(input.title, FIELD_LIMITS.title);
  try {
    if (!existingRecord) {
      const existingSnap = await getDocs(
        query(collection(db, 'assessments'), where('studentId', '==', student.id), limit(120))
      );
      const duplicate = existingSnap.docs
        .map((d) => d.data() as AssessmentRecord)
        .find(
          (a) =>
            a.date === input.date &&
            a.subject.trim().toLowerCase() === cleanSubject.toLowerCase() &&
            a.title.trim().toLowerCase() === cleanTitle.toLowerCase()
        );
      if (duplicate) {
        throw new DuplicateRecordError(
          `Nilai "${cleanTitle}" (${cleanSubject}) untuk ${student.name} pada ${formatDateId(input.date)} sudah tercatat (Done). Gunakan Edit untuk memperbarui nilai.`
        );
      }
    }

    const payload = {
      studentId: student.id,
      studentName: sanitizeText(student.name, FIELD_LIMITS.displayName),
      programId: student.programId,
      programName: sanitizeText(student.programName, FIELD_LIMITS.programName),
      tutorId: student.tutorId,
      tutorName: sanitizeText(student.tutorName, FIELD_LIMITS.displayName),
      parentEmail: sanitizeText(student.parentEmail, FIELD_LIMITS.email).toLowerCase(),
      parentUid: student.parentUid || '',
      subject: cleanSubject,
      assessmentType: input.assessmentType,
      title: cleanTitle,
      score: Math.min(1000, Math.max(0, Number(input.score) || 0)),
      maxScore: Math.min(1000, Math.max(1, Number(input.maxScore) || 100)),
      date: input.date,
      feedback: sanitizeText(input.feedback, FIELD_LIMITS.feedback),
      recordedBy: existingRecord ? existingRecord.recordedBy : currentUid,
      createdAt: existingRecord?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (existingRecord) {
      await updateDoc(doc(db, 'assessments', id), payload);
    } else {
      await setDoc(doc(db, 'assessments', id), payload);
    }
    return id;
  } catch (error) {
    if (error instanceof DuplicateRecordError) throw error;
    handleFirestoreError(error, existingRecord ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeAssessment(assessmentId: string): Promise<void> {
  const path = `assessments/${assessmentId}`;
  try {
    await deleteDoc(doc(db, 'assessments', assessmentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Progress Reports ---
export async function fetchProgressReports(
  role: UserRole,
  userEmail: string
): Promise<ProgressReport[]> {
  const path = 'progressReports';
  try {
    const q =
      role === 'parent'
        ? query(
            collection(db, path),
            where('parentEmail', '==', userEmail.toLowerCase()),
            limit(60)
          )
        : query(collection(db, path), orderBy('date', 'desc'), limit(100));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ProgressReport, 'id'>),
    }));
    return items.sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveProgressReport(
  student: Student,
  input: {
    periodLabel: string;
    date: string;
    comprehensionRating: number;
    participationRating: number;
    disciplineRating: number;
    summary: string;
    recommendation: string;
  },
  currentUid: string,
  existingRecord?: ProgressReport | null
): Promise<string> {
  const id = existingRecord?.id || generateDocId('prog_rep');
  const path = `progressReports/${id}`;
  const cleanPeriod = sanitizeText(input.periodLabel, FIELD_LIMITS.periodLabel);
  const clampRating = (n: number) => Math.min(5, Math.max(1, Math.round(Number(n) || 3)));
  try {
    if (!existingRecord) {
      const existingSnap = await getDocs(
        query(collection(db, 'progressReports'), where('studentId', '==', student.id), limit(100))
      );
      const targetMonth = input.date.slice(0, 7);
      const duplicate = existingSnap.docs
        .map((d) => d.data() as ProgressReport)
        .find(
          (r) =>
            r.date.slice(0, 7) === targetMonth &&
            r.periodLabel.trim().toLowerCase() === cleanPeriod.toLowerCase()
        );
      if (duplicate) {
        throw new DuplicateRecordError(
          `Laporan perkembangan ${student.name} untuk periode "${cleanPeriod}" sudah dibuat (Done). Gunakan tombol Edit jika ingin memperbaruinya.`
        );
      }
    }

    const payload = {
      studentId: student.id,
      studentName: sanitizeText(student.name, FIELD_LIMITS.displayName),
      programId: student.programId,
      programName: sanitizeText(student.programName, FIELD_LIMITS.programName),
      tutorId: student.tutorId,
      tutorName: sanitizeText(student.tutorName, FIELD_LIMITS.displayName),
      parentEmail: sanitizeText(student.parentEmail, FIELD_LIMITS.email).toLowerCase(),
      parentUid: student.parentUid || '',
      periodLabel: cleanPeriod,
      date: input.date,
      comprehensionRating: clampRating(input.comprehensionRating),
      participationRating: clampRating(input.participationRating),
      disciplineRating: clampRating(input.disciplineRating),
      summary: sanitizeText(input.summary, FIELD_LIMITS.summary),
      recommendation: sanitizeText(input.recommendation, FIELD_LIMITS.recommendation),
      recordedBy: existingRecord ? existingRecord.recordedBy : currentUid,
      createdAt: existingRecord?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (existingRecord) {
      await updateDoc(doc(db, 'progressReports', id), payload);
    } else {
      await setDoc(doc(db, 'progressReports', id), payload);
    }
    return id;
  } catch (error) {
    if (error instanceof DuplicateRecordError) throw error;
    handleFirestoreError(error, existingRecord ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeProgressReport(reportId: string): Promise<void> {
  const path = `progressReports/${reportId}`;
  try {
    await deleteDoc(doc(db, 'progressReports', reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- SPP Records ---
export async function fetchSppRecords(role: UserRole, userEmail: string): Promise<SppRecord[]> {
  const path = 'sppRecords';
  try {
    const q =
      role === 'parent'
        ? query(
            collection(db, path),
            where('parentEmail', '==', userEmail.toLowerCase()),
            limit(80)
          )
        : query(collection(db, path), orderBy('dueDate', 'desc'), limit(120));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SppRecord, 'id'>),
    }));
    return items.sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSppRecord(
  student: Student,
  input: {
    billingScheme: SppRecord['billingScheme'];
    periodLabel: string;
    dueDate: string;
    amountDue: number;
    amountPaid: number;
    status: SppRecord['status'];
    paidDate: string;
    paymentMethod: SppRecord['paymentMethod'];
    notes: string;
  },
  currentUid: string,
  existingRecord?: SppRecord | null
): Promise<string> {
  const id = existingRecord?.id || generateDocId('spp');
  const path = `sppRecords/${id}`;
  const cleanPeriod = sanitizeText(input.periodLabel, FIELD_LIMITS.periodLabel);
  const targetMonth = input.dueDate.slice(0, 7);
  try {
    if (!existingRecord) {
      const existingSnap = await getDocs(
        query(collection(db, 'sppRecords'), where('studentId', '==', student.id), limit(120))
      );
      const studentRecords = existingSnap.docs.map((d) => d.data() as SppRecord);
      const duplicate =
        input.billingScheme === 'per_bulan'
          ? studentRecords.find(
              (r) => r.billingScheme === 'per_bulan' && r.dueDate.slice(0, 7) === targetMonth
            )
          : studentRecords.find(
              (r) =>
                r.dueDate.slice(0, 7) === targetMonth &&
                r.periodLabel.trim().toLowerCase() === cleanPeriod.toLowerCase()
            );

      if (duplicate) {
        if (duplicate.status === 'lunas') {
          throw new DuplicateRecordError(
            input.billingScheme === 'per_bulan'
              ? `SPP ${student.name} bulan ${formatMonthId(targetMonth)} sudah LUNAS (Done), tidak dapat diinput lagi.`
              : `Pembayaran ${cleanPeriod} untuk ${student.name} sudah LUNAS (Done), tidak dapat diinput lagi.`
          );
        }
        throw new DuplicateRecordError(
          input.billingScheme === 'per_bulan'
            ? `Tagihan SPP ${student.name} bulan ${formatMonthId(targetMonth)} sudah ada dan masih ${duplicate.status === 'cicilan' ? 'Cicilan' : 'Belum Lunas'}. Gunakan tombol "Bayar / Lunasi" pada tagihan tersebut agar tidak ganda.`
            : `Tagihan ${cleanPeriod} untuk ${student.name} sudah ada dan belum lunas. Gunakan tombol "Bayar / Lunasi" agar data tidak ganda.`
        );
      }
    }

    const payload = {
      studentId: student.id,
      studentName: sanitizeText(student.name, FIELD_LIMITS.displayName),
      programId: student.programId,
      programName: sanitizeText(student.programName, FIELD_LIMITS.programName),
      tutorId: student.tutorId,
      tutorName: sanitizeText(student.tutorName, FIELD_LIMITS.displayName),
      parentEmail: sanitizeText(student.parentEmail, FIELD_LIMITS.email).toLowerCase(),
      parentUid: student.parentUid || '',
      billingScheme: input.billingScheme,
      periodLabel: cleanPeriod,
      dueDate: input.dueDate,
      amountDue: Math.max(0, Number(input.amountDue) || 0),
      amountPaid: Math.max(0, Number(input.amountPaid) || 0),
      status: input.status,
      paidDate: input.status === 'belum_lunas' ? '' : input.paidDate || todayIsoDate(),
      paymentMethod: input.status === 'belum_lunas' ? 'belum_bayar' : input.paymentMethod,
      notes: sanitizeText(input.notes, FIELD_LIMITS.sppNotes),
      recordedBy: existingRecord ? existingRecord.recordedBy : currentUid,
      createdAt: existingRecord?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (existingRecord) {
      await updateDoc(doc(db, 'sppRecords', id), payload);
    } else {
      await setDoc(doc(db, 'sppRecords', id), payload);
    }
    return id;
  } catch (error) {
    if (error instanceof DuplicateRecordError) throw error;
    handleFirestoreError(error, existingRecord ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveBatchSppRecords(
  students: Student[],
  input: {
    periodLabel: string;
    dueDate: string;
    schemeOverride: 'auto' | BillingScheme;
    notes: string;
  },
  currentUid: string
): Promise<void> {
  if (students.length === 0) return;
  const path = 'sppRecords/batch';
  const cleanPeriod = sanitizeText(input.periodLabel, FIELD_LIMITS.periodLabel);
  const cleanPeriodLower = cleanPeriod.toLowerCase();
  const targetMonth = input.dueDate.slice(0, 7);
  try {
    const existingSnap = await getDocs(
      query(collection(db, 'sppRecords'), orderBy('dueDate', 'desc'), limit(200))
    );
    const existingInMonth = existingSnap.docs
      .map((d) => d.data() as SppRecord)
      .filter((r) => r.dueDate.slice(0, 7) === targetMonth);

    const eligibleStudents = students.filter((stu) => {
      const scheme = input.schemeOverride === 'auto' ? stu.billingScheme : input.schemeOverride;
      if (scheme === 'per_bulan') {
        return !existingInMonth.some(
          (r) => r.studentId === stu.id && r.billingScheme === 'per_bulan'
        );
      }
      return !existingInMonth.some(
        (r) => r.studentId === stu.id && r.periodLabel.trim().toLowerCase() === cleanPeriodLower
      );
    });

    if (eligibleStudents.length === 0) {
      throw new DuplicateRecordError(
        `Semua siswa terpilih sudah memiliki tagihan atau sudah Lunas untuk periode ${cleanPeriod} (${formatMonthId(targetMonth)}).`
      );
    }

    const batch = writeBatch(db);
    const now = serverTimestamp();
    for (const student of eligibleStudents.slice(0, 50)) {
      const id = generateDocId('spp');
      const scheme =
        input.schemeOverride === 'auto' ? student.billingScheme : input.schemeOverride;
      batch.set(doc(db, 'sppRecords', id), {
        studentId: student.id,
        studentName: sanitizeText(student.name, FIELD_LIMITS.displayName),
        programId: student.programId,
        programName: sanitizeText(student.programName, FIELD_LIMITS.programName),
        tutorId: student.tutorId,
        tutorName: sanitizeText(student.tutorName, FIELD_LIMITS.displayName),
        parentEmail: sanitizeText(student.parentEmail, FIELD_LIMITS.email).toLowerCase(),
        parentUid: student.parentUid || '',
        billingScheme: scheme,
        periodLabel: cleanPeriod,
        dueDate: input.dueDate,
        amountDue: Math.max(0, Number(student.sppAmount) || 0),
        amountPaid: 0,
        status: 'belum_lunas',
        paidDate: '',
        paymentMethod: 'belum_bayar',
        notes: sanitizeText(input.notes, FIELD_LIMITS.sppNotes),
        recordedBy: currentUid,
        createdAt: now,
        updatedAt: now,
      });
    }
    await batch.commit();
  } catch (error) {
    if (error instanceof DuplicateRecordError) throw error;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeSppRecord(sppId: string): Promise<void> {
  const path = `sppRecords/${sppId}`;
  try {
    await deleteDoc(doc(db, 'sppRecords', sppId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Explicit Admin Demo Seed (Pra Calistung, TK, SD, SMP) ---
export async function seedSampleBimbelData(adminUid: string): Promise<void> {
  const today = todayIsoDate();
  const progPraId = 'prog_pra_calistung';
  const progTkId = 'prog_tk_ceria';
  const progSdId = 'prog_sd_reguler';
  const progSmpId = 'prog_smp_intensif';

  const tutor1Id = 'tutor_sari_wijaya';
  const tutor2Id = 'tutor_budi_santoso';
  const tutor3Id = 'tutor_maya_lestari';

  const stu1Id = 'stu_kenzo_pra';
  const stu2Id = 'stu_aira_tk';
  const stu3Id = 'stu_alif_sd';
  const stu4Id = 'stu_nadia_smp';

  try {
    const batch1 = writeBatch(db);
    const now = serverTimestamp();

    batch1.set(doc(db, 'settings', 'bimbel'), {
      ...DEFAULT_BIMBEL_SETTINGS,
      updatedAt: now,
    });

    batch1.set(doc(db, 'programs', progPraId), {
      name: 'Pra Calistung Ceria (Pengenalan Huruf & Angka)',
      level: 'Pra Calistung',
      description: 'Melatih motorik halus, mengenal huruf, warna, bentuk, dan berhitung awal melalui permainan edukatif.',
      billingScheme: 'per_bulan',
      feeAmount: 250000,
      sessionsCount: 8,
      scheduleSummary: 'Senin & Rabu, 09.30 - 10.30 WIB',
      active: true,
      createdAt: now,
      updatedAt: now,
    });

    batch1.set(doc(db, 'programs', progTkId), {
      name: 'TK Ceria — Membaca, Menulis & Berhitung',
      level: 'TK',
      description: 'Persiapan masuk SD dengan metode fonik membaca lancar, menulis rapi, dan berhitung dasar.',
      billingScheme: 'per_bulan',
      feeAmount: 280000,
      sessionsCount: 8,
      scheduleSummary: 'Selasa & Kamis, 10.30 - 11.45 WIB',
      active: true,
      createdAt: now,
      updatedAt: now,
    });

    batch1.set(doc(db, 'programs', progSdId), {
      name: 'Bimble Easy SD Reguler (Semua Mapel)',
      level: 'SD',
      description: 'Pendampingan PR sekolah, pemahaman konsep matematika, IPA, dan bahasa Indonesia untuk kelas 1–6 SD.',
      billingScheme: 'per_bulan',
      feeAmount: 350000,
      sessionsCount: 8,
      scheduleSummary: 'Senin & Rabu, 15.00 - 16.30 WIB',
      active: true,
      createdAt: now,
      updatedAt: now,
    });

    batch1.set(doc(db, 'programs', progSmpId), {
      name: 'SMP Intensif (Matematika, IPA & B. Inggris)',
      level: 'SMP',
      description: 'Kelas kelompok kecil dengan latihan soal ujian sekolah, aljabar, IPA terpadu, dan English.',
      billingScheme: 'per_pertemuan',
      feeAmount: 75000,
      sessionsCount: 4,
      scheduleSummary: 'Selasa & Kamis, 16.30 - 18.00 WIB',
      active: true,
      createdAt: now,
      updatedAt: now,
    });

    batch1.set(doc(db, 'tutors', tutor3Id), {
      name: 'Maya Lestari, S.Pd.',
      subject: 'Pra Calistung & TK',
      whatsapp: '081255443322',
      email: 'tutor.maya@contoh-bimbel.id',
      bio: 'Spesialis pendidikan anak usia dini dengan pendekatan bermain sambil belajar yang sabar dan ceria.',
      schedule: 'Senin - Kamis (09.00 - 13.00)',
      active: true,
      userId: '',
      createdAt: now,
      updatedAt: now,
    });
    batch1.set(doc(db, 'tutorCards', tutor3Id), {
      name: 'Maya Lestari, S.Pd.',
      subject: 'Pra Calistung & TK',
      bio: 'Spesialis pendidikan anak usia dini dengan pendekatan bermain sambil belajar yang sabar dan ceria.',
      schedule: 'Senin - Kamis (09.00 - 13.00)',
      active: true,
      updatedAt: now,
    });

    batch1.set(doc(db, 'tutors', tutor1Id), {
      name: 'Sari Wijaya, S.Pd.',
      subject: 'Matematika & Tematik SD',
      whatsapp: '081288991122',
      email: 'tutor.sari@contoh-bimbel.id',
      bio: 'Pengajar berpengalaman 6 tahun mendampingi siswa SD memahami logika berhitung dengan cara menyenangkan.',
      schedule: 'Senin, Rabu, Jumat (14.00 - 18.00)',
      active: true,
      userId: '',
      createdAt: now,
      updatedAt: now,
    });
    batch1.set(doc(db, 'tutorCards', tutor1Id), {
      name: 'Sari Wijaya, S.Pd.',
      subject: 'Matematika & Tematik SD',
      bio: 'Pengajar berpengalaman 6 tahun mendampingi siswa SD memahami logika berhitung dengan cara menyenangkan.',
      schedule: 'Senin, Rabu, Jumat (14.00 - 18.00)',
      active: true,
      updatedAt: now,
    });

    batch1.set(doc(db, 'tutors', tutor2Id), {
      name: 'Budi Santoso, M.Pd.',
      subject: 'Matematika & Bahasa Inggris SMP',
      whatsapp: '081377665544',
      email: 'tutor.budi@contoh-bimbel.id',
      bio: 'Fokus pada penguatan aljabar, geometri, serta speaking & reading comprehension tingkat SMP.',
      schedule: 'Selasa, Kamis, Sabtu (15.00 - 19.00)',
      active: true,
      userId: '',
      createdAt: now,
      updatedAt: now,
    });
    batch1.set(doc(db, 'tutorCards', tutor2Id), {
      name: 'Budi Santoso, M.Pd.',
      subject: 'Matematika & Bahasa Inggris SMP',
      bio: 'Fokus pada penguatan aljabar, geometri, serta speaking & reading comprehension tingkat SMP.',
      schedule: 'Selasa, Kamis, Sabtu (15.00 - 19.00)',
      active: true,
      updatedAt: now,
    });

    batch1.set(doc(db, 'students', stu1Id), {
      name: 'Kenzo Pratama',
      gradeLevel: 'Pra Calistung (4 Tahun)',
      schoolName: 'PAUD Pelangi',
      programId: progPraId,
      programName: 'Pra Calistung Ceria (Pengenalan Huruf & Angka)',
      tutorId: tutor3Id,
      tutorName: 'Maya Lestari, S.Pd.',
      tutorWhatsapp: '081255443322',
      parentName: 'Ibu Dinda',
      parentEmail: 'ortu.dinda@contoh-bimbel.id',
      parentUid: '',
      parentWhatsapp: '081211223344',
      billingScheme: 'per_bulan',
      sppAmount: 250000,
      status: 'aktif',
      notes: 'Antusias belajar kartu huruf bergambar.',
      createdBy: adminUid,
      createdAt: now,
      updatedAt: now,
    });

    batch1.set(doc(db, 'students', stu2Id), {
      name: 'Aira Zahra',
      gradeLevel: 'TK B',
      schoolName: 'TK Tunas Harapan',
      programId: progTkId,
      programName: 'TK Ceria — Membaca, Menulis & Berhitung',
      tutorId: tutor3Id,
      tutorName: 'Maya Lestari, S.Pd.',
      tutorWhatsapp: '081255443322',
      parentName: 'Ibu Nisa',
      parentEmail: 'ortu.nisa@contoh-bimbel.id',
      parentUid: '',
      parentWhatsapp: '081344556677',
      billingScheme: 'per_bulan',
      sppAmount: 280000,
      status: 'aktif',
      notes: 'Sudah lancar membaca dua suku kata.',
      createdBy: adminUid,
      createdAt: now,
      updatedAt: now,
    });

    batch1.set(doc(db, 'students', stu3Id), {
      name: 'Alif Pratama',
      gradeLevel: 'Kelas 5 SD',
      schoolName: 'SDN 03 Pagi',
      programId: progSdId,
      programName: 'Bimble Easy SD Reguler (Semua Mapel)',
      tutorId: tutor1Id,
      tutorName: 'Sari Wijaya, S.Pd.',
      tutorWhatsapp: '081288991122',
      parentName: 'Ibu Rina Pratama',
      parentEmail: 'ortu.rina@contoh-bimbel.id',
      parentUid: '',
      parentWhatsapp: '081233445566',
      billingScheme: 'per_bulan',
      sppAmount: 350000,
      status: 'aktif',
      notes: 'Fokus latihan soal cerita pecahan.',
      createdBy: adminUid,
      createdAt: now,
      updatedAt: now,
    });

    batch1.set(doc(db, 'students', stu4Id), {
      name: 'Nadia Putri',
      gradeLevel: 'Kelas 8 SMP',
      schoolName: 'SMPN 12 Jakarta',
      programId: progSmpId,
      programName: 'SMP Intensif (Matematika, IPA & B. Inggris)',
      tutorId: tutor2Id,
      tutorName: 'Budi Santoso, M.Pd.',
      tutorWhatsapp: '081377665544',
      parentName: 'Bapak Hendra',
      parentEmail: 'ortu.hendra@contoh-bimbel.id',
      parentUid: '',
      parentWhatsapp: '081399887766',
      billingScheme: 'per_pertemuan',
      sppAmount: 75000,
      status: 'aktif',
      notes: 'Persiapan ulangan semester genap.',
      createdBy: adminUid,
      createdAt: now,
      updatedAt: now,
    });

    await batch1.commit();

    const batch2 = writeBatch(db);
    batch2.set(doc(db, 'attendance', 'att_sample_1'), {
      studentId: stu2Id,
      studentName: 'Aira Zahra',
      programId: progTkId,
      programName: 'TK Ceria — Membaca, Menulis & Berhitung',
      tutorId: tutor3Id,
      tutorName: 'Maya Lestari, S.Pd.',
      parentEmail: 'ortu.nisa@contoh-bimbel.id',
      parentUid: '',
      date: today,
      status: 'hadir',
      topic: 'Membaca Suku Kata Terbuka & Penjumlahan 1-10',
      notes: 'Ceria mengikuti permainan kartu kata.',
      recordedBy: adminUid,
      createdAt: now,
      updatedAt: now,
    });

    batch2.set(doc(db, 'attendance', 'att_sample_2'), {
      studentId: stu3Id,
      studentName: 'Alif Pratama',
      programId: progSdId,
      programName: 'Bimble Easy SD Reguler (Semua Mapel)',
      tutorId: tutor1Id,
      tutorName: 'Sari Wijaya, S.Pd.',
      parentEmail: 'ortu.rina@contoh-bimbel.id',
      parentUid: '',
      date: today,
      status: 'hadir',
      topic: 'Operasi Hitung Pecahan Campuran',
      notes: 'Aktif mengerjakan 8 dari 10 soal latihan dengan benar.',
      recordedBy: adminUid,
      createdAt: now,
      updatedAt: now,
    });

    batch2.set(doc(db, 'assessments', 'nilai_sample_1'), {
      studentId: stu3Id,
      studentName: 'Alif Pratama',
      programId: progSdId,
      programName: 'Bimble Easy SD Reguler (Semua Mapel)',
      tutorId: tutor1Id,
      tutorName: 'Sari Wijaya, S.Pd.',
      parentEmail: 'ortu.rina@contoh-bimbel.id',
      parentUid: '',
      subject: 'Matematika',
      assessmentType: 'kuis',
      title: 'Kuis Pecahan & Desimal',
      score: 88,
      maxScore: 100,
      date: today,
      feedback: 'Pemahaman konsep perkalian pecahan sudah baik, lanjutkan latihan penyederhanaan.',
      recordedBy: adminUid,
      createdAt: now,
      updatedAt: now,
    });

    batch2.set(doc(db, 'progressReports', 'rep_sample_1'), {
      studentId: stu2Id,
      studentName: 'Aira Zahra',
      programId: progTkId,
      programName: 'TK Ceria — Membaca, Menulis & Berhitung',
      tutorId: tutor3Id,
      tutorName: 'Maya Lestari, S.Pd.',
      parentEmail: 'ortu.nisa@contoh-bimbel.id',
      parentUid: '',
      periodLabel: 'Bulan Berjalan',
      date: today,
      comprehensionRating: 5,
      participationRating: 5,
      disciplineRating: 4,
      summary: 'Aira sangat bersemangat membaca buku cerita bergambar dan sudah mampu menulis kata sederhana secara mandiri.',
      recommendation: 'Ajak membaca 1 halaman cerita bergambar sebelum tidur.',
      recordedBy: adminUid,
      createdAt: now,
      updatedAt: now,
    });

    batch2.set(doc(db, 'sppRecords', 'spp_sample_1'), {
      studentId: stu3Id,
      studentName: 'Alif Pratama',
      programId: progSdId,
      programName: 'Bimble Easy SD Reguler (Semua Mapel)',
      tutorId: tutor1Id,
      tutorName: 'Sari Wijaya, S.Pd.',
      parentEmail: 'ortu.rina@contoh-bimbel.id',
      parentUid: '',
      billingScheme: 'per_bulan',
      periodLabel: 'Bulan Berjalan',
      dueDate: today,
      amountDue: 350000,
      amountPaid: 350000,
      status: 'lunas',
      paidDate: today,
      paymentMethod: 'transfer',
      notes: 'Pembayaran SPP bulanan diterima.',
      recordedBy: adminUid,
      createdAt: now,
      updatedAt: now,
    });

    batch2.set(doc(db, 'sppRecords', 'spp_sample_2'), {
      studentId: stu4Id,
      studentName: 'Nadia Putri',
      programId: progSmpId,
      programName: 'SMP Intensif (Matematika, IPA & B. Inggris)',
      tutorId: tutor2Id,
      tutorName: 'Budi Santoso, M.Pd.',
      parentEmail: 'ortu.hendra@contoh-bimbel.id',
      parentUid: '',
      billingScheme: 'per_pertemuan',
      periodLabel: 'Pertemuan ke-1',
      dueDate: today,
      amountDue: 75000,
      amountPaid: 0,
      status: 'belum_lunas',
      paidDate: '',
      paymentMethod: 'belum_bayar',
      notes: 'Tagihan pertemuan perdana.',
      recordedBy: adminUid,
      createdAt: now,
      updatedAt: now,
    });

    await batch2.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedSampleBimbelData');
  }
}

export type TimestampLike = Timestamp | undefined;
