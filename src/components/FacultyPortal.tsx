import React, { useMemo, useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { QRCodeSVG } from 'qrcode.react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FilePlus2,
  GraduationCap,
  Loader2,
  Plus,
  QrCode,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { CampusDataState } from '../hooks/useCampusData';
import type { PortalSection, StudentRecord, Submission } from '../types';
import { HorizontalBarChart } from './AnalyticsCharts';
import {
  EventsView,
  LeavesView,
  NoticesView,
  ProfileView,
  TimetableView,
} from './SharedModules';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function computeGrade(total: number): string {
  if (total >= 135) return 'O';
  if (total >= 120) return 'A+';
  if (total >= 105) return 'A';
  if (total >= 90) return 'B+';
  if (total >= 75) return 'B';
  if (total >= 60) return 'C';
  return 'F';
}

interface PlagiarismResult {
  similarityScore: number;
  peerOverlapScore: number;
  originalityStatus: string;
  verdict: string;
  flaggedSegments: string[];
  recommendations: string[];
}

export function FacultyPortal({
  section,
  setSection,
  data,
}: {
  section: PortalSection;
  setSection: (s: PortalSection) => void;
  data: CampusDataState;
}) {
  const account = data.account!;

  // Attendance & QR generator state (kept top-level per Rules of Hooks)
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [attDate, setAttDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [studentStatuses, setStudentStatuses] = useState<Record<string, 'present' | 'absent' | 'late'>>({});
  const [savingRegister, setSavingRegister] = useState(false);
  const [attFeedback, setAttFeedback] = useState<string | null>(null);
  const [creatingQr, setCreatingQr] = useState(false);

  const activeCourse = useMemo(
    () => data.courses.find((c) => c.id === selectedCourseId) || data.courses[0] || null,
    [data.courses, selectedCourseId]
  );

  // Assignment creation + plagiarism check + grading
  const [asgnTitle, setAsgnTitle] = useState('');
  const [asgnDesc, setAsgnDesc] = useState('');
  const [asgnDue, setAsgnDue] = useState('2026-12-22');
  const [asgnMaxMarks, setAsgnMaxMarks] = useState(100);
  const [creatingAsgn, setCreatingAsgn] = useState(false);

  const [checkingSubId, setCheckingSubId] = useState<string | null>(null);
  const [plagiarismReports, setPlagiarismReports] = useState<Record<string, PlagiarismResult>>({});
  const [plagiarismError, setPlagiarismError] = useState<string | null>(null);
  const [gradeInputs, setGradeInputs] = useState<Record<string, { marks: string; feedback: string }>>({});

  // Study material upload state
  const [matTitle, setMatTitle] = useState('');
  const [matCategory, setMatCategory] = useState<'Lecture Notes' | 'Lab Manual' | 'Reference' | 'Question Bank'>('Lecture Notes');
  const [matSummary, setMatSummary] = useState('');
  const [matUrl, setMatUrl] = useState('');
  const [savingMat, setSavingMat] = useState(false);

  // Marks entry state
  const [markStudentId, setMarkStudentId] = useState<string>('');
  const [internalInput, setInternalInput] = useState('42');
  const [externalInput, setExternalInput] = useState('82');
  const [savingMark, setSavingMark] = useState(false);
  const [markFeedback, setMarkFeedback] = useState<string | null>(null);

  // Mentor notes edit state
  const [mentorEdits, setMentorEdits] = useState<Record<string, string>>({});
  const [mentorSavedId, setMentorSavedId] = useState<string | null>(null);

  const handleCreateQrSession = async () => {
    if (!activeCourse || creatingQr) return;
    setCreatingQr(true);
    const id = makeId('qr');
    const token = `${activeCourse.code.replace(/[^A-Z0-9]/gi, '').slice(0, 4).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
    try {
      await setDoc(doc(db, 'qrSessions', id), {
        id,
        courseId: activeCourse.id,
        courseCode: activeCourse.code,
        courseTitle: activeCourse.title,
        token,
        date: attDate,
        facultyUid: account.uid,
        facultyName: account.displayName.slice(0, 120),
        active: true,
        expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
        createdAt: serverTimestamp(),
      });
      const notifId = makeId('notif');
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: account.uid,
        broadcast: true,
        title: `QR Attendance Open · ${activeCourse.code}`,
        message: `${account.displayName} started QR check-in (${token}).`,
        category: 'Attendance',
        read: false,
        createdAt: serverTimestamp(),
      });
      setAttFeedback(`Live QR session created (${token}) for ${activeCourse.code}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `qrSessions/${id}`);
    } finally {
      setCreatingQr(false);
    }
  };

  const handleToggleQr = async (sessionId: string, active: boolean) => {
    try {
      await updateDoc(doc(db, 'qrSessions', sessionId), {
        active: !active,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `qrSessions/${sessionId}`);
    }
  };

  const handleSaveManualRegister = async () => {
    if (!activeCourse || savingRegister || data.students.length === 0) return;
    setSavingRegister(true);
    setAttFeedback(null);
    try {
      for (const stu of data.students) {
        const status = studentStatuses[stu.id] || 'present';
        const id = `att_${activeCourse.id}_${stu.id}_${attDate.replace(/-/g, '')}`;
        await setDoc(doc(db, 'attendance', id), {
          id,
          courseId: activeCourse.id,
          courseCode: activeCourse.code,
          courseTitle: activeCourse.title,
          studentId: stu.id,
          studentUid: stu.uid || stu.id,
          studentName: stu.name.slice(0, 120),
          date: attDate,
          status,
          method: 'manual',
          markedByUid: account.uid,
          createdAt: serverTimestamp(),
        });
      }
      setAttFeedback(`Saved register for ${data.students.length} students in ${activeCourse.code}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'attendance');
    } finally {
      setSavingRegister(false);
    }
  };

  const handlePublishAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse || asgnTitle.trim().length < 2 || asgnDesc.trim().length < 2 || creatingAsgn) return;
    setCreatingAsgn(true);
    const id = makeId('asgn');
    try {
      await setDoc(doc(db, 'assignments', id), {
        id,
        courseId: activeCourse.id,
        courseCode: activeCourse.code,
        title: asgnTitle.trim().slice(0, 180),
        description: asgnDesc.trim().slice(0, 2000),
        dueDate: asgnDue,
        maxMarks: Math.max(1, Math.min(500, Math.round(Number(asgnMaxMarks) || 100))),
        facultyUid: account.uid,
        facultyName: account.displayName.slice(0, 120),
        published: true,
        createdAt: serverTimestamp(),
      });
      setAsgnTitle('');
      setAsgnDesc('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `assignments/${id}`);
    } finally {
      setCreatingAsgn(false);
    }
  };

  const handleRunPlagiarismCheck = async (sub: Submission) => {
    setCheckingSubId(sub.id);
    setPlagiarismError(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) throw new Error('Authentication required.');
      const asgn = data.assignments.find((a) => a.id === sub.assignmentId);
      const course = data.courses.find((c) => c.id === sub.courseId);
      const peers = data.submissions
        .filter((s) => s.assignmentId === sub.assignmentId && s.id !== sub.id)
        .map((s) => s.content);

      const res = await fetch('/api/ai/plagiarism-check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          submissionText: sub.content,
          assignmentTitle: asgn?.title || 'Assignment',
          courseTitle: course?.title || 'Coursework',
          peerTexts: peers,
        }),
      });
      const result = (await res.json()) as PlagiarismResult & { error?: string };
      if (!res.ok) throw new Error(result.error || 'Plagiarism check failed.');

      setPlagiarismReports((prev) => ({ ...prev, [sub.id]: result }));
      await updateDoc(doc(db, 'submissions', sub.id), {
        plagiarismScore: Math.max(0, Math.min(100, Math.round(result.similarityScore))),
        plagiarismVerdict: `${result.originalityStatus}: ${result.verdict}`.slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      setPlagiarismError(err instanceof Error ? err.message : 'Unable to analyze submission.');
    } finally {
      setCheckingSubId(null);
    }
  };

  const handleGradeSubmission = async (sub: Submission, maxMarks: number) => {
    const entry = gradeInputs[sub.id];
    const parsed = Number(entry?.marks ?? sub.marksAwarded ?? 0);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > maxMarks) return;
    try {
      await updateDoc(doc(db, 'submissions', sub.id), {
        status: 'graded',
        marksAwarded: Math.round(parsed),
        feedback: (entry?.feedback ?? sub.feedback ?? 'Reviewed and graded.').slice(0, 1000),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `submissions/${sub.id}`);
    }
  };

  const handleUploadMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse || matTitle.trim().length < 2 || matSummary.trim().length < 2 || savingMat) return;
    setSavingMat(true);
    const id = makeId('mat');
    try {
      await setDoc(doc(db, 'studyMaterials', id), {
        id,
        courseId: activeCourse.id,
        courseCode: activeCourse.code,
        title: matTitle.trim().slice(0, 180),
        category: matCategory,
        summary: matSummary.trim().slice(0, 1000),
        resourceUrl: matUrl.trim().slice(0, 400),
        uploadedByUid: account.uid,
        uploadedByName: account.displayName.slice(0, 120),
        createdAt: serverTimestamp(),
      });
      setMatTitle('');
      setMatSummary('');
      setMatUrl('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `studyMaterials/${id}`);
    } finally {
      setSavingMat(false);
    }
  };

  const handleSaveMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = data.students.find((s) => s.id === (markStudentId || data.students[0]?.id)) || data.students[0];
    if (!activeCourse || !stu || savingMark) return;
    const internal = Number(internalInput);
    const external = Number(externalInput);
    if (!Number.isFinite(internal) || !Number.isFinite(external)) return;
    const safeInt = Math.max(0, Math.min(50, Math.round(internal)));
    const safeExt = Math.max(0, Math.min(100, Math.round(external)));
    const total = safeInt + safeExt;
    const grade = computeGrade(total);

    setSavingMark(true);
    setMarkFeedback(null);
    const id = `mark_${activeCourse.id}_${stu.id}`;
    try {
      await setDoc(doc(db, 'marks', id), {
        id,
        studentId: stu.id,
        studentUid: stu.uid || stu.id,
        studentName: stu.name.slice(0, 120),
        courseId: activeCourse.id,
        courseCode: activeCourse.code,
        courseTitle: activeCourse.title,
        semester: stu.semester,
        internalMarks: safeInt,
        externalMarks: safeExt,
        totalMarks: total,
        grade,
        updatedByUid: account.uid,
        updatedAt: serverTimestamp(),
      });
      setMarkFeedback(`Saved marks for ${stu.name} in ${activeCourse.code} (${total}/150 · Grade ${grade}).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `marks/${id}`);
    } finally {
      setSavingMark(false);
    }
  };

  const handleSaveMentorNotes = async (stu: StudentRecord) => {
    const notes = mentorEdits[stu.id] ?? stu.mentorNotes ?? '';
    try {
      await updateDoc(doc(db, 'studentDirectory', stu.id), {
        mentorNotes: notes.slice(0, 500),
      });
      setMentorSavedId(stu.id);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `studentDirectory/${stu.id}`);
    }
  };

  if (section === 'profile') {
    return (
      <ProfileView
        account={account}
        departments={data.departments}
        activeRole="faculty"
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
        canManage={true}
        account={account}
      />
    );
  }
  if (section === 'leaves') {
    return (
      <LeavesView
        leaves={data.leaves}
        account={account}
        canApprove={true}
        activeRole="faculty"
      />
    );
  }
  if (section === 'events') {
    return (
      <EventsView
        events={data.events}
        registrations={data.eventRegistrations}
        account={account}
        canCreate={true}
      />
    );
  }

  if (section === 'attendance') {
    const activeQr = data.qrSessions.filter((q) => q.active);
    return (
      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Course</label>
              <select
                value={activeCourse?.id || ''}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
              >
                {data.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Session Date</label>
              <input
                type="date"
                value={attDate}
                onChange={(e) => setAttDate(e.target.value)}
                className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleCreateQrSession}
            disabled={creatingQr || !activeCourse}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            <QrCode className="w-4 h-4" />
            {creatingQr ? 'Generating...' : 'Generate Live QR Session'}
          </button>
        </div>

        {attFeedback && (
          <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
            {attFeedback}
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Active QR Attendance Tokens
            </h3>
            {activeQr.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-sm text-slate-500">
                No active QR sessions. Click &ldquo;Generate Live QR Session&rdquo; to open student self-check-in.
              </div>
            ) : (
              activeQr.map((qs) => (
                <div
                  key={qs.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center gap-5"
                >
                  <div className="p-2.5 bg-white rounded-lg border border-slate-200 shrink-0">
                    <QRCodeSVG
                      value={`CAMPUSCONNECT:QR:${qs.token}:${qs.courseCode}`}
                      size={104}
                    />
                  </div>
                  <div className="space-y-1.5 min-w-0">
                    <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      {qs.courseCode}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {qs.courseTitle}
                    </div>
                    <div className="font-mono text-lg font-bold tracking-wider text-slate-900 dark:text-white">
                      {qs.token}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleQr(qs.id, qs.active)}
                      className="text-xs text-rose-600 hover:underline font-medium"
                    >
                      Close QR Session
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Batch Attendance Register · {activeCourse?.code}
              </h3>
              <button
                type="button"
                onClick={handleSaveManualRegister}
                disabled={savingRegister}
                className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
              >
                {savingRegister ? 'Saving...' : 'Save Register'}
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.students.map((stu) => {
                const st = studentStatuses[stu.id] || 'present';
                return (
                  <div key={stu.id} className="px-5 py-3 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {stu.name}
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        {stu.rollNumber} · Sem {stu.semester} ({stu.section})
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(['present', 'late', 'absent'] as const).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setStudentStatuses((prev) => ({ ...prev, [stu.id]: opt }))
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize border ${
                            st === opt
                              ? opt === 'present'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : opt === 'late'
                                ? 'bg-amber-500 text-white border-amber-500'
                                : 'bg-rose-600 text-white border-rose-600'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'assignments') {
    return (
      <div className="space-y-6">
        <form
          onSubmit={handlePublishAssignment}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Create & Publish Assignment
          </h3>
          <div className="grid sm:grid-cols-4 gap-3">
            <select
              value={activeCourse?.id || ''}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            >
              {data.courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={asgnTitle}
              onChange={(e) => setAsgnTitle(e.target.value)}
              placeholder="Assignment title..."
              className="sm:col-span-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={asgnDue}
                onChange={(e) => setAsgnDue(e.target.value)}
                className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2"
              />
              <input
                type="number"
                min={10}
                max={500}
                value={asgnMaxMarks}
                onChange={(e) => setAsgnMaxMarks(Number(e.target.value))}
                className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2"
              />
            </div>
          </div>
          <textarea
            required
            rows={2}
            value={asgnDesc}
            onChange={(e) => setAsgnDesc(e.target.value)}
            placeholder="Assignment instructions and rubric..."
            className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2"
          />
          <button
            type="submit"
            disabled={creatingAsgn}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            {creatingAsgn ? 'Publishing...' : 'Publish Assignment'}
          </button>
        </form>

        {plagiarismError && (
          <div className="px-4 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
            {plagiarismError}
          </div>
        )}

        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Student Submissions & AI Integrity Review
          </h3>
          {data.submissions.map((sub) => {
            const asgn = data.assignments.find((a) => a.id === sub.assignmentId);
            const report = plagiarismReports[sub.id];
            const score = report?.similarityScore ?? sub.plagiarismScore;
            const verdict = report?.verdict ?? sub.plagiarismVerdict;
            const entry = gradeInputs[sub.id] || {
              marks: String(sub.marksAwarded ?? ''),
              feedback: sub.feedback ?? '',
            };
            return (
              <div
                key={sub.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {sub.studentName}
                      </span>{' '}
                      · {asgn?.courseCode} · {asgn?.title}
                    </div>
                    <p className="mt-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg">
                      {sub.content}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={checkingSubId === sub.id}
                    onClick={() => handleRunPlagiarismCheck(sub)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-semibold shrink-0"
                  >
                    {checkingSubId === sub.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    {checkingSubId === sub.id ? 'Checking...' : 'Run AI Plagiarism Check'}
                  </button>
                </div>

                {score !== undefined && (
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                        <ShieldAlert className="w-4 h-4 text-indigo-600" />
                        Similarity Score:{' '}
                        <span
                          className={`font-mono ${
                            score >= 45
                              ? 'text-rose-600'
                              : score >= 20
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {score}%
                        </span>
                      </span>
                      {report && (
                        <span className="text-slate-500">
                          Peer 4-gram overlap: {report.peerOverlapScore}%
                        </span>
                      )}
                    </div>
                    {verdict && <p className="text-slate-600 dark:text-slate-300">{verdict}</p>}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <input
                    type="number"
                    min={0}
                    max={asgn?.maxMarks || 100}
                    value={entry.marks}
                    onChange={(e) =>
                      setGradeInputs((prev) => ({
                        ...prev,
                        [sub.id]: { ...entry, marks: e.target.value },
                      }))
                    }
                    placeholder={`Marks / ${asgn?.maxMarks || 100}`}
                    className="w-32 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
                  />
                  <input
                    type="text"
                    value={entry.feedback}
                    onChange={(e) =>
                      setGradeInputs((prev) => ({
                        ...prev,
                        [sub.id]: { ...entry, feedback: e.target.value },
                      }))
                    }
                    placeholder="Faculty feedback..."
                    className="flex-1 min-w-[200px] text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
                  />
                  <button
                    type="button"
                    onClick={() => handleGradeSubmission(sub, asgn?.maxMarks || 100)}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    {sub.status === 'graded' ? 'Update Grade' : 'Save Grade'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (section === 'materials') {
    return (
      <div className="space-y-6">
        <form
          onSubmit={handleUploadMaterial}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FilePlus2 className="w-4 h-4 text-indigo-600" />
            Upload Course Study Material
          </h3>
          <div className="grid sm:grid-cols-3 gap-3">
            <select
              value={activeCourse?.id || ''}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            >
              {data.courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={matTitle}
              onChange={(e) => setMatTitle(e.target.value)}
              placeholder="Material title..."
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <select
              value={matCategory}
              onChange={(e) => setMatCategory(e.target.value as typeof matCategory)}
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            >
              <option value="Lecture Notes">Lecture Notes</option>
              <option value="Lab Manual">Lab Manual</option>
              <option value="Reference">Reference</option>
              <option value="Question Bank">Question Bank</option>
            </select>
          </div>
          <input
            type="url"
            value={matUrl}
            onChange={(e) => setMatUrl(e.target.value)}
            placeholder="Resource URL (optional)"
            className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
          />
          <textarea
            required
            rows={2}
            value={matSummary}
            onChange={(e) => setMatSummary(e.target.value)}
            placeholder="Module summary and topics covered..."
            className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
          />
          <button
            type="submit"
            disabled={savingMat}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            {savingMat ? 'Uploading...' : 'Publish Study Material'}
          </button>
        </form>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.materials.map((m) => (
            <div
              key={m.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2"
            >
              <div className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold">
                {m.courseCode} · {m.category}
              </div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{m.title}</h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{m.summary}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'results') {
    return (
      <div className="space-y-6">
        <form
          onSubmit={handleSaveMarks}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Examination Marks Entry
          </h3>
          <div className="grid sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Student</label>
              <select
                value={markStudentId || data.students[0]?.id || ''}
                onChange={(e) => setMarkStudentId(e.target.value)}
                className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
              >
                {data.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.rollNumber} · {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Course</label>
              <select
                value={activeCourse?.id || ''}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
              >
                {data.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Internal (/50)</label>
              <input
                type="number"
                min={0}
                max={50}
                value={internalInput}
                onChange={(e) => setInternalInput(e.target.value)}
                className="w-full text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">External (/100)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={externalInput}
                onChange={(e) => setExternalInput(e.target.value)}
                className="w-full text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
              />
            </div>
          </div>
          {markFeedback && (
            <div className="text-xs text-emerald-600 dark:text-emerald-400">{markFeedback}</div>
          )}
          <button
            type="submit"
            disabled={savingMark}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            {savingMark ? 'Saving...' : 'Publish Course Marks'}
          </button>
        </form>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Course</th>
                  <th className="py-3 px-4 text-right">Internal</th>
                  <th className="py-3 px-4 text-right">External</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.marks.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 px-4 font-medium">{m.studentName}</td>
                    <td className="py-3 px-4">
                      {m.courseCode} · {m.courseTitle}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{m.internalMarks}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{m.externalMarks}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">{m.totalMarks}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-indigo-600">{m.grade}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'students') {
    return (
      <div className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Student Roster & Academic Mentoring
        </h2>
        <div className="grid md:grid-cols-2 gap-4">
          {data.students.map((stu) => {
            const notesVal = mentorEdits[stu.id] ?? stu.mentorNotes ?? '';
            return (
              <div
                key={stu.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {stu.name}
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      {stu.rollNumber} · Sem {stu.semester} ({stu.section}) · CGPA {stu.cgpa.toFixed(2)}
                    </div>
                  </div>
                  <span className="text-xs font-medium capitalize text-emerald-600">
                    {stu.status}
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={notesVal}
                  onChange={(e) =>
                    setMentorEdits((prev) => ({ ...prev, [stu.id]: e.target.value }))
                  }
                  placeholder="Add mentoring notes..."
                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
                />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-emerald-600">
                    {mentorSavedId === stu.id ? 'Mentor notes saved' : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSaveMentorNotes(stu)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                  >
                    Save Mentor Note
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Faculty Dashboard
  const pendingSubs = data.submissions.filter((s) => s.status === 'submitted');
  const pendingLeaves = data.leaves.filter((l) => l.status === 'Pending');
  const courseAttData = data.courses.map((c) => {
    const recs = data.attendance.filter((a) => a.courseId === c.id);
    const ok = recs.filter((a) => a.status === 'present' || a.status === 'late').length;
    return {
      label: c.code,
      sublabel: c.title,
      value: recs.length > 0 ? Math.round((ok / recs.length) * 100) : 100,
    };
  });

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setSection('courses')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Active Courses</span>
            <BookOpen className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2">{data.courses.length}</div>
          <div className="text-xs text-slate-500 mt-1">Assigned this semester</div>
        </button>

        <button
          type="button"
          onClick={() => setSection('assignments')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Pending Grading</span>
            <ClipboardCheck className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2">{pendingSubs.length}</div>
          <div className="text-xs text-indigo-600 dark:text-indigo-400 mt-1 font-medium">
            Review & run plagiarism check →
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection('students')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Students Mentored</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2">{data.students.length}</div>
          <div className="text-xs text-slate-500 mt-1">Active academic roster</div>
        </button>

        <button
          type="button"
          onClick={() => setSection('leaves')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Leave Requests</span>
            <GraduationCap className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2">{pendingLeaves.length}</div>
          <div className="text-xs text-slate-500 mt-1">Pending approval</div>
        </button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <HorizontalBarChart
          title="Course Attendance Health"
          subtitle="Aggregate recorded attendance across courses"
          data={courseAttData}
          threshold={75}
        />

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Quick Faculty Actions
            </h3>
            <CheckCircle2 className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSection('attendance')}
              className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-indigo-400 text-left"
            >
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Launch QR Attendance
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Start live token or mark batch register
              </div>
            </button>
            <button
              type="button"
              onClick={() => setSection('assignments')}
              className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-indigo-400 text-left"
            >
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Plagiarism & Grading
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Analyze originality and publish marks
              </div>
            </button>
            <button
              type="button"
              onClick={() => setSection('materials')}
              className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-indigo-400 text-left"
            >
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Upload Study Notes
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Share lecture slides & lab manuals
              </div>
            </button>
            <button
              type="button"
              onClick={() => setSection('results')}
              className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-indigo-400 text-left"
            >
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Update Exam Marks
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Enter internal & external evaluations
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
