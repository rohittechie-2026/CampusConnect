import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { CAMPUS_BANNER } from '../services/seedService';

export function AuthLanding() {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked. Please allow the sign-in popup and try again.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <span className="font-display font-bold text-base tracking-tight">CampusConnect</span>
              <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 ml-2">
                Centralized College Portal
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={signingIn}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-medium transition-colors"
          >
            {signingIn ? 'Connecting...' : 'Sign in with Google'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 lg:py-16 grid lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-6">
          <div className="text-xs font-medium uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            Student · Faculty · Administration
          </div>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.12] text-slate-900 dark:text-white">
            One unified academic workspace for your entire campus.
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            CampusConnect replaces disconnected spreadsheets and notice boards with real-time
            QR attendance, assignment grading with integrity analysis, timetables, exam transcripts,
            faculty messaging, leave approvals, and campus placements.
          </p>

          {error && (
            <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-sm text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="inline-flex items-center gap-2.5 px-5 py-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors"
            >
              {signingIn ? 'Opening Google Sign-In...' : 'Launch CampusConnect Portal'}
              <ArrowRight className="w-4 h-4" />
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Verified institutional Google accounts supported
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-start gap-2.5">
              <CalendarCheck className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Live QR & Roster Attendance
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Instant check-in tokens & analytics
                </div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  AI Study & Integrity Tools
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Revision assistant & plagiarism checks
                </div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <BookOpen className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Courses, Marks & Materials
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Centralized transcripts & notes
                </div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Users className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Faculty Connect & Leaves
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Direct messaging & digital approvals
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
            <img
              src={CAMPUS_BANNER}
              alt="CampusConnect University Commons"
              referrerPolicy="no-referrer"
              className="w-full h-64 sm:h-72 object-cover"
            />
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Role-Based Campus Security
                </span>
                <span>Academic Year 2026–27</span>
              </div>
              <div className="grid grid-cols-3 gap-3 pt-1">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Student</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Attendance, assignments, results, placements
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Faculty</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    QR sessions, grading, marks, mentoring
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Admin</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Departments, timetables, reports, drives
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
