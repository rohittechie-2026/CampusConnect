import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  FileCheck2,
  Plus,
  QrCode,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { HorizontalBarChart } from './AnalyticsCharts';
import type {
  Assignment,
  AttendanceRecord,
  Course,
  ExamMark,
  FacultyMessage,
  FacultyRecord,
  LeaveApplication,
  PortalSection,
  QrSession,
  StudentRecord,
  StudyMaterial,
  Submission,
  UserAccount,
} from '../types';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function computeGrade(total: number): string {
  const pct = (total / 150) * 100;
  if (pct >= 90) return 'O';
  if (pct >= 80) return 'A+';
  if (pct >= 70) return 'A';
  if (pct >= 60) return 'B+';
  if (pct >= 50) return 'B';
  if (pct >= 40) return 'C';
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

interface FacultyPortalProps {
  section: PortalSection;
  onNavigate: (s: PortalSection) => void;
  account: UserAccount;
  courses: Course[];
  students: StudentRecord[];
  faculty: FacultyRecord[];
  attendance: AttendanceRecord[];
  qrSessions: QrSession[];
  assignments: Assignment[];
  submissions: Submission[];
  materials: StudyMaterial[];
  marks: ExamMark[];
  leaves: LeaveApplication[];
  messages: FacultyMessage[];
}

export const FacultyPortal: React.FC<FacultyPortalProps> = ({
  section,
  onNavigate,
  account,
  courses,
  students,
  attendance,
  qrSessions,
  assignments,
  submissions,
  materials,
  marks,
  leaves,
  messages,
}) => {
  const [selectedCourseId, setSelectedCourseId] = useState(courses[0]?.id ?? '');
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attDraft, setAttDraft] = useState<Record<string, 'present' | 'absent' | 'late'>>({});
  const [attSavedMsg, setAttSavedMsg] = useState('');

  // Assignments & Plagiarism
  const [showCreateAsgn, setShowCreateAsgn] = useState(false);
  const [asgnTitle, setAsgnTitle] = useState('');
  const [asgnDesc, setAsgnDesc] = useState('');
  const [asgnDue, setAsgnDue] = useState('2026-12-20');
  const [asgnMaxMarks, setAsgnMaxMarks] = useState(100);
  const [plagiarismLoadingId, setPlagiarismLoadingId] = useState<string | null>(null);
  const [plagiarismReports, setPlagiarismReports] = useState<Record<string, PlagiarismResult>>({});
  const [gradeInputs, setGradeInputs] = useState<Record<string, { marks: string; feedback: string }>>({});

  // Materials
  const [matTitle, setMatTitle] = useState('');
  const [matCategory, setMatCategory] = useState<StudyMaterial['category']>('Lecture Notes');
  const [matSummary, setMatSummary] = useState('');
  const [matCourseId, setMatCourseId] = useState(courses[0]?.id ?? '');

  // Marks
  const [markCourseId, setMarkCourseId] = useState(courses[0]?.id ?? '');
  const [markStudentId, setMarkStudentId] = useState(students[0]?.id ?? '');
  const [internalVal, setInternalVal] = useState(40);
  const [externalVal, setExternalVal] = useState(80);
  const [markSavedMsg, setMarkSavedMsg] = useState('');

  // Student search & mentor notes
  const [studentSearch, setStudentSearch] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');

  // Reply to student messages
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  const activeCourse = courses.find((c) => c.id === selectedCourseId) ?? courses[0];
  const ungradedCount = submissions.filter((s) => s.status !== 'graded').length;
  const activeQrCount = qrSessions.filter((q) => q.active).length;
  const pendingLeavesCount = leaves.filter((l) => l.status === 'Pending').length;

  async function handleStartQrSession() {
    if (!activeCourse) return;
    const id = makeId('qr');
    const token = `${activeCourse.code.slice(0, 3)}${Math.random().toString(36).slice(2, 5)}`.toUpperCase();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    try {
      await setDoc(doc(db, 'qrSessions', id), {
        id,
        courseId: activeCourse.id,
        courseCode: activeCourse.code,
        courseTitle: activeCourse.title,
        token,
        date: attDate,
        facultyUid: account.uid,
        facultyName: account.displayName,
        active: true,
        expiresAt,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `qrSessions/${id}`);
    }
  }

  async function handleToggleQr(qs: QrSession) {
    try {
      await updateDoc(doc(db, 'qrSessions', qs.id), {
        active: !qs.active,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `qrSessions/${qs.id}`);
    }
  }

  async function handleSaveBatchAttendance() {
    if (!activeCourse) return;
    try {
      for (const stu of students) {
        const status = attDraft[stu.id] ?? 'present';
        const id = `att_${activeCourse.id}_${stu.id}_${attDate}`.replace(/[^a-zA-Z0-9_-]/g, '_');
        await setDoc(doc(db, 'attendance', id), {
          id,
          courseId: activeCourse.id,
          courseCode: activeCourse.code,
          courseTitle: activeCourse.title,
          studentId: stu.id,
          studentUid: stu.uid || stu.id,
          studentName: stu.name,
          date: attDate,
          status,
          method: 'manual',
          markedByUid: account.uid,
          createdAt: serverTimestamp(),
        });
      }
      setAttSavedMsg(`Saved attendance for ${students.length} students on ${attDate}.`);
      setTimeout(() => setAttSavedMsg(''), 3000);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'attendance');
    }
  }

  async function handleCreateAssignment(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCourse || !asgnTitle.trim()) return;
    const id = makeId('asgn');
    try {
      await setDoc(doc(db, 'assignments', id), {
        id,
        courseId: activeCourse.id,
        courseCode: activeCourse.code,
        title: asgnTitle.trim(),
        description: asgnDesc.trim(),
        dueDate: asgnDue,
        maxMarks: Number(asgnMaxMarks) || 100,
        facultyUid: account.uid,
        facultyName: account.displayName,
        published: true,
        createdAt: serverTimestamp(),
      });
      setAsgnTitle('');
      setAsgnDesc('');
      setShowCreateAsgn(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `assignments/${id}`);
    }
  }

  async function handlePlagiarismCheck(sub: Submission) {
    setPlagiarismLoadingId(sub.id);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Authentication required.');
      const peerTexts = submissions
        .filter((other) => other.assignmentId === sub.assignmentId && other.id !== sub.id)
        .map((other) => other.content);
      const asgn = assignments.find((a) => a.id === sub.assignmentId);
      const course = courses.find((c) => c.id === sub.courseId);

      const res = await fetch('/api/ai/plagiarism-check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          submissionText: sub.content,
          assignmentTitle: asgn?.title ?? 'Assignment',
          courseTitle: course?.title ?? 'Coursework',
          peerTexts,
        }),
      });
      const data = (await res.json()) as PlagiarismResult & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Plagiarism check failed.');

      setPlagiarismReports((prev) => ({ ...prev, [sub.id]: data }));
      await updateDoc(doc(db, 'submissions', sub.id), {
        plagiarismScore: Math.round(data.similarityScore),
        plagiarismVerdict: `${data.originalityStatus}: ${data.verdict}`.slice(0, 480),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error(err);
    } finally {
      setPlagiarismLoadingId(null);
    }
  }

  async function handleGradeSubmission(sub: Submission) {
    const draft = gradeInputs[sub.id];
    const parsedMarks = Number(draft?.marks ?? sub.marksAwarded ?? 85);
    const safeMarks = Number.isFinite(parsedMarks) ? Math.max(0, Math.min(500, Math.round(parsedMarks))) : 0;
    const feedbackVal = (draft?.feedback ?? sub.feedback ?? 'Well structured submission.').trim();
    try {
      await updateDoc(doc(db, 'submissions', sub.id), {
        status: 'graded',
        marksAwarded: safeMarks,
        feedback: feedbackVal,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `submissions/${sub.id}`);
    }
  }

  async function handleUploadMaterial(e: React.FormEvent) {
    e.preventDefault();
    const course = courses.find((c) => c.id === matCourseId) ?? courses[0];
    if (!course || !matTitle.trim()) return;
    const id = makeId('mat');
    try {
      await setDoc(doc(db, 'studyMaterials', id), {
        id,
        courseId: course.id,
        courseCode: course.code,
        title: matTitle.trim(),
        category: matCategory,
        summary: matSummary.trim(),
        resourceUrl: `https://campusconnect.edu/resources/${id}`,
        uploadedByUid: account.uid,
        uploadedByName: account.displayName,
        createdAt: serverTimestamp(),
      });
      setMatTitle('');
      setMatSummary('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `studyMaterials/${id}`);
    }
  }

  async function handleSaveMark(e: React.FormEvent) {
    e.preventDefault();
    const course = courses.find((c) => c.id === markCourseId) ?? courses[0];
    const student = students.find((s) => s.id === markStudentId) ?? students[0];
    if (!course || !student) return;

    const internal = Math.max(0, Math.min(50, Math.round(internalVal)));
    const external = Math.max(0, Math.min(100, Math.round(externalVal)));
    const total = internal + external;
    const grade = computeGrade(total);
    const id = `mark_${course.id}_${student.id}`.replace(/[^a-zA-Z0-9_-]/g, '_');

    try {
      await setDoc(doc(db, 'marks', id), {
        id,
        studentId: student.id,
        studentUid: student.uid || student.id,
        studentName: student.name,
        courseId: course.id,
        courseCode: course.code,
        courseTitle: course.title,
        semester: course.semester,
        internalMarks: internal,
        externalMarks: external,
        totalMarks: total,
        grade,
        updatedByUid: account.uid,
        updatedAt: serverTimestamp(),
      });
      setMarkSavedMsg(`Saved ${course.code} marks for ${student.name}: ${total}/150 (${grade}).`);
      setTimeout(() => setMarkSavedMsg(''), 3000);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `marks/${id}`);
    }
  }

  async function handleSaveMentorNote(stu: StudentRecord) {
    try {
      await updateDoc(doc(db, 'studentDirectory', stu.id), {
        mentorNotes: noteText.trim(),
      });
      setEditingNoteId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `studentDirectory/${stu.id}`);
    }
  }

  async function handleReplyMessage(orig: FacultyMessage) {
    const body = (replyText[orig.id] ?? '').trim();
    if (!body) return;
    const id = makeId('msg');
    try {
      await setDoc(doc(db, 'messages', id), {
        id,
        threadKey: orig.threadKey,
        senderUid: account.uid,
        senderName: account.displayName,
        senderRole: 'faculty',
        receiverUid: orig.senderUid,
        receiverName: orig.senderName,
        subject: orig.subject ? `Re: ${orig.subject}` : 'Faculty Reply',
        body,
        createdAt: serverTimestamp(),
      });
      setReplyText((prev) => ({ ...prev, [orig.id]: '' }));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `messages/${id}`);
    }
  }

  // --- FACULTY DASHBOARD ---
  if (section === 'dashboard') {
    const courseAttSummary = courses.map((c) => {
      const logs = attendance.filter((a) => a.courseId === c.id);
      const present = logs.filter((a) => a.status === 'present' || a.status === 'late').length;
      return {
        label: `${c.code} · ${c.title}`,
        value: logs.length > 0 ? Math.round((present / logs.length) * 100) : 100,
      };
    });

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
              Faculty Workspace
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Manage lectures, classroom QR attendance, assignment grading, and student mentoring.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap shrink-0"
          >
            <QrCode className="w-4 h-4" />
            Launch QR Attendance
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Active Courses', value: String(courses.length), icon: BookOpen },
            { label: 'Live QR Sessions', value: String(activeQrCount), icon: QrCode },
            { label: 'Submissions to Grade', value: String(ungradedCount), icon: FileCheck2 },
            { label: 'Pending Leave Approvals', value: String(pendingLeavesCount), icon: Users },
          ].map((k) => (
            <div
              key={k.label}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{k.label}</span>
                <k.icon className="w-4 h-4 text-slate-400" />
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-2">
                {k.value}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7">
            <HorizontalBarChart
              title="Course Attendance Rate"
              subtitle="Across recorded sessions"
              threshold={75}
              items={courseAttSummary}
            />
          </div>
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
              Recent Student Messages
            </h3>
            {messages.length === 0 ? (
              <p className="text-sm text-slate-500">No student queries yet.</p>
            ) : (
              <div className="space-y-4">
                {messages.slice(0, 3).map((m) => (
                  <div key={m.id} className="pb-3 border-b last:border-b-0 border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="text-xs text-slate-500">
                      <span className="font-medium text-slate-800 dark:text-slate-200">{m.senderName}</span> · {m.subject || 'Query'}
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300">{m.body}</p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={replyText[m.id] ?? ''}
                        onChange={(e) => setReplyText((p) => ({ ...p, [m.id]: e.target.value }))}
                        placeholder="Quick reply..."
                        className="flex-1 px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => handleReplyMessage(m)}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                      >
                        Reply
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- ATTENDANCE MANAGEMENT & QR GENERATOR ---
  if (section === 'attendance') {
    const activeSessions = qrSessions.filter((q) => q.active);

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
              Attendance Management & QR Sessions
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Generate live classroom QR tokens or mark batch attendance manually.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={activeCourse?.id ?? ''}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.code} · {c.title}</option>
              ))}
            </select>
            <input
              type="date"
              value={attDate}
              onChange={(e) => setAttDate(e.target.value)}
              className="px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
                QR Attendance Generator
              </h3>
              <button
                type="button"
                onClick={handleStartQrSession}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Open Live Session
              </button>
            </div>

            {activeSessions.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No active QR sessions. Click Open Live Session to display a scannable classroom code.
              </p>
            ) : (
              <div className="space-y-4">
                {activeSessions.map((qs) => (
                  <div
                    key={qs.id}
                    className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4">
                      <div className="p-2 bg-white rounded-lg border border-slate-200 shrink-0">
                        <QRCodeSVG value={qs.token} size={84} />
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs font-mono text-blue-700 dark:text-blue-400 font-semibold">
                          {qs.courseCode} · {qs.date}
                        </div>
                        <div className="text-lg font-mono font-bold tracking-wider text-slate-900 dark:text-white">
                          {qs.token}
                        </div>
                        <div className="text-xs text-slate-500">Status: Open for student check-in</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleQr(qs)}
                      className="px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg shrink-0"
                    >
                      Close
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
                  Manual Attendance Register
                </h3>
                <p className="text-xs text-slate-500">{activeCourse?.code} · {attDate}</p>
              </div>
              <button
                type="button"
                onClick={handleSaveBatchAttendance}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap shrink-0"
              >
                <Check className="w-3.5 h-3.5" />
                Save Register
              </button>
            </div>

            {attSavedMsg && (
              <div className="px-6 py-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-700 dark:text-emerald-300 border-b border-emerald-200 dark:border-emerald-900">
                {attSavedMsg}
              </div>
            )}

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {students.map((stu) => {
                const current = attDraft[stu.id] ?? 'present';
                return (
                  <div key={stu.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{stu.name}</div>
                      <div className="text-xs font-mono text-slate-500">{stu.rollNumber} · Sem {stu.semester}</div>
                    </div>
                    <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                      {(['present', 'late', 'absent'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setAttDraft((prev) => ({ ...prev, [stu.id]: st }))}
                          className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                            current === st
                              ? st === 'present'
                                ? 'bg-emerald-700 text-white'
                                : st === 'late'
                                ? 'bg-amber-600 text-white'
                                : 'bg-red-700 text-white'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {st}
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

  // --- ASSIGNMENT MANAGEMENT & AI PLAGIARISM CHECK ---
  if (section === 'assignments') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
              Assignment Management & Plagiarism Checker
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Publish coursework, verify originality across peer submissions with Gemini AI, and grade responses.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateAsgn((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {showCreateAsgn ? 'Cancel' : 'Create Assignment'}
          </button>
        </div>

        {showCreateAsgn && (
          <form
            onSubmit={handleCreateAssignment}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            <select
              value={selectedCourseId || courses[0]?.id || ''}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.code} · {c.title}</option>
              ))}
            </select>
            <input
              type="text"
              required
              value={asgnTitle}
              onChange={(e) => setAsgnTitle(e.target.value)}
              placeholder="Assignment Title"
              className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                required
                value={asgnDue}
                onChange={(e) => setAsgnDue(e.target.value)}
                className="px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
              <input
                type="number"
                min={10}
                max={500}
                value={asgnMaxMarks}
                onChange={(e) => setAsgnMaxMarks(Number(e.target.value))}
                className="px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <textarea
              rows={2}
              required
              value={asgnDesc}
              onChange={(e) => setAsgnDesc(e.target.value)}
              placeholder="Instructions and grading rubric..."
              className="md:col-span-3 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <div className="md:col-span-3 flex justify-end">
              <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg">
                Publish Assignment
              </button>
            </div>
          </form>
        )}

        <div className="space-y-6">
          {assignments.map((asgn) => {
            const asgnSubs = submissions.filter((s) => s.assignmentId === asgn.id);
            return (
              <div
                key={asgn.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-xs font-mono text-blue-700 dark:text-blue-400">
                      {asgn.courseCode} · Due {asgn.dueDate} · Max {asgn.maxMarks} marks
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display mt-0.5">
                      {asgn.title}
                    </h3>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {asgnSubs.length} {asgnSubs.length === 1 ? 'submission' : 'submissions'}
                  </span>
                </div>

                {asgnSubs.length === 0 ? (
                  <p className="text-sm text-slate-500">No student submissions received yet.</p>
                ) : (
                  <div className="space-y-4">
                    {asgnSubs.map((sub) => {
                      const report = plagiarismReports[sub.id];
                      const draft = gradeInputs[sub.id] ?? {
                        marks: String(sub.marksAwarded ?? 88),
                        feedback: sub.feedback ?? '',
                      };

                      return (
                        <div
                          key={sub.id}
                          className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                                {sub.studentName}
                              </span>
                              <span className="text-xs text-slate-500 ml-2">
                                {sub.attachmentLabel || 'Text submission'} · {sub.status}
                              </span>
                            </div>

                            <button
                              type="button"
                              disabled={plagiarismLoadingId === sub.id}
                              onClick={() => handlePlagiarismCheck(sub)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg hover:border-blue-600 transition-colors"
                            >
                              <ShieldAlert className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                              {plagiarismLoadingId === sub.id ? 'Scanning...' : 'Run Plagiarism Check'}
                            </button>
                          </div>

                          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{sub.content}</p>

                          {(report || sub.plagiarismScore !== undefined) && (
                            <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs space-y-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold text-slate-900 dark:text-white">
                                  Originality Check: {report?.originalityStatus ?? 'Verified'}
                                </span>
                                <span
                                  className={`font-mono tabular-nums font-semibold ${
                                    (report?.similarityScore ?? sub.plagiarismScore ?? 0) >= 45
                                      ? 'text-red-700 dark:text-red-400'
                                      : (report?.similarityScore ?? sub.plagiarismScore ?? 0) >= 20
                                      ? 'text-amber-700 dark:text-amber-400'
                                      : 'text-emerald-700 dark:text-emerald-400'
                                  }`}
                                >
                                  Similarity: {report?.similarityScore ?? sub.plagiarismScore}%
                                  {report ? ` (Peer 4-gram overlap: ${report.peerOverlapScore}%)` : ''}
                                </span>
                              </div>
                              <p className="text-slate-600 dark:text-slate-300">
                                {report?.verdict ?? sub.plagiarismVerdict}
                              </p>
                              {report && report.flaggedSegments.length > 0 && (
                                <p className="text-amber-700 dark:text-amber-400">
                                  Flagged patterns: {report.flaggedSegments.join(' | ')}
                                </p>
                              )}
                            </div>
                          )}

                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                            <input
                              type="number"
                              min={0}
                              max={asgn.maxMarks}
                              value={draft.marks}
                              onChange={(e) =>
                                setGradeInputs((p) => ({
                                  ...p,
                                  [sub.id]: { ...draft, marks: e.target.value },
                                }))
                              }
                              placeholder="Marks"
                              className="w-28 px-3 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                            />
                            <input
                              type="text"
                              value={draft.feedback}
                              onChange={(e) =>
                                setGradeInputs((p) => ({
                                  ...p,
                                  [sub.id]: { ...draft, feedback: e.target.value },
                                }))
                              }
                              placeholder="Grading feedback for student..."
                              className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                            />
                            <button
                              type="button"
                              onClick={() => handleGradeSubmission(sub)}
                              className="px-4 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap shrink-0"
                            >
                              {sub.status === 'graded' ? 'Update Grade' : 'Save Grade'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // --- STUDY MATERIAL UPLOAD ---
  if (section === 'materials') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
            Study Material Upload
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Publish lecture notes, lab manuals, reference guides, and practice question banks.
          </p>
        </div>

        <form
          onSubmit={handleUploadMaterial}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <select
            value={matCourseId || courses[0]?.id || ''}
            onChange={(e) => setMatCourseId(e.target.value)}
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.code} · {c.title}</option>
            ))}
          </select>
          <input
            type="text"
            required
            value={matTitle}
            onChange={(e) => setMatTitle(e.target.value)}
            placeholder="Material Title (e.g., Module 5 Slides)"
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <select
            value={matCategory}
            onChange={(e) => setMatCategory(e.target.value as StudyMaterial['category'])}
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            {['Lecture Notes', 'Lab Manual', 'Reference', 'Question Bank'].map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
          <textarea
            rows={2}
            required
            value={matSummary}
            onChange={(e) => setMatSummary(e.target.value)}
            placeholder="Key topics covered in this resource..."
            className="md:col-span-3 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <div className="md:col-span-3 flex justify-end">
            <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg">
              Publish Resource
            </button>
          </div>
        </form>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {materials.map((m) => (
            <div key={m.id} className="p-5 flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-blue-700 dark:text-blue-400">
                  {m.courseCode} · {m.category}
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">{m.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{m.summary}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteDoc(doc(db, 'studyMaterials', m.id));
                  } catch (err) {
                    handleFirestoreError(err, OperationType.DELETE, `studyMaterials/${m.id}`);
                  }
                }}
                aria-label="Delete study material"
                className="p-2 text-slate-400 hover:text-red-600 rounded-lg"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // --- MARKS MANAGEMENT ---
  if (section === 'results') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
            Examination Marks Management
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Record internal assessment (max 50) and external exam (max 100) marks with automatic grading.
          </p>
        </div>

        <form
          onSubmit={handleSaveMark}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Course</label>
            <select
              value={markCourseId || courses[0]?.id || ''}
              onChange={(e) => setMarkCourseId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.code} · {c.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Student</label>
            <select
              value={markStudentId || students[0]?.id || ''}
              onChange={(e) => setMarkStudentId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.rollNumber} · {s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Internal (0-50)</label>
            <input
              type="number"
              min={0}
              max={50}
              value={internalVal}
              onChange={(e) => setInternalVal(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">External (0-100)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={externalVal}
              onChange={(e) => setExternalVal(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
          >
            Save Marks ({computeGrade(internalVal + externalVal)})
          </button>
        </form>

        {markSavedMsg && (
          <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
            {markSavedMsg}
          </div>
        )}

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3 font-medium">Student</th>
                  <th className="px-6 py-3 font-medium">Course</th>
                  <th className="px-6 py-3 font-medium text-right">Internal</th>
                  <th className="px-6 py-3 font-medium text-right">External</th>
                  <th className="px-6 py-3 font-medium text-right">Total</th>
                  <th className="px-6 py-3 font-medium text-right">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {marks.map((m) => (
                  <tr key={m.id}>
                    <td className="px-6 py-3 font-medium text-slate-900 dark:text-white">{m.studentName}</td>
                    <td className="px-6 py-3 text-slate-600 dark:text-slate-300">{m.courseCode} · {m.courseTitle}</td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums">{m.internalMarks}</td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums">{m.externalMarks}</td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums font-semibold">{m.totalMarks}</td>
                    <td className="px-6 py-3 text-right font-mono font-semibold text-blue-700 dark:text-blue-400">{m.grade}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // --- STUDENT MANAGEMENT (FACULTY ROSTER & MENTORING) ---
  const filteredStudents = students.filter((s) => {
    const q = studentSearch.trim().toLowerCase();
    return !q || s.name.toLowerCase().includes(q) || s.rollNumber.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
            Student Roster & Mentoring
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Monitor student CGPA, standing, and faculty mentorship notes.
          </p>
        </div>
        <input
          type="text"
          value={studentSearch}
          onChange={(e) => setStudentSearch(e.target.value)}
          placeholder="Search student name or roll..."
          className="px-3.5 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg w-full sm:w-64"
        />
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
        {filteredStudents.map((stu) => (
          <div key={stu.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                <span>{stu.rollNumber}</span>
                <span>·</span>
                <span>Sem {stu.semester} ({stu.section})</span>
                <span>·</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">CGPA {stu.cgpa.toFixed(2)}</span>
              </div>
              <div className="text-base font-semibold text-slate-900 dark:text-white">{stu.name}</div>
              {editingNoteId === stu.id ? (
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveMentorNote(stu)}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-lg"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Mentor Note: {stu.mentorNotes || 'No mentorship notes yet.'}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingNoteId(stu.id);
                setNoteText(stu.mentorNotes ?? '');
              }}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 shrink-0"
            >
              Update Mentor Note
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
