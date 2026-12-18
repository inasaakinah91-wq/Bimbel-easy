import { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPortal } from './components/LandingPortal';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import { AssessmentsView } from './components/views/AssessmentsView';
import { AttendanceView } from './components/views/AttendanceView';
import { OverviewView } from './components/views/OverviewView';
import { ProfileView } from './components/views/ProfileView';
import { ProgramsView } from './components/views/ProgramsView';
import { ProgressReportsView } from './components/views/ProgressReportsView';
import { SettingsAndAccessView } from './components/views/SettingsAndAccessView';
import { SppView } from './components/views/SppView';
import { StudentsView } from './components/views/StudentsView';
import { TutorAttendanceView } from './components/views/TutorAttendanceView';
import { TutorsView } from './components/views/TutorsView';
import {
  DEFAULT_BIMBEL_SETTINGS,
  fetchAllUsers,
  fetchAssessments,
  fetchAttendance,
  fetchBimbelSettings,
  fetchPrograms,
  fetchProgressReports,
  fetchRoleAssignments,
  fetchSppRecords,
  fetchStudents,
  fetchTutorAttendance,
  fetchTutors,
  seedSampleBimbelData,
} from './services/bimbelService';
import {
  AssessmentRecord,
  AttendanceRecord,
  BimbelSettings,
  Program,
  ProgressReport,
  RoleAssignment,
  SppRecord,
  Student,
  Tutor,
  TutorAttendanceRecord,
  UserAccount,
  WorkspaceTab,
} from './types/bimbel';

function BimbelAppShell() {
  const {
    authReady,
    firebaseUser,
    userProfile,
    loadingProfile,
    authError,
    signInWithGoogle,
    signOut,
    refreshProfile,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [quickAddTab, setQuickAddTab] = useState<WorkspaceTab | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const handleNavigate = useCallback((tab: WorkspaceTab, openAdd = false) => {
    setActiveTab(tab);
    setQuickAddTab(openAdd ? tab : null);
  }, []);

  const consumeQuickAdd = useCallback(() => {
    setQuickAddTab(null);
  }, []);

  const [settings, setSettings] = useState<BimbelSettings>(DEFAULT_BIMBEL_SETTINGS);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [tutors, setTutors] = useState<Tutor[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [tutorAttendance, setTutorAttendance] = useState<TutorAttendanceRecord[]>([]);
  const [assessments, setAssessments] = useState<AssessmentRecord[]>([]);
  const [progressReports, setProgressReports] = useState<ProgressReport[]>([]);
  const [sppRecords, setSppRecords] = useState<SppRecord[]>([]);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [roleAssignments, setRoleAssignments] = useState<RoleAssignment[]>([]);

  const loadWorkspaceData = useCallback(async () => {
    if (!authReady || !firebaseUser || !userProfile) return;
    setLoadingData(true);
    setDataError(null);
    try {
      const role = userProfile.role;
      const email = userProfile.email;

      const [
        loadedSettings,
        loadedPrograms,
        loadedStudents,
        loadedAttendance,
        loadedAssessments,
        loadedReports,
        loadedSpp,
      ] = await Promise.all([
        fetchBimbelSettings(),
        fetchPrograms(),
        fetchStudents(role, email),
        fetchAttendance(role, email),
        fetchAssessments(role, email),
        fetchProgressReports(role, email),
        fetchSppRecords(role, email),
      ]);

      setSettings(loadedSettings);
      setPrograms(loadedPrograms);
      setStudents(loadedStudents);
      setAttendance(loadedAttendance);
      setAssessments(loadedAssessments);
      setProgressReports(loadedReports);
      setSppRecords(loadedSpp);

      if (role === 'admin' || role === 'tutor') {
        const [loadedTutors, loadedTutorAttendance] = await Promise.all([
          fetchTutors(),
          fetchTutorAttendance(role, email),
        ]);
        setTutors(loadedTutors);
        setTutorAttendance(loadedTutorAttendance);
      } else {
        setTutors([]);
        setTutorAttendance([]);
      }

      if (role === 'admin') {
        const [loadedUsers, loadedAssigns] = await Promise.all([
          fetchAllUsers(),
          fetchRoleAssignments(),
        ]);
        setUsers(loadedUsers);
        setRoleAssignments(loadedAssigns);
      } else {
        setUsers([]);
        setRoleAssignments([]);
      }
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Gagal memuat data portal dari server.'
      );
    } finally {
      setLoadingData(false);
    }
  }, [authReady, firebaseUser, userProfile]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  const handleSeedSampleData = async () => {
    if (!userProfile || userProfile.role !== 'admin') return;
    setSeeding(true);
    try {
      await seedSampleBimbelData(userProfile.uid);
      await loadWorkspaceData();
    } finally {
      setSeeding(false);
    }
  };

  if (!authReady || (firebaseUser && loadingProfile)) {
    return (
      <div className="min-h-screen bg-[#f6faff] flex items-center justify-center p-6">
        <div className="bg-white border border-sky-200 rounded-2xl px-6 py-5 text-sm text-slate-600 shadow-xs">
          Memuat portal Bimble Easy...
        </div>
      </div>
    );
  }

  if (!firebaseUser || !userProfile) {
    return <LandingPortal onSignIn={signInWithGoogle} authError={authError} />;
  }

  return (
    <WorkspaceLayout
      bimbelName={settings.bimbelName}
      userProfile={userProfile}
      activeTab={activeTab}
      onSelectTab={(tab) => handleNavigate(tab, false)}
      onSignOut={signOut}
    >
      {dataError && (
        <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-800">
          {dataError}
        </div>
      )}

      {loadingData && students.length === 0 && programs.length === 0 ? (
        <div className="space-y-4">
          <div className="h-28 bg-white border border-slate-200 rounded-2xl animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="h-24 bg-white border border-slate-200 rounded-2xl animate-pulse" />
            <div className="h-24 bg-white border border-slate-200 rounded-2xl animate-pulse" />
            <div className="h-24 bg-white border border-slate-200 rounded-2xl animate-pulse" />
            <div className="h-24 bg-white border border-slate-200 rounded-2xl animate-pulse" />
          </div>
        </div>
      ) : (
        <>
          {activeTab === 'overview' && (
            <OverviewView
              userProfile={userProfile}
              settings={settings}
              programs={programs}
              tutors={tutors}
              students={students}
              attendance={attendance}
              assessments={assessments}
              progressReports={progressReports}
              sppRecords={sppRecords}
              onNavigate={handleNavigate}
              onSeedSampleData={handleSeedSampleData}
              seeding={seeding}
            />
          )}

          {activeTab === 'programs' && userProfile.role === 'admin' && (
            <ProgramsView
              programs={programs}
              canEdit={userProfile.role === 'admin'}
              autoOpenAdd={quickAddTab === 'programs'}
              onConsumeAutoOpen={consumeQuickAdd}
              onRefresh={loadWorkspaceData}
            />
          )}

          {activeTab === 'tutors' &&
            (userProfile.role === 'admin' || userProfile.role === 'tutor') && (
              <TutorsView
                tutors={tutors}
                userProfile={userProfile}
                autoOpenAdd={quickAddTab === 'tutors'}
                onConsumeAutoOpen={consumeQuickAdd}
                onRefresh={loadWorkspaceData}
              />
            )}

          {activeTab === 'students' &&
            (userProfile.role === 'admin' || userProfile.role === 'tutor') && (
              <StudentsView
                students={students}
                programs={programs}
                tutors={tutors}
                userProfile={userProfile}
                autoOpenAdd={quickAddTab === 'students'}
                onConsumeAutoOpen={consumeQuickAdd}
                onNavigate={handleNavigate}
                onRefresh={loadWorkspaceData}
              />
            )}

          {activeTab === 'attendance' && (
            <AttendanceView
              attendance={attendance}
              students={students}
              settings={settings}
              userProfile={userProfile}
              autoOpenAdd={quickAddTab === 'attendance'}
              onConsumeAutoOpen={consumeQuickAdd}
              onRefresh={loadWorkspaceData}
            />
          )}

          {activeTab === 'tutorAttendance' &&
            (userProfile.role === 'admin' || userProfile.role === 'tutor') && (
              <TutorAttendanceView
                tutorAttendance={tutorAttendance}
                tutors={tutors}
                settings={settings}
                userProfile={userProfile}
                autoOpenScan={quickAddTab === 'tutorAttendance'}
                onConsumeAutoOpen={consumeQuickAdd}
                onRefresh={loadWorkspaceData}
              />
            )}

          {activeTab === 'assessments' && (
            <AssessmentsView
              assessments={assessments}
              students={students}
              settings={settings}
              userProfile={userProfile}
              autoOpenAdd={quickAddTab === 'assessments'}
              onConsumeAutoOpen={consumeQuickAdd}
              onRefresh={loadWorkspaceData}
            />
          )}

          {activeTab === 'progress' && (
            <ProgressReportsView
              reports={progressReports}
              students={students}
              settings={settings}
              userProfile={userProfile}
              autoOpenAdd={quickAddTab === 'progress'}
              onConsumeAutoOpen={consumeQuickAdd}
              onRefresh={loadWorkspaceData}
            />
          )}

          {activeTab === 'spp' && (
            <SppView
              sppRecords={sppRecords}
              students={students}
              settings={settings}
              userProfile={userProfile}
              autoOpenAdd={quickAddTab === 'spp'}
              onConsumeAutoOpen={consumeQuickAdd}
              onRefresh={loadWorkspaceData}
            />
          )}

          {activeTab === 'settings' && userProfile.role === 'admin' && (
            <SettingsAndAccessView
              settings={settings}
              users={users}
              roleAssignments={roleAssignments}
              currentAdmin={userProfile}
              onRefresh={loadWorkspaceData}
              onSeedSampleData={handleSeedSampleData}
              seeding={seeding}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              userProfile={userProfile}
              settings={settings}
              students={students}
              onProfileUpdated={refreshProfile}
            />
          )}
        </>
      )}
    </WorkspaceLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BimbelAppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
