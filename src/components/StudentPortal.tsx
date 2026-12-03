import React, { useMemo, useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  MessageSquare,
  QrCode,
  Send,
  Sparkles,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { CampusDataState } from '../hooks/useCampusData';
import { FACULTY_AVATAR } from '../services/seedService';
import type { Assignment, PortalSection } from '../types';
import { AiStudyAssistant } from './AiStudyAssistant';
import { HorizontalBarChart, TrendAreaChart } from './AnalyticsCharts';
import {
  EventsView,
  LeavesView,
  NoticesView,
  PlacementsView,
  ProfileView,
  TimetableView,
} from './SharedModules';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function StudentPortal({
  section,
  setSection,
  data,
}: {
  section: PortalSection;
  setSection: (s: PortalSection) => void;
  data: CampusDataState;
}) {
  const account = data.account!;
  const myAttendance = useMemo(
    () =>
      data.attendance.filter(
        (a) => a.studentUid === account.uid || data.isBootstrapAdmin
      ),
    [data.attendance, account.uid, data.isBootstrapAdmin]
  );

  // If bootstrap admin is previewing Student view, scope primary student dashboard to account.uid first, fallback to stu_01
  const personalAttendance = useMemo(() => {
    const mine = data.attendance.filter((a) => a.studentUid === account.uid);
    return mine.length > 0 ? mine : myAttendance;
  }, [data.attendance, account.uid, myAttendance]);

  const attendanceSummary = useMemo(() => {
    const total = personalAttendance.length;
    const present = personalAttendance.filter((a) => a.status === 'present' || a.status === 'late').length;
    const overallPct = total > 0 ? Math.round((present / total) * 100) : 0;

    const byCourse = data.courses.map((course) => {
      const recs = personalAttendance.filter((a) => a.courseId === course.id);
      const ok = recs.filter((a) => a.status === 'present' || a.status === 'late').length;
      const pct = recs.length > 0 ? Math.round((ok / recs.length) * 100) : 100;
      return {
        courseId: course.id,
        label: course.code,
        sublabel: course.title,
        value: pct,
        attended: ok,
        total: recs.length,
      };
    });

    return { total, present, overallPct, byCourse };
  }, [personalAttendance, data.courses]);

  const myMarks = useMemo(() => {
    const mine = data.marks.filter((m) => m.studentUid === account.uid);
    return mine.length > 0 ? mine : data.marks;
  }, [data.marks, account.uid]);

  const mySubmissions = useMemo(() => {
    const mine = data.submissions.filter((s) => s.studentUid === account.uid);
    return mine.length > 0 ? mine : data.submissions;
  }, [data.submissions, account.uid]);

  const myStudentProfile =
    data.students.find((s) => s.uid === account.uid) || data.students[0];

  // QR Attendance check-in state
  const [qrInput, setQrInput] = useState('');
  const [qrFeedback, setQrFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [qrSubmitting, setQrSubmitting] = useState(false);

  const activeQrSessions = data.qrSessions.filter((q) => q.active);

  const handleQrCheckIn = async (e: React.FormEvent, directToken?: string) => {
    e.preventDefault();
    const token = (directToken ?? qrInput).trim().toUpperCase();
    if (!token || qrSubmitting) return;
    setQrFeedback(null);
    setQrSubmitting(true);

    const session = activeQrSessions.find((s) => s.token.toUpperCase() === token);
    if (!session) {
      setQrFeedback({ ok: false, msg: 'No active QR session matches that code.' });
      setQrSubmitting(false);
      return;
    }

    const alreadyChecked = data.attendance.some(
      (a) =>
        a.studentUid === account.uid &&
        a.qrSessionId === session.id
    );
    if (alreadyChecked) {
      setQrFeedback({ ok: true, msg: `Attendance already recorded for ${session.courseCode}.` });
      setQrSubmitting(false);
      return;
    }

    const id = makeId('attqr');
    try {
      await setDoc(doc(db, 'attendance', id), {
        id,
        courseId: session.courseId,
        courseCode: session.courseCode,
        courseTitle: session.courseTitle,
        studentId: myStudentProfile?.id || 'stu_01',
        studentUid: account.uid,
        studentName: account.displayName.slice(0, 120),
        date: session.date,
        status: 'present',
        method: 'qr',
        qrSessionId: session.id,
        createdAt: serverTimestamp(),
      });
      setQrInput('');
      setQrFeedback({
        ok: true,
        msg: `Present marked via QR for ${session.courseCode} (${session.date}).`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `attendance/${id}`);
    } finally {
      setQrSubmitting(false);
    }
  };

  // Assignments submission state
  const [editingAsgn, setEditingAsgn] = useState<Assignment | null>(null);
  const [subContent, setSubContent] = useState('');
  const [subFileLabel, setSubFileLabel] = useState('');
  const [subSaving, setSubSaving] = useState(false);
  const [subMsg, setSubMsg] = useState<string | null>(null);

  const handleSubmitAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAsgn || subContent.trim().length < 10 || subSaving) return;
    setSubSaving(true);
    setSubMsg(null);
    const existing = data.submissions.find(
      (s) => s.assignmentId === editingAsgn.id && s.studentUid === account.uid
    );
    try {
      if (existing && existing.status !== 'graded') {
        await updateDoc(doc(db, 'submissions', existing.id), {
          content: subContent.trim().slice(0, 8000),
          attachmentLabel: subFileLabel.trim().slice(0, 180),
          status: 'submitted',
          updatedAt: serverTimestamp(),
        });
      } else {
        const id = makeId('sub');
        await setDoc(doc(db, 'submissions', id), {
          id,
          assignmentId: editingAsgn.id,
          courseId: editingAsgn.courseId,
          studentId: myStudentProfile?.id || 'stu_01',
          studentUid: account.uid,
          studentName: account.displayName.slice(0, 120),
          content: subContent.trim().slice(0, 8000),
          attachmentLabel: subFileLabel.trim().slice(0, 180) || 'assignment_writeup.pdf',
          status: 'submitted',
          submittedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setEditingAsgn(null);
      setSubContent('');
      setSubFileLabel('');
      setSubMsg('Assignment submitted successfully.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'submissions');
    } finally {
      setSubSaving(false);
    }
  };

  // Faculty Connect messaging state
  const [selectedFacultyId, setSelectedFacultyId] = useState<string>(
    data.faculty[0]?.id || ''
  );
  const [msgSubject, setMsgSubject] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [msgSending, setMsgSending] = useState(false);

  const activeFac =
    data.faculty.find((f) => f.id === selectedFacultyId) || data.faculty[0];

  const threadMessages = useMemo(() => {
    if (!activeFac) return [];
    const targetIds = new Set([activeFac.id, activeFac.uid].filter(Boolean));
    return data.messages.filter(
      (m) =>
        m.threadKey.includes(activeFac.id) ||
        targetIds.has(m.receiverUid) ||
        targetIds.has(m.senderUid)
    );
  }, [data.messages, activeFac]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFac || msgBody.trim().length < 1 || msgSending) return;
    setMsgSending(true);
    const id = makeId('msg');
    try {
      await setDoc(doc(db, 'messages', id), {
        id,
        threadKey: `${account.uid}_${activeFac.id}`.slice(0, 150),
        senderUid: account.uid,
        senderName: account.displayName.slice(0, 120),
        senderRole: 'student',
        receiverUid: (activeFac.uid || activeFac.id).slice(0, 128),
        receiverName: activeFac.name.slice(0, 120),
        subject: msgSubject.trim().slice(0, 140) || 'Academic Inquiry',
        body: msgBody.trim().slice(0, 1500),
        createdAt: serverTimestamp(),
      });
      setMsgBody('');
      setMsgSubject('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `messages/${id}`);
    } finally {
      setMsgSending(false);
    }
  };

  const [materialCourseFilter, setMaterialCourseFilter] = useState<string>('All');

  if (section === 'profile') {
    return (
      <ProfileView
        account={account}
        departments={data.departments}
        activeRole="student"
      />
    );
  }
  if (section === 'timetable') {
    return (
      <TimetableView
        timetable={data.timetable}
        courses={data.courses}
        departments={data.departments}
        canManage={false}
      />
    );
  }
  if (section === 'notices') {
    return (
      <NoticesView
        notices={data.notices}
        canManage={false}
        account={account}
        audienceFilterDefault="Students"
      />
    );
  }
  if (section === 'leaves') {
    return (
      <LeavesView
        leaves={data.leaves}
        account={account}
        canApprove={false}
        activeRole="student"
      />
    );
  }
  if (section === 'events') {
    return (
      <EventsView
        events={data.events}
        registrations={data.eventRegistrations}
        account={account}
        canCreate={false}
      />
    );
  }
  if (section === 'placements') {
    return (
      <PlacementsView
        placements={data.placements}
        applications={data.placementApplications}
        students={data.students}
        account={account}
        canManage={false}
      />
    );
  }
  if (section === 'ai-assistant') {
    return <AiStudyAssistant courses={data.courses} />;
  }

  if (section === 'attendance') {
    return (
      <div className="space-y-6">
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <QrCode className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  QR Attendance Check-In
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enter your faculty&apos;s live session code or tap an active class below
                </p>
              </div>
            </div>

            <form onSubmit={(e) => handleQrCheckIn(e)} className="flex gap-2">
              <input
                type="text"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Enter QR token (e.g. CC501A)"
                className="flex-1 text-sm font-mono uppercase bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2"
              />
              <button
                type="submit"
                disabled={qrSubmitting || !qrInput.trim()}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold"
              >
                {qrSubmitting ? 'Marking...' : 'Check In'}
              </button>
            </form>

            {qrFeedback && (
              <div
                className={`px-3.5 py-2.5 rounded-lg text-xs border ${
                  qrFeedback.ok
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
                }`}
              >
                {qrFeedback.msg}
              </div>
            )}

            <div className="space-y-2 pt-1">
              <div className="text-xs font-medium text-slate-500">Live Sessions Open Now</div>
              {activeQrSessions.length === 0 ? (
                <p className="text-xs text-slate-400">No active QR sessions at the moment.</p>
              ) : (
                activeQrSessions.map((qs) => (
                  <div
                    key={qs.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {qs.courseCode} · {qs.courseTitle}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        Token: {qs.token} · {qs.date}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleQrCheckIn(e, qs.token)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
                    >
                      Quick Check-In
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            <HorizontalBarChart
              title="Subject-Wise Attendance Percentage"
              subtitle="Minimum 75% required per subject for end-semester eligibility"
              data={attendanceSummary.byCourse}
              threshold={75}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Attendance Log
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">
              {attendanceSummary.present} / {attendanceSummary.total} sessions attended
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Course</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {personalAttendance.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums">{rec.date}</td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {rec.courseCode} {rec.courseTitle ? `· ${rec.courseTitle}` : ''}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 uppercase">{rec.method}</td>
                    <td
                      className={`py-3 px-4 text-xs font-semibold capitalize ${
                        rec.status === 'present'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : rec.status === 'late'
                          ? 'text-amber-600'
                          : 'text-rose-600'
                      }`}
                    >
                      {rec.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'assignments') {
    return (
      <div className="space-y-5">
        {subMsg && (
          <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
            {subMsg}
          </div>
        )}

        {editingAsgn && (
          <form
            onSubmit={handleSubmitAssignment}
            className="bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-900 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Submit Assignment · {editingAsgn.courseCode}
                </h3>
                <p className="text-xs text-slate-500">{editingAsgn.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingAsgn(null)}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                Cancel
              </button>
            </div>
            <input
              type="text"
              value={subFileLabel}
              onChange={(e) => setSubFileLabel(e.target.value)}
              placeholder="Attachment label or filename (e.g. raft_report_v2.pdf)"
              className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2"
            />
            <textarea
              required
              minLength={10}
              rows={5}
              value={subContent}
              onChange={(e) => setSubContent(e.target.value)}
              placeholder="Write your full assignment response (minimum 10 characters)..."
              className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2"
            />
            <button
              type="submit"
              disabled={subSaving || subContent.trim().length < 10}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold"
            >
              {subSaving ? 'Submitting...' : 'Submit Response'}
            </button>
          </form>
        )}

        <div className="grid md:grid-cols-2 gap-4">
          {data.assignments.map((asgn) => {
            const sub = mySubmissions.find((s) => s.assignmentId === asgn.id);
            return (
              <div
                key={asgn.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                      {asgn.courseCode}
                    </span>
                    <span className="font-mono tabular-nums">
                      Due {asgn.dueDate} · {asgn.maxMarks} marks
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {asgn.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {asgn.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  {sub ? (
                    <div className="text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {sub.status === 'graded'
                            ? `Graded · ${sub.marksAwarded ?? 0}/${asgn.maxMarks}`
                            : 'Submitted · Awaiting Review'}
                        </span>
                        {sub.status !== 'graded' && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAsgn(asgn);
                              setSubContent(sub.content);
                              setSubFileLabel(sub.attachmentLabel || '');
                            }}
                            className="text-indigo-600 hover:underline font-medium"
                          >
                            Edit Submission
                          </button>
                        )}
                      </div>
                      {sub.feedback && (
                        <p className="text-slate-600 dark:text-slate-300">
                          Feedback: {sub.feedback}
                        </p>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAsgn(asgn);
                        setSubContent('');
                        setSubFileLabel('');
                      }}
                      className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                    >
                      Submit Assignment
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (section === 'materials') {
    const visibleMaterials = data.materials.filter((m) =>
      materialCourseFilter === 'All' ? true : m.courseId === materialCourseFilter
    );
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Course Study Materials & Lecture Repositories
          </h2>
          <select
            value={materialCourseFilter}
            onChange={(e) => setMaterialCourseFilter(e.target.value)}
            className="text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2"
          >
            <option value="All">All Courses</option>
            {data.courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.title}
              </option>
            ))}
          </select>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleMaterials.map((mat) => (
            <div
              key={mat.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="text-xs text-slate-500">
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    {mat.courseCode}
                  </span>{' '}
                  · {mat.category}
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {mat.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {mat.summary}
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <span>By {mat.uploadedByName}</span>
                {mat.resourceUrl && (
                  <a
                    href={mat.resourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-medium hover:underline"
                  >
                    Open Resource
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'results') {
    const avgPct =
      myMarks.length > 0
        ? Math.round(
            myMarks.reduce((acc, m) => acc + (m.totalMarks / 150) * 100, 0) / myMarks.length
          )
        : 0;
    return (
      <div className="space-y-6">
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="text-xs text-slate-500">Current CGPA</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-white">
              {(myStudentProfile?.cgpa ?? 8.92).toFixed(2)}
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="text-xs text-slate-500">Average Score</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-white">
              {avgPct}%
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="text-xs text-slate-500">Evaluated Subjects</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-white">
              {myMarks.length}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Examination Transcript — Semester {myStudentProfile?.semester ?? 5}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Course</th>
                  <th className="py-3 px-4 text-right">Internal (/50)</th>
                  <th className="py-3 px-4 text-right">External (/100)</th>
                  <th className="py-3 px-4 text-right">Total (/150)</th>
                  <th className="py-3 px-4 text-right">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {myMarks.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {m.courseCode} · {m.courseTitle}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      {m.internalMarks}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      {m.externalMarks}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">
                      {m.totalMarks}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {m.grade}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'faculty-connect') {
    return (
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 px-1">
            Faculty Directory
          </h3>
          {data.faculty.map((fac) => {
            const active = activeFac?.id === fac.id;
            return (
              <button
                key={fac.id}
                type="button"
                onClick={() => setSelectedFacultyId(fac.id)}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-center gap-3 ${
                  active
                    ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <img
                  src={fac.avatarUrl || FACULTY_AVATAR}
                  alt={fac.name}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-lg object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {fac.name}
                  </div>
                  <div className="text-xs text-slate-500 truncate">{fac.designation}</div>
                  <div className="text-[11px] text-slate-400 truncate">{fac.officeHours}</div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col min-h-[460px]">
          {activeFac ? (
            <>
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {activeFac.name}
                  </div>
                  <div className="text-xs text-slate-500">
                    {activeFac.specialization || activeFac.designation} · Room{' '}
                    {activeFac.officeRoom || 'Academic Block'}
                  </div>
                </div>
                <span className="text-xs text-slate-400">{activeFac.officeHours}</span>
              </div>

              <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[340px]">
                {threadMessages.length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-10">
                    Start a conversation with {activeFac.name} about lectures, doubts, or project guidance.
                  </p>
                ) : (
                  threadMessages.map((m) => {
                    const isMine = m.senderUid === account.uid;
                    return (
                      <div
                        key={m.id}
                        className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-xl px-4 py-2.5 text-sm ${
                            isMine
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {m.subject && (
                            <div className="text-[11px] opacity-80 font-semibold mb-0.5">
                              {m.subject}
                            </div>
                          )}
                          <div>{m.body}</div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={handleSendMessage}
                className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5"
              >
                <input
                  type="text"
                  value={msgSubject}
                  onChange={(e) => setMsgSubject(e.target.value)}
                  placeholder="Subject (optional)"
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={msgBody}
                    onChange={(e) => setMsgBody(e.target.value)}
                    placeholder={`Message ${activeFac.name}...`}
                    className="flex-1 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2"
                  />
                  <button
                    type="submit"
                    disabled={msgSending || !msgBody.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send
                  </button>
                </div>
              </form>
            </>
          ) : null}
        </div>
      </div>
    );
  }

  if (section === 'analytics') {
    const scorePoints = myMarks.map((m) => ({
      label: m.courseCode,
      value: Math.round((m.totalMarks / 150) * 100),
    }));
    return (
      <div className="grid lg:grid-cols-2 gap-6">
        <HorizontalBarChart
          title="Attendance Distribution by Course"
          subtitle="75% institutional eligibility line"
          data={attendanceSummary.byCourse}
          threshold={75}
        />
        <TrendAreaChart
          title="Course Examination Score Trend"
          subtitle="Percentage across evaluated courses (/150 scaled)"
          points={scorePoints}
          unit="%"
        />
      </div>
    );
  }

  // Default: Student Dashboard
  const pendingAssignments = data.assignments.filter(
    (a) => !mySubmissions.some((s) => s.assignmentId === a.id)
  );
  const scorePoints = myMarks.map((m) => ({
    label: m.courseCode,
    value: Math.round((m.totalMarks / 150) * 100),
  }));

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setSection('attendance')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-indigo-300 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Overall Attendance</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2 text-slate-900 dark:text-white">
            {attendanceSummary.overallPct}%
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {attendanceSummary.present} of {attendanceSummary.total} sessions attended
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection('assignments')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-indigo-300 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Pending Assignments</span>
            <ClipboardList className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2 text-slate-900 dark:text-white">
            {pendingAssignments.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {mySubmissions.length} submitted this term
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection('results')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-indigo-300 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Cumulative GPA</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2 text-slate-900 dark:text-white">
            {(myStudentProfile?.cgpa ?? 8.92).toFixed(2)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Semester {myStudentProfile?.semester ?? 5} · Section {myStudentProfile?.section ?? 'A'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection('ai-assistant')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-indigo-300 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Study & Events</span>
            <Sparkles className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2 text-slate-900 dark:text-white">
            {data.events.length} Events
          </div>
          <div className="text-xs text-indigo-600 dark:text-indigo-400 mt-1 font-medium">
            Open AI Study Assistant →
          </div>
        </button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <HorizontalBarChart
          title="Attendance by Course"
          subtitle="Tap Attendance tab to scan or enter live QR check-in codes"
          data={attendanceSummary.byCourse}
          threshold={75}
        />
        <TrendAreaChart
          title="Academic Performance Snapshot"
          subtitle="Course-wise percentage across published results"
          points={scorePoints}
          unit="%"
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-600" />
              Weekly Class Schedule
            </h3>
            <button
              type="button"
              onClick={() => setSection('timetable')}
              className="text-xs text-indigo-600 dark:text-indigo-400 font-medium hover:underline"
            >
              Full Timetable
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.timetable.slice(0, 4).map((slot) => (
              <div key={slot.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium text-slate-900 dark:text-slate-100">
                    {slot.courseCode} · {slot.courseTitle}
                  </div>
                  <div className="text-xs text-slate-500">
                    {slot.day} · {slot.facultyName} · {slot.room}
                  </div>
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                  {slot.startTime}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-indigo-600" />
              Latest Campus Circulars
            </h3>
            <button
              type="button"
              onClick={() => setSection('notices')}
              className="text-xs text-indigo-600 dark:text-indigo-400 font-medium hover:underline"
            >
              All Notices
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.notices.slice(0, 3).map((n) => (
              <div key={n.id} className="py-2.5 space-y-0.5">
                <div className="text-xs text-slate-500">
                  {n.category} · {n.priority}
                </div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {n.title}
                </div>
              </div>
            ))}
          </div>
          <div className="pt-2 flex gap-2">
            <button
              type="button"
              onClick={() => setSection('faculty-connect')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Message Faculty Advisor
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
