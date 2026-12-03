import React from 'react';
import { ArrowRight, BookOpen, CalendarCheck, ShieldCheck, Users } from 'lucide-react';
import { CAMPUS_BANNER } from '../services/seedService';

export const AuthLanding: React.FC<{
  onSignIn: () => void;
  signingIn: boolean;
  authError: string | null;
}> = ({ onSignIn, signingIn, authError }) => {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white font-display whitespace-nowrap shrink-0">
            CampusConnect
          </span>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#modules" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Academic Modules
            </a>
            <a href="#roles" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              User Portals
            </a>
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Smart Campus
            </a>
          </nav>

          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {signingIn ? 'Signing In...' : 'Sign In with Google'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 lg:py-16 space-y-16">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
              Centralized College Management Platform
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white font-display [text-wrap:balance]">
              One unified digital campus for students, faculty, and administration.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Replace fragmented attendance sheets, notice boards, assignment emails, and result spreadsheets with a single real-time academic workspace.
            </p>

            {authError && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
                {authError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {signingIn ? 'Connecting Account...' : 'Enter CampusConnect Portal'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[320px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800">
              <img
                src={CAMPUS_BANNER}
                alt="CampusConnect University Quadrangle"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </section>

        <section id="roles" className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: BookOpen,
              title: 'Student Portal',
              desc: 'Track subject attendance with live QR check-in, submit assignments, download notes, inspect exam results, message faculty, and apply for placements.',
            },
            {
              icon: CalendarCheck,
              title: 'Faculty Workspace',
              desc: 'Launch rotating QR attendance sessions, publish study materials, verify assignment originality with AI plagiarism analysis, and enter exam marks.',
            },
            {
              icon: ShieldCheck,
              title: 'Administrator Console',
              desc: 'Manage departments, courses, student and faculty directories, weekly timetables, official notices, leave approvals, and campus analytics.',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3"
            >
              <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-blue-400 flex items-center justify-center">
                <item.icon className="w-5 h-5" />
              </div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white font-display">{item.title}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </section>

        <section
          id="features"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
        >
          {[
            { label: 'QR Attendance', detail: 'Instant classroom check-in with live expiring tokens' },
            { label: 'AI Study Assistant', detail: 'Course-aware concept explanations & practice quizzes' },
            { label: 'Plagiarism Check', detail: 'Cross-submission overlap & originality verification' },
            { label: 'Placement & Events', detail: 'CGPA-gated recruitment drives & campus RSVPs' },
          ].map((f) => (
            <div key={f.label} className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white font-display">
                <Users className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                {f.label}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{f.detail}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
};
