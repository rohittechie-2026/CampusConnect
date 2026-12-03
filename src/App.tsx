import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CalendarCheck,
  CalendarClock,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Sparkles,
  Sun,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import { useCampusData } from './hooks/useCampusData';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthLanding } from './components/AuthLanding';
import { StudentPortal } from './components/StudentPortal';
import { FacultyPortal } from './components/FacultyPortal';
import { AdminPortal } from './components/AdminPortal';
import { AiStudyAssistant } from './components/AiStudyAssistant';
import {
  EventsView,
  LeavesView,
  NoticesView,
  PlacementsView,
  ProfileView,
  TimetableView,
} from './components/SharedModules';
import type { PortalSection, UserRole } from './types';

interface NavItem {
  id: PortalSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_BY_ROLE: Record<UserRole, NavItem[]> = {
  student: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'attendance', label: 'Attendance & QR', icon: CalendarCheck },
    { id: 'timetable', label: 'Timetable', icon: CalendarClock },
    { id: 'assignments', label: 'Assignments', icon: FileText },
    { id: 'materials', label: 'Study Materials', icon: BookOpen },
    { id: 'results', label: 'Exam Results', icon: Award },
    { id: 'notices', label: 'Notices', icon: Bell },
    { id: 'faculty-connect', label: 'Faculty Connect', icon: MessageSquare },
    { id: 'ai-assistant', label: 'AI Study Assistant', icon: Sparkles },
    { id: 'analytics', label: 'Performance', icon: BarChart3 },
    { id: 'leaves', label: 'Leave Request', icon: Calendar },
    { id: 'events', label: 'Campus Events', icon: Users },
    { id: 'placements', label: 'Placement Portal', icon: Briefcase },
    { id: 'profile', label: 'My Profile', icon: UserCircle },
  ],
  faculty: [
    { id: 'dashboard', label: 'Faculty Dashboard', icon: LayoutDashboard },
    { id: 'attendance', label: 'Attendance & QR', icon: CalendarCheck },
    { id: 'assignments', label: 'Assignments & Check', icon: FileText },
    { id: 'materials', label: 'Upload Materials', icon: BookOpen },
    { id: 'results', label: 'Marks Management', icon: Award },
    { id: 'students', label: 'Student Roster', icon: GraduationCap },
    { id: 'notices', label: 'Notices', icon: Bell },
    { id: 'timetable', label: 'Timetable', icon: CalendarClock },
    { id: 'leaves', label: 'Leave Approvals', icon: Calendar },
    { id: 'events', label: 'Campus Events', icon: Users },
    { id: 'profile', label: 'Faculty Profile', icon: UserCircle },
  ],
  admin: [
    { id: 'dashboard', label: 'Admin Dashboard', icon: LayoutDashboard },
    { id: 'students', label: 'Students', icon: GraduationCap },
    { id: 'faculty', label: 'Faculty', icon: Users },
    { id: 'departments', label: 'Departments', icon: Building2 },
    { id: 'courses', label: 'Courses', icon: BookOpen },
    { id: 'timetable', label: 'Timetable', icon: CalendarClock },
    { id: 'notices', label: 'Notices', icon: Bell },
    { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
    { id: 'leaves', label: 'Leave Queue', icon: Calendar },
    { id: 'events', label: 'Events', icon: Users },
    { id: 'placements', label: 'Placements', icon: Briefcase },
    { id: 'profile', label: 'Profile', icon: UserCircle },
  ],
};

function WorkspaceApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [portalOverride, setPortalOverride] = useState<UserRole | null>(null);
  const [section, setSection] = useState<PortalSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const data = useCampusData(user, authReady);

  const trueRole: UserRole = data.account?.role ?? 'student';
  const activeRole: UserRole = trueRole === 'admin' && portalOverride ? portalOverride : trueRole;
  const navItems = NAV_BY_ROLE[activeRole];

  const activeNavLabel = useMemo(
    () => navItems.find((n) => n.id === section)?.label ?? 'Dashboard',
    [navItems, section]
  );

  const unreadNotifs = useMemo(
    () => data.notifications.filter((n) => !n.read).length,
    [data.notifications]
  );

  const myStudentCgpa = useMemo(() => {
    const rec = data.students.find((s) => s.uid === data.account?.uid) ?? data.students[0];
    return rec?.cgpa ?? 8.5;
  }, [data.students, data.account?.uid]);

  async function handleSignIn() {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    setPortalOverride(null);
    setSection('dashboard');
    await signOut(auth);
  }

  function handleSwitchPortal(role: UserRole) {
    setPortalOverride(role);
    setSection('dashboard');
    setMobileMenuOpen(false);
  }

  function handleNavigate(next: PortalSection) {
    setSection(next);
    setMobileMenuOpen(false);
  }

  async function handleMarkNotifRead(notifId: string) {
    try {
      await updateDoc(doc(db, 'notifications', notifId), { read: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${notifId}`);
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-sm text-slate-500">Initializing CampusConnect...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthLanding onSignIn={handleSignIn} signingIn={signingIn} authError={authError} />;
  }

  if (data.loading || !data.account) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-sm text-slate-500">Loading academic workspace...</div>
      </div>
    );
  }

  if (data.error) {
    throw new Error(data.error);
  }

  const renderContent = () => {
    if (section === 'notices') {
      return <NoticesView notices={data.notices} role={activeRole} account={data.account!} />;
    }
    if (section === 'timetable') {
      return (
        <TimetableView
          timetable={data.timetable}
          courses={data.courses}
          departments={data.departments}
          role={activeRole}
        />
      );
    }
    if (section === 'leaves') {
      return <LeavesView leaves={data.leaves} role={activeRole} account={data.account!} />;
    }
    if (section === 'events') {
      return (
        <EventsView
          events={data.events}
          registrations={data.eventRegistrations}
          role={activeRole}
          account={data.account!}
        />
      );
    }
    if (section === 'placements') {
      return (
        <PlacementsView
          placements={data.placements}
          applications={data.placementApplications}
          role={activeRole}
          account={data.account!}
          studentCgpa={myStudentCgpa}
        />
      );
    }
    if (section === 'profile') {
      return (
        <ProfileView
          account={data.account!}
          activeRole={activeRole}
          departments={data.departments}
        />
      );
    }
    if (section === 'ai-assistant') {
      return <AiStudyAssistant courses={data.courses} />;
    }

    if (activeRole === 'student') {
      return (
        <StudentPortal
          section={section}
          onNavigate={handleNavigate}
          account={data.account!}
          courses={data.courses}
          students={data.students}
          faculty={data.faculty}
          timetable={data.timetable}
          attendance={data.attendance}
          qrSessions={data.qrSessions}
          assignments={data.assignments}
          submissions={data.submissions}
          materials={data.materials}
          marks={data.marks}
          notices={data.notices}
          messages={data.messages}
        />
      );
    }

    if (activeRole === 'faculty') {
      return (
        <FacultyPortal
          section={section}
          onNavigate={handleNavigate}
          account={data.account!}
          courses={data.courses}
          students={data.students}
          faculty={data.faculty}
          attendance={data.attendance}
          qrSessions={data.qrSessions}
          assignments={data.assignments}
          submissions={data.submissions}
          materials={data.materials}
          marks={data.marks}
          leaves={data.leaves}
          messages={data.messages}
        />
      );
    }

    return (
      <AdminPortal
        section={section}
        onNavigate={handleNavigate}
        account={data.account!}
        departments={data.departments}
        courses={data.courses}
        students={data.students}
        faculty={data.faculty}
        attendance={data.attendance}
        marks={data.marks}
        leaves={data.leaves}
      />
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white font-display">
            CampusConnect
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {trueRole === 'admin' && (
          <div className="p-3 border-b border-slate-200 dark:border-slate-800">
            <div className="text-[11px] font-medium text-slate-400 px-1 mb-1.5">Active Portal View</div>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(['student', 'faculty', 'admin'] as UserRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleSwitchPortal(r)}
                  className={`px-2 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                    activeRole === r
                      ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        )}

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {data.account.displayName}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 capitalize truncate">
              {activeRole} Portal
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign Out"
            aria-label="Sign Out"
            className="p-2 text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-3.5 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 dark:text-slate-300"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 truncate">
              <span className="capitalize">{activeRole}</span>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-slate-900 dark:text-white truncate">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              aria-label="Notifications"
              className="relative p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifs > 0 && (
                <span className="absolute -top-0.5 -right-0.5 px-1.5 min-w-[18px] h-[18px] text-[10px] font-mono font-semibold bg-blue-700 text-white rounded-md flex items-center justify-center tabular-nums">
                  {unreadNotifs}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle theme"
              className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white font-display">
                    Real-Time Notifications
                  </span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  >
                    Close
                  </button>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {data.notifications.length === 0 ? (
                    <p className="p-6 text-xs text-slate-500 text-center">No notifications yet.</p>
                  ) : (
                    data.notifications.map((nf) => (
                      <div
                        key={nf.id}
                        className={`p-4 space-y-1 ${!nf.read ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                          <span>{nf.category}</span>
                          {!nf.read && (
                            <button
                              type="button"
                              onClick={() => handleMarkNotifRead(nf.id)}
                              className="text-blue-700 dark:text-blue-400 hover:underline"
                            >
                              Mark read
                            </button>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">{nf.title}</div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{nf.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">{renderContent()}</main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
