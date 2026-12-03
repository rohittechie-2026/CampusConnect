import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CalendarCheck,
  ClipboardList,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PlaneTakeoff,
  Sparkles,
  Sun,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { auth, db } from './firebase';
import { useCampusData } from './hooks/useCampusData';
import { STUDENT_AVATAR } from './services/seedService';
import type { PortalSection, UserRole } from './types';
import { AdminPortal } from './components/AdminPortal';
import { AuthLanding } from './components/AuthLanding';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FacultyPortal } from './components/FacultyPortal';
import { StudentPortal } from './components/StudentPortal';

interface NavItem {
  id: PortalSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_BY_ROLE: Record<UserRole, NavItem[]> = {
  student: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'attendance', label: 'Attendance & QR', icon: CalendarCheck },
    { id: 'timetable', label: 'Timetable', icon: Calendar },
    { id: 'assignments', label: 'Assignments', icon: ClipboardList },
    { id: 'materials', label: 'Study Materials', icon: BookOpen },
    { id: 'results', label: 'Exam Results', icon: Award },
    { id: 'notices', label: 'Notices', icon: FileText },
    { id: 'faculty-connect', label: 'Faculty Connect', icon: MessageSquare },
    { id: 'ai-assistant', label: 'AI Study Assistant', icon: Sparkles },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'leaves', label: 'Leave Application', icon: PlaneTakeoff },
    { id: 'events', label: 'Events', icon: Calendar },
    { id: 'placements', label: 'Placement Portal', icon: Briefcase },
    { id: 'profile', label: 'Student Profile', icon: UserIcon },
  ],
  faculty: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'attendance', label: 'Attendance & QR', icon: CalendarCheck },
    { id: 'assignments', label: 'Assignments & Plagiarism', icon: ClipboardList },
    { id: 'materials', label: 'Study Materials', icon: BookOpen },
    { id: 'results', label: 'Marks Management', icon: Award },
    { id: 'students', label: 'Student Roster', icon: Users },
    { id: 'timetable', label: 'Timetable', icon: Calendar },
    { id: 'notices', label: 'Notices', icon: FileText },
    { id: 'leaves', label: 'Leave Approvals', icon: PlaneTakeoff },
    { id: 'events', label: 'Events', icon: Calendar },
    { id: 'profile', label: 'Faculty Profile', icon: UserIcon },
  ],
  admin: [
    { id: 'dashboard', label: 'Admin Dashboard', icon: LayoutDashboard },
    { id: 'students', label: 'Student Management', icon: GraduationCap },
    { id: 'faculty', label: 'Faculty Management', icon: Users },
    { id: 'departments', label: 'Departments', icon: Building2 },
    { id: 'courses', label: 'Courses', icon: BookOpen },
    { id: 'timetable', label: 'Timetable Management', icon: Calendar },
    { id: 'notices', label: 'Notice Management', icon: FileText },
    { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
    { id: 'leaves', label: 'Leave Queue', icon: PlaneTakeoff },
    { id: 'events', label: 'Events', icon: Calendar },
    { id: 'placements', label: 'Placement Cell', icon: Briefcase },
    { id: 'profile', label: 'Admin Profile', icon: UserIcon },
  ],
};

function CampusShell() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [activePortal, setActivePortal] = useState<UserRole>('student');
  const [section, setSection] = useState<PortalSection>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setAuthUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const data = useCampusData(authUser);

  useEffect(() => {
    if (data.account?.role) {
      setActivePortal(data.account.role);
    }
  }, [data.account?.role]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-sm text-slate-500">
        Loading CampusConnect...
      </div>
    );
  }

  if (!authUser) {
    return <AuthLanding />;
  }

  if (data.accountLoading || !data.account) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-lg bg-indigo-600 text-white flex items-center justify-center mx-auto">
            <GraduationCap className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Initializing your CampusConnect workspace...
          </p>
        </div>
      </div>
    );
  }

  const canSwitchPortals = data.isBootstrapAdmin || data.account.role === 'admin';
  const navItems = NAV_BY_ROLE[activePortal];
  const currentNav = navItems.find((n) => n.id === section) || navItems[0];
  const unreadNotifs = data.notifications.filter((n) => !n.read);

  const handlePortalSwitch = (role: UserRole) => {
    setActivePortal(role);
    setSection('dashboard');
    setSidebarOpen(false);
  };

  const handleMarkNotifRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch {
      // ignore broadcast read toggle failures for non-owners
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/40 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <GraduationCap className="w-4 h-4" />
            </div>
            <span className="font-display font-bold text-base tracking-tight">CampusConnect</span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {canSwitchPortals && (
          <div className="p-3 border-b border-slate-100 dark:border-slate-800">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-1 mb-1.5">
              Active Portal View
            </div>
            <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
              {(['student', 'faculty', 'admin'] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => handlePortalSwitch(role)}
                  className={`py-1.5 rounded-md text-xs font-semibold capitalize transition-colors ${
                    activePortal === role
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = currentNav.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={data.account.avatarUrl || STUDENT_AVATAR}
              alt={data.account.displayName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">{data.account.displayName}</div>
              <div className="text-[11px] text-slate-500 capitalize truncate">
                {activePortal} Portal
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => signOut(auth)}
            title="Sign out"
            className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/85 dark:bg-slate-900/85 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold tracking-tight truncate">
                {currentNav.label}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                CampusConnect · Academic Session 2026–27
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 relative">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              title="Toggle theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifs.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifs.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg p-4 z-50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Campus Notifications
                  </span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs text-slate-400 hover:text-slate-700"
                  >
                    Close
                  </button>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {data.notifications.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">No notifications yet.</p>
                  ) : (
                    data.notifications.map((nf) => (
                      <div
                        key={nf.id}
                        onClick={() => handleMarkNotifRead(nf.id)}
                        className={`p-2.5 rounded-lg border text-xs cursor-pointer ${
                          nf.read
                            ? 'border-slate-100 dark:border-slate-800 text-slate-500'
                            : 'border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        <div className="font-semibold">{nf.title}</div>
                        <div className="mt-0.5 text-[11px] opacity-80">{nf.message}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {data.dataError && (
            <div className="mb-4 px-4 py-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
              {data.dataError}
            </div>
          )}

          {activePortal === 'student' && (
            <StudentPortal section={section} setSection={setSection} data={data} />
          )}
          {activePortal === 'faculty' && (
            <FacultyPortal section={section} setSection={setSection} data={data} />
          )}
          {activePortal === 'admin' && (
            <AdminPortal section={section} setSection={setSection} data={data} />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CampusShell />
    </ErrorBoundary>
  );
}
