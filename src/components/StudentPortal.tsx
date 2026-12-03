import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  MessageSquare,
  QrCode,
  Send,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { FACULTY_AVATAR } from '../services/seedService';
import { CoursePerformanceSvg, HorizontalBarChart } from './AnalyticsCharts';
import type {
  Assignment,
  AttendanceRecord,
  Course,
  ExamMark,
  FacultyMessage,
  FacultyRecord,
  Notice,
  PortalSection,
  QrSession,
  StudentRecord,
  StudyMaterial,
  Submission,
  TimetableSlot,
  UserAccount,
} from '../types';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

interface StudentPortalProps {
  section: PortalSection;
  onNavigate: (s: PortalSection) => void;
  account: UserAccount;
  courses: Course[];
  students: StudentRecord[];
  faculty: FacultyRecord[];
  timetable: TimetableSlot[];
  attendance: AttendanceRecord[];
  qrSessions: QrSession[];
  assignments: Assignment[];
  submissions: Submission[];
  materials: StudyMaterial[];
  marks: ExamMark[];
  notices: Notice[];
  messages: FacultyMessage[];
}

export const StudentPortal: React.FC<StudentPortalProps> = ({
  section,
  onNavigate,
  account,
  courses,
  students,
  faculty,
  timetable,
  attendance,
  qrSessions,
  assignments,
  submissions,
  materials,
  marks,
  notices,
  messages,
}) => {
  const [qrInput, setQrInput] = useState('');
  const [qrStatus, setQrStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [activeAssignmentId, setActiveAssignmentId] = useState<string | null>(null);
  const [submissionText, setSubmissionText] = useState('');
  const [attachmentLabel, setAttachmentLabel] = useState('');
  const [submittingAssignment, setSubmittingAssignment] = useState(false);

  const [materialCourseFilter, setMaterialCourseFilter] = useState('All');
  const [materialCatFilter, setMaterialCatFilter] = useState('All');

  const [selectedFacultyId, setSelectedFacultyId] = useState<string>(faculty[0]?.id ?? '');
  const [msgSubject, setMsgSubject] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const myStudentRecord = useMemo(
    () => students.find((s) => s.uid === account.uid) ?? students[0],
    [students, account.uid]
  );

  const myAttendance = useMemo(
    () => attendance.filter((a) => a.studentUid === account.uid),
    [attendance, account.uid]
  );

  const mySubmissions = useMemo(
    () => submissions.filter((s) => s.studentUid === account.uid),
    [submissions, account.uid]
  );

  const myMarks = useMemo(
    () => marks.filter((m) => m.studentUid === account.uid),
    [marks, account.uid]
  );

  const overallAttendancePct = useMemo(() => {
    if (myAttendance.length === 0) return 0;
    const presentCount = myAttendance.filter((a) => a.status === 'present' || a.status === 'late').length;
    return Math.round((presentCount / myAttendance.length) * 100);
  }, [myAttendance]);

  const courseAttendanceStats = useMemo(() => {
    return courses.map((course) => {
      const logs = myAttendance.filter((a) => a.courseId === course.id);
      const attended = logs.filter((a) => a.status === 'present' || a.status === 'late').length;
      const pct = logs.length === 0 ? 100 : Math.round((attended / logs.length) * 100);
      return {
        course,
        total: logs.length,
        attended,
        pct,
      };
    });
  }, [courses, myAttendance]);

  const pendingAssignments = useMemo(() => {
    return assignments.filter(
      (a) => a.published && !mySubmissions.some((s) => s.assignmentId === a.id)
    );
  }, [assignments, mySubmissions]);

  const activeQrSessions = useMemo(
    () => qrSessions.filter((q) => q.active),
    [qrSessions]
  );

  const cgpaValue = useMemo(() => {
    if (myMarks.length === 0) return myStudentRecord?.cgpa ?? 8.9;
    const avgPct =
      myMarks.reduce((acc, m) => acc + (m.totalMarks / 150) * 10, 0) / myMarks.length;
    return Number(avgPct.toFixed(2));
  }, [myMarks, myStudentRecord]);

  async function handleQrCheckIn(tokenToUse: string) {
    const cleanToken = tokenToUse.trim().toUpperCase();
    setQrStatus(null);
    const session = activeQrSessions.find((q) => q.token.toUpperCase() === cleanToken);
    if (!session) {
      setQrStatus({ type: 'err', text: 'No active QR attendance session matches that token.' });
      return;
    }
    const alreadyMarked = myAttendance.some(
      (a) => a.qrSessionId === session.id || (a.courseId === session.courseId && a.date === session.date && a.method === 'qr')
    );
    if (alreadyMarked) {
      setQrStatus({ type: 'ok', text: `Attendance already recorded for ${session.courseCode} today.` });
      return;
    }

    const id = `att_qr_${session.id}_${account.uid.slice(0, 8)}`;
    try {
      await setDoc(doc(db, 'attendance', id), {
        id,
        courseId: session.courseId,
        courseCode: session.courseCode,
        courseTitle: session.courseTitle,
        studentId: myStudentRecord?.id ?? 'stu_01',
        studentUid: account.uid,
        studentName: myStudentRecord?.name ?? account.displayName,
        date: session.date,
        status: 'present',
        method: 'qr',
        qrSessionId: session.id,
        createdAt: serverTimestamp(),
      });
      setQrInput('');
      setQrStatus({
        type: 'ok',
        text: `Checked in Present for ${session.courseCode} (${session.date}).`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `attendance/${id}`);
    }
  }

  async function handleSubmitAssignment(assignment: Assignment) {
    if (submissionText.trim().length < 10 || submittingAssignment) return;
    setSubmittingAssignment(true);
    const existingSub = mySubmissions.find((s) => s.assignmentId === assignment.id);
    try {
      if (existingSub && existingSub.status !== 'graded') {
        await updateDoc(doc(db, 'submissions', existingSub.id), {
          content: submissionText.trim(),
          attachmentLabel: attachmentLabel.trim() || existingSub.attachmentLabel || 'submission_doc.pdf',
          updatedAt: serverTimestamp(),
        });
      } else {
        const id = makeId('sub');
        await setDoc(doc(db, 'submissions', id), {
          id,
          assignmentId: assignment.id,
          courseId: assignment.courseId,
          studentId: myStudentRecord?.id ?? 'stu_01',
          studentUid: account.uid,
          studentName: myStudentRecord?.name ?? account.displayName,
          content: submissionText.trim(),
          attachmentLabel: attachmentLabel.trim() || 'assignment_response.pdf',
          status: 'submitted',
          submittedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setActiveAssignmentId(null);
      setSubmissionText('');
      setAttachmentLabel('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'submissions');
    } finally {
      setSubmittingAssignment(false);
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    const targetFaculty = faculty.find((f) => f.id === selectedFacultyId) ?? faculty[0];
    if (!targetFaculty || !msgBody.trim() || sendingMsg) return;
    setSendingMsg(true);
    const id = makeId('msg');
    try {
      await setDoc(doc(db, 'messages', id), {
        id,
        threadKey: `${account.uid}_${targetFaculty.id}`,
        senderUid: account.uid,
        senderName: myStudentRecord?.name ?? account.displayName,
        senderRole: 'student',
        receiverUid: targetFaculty.uid || targetFaculty.id,
        receiverName: targetFaculty.name,
        subject: msgSubject.trim() || 'Academic Query',
        body: msgBody.trim(),
        createdAt: serverTimestamp(),
      });
      setMsgBody('');
      setMsgSubject('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `messages/${id}`);
    } finally {
      setSendingMsg(false);
    }
  }

  // --- DASHBOARD ---
  if (section === 'dashboard') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
              Welcome back, {myStudentRecord?.name ?? account.displayName}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Roll {myStudentRecord?.rollNumber ?? 'CS24-014'} · Semester {myStudentRecord?.semester ?? 5} · Section{' '}
              {myStudentRecord?.section ?? 'A'}
            </p>
          </div>
          {activeQrSessions.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <QrCode className="w-4 h-4" />
              QR Check-In Open ({activeQrSessions[0].courseCode})
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'Overall Attendance',
              value: `${overallAttendancePct}%`,
              sub: overallAttendancePct >= 75 ? 'Meets 75% requirement' : 'Below 75% threshold',
              icon: CalendarCheck,
            },
            {
              label: 'Current CGPA',
              value: cgpaValue.toFixed(2),
              sub: `${myMarks.length} graded courses`,
              icon: GraduationCap,
            },
            {
              label: 'Pending Assignments',
              value: String(pendingAssignments.length),
              sub: `${mySubmissions.length} submitted`,
              icon: FileText,
            },
            {
              label: 'Active Notices',
              value: String(notices.length),
              sub: `${notices.filter((n) => n.priority === 'Urgent').length} urgent bulletins`,
              icon: BookOpen,
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{kpi.label}</span>
                <kpi.icon className="w-4 h-4 text-slate-400" />
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-2">
                {kpi.value}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{kpi.sub}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
                Weekly Class Schedule
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('timetable')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                Full Timetable
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {timetable.slice(0, 5).map((slot) => (
                <div key={slot.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {slot.courseCode} · {slot.courseTitle}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {slot.day} · {slot.room} · {slot.facultyName}
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                    {slot.startTime} – {slot.endTime}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
                  Latest Campus Notices
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('notices')}
                  className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                >
                  View All
                </button>
              </div>
              <div className="space-y-3">
                {notices.slice(0, 3).map((n) => (
                  <div key={n.id} className="pb-3 last:pb-0 border-b last:border-b-0 border-slate-100 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      <span className={n.priority === 'Urgent' ? 'text-red-700 dark:text-red-400 font-medium' : ''}>
                        {n.priority}
                      </span>{' '}
                      · {n.category}
                    </div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-0.5">{n.title}</div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('ai-assistant')}
              className="w-full px-4 py-2.5 text-sm font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-950/60 transition-colors"
            >
              Open AI Study Assistant
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- ATTENDANCE & QR CHECK-IN ---
  if (section === 'attendance') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
            Attendance & QR Check-In
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Monitor subject-wise attendance compliance and check into live classroom QR sessions.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
              Live QR Attendance Check-In
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Scan your instructor&apos;s classroom QR code or enter the active 6-character session token.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleQrCheckIn(qrInput);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Enter QR token (e.g. CC501A)"
                className="flex-1 px-3.5 py-2 text-sm font-mono uppercase bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
              <button
                type="submit"
                disabled={!qrInput.trim()}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
              >
                Check In
              </button>
            </form>

            {qrStatus && (
              <div
                className={`p-3 rounded-lg text-xs ${
                  qrStatus.type === 'ok'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
                    : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900'
                }`}
              >
                {qrStatus.text}
              </div>
            )}

            <div className="pt-2 space-y-3">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Active Classroom Sessions ({activeQrSessions.length})
              </div>
              {activeQrSessions.length === 0 ? (
                <p className="text-xs text-slate-400">No active QR attendance sessions right now.</p>
              ) : (
                activeQrSessions.map((qs) => {
                  const checked = myAttendance.some((a) => a.qrSessionId === qs.id);
                  return (
                    <div
                      key={qs.id}
                      className="p-3.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-1.5 bg-white rounded-md border border-slate-200 shrink-0">
                          <QRCodeSVG value={qs.token} size={44} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {qs.courseCode} · {qs.courseTitle}
                          </div>
                          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                            Token: {qs.token} · {qs.date}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={checked}
                        onClick={() => handleQrCheckIn(qs.token)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 bg-blue-700 hover:bg-blue-800 disabled:bg-emerald-700 text-white"
                      >
                        {checked ? 'Checked In' : 'Quick Scan'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            <HorizontalBarChart
              title="Subject-Wise Attendance Percentage"
              subtitle="Minimum 75% attendance required for end-semester examinations"
              threshold={75}
              items={courseAttendanceStats.map((st) => ({
                label: `${st.course.code} · ${st.course.title}`,
                sublabel: `${st.attended}/${st.total} sessions`,
                value: st.pct,
              }))}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
              Session Attendance Log
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500">{myAttendance.length} records</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3 font-medium">Date</th>
                  <th className="px-6 py-3 font-medium">Course</th>
                  <th className="px-6 py-3 font-medium">Method</th>
                  <th className="px-6 py-3 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {myAttendance.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-6 py-3 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                      {rec.date}
                    </td>
                    <td className="px-6 py-3 text-slate-900 dark:text-slate-100">
                      {rec.courseCode} {rec.courseTitle ? `· ${rec.courseTitle}` : ''}
                    </td>
                    <td className="px-6 py-3 text-xs text-slate-500 uppercase font-mono">{rec.method}</td>
                    <td
                      className={`px-6 py-3 text-right text-xs font-medium capitalize ${
                        rec.status === 'present'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : rec.status === 'late'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-red-700 dark:text-red-400'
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

  // --- ASSIGNMENTS ---
  if (section === 'assignments') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
            Course Assignments
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Review deadlines, submit coursework responses, and inspect faculty grades and originality reports.
          </p>
        </div>

        <div className="space-y-4">
          {assignments.map((asgn) => {
            const sub = mySubmissions.find((s) => s.assignmentId === asgn.id);
            const isEditing = activeAssignmentId === asgn.id;

            return (
              <div
                key={asgn.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-medium text-blue-700 dark:text-blue-400">{asgn.courseCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Due {asgn.dueDate}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Max {asgn.maxMarks} marks</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-medium ${
                          sub?.status === 'graded'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : sub
                            ? 'text-blue-700 dark:text-blue-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {sub?.status === 'graded'
                          ? `Graded (${sub.marksAwarded}/${asgn.maxMarks})`
                          : sub
                          ? 'Submitted'
                          : 'Pending Submission'}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
                      {asgn.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{asgn.description}</p>
                  </div>

                  {(!sub || sub.status !== 'graded') && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isEditing) {
                          setActiveAssignmentId(null);
                        } else {
                          setActiveAssignmentId(asgn.id);
                          setSubmissionText(sub?.content ?? '');
                          setAttachmentLabel(sub?.attachmentLabel ?? '');
                        }
                      }}
                      className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      {isEditing ? 'Cancel' : sub ? 'Edit Submission' : 'Submit Work'}
                    </button>
                  )}
                </div>

                {sub && !isEditing && (
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg space-y-2 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>Attachment: {sub.attachmentLabel || 'Text Response'}</span>
                      {sub.plagiarismScore !== undefined && (
                        <span className="font-mono tabular-nums">
                          Similarity Index: {sub.plagiarismScore}% · {sub.plagiarismVerdict}
                        </span>
                      )}
                    </div>
                    <p className="text-slate-700 dark:text-slate-200">{sub.content}</p>
                    {sub.feedback && (
                      <p className="text-xs text-emerald-700 dark:text-emerald-400 pt-1">
                        Faculty Feedback: {sub.feedback}
                      </p>
                    )}
                  </div>
                )}

                {isEditing && (
                  <div className="pt-2 space-y-3 border-t border-slate-100 dark:border-slate-800">
                    <input
                      type="text"
                      value={attachmentLabel}
                      onChange={(e) => setAttachmentLabel(e.target.value)}
                      placeholder="Attachment filename or link label (e.g. raft_report_v2.pdf)"
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                    />
                    <textarea
                      rows={4}
                      value={submissionText}
                      onChange={(e) => setSubmissionText(e.target.value)}
                      placeholder="Write or paste your assignment solution (minimum 10 characters)..."
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={submittingAssignment || submissionText.trim().length < 10}
                        onClick={() => handleSubmitAssignment(asgn)}
                        className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg"
                      >
                        {submittingAssignment ? 'Saving...' : 'Submit Assignment'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // --- STUDY MATERIALS ---
  if (section === 'materials') {
    const filteredMaterials = materials.filter((m) => {
      const okCourse = materialCourseFilter === 'All' || m.courseId === materialCourseFilter;
      const okCat = materialCatFilter === 'All' || m.category === materialCatFilter;
      return okCourse && okCat;
    });

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
              Study Materials & Lecture Notes
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Courseware slides, lab manuals, reference guides, and exam question banks.
            </p>
          </div>
          <select
            value={materialCourseFilter}
            onChange={(e) => setMaterialCourseFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
          >
            <option value="All">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.code} · {c.title}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit max-w-full overflow-x-auto">
          {['All', 'Lecture Notes', 'Lab Manual', 'Reference', 'Question Bank'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setMaterialCatFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                materialCatFilter === cat
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredMaterials.map((mat) => (
            <div
              key={mat.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-medium text-blue-700 dark:text-blue-400">{mat.courseCode}</span>
                  {' · '}
                  <span>{mat.category}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
                  {mat.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{mat.summary}</p>
              </div>
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <span>By {mat.uploadedByName}</span>
                <button
                  type="button"
                  onClick={() => onNavigate('ai-assistant')}
                  className="font-medium text-blue-700 dark:text-blue-400 hover:underline"
                >
                  Study with AI
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // --- EXAMINATION RESULTS ---
  if (section === 'results') {
    const totalSum = myMarks.reduce((acc, m) => acc + m.totalMarks, 0);
    const maxSum = myMarks.length * 150;
    const pct = maxSum > 0 ? Math.round((totalSum / maxSum) * 100) : 0;

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
              Examination Results
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Semester-wise continuous internal assessment and university external examination marks.
            </p>
          </div>
          <div className="text-sm font-mono tabular-nums text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-2 rounded-lg">
            SGPA {cgpaValue.toFixed(2)} · Aggregate {pct}%
          </div>
        </div>

        <CoursePerformanceSvg
          title="Semester Marks Breakdown"
          points={myMarks.map((m) => ({
            code: m.courseCode,
            internal: m.internalMarks,
            external: m.externalMarks,
            total: m.totalMarks,
          }))}
        />

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3 font-medium">Course Code</th>
                  <th className="px-6 py-3 font-medium">Course Title</th>
                  <th className="px-6 py-3 font-medium text-right">Internal (50)</th>
                  <th className="px-6 py-3 font-medium text-right">External (100)</th>
                  <th className="px-6 py-3 font-medium text-right">Total (150)</th>
                  <th className="px-6 py-3 font-medium text-right">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {myMarks.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-6 py-3.5 font-mono text-xs font-medium text-blue-700 dark:text-blue-400">
                      {m.courseCode}
                    </td>
                    <td className="px-6 py-3.5 text-slate-900 dark:text-slate-100">{m.courseTitle}</td>
                    <td className="px-6 py-3.5 text-right font-mono tabular-nums">{m.internalMarks}</td>
                    <td className="px-6 py-3.5 text-right font-mono tabular-nums">{m.externalMarks}</td>
                    <td className="px-6 py-3.5 text-right font-mono tabular-nums font-semibold">{m.totalMarks}</td>
                    <td className="px-6 py-3.5 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">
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

  // --- FACULTY CONNECT ---
  if (section === 'faculty-connect') {
    const activeFac = faculty.find((f) => f.id === selectedFacultyId) ?? faculty[0];
    const threadMessages = messages.filter(
      (m) =>
        activeFac &&
        (m.receiverUid === activeFac.id ||
          m.senderUid === activeFac.id ||
          (activeFac.uid && (m.receiverUid === activeFac.uid || m.senderUid === activeFac.uid)) ||
          m.threadKey.includes(activeFac.id))
    );

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
            Faculty Connect
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Message course instructors directly and view scheduled office hours.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
            {faculty.map((fac) => {
              const selected = activeFac?.id === fac.id;
              return (
                <button
                  key={fac.id}
                  type="button"
                  onClick={() => setSelectedFacultyId(fac.id)}
                  className={`w-full text-left p-4 flex items-start gap-3 transition-colors ${
                    selected ? 'bg-blue-50/70 dark:bg-blue-950/30' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <img
                    src={fac.avatarUrl || FACULTY_AVATAR}
                    alt={fac.name}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{fac.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{fac.designation}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
                      <Clock className="w-3 h-3 shrink-0" />
                      <span className="truncate">{fac.officeHours} · {fac.officeRoom}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col min-h-[440px]">
            {activeFac && (
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
                    {activeFac.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeFac.specialization} · {activeFac.officeHours}
                  </p>
                </div>
                <MessageSquare className="w-4 h-4 text-slate-400" />
              </div>
            )}

            <div className="flex-1 p-6 space-y-4 overflow-y-auto max-h-[340px]">
              {threadMessages.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-10">
                  Start a conversation with {activeFac?.name} regarding coursework or office hours.
                </p>
              ) : (
                threadMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.senderRole === 'student' ? 'items-end' : 'items-start'}`}
                  >
                    <span className="text-xs text-slate-400 mb-1">
                      {m.senderName} {m.subject ? `· ${m.subject}` : ''}
                    </span>
                    <div
                      className={`max-w-lg px-4 py-2.5 rounded-xl text-sm ${
                        m.senderRole === 'student'
                          ? 'bg-blue-700 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {m.body}
                    </div>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <input
                type="text"
                value={msgSubject}
                onChange={(e) => setMsgSubject(e.target.value)}
                placeholder="Subject (e.g., Lab 03 Consultation)"
                className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={msgBody}
                  onChange={(e) => setMsgBody(e.target.value)}
                  placeholder="Write your message to faculty..."
                  className="flex-1 px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                />
                <button
                  type="submit"
                  disabled={sendingMsg || !msgBody.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
                >
                  <Send className="w-4 h-4" />
                  Send
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // --- PERFORMANCE ANALYTICS ---
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
          Student Performance Analytics
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Attendance consistency, coursework grades, and examination strength across enrolled courses.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <HorizontalBarChart
          title="Attendance Compliance by Subject"
          subtitle="75% institutional eligibility line"
          threshold={75}
          items={courseAttendanceStats.map((st) => ({
            label: `${st.course.code} · ${st.course.title}`,
            value: st.pct,
          }))}
        />
        <CoursePerformanceSvg
          title="Internal vs External Marks Comparison"
          points={myMarks.map((m) => ({
            code: m.courseCode,
            internal: m.internalMarks,
            external: m.externalMarks,
            total: m.totalMarks,
          }))}
        />
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex items-center gap-4">
        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Academic standing: <strong className="text-slate-900 dark:text-white">Good Standing</strong> · Current CGPA{' '}
          <span className="font-mono tabular-nums font-medium">{cgpaValue.toFixed(2)}</span> · Overall attendance{' '}
          <span className="font-mono tabular-nums font-medium">{overallAttendancePct}%</span>.
        </p>
      </div>
    </div>
  );
};
