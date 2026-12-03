import React, { useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Pin,
  Plus,
  Send,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { STUDENT_AVATAR, SYMPOSIUM_IMAGE } from '../services/seedService';
import type {
  CampusEvent,
  Course,
  DayOfWeek,
  Department,
  EventRegistration,
  LeaveApplication,
  Notice,
  PlacementApplication,
  PlacementDrive,
  StudentRecord,
  TimetableSlot,
  UserAccount,
  UserRole,
} from '../types';

const DAYS: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function NoticesView({
  notices,
  canManage,
  account,
  audienceFilterDefault = 'All',
}: {
  notices: Notice[];
  canManage: boolean;
  account: UserAccount;
  audienceFilterDefault?: 'All' | 'Students' | 'Faculty';
}) {
  const [audienceFilter, setAudienceFilter] = useState<'All' | 'Students' | 'Faculty'>(
    audienceFilterDefault
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<Notice['category']>('Academic');
  const [audience, setAudience] = useState<Notice['audience']>('All');
  const [priority, setPriority] = useState<Notice['priority']>('Important');
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const visibleNotices = useMemo(() => {
    return [...notices]
      .filter((n) => {
        if (audienceFilter !== 'All' && n.audience !== 'All' && n.audience !== audienceFilter) {
          return false;
        }
        if (categoryFilter !== 'All' && n.category !== categoryFilter) return false;
        return true;
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [notices, audienceFilter, categoryFilter]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2 || body.trim().length < 2 || saving) return;
    setSaving(true);
    setFeedback(null);
    const id = makeId('not');
    try {
      await setDoc(doc(db, 'notices', id), {
        id,
        title: title.trim().slice(0, 180),
        body: body.trim().slice(0, 2000),
        category,
        audience,
        priority,
        pinned,
        authorUid: account.uid,
        authorName: account.displayName.slice(0, 120),
        createdAt: serverTimestamp(),
      });
      const notifId = makeId('notif');
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: account.uid,
        broadcast: true,
        title: `New Notice · ${category}`,
        message: title.trim().slice(0, 180),
        category: 'Notice',
        read: false,
        createdAt: serverTimestamp(),
      });
      setTitle('');
      setBody('');
      setPinned(false);
      setShowForm(false);
      setFeedback('Notice published to campus feed.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `notices/${id}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'notices', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `notices/${id}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['All', 'Students', 'Faculty'] as const).map((aud) => (
            <button
              key={aud}
              type="button"
              onClick={() => setAudienceFilter(aud)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                audienceFilter === aud
                  ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              {aud}
            </button>
          ))}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-1.5 text-slate-700 dark:text-slate-200"
          >
            <option value="All">All Categories</option>
            <option value="Academic">Academic</option>
            <option value="Examination">Examination</option>
            <option value="Events">Events</option>
            <option value="Placement">Placement</option>
            <option value="General">General</option>
          </select>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Close Composer' : 'Publish Notice'}
          </button>
        )}
      </div>

      {feedback && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      {showForm && canManage && (
        <form
          onSubmit={handlePublish}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Publish Campus Circular
          </h3>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Notice['category'])}
                className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
              >
                <option value="Academic">Academic</option>
                <option value="Examination">Examination</option>
                <option value="Events">Events</option>
                <option value="Placement">Placement</option>
                <option value="General">General</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Audience</label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as Notice['audience'])}
                className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
              >
                <option value="All">All Campus</option>
                <option value="Students">Students</option>
                <option value="Faculty">Faculty</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Notice['priority'])}
                className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
              >
                <option value="Normal">Normal</option>
                <option value="Important">Important</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
          </div>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Circular headline..."
            className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2"
          />
          <textarea
            required
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write announcement details, dates, and instructions..."
            className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2"
          />
          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
                className="rounded border-slate-300"
              />
              Pin circular to top of notice board
            </label>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
            >
              <Send className="w-3.5 h-3.5" />
              {saving ? 'Publishing...' : 'Publish'}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {visibleNotices.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
            No circulars match the selected filters.
          </div>
        ) : (
          visibleNotices.map((n) => (
            <article
              key={n.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    {n.pinned && (
                      <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-medium">
                        <Pin className="w-3.5 h-3.5" />
                        Pinned
                      </span>
                    )}
                    <span>{n.category}</span>
                    <span>·</span>
                    <span>Audience: {n.audience}</span>
                    <span>·</span>
                    <span
                      className={
                        n.priority === 'Urgent'
                          ? 'text-rose-600 dark:text-rose-400 font-semibold'
                          : n.priority === 'Important'
                          ? 'text-amber-600 dark:text-amber-400 font-medium'
                          : ''
                      }
                    >
                      {n.priority}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {n.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {n.body}
                  </p>
                  <div className="text-xs text-slate-400 dark:text-slate-500 pt-1">
                    Issued by {n.authorName}
                  </div>
                </div>

                {canManage && (account.role === 'admin' || n.authorUid === account.uid) && (
                  <button
                    type="button"
                    onClick={() => handleDelete(n.id)}
                    title="Delete notice"
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}

export function TimetableView({
  timetable,
  courses,
  departments,
  canManage,
}: {
  timetable: TimetableSlot[];
  courses: Course[];
  departments: Department[];
  canManage: boolean;
}) {
  const [selectedDay, setSelectedDay] = useState<DayOfWeek | 'All'>('All');
  const [deptFilter, setDeptFilter] = useState<string>('All');
  const [showAdd, setShowAdd] = useState(false);

  const [day, setDay] = useState<DayOfWeek>('Monday');
  const [startTime, setStartTime] = useState('11:30');
  const [endTime, setEndTime] = useState('12:30');
  const [courseId, setCourseId] = useState(courses[0]?.id || '');
  const [room, setRoom] = useState('LH-302');
  const [saving, setSaving] = useState(false);

  const activeCourse = courses.find((c) => c.id === (courseId || courses[0]?.id)) || courses[0];

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse || saving) return;
    setSaving(true);
    const id = makeId('tt');
    try {
      await setDoc(doc(db, 'timetable', id), {
        id,
        day,
        startTime,
        endTime,
        courseId: activeCourse.id,
        courseCode: activeCourse.code,
        courseTitle: activeCourse.title,
        departmentId: activeCourse.departmentId,
        semester: activeCourse.semester,
        room: room.trim() || 'LH-101',
        facultyName: activeCourse.facultyName,
      });
      setShowAdd(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `timetable/${id}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSlot = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'timetable', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `timetable/${id}`);
    }
  };

  const filtered = useMemo(() => {
    return timetable
      .filter((s) => (selectedDay === 'All' ? true : s.day === selectedDay))
      .filter((s) => (deptFilter === 'All' ? true : s.departmentId === deptFilter))
      .sort((a, b) => {
        const dayDiff = DAYS.indexOf(a.day) - DAYS.indexOf(b.day);
        return dayDiff !== 0 ? dayDiff : a.startTime.localeCompare(b.startTime);
      });
  }, [timetable, selectedDay, deptFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedDay('All')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
              selectedDay === 'All'
                ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
            }`}
          >
            Full Week
          </button>
          {DAYS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setSelectedDay(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                selectedDay === d
                  ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              {d.slice(0, 3)}
            </button>
          ))}
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-1.5 text-slate-700 dark:text-slate-200"
          >
            <option value="All">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code}
              </option>
            ))}
          </select>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setShowAdd((s) => !s)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            {showAdd ? 'Cancel' : 'Add Lecture Slot'}
          </button>
        )}
      </div>

      {showAdd && canManage && (
        <form
          onSubmit={handleAddSlot}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid sm:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-xs text-slate-500 mb-1">Day</label>
            <select
              value={day}
              onChange={(e) => setDay(e.target.value as DayOfWeek)}
              className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            >
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Course</label>
            <select
              value={activeCourse?.id || ''}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Start</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">End</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Room / Lab</label>
            <input
              type="text"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
          >
            {saving ? 'Saving...' : 'Save Slot'}
          </button>
        </form>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">Day</th>
                <th className="py-3 px-4 font-semibold">Time</th>
                <th className="py-3 px-4 font-semibold">Course</th>
                <th className="py-3 px-4 font-semibold">Faculty</th>
                <th className="py-3 px-4 font-semibold">Room</th>
                {canManage && <th className="py-3 px-4 text-right font-semibold">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 6 : 5} className="py-8 text-center text-slate-500">
                    No lecture slots scheduled for this selection.
                  </td>
                </tr>
              ) : (
                filtered.map((slot) => (
                  <tr key={slot.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {slot.day}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                      {slot.startTime} – {slot.endTime}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {slot.courseCode} · {slot.courseTitle}
                      </div>
                      <div className="text-xs text-slate-500">Semester {slot.semester}</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                      {slot.facultyName}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-200">
                      {slot.room}
                    </td>
                    {canManage && (
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteSlot(slot.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function LeavesView({
  leaves,
  account,
  canApprove,
  activeRole,
}: {
  leaves: LeaveApplication[];
  account: UserAccount;
  canApprove: boolean;
  activeRole: UserRole;
}) {
  const [leaveType, setLeaveType] = useState<LeaveApplication['leaveType']>('Medical');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const visibleLeaves = useMemo(() => {
    if (canApprove) return leaves;
    return leaves.filter((l) => l.applicantUid === account.uid);
  }, [leaves, canApprove, account.uid]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 4 || saving) return;
    setSaving(true);
    const id = makeId('leave');
    const safeRole: 'student' | 'faculty' =
      activeRole === 'faculty' || account.role === 'faculty' ? 'faculty' : 'student';
    try {
      await setDoc(doc(db, 'leaves', id), {
        id,
        applicantUid: account.uid,
        applicantName: account.displayName.slice(0, 120),
        applicantRole: safeRole,
        leaveType,
        startDate,
        endDate,
        reason: reason.trim().slice(0, 800),
        status: 'Pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setReason('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `leaves/${id}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDecision = async (leave: LeaveApplication, status: 'Approved' | 'Rejected') => {
    try {
      await updateDoc(doc(db, 'leaves', leave.id), {
        status,
        reviewerRemarks: `${status} by ${account.displayName}`.slice(0, 400),
        updatedAt: serverTimestamp(),
      });
      const notifId = makeId('notif');
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: leave.applicantUid,
        broadcast: false,
        title: `Leave ${status}`,
        message: `Your ${leave.leaveType} leave (${leave.startDate} to ${leave.endDate}) was ${status.toLowerCase()}.`,
        category: 'Leave',
        read: false,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `leaves/${leave.id}`);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5">
        <form
          onSubmit={handleApply}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Submit Leave Application
          </h3>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Leave Category</label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as LeaveApplication['leaveType'])}
              className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            >
              <option value="Medical">Medical Leave</option>
              <option value="Academic">Academic / Competition Duty</option>
              <option value="Personal">Personal Leave</option>
              <option value="Duty">Official Campus Duty</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">From Date</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">To Date</label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Reason & Supporting Details</label>
            <textarea
              required
              minLength={4}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain the leave request clearly..."
              className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={saving || reason.trim().length < 4}
            className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold"
          >
            {saving ? 'Submitting...' : 'Submit Leave Request'}
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {canApprove ? 'Department Leave Queue & Personal Requests' : 'My Leave History'}
        </h3>
        {visibleLeaves.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
            No leave applications recorded yet.
          </div>
        ) : (
          visibleLeaves.map((lv) => (
            <div
              key={lv.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {lv.applicantName}
                  </span>{' '}
                  · {lv.leaveType} ·{' '}
                  <span className="font-mono tabular-nums">
                    {lv.startDate} → {lv.endDate}
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">{lv.reason}</p>
                {lv.reviewerRemarks && (
                  <p className="text-xs text-slate-500">{lv.reviewerRemarks}</p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`text-xs font-semibold ${
                    lv.status === 'Approved'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : lv.status === 'Rejected'
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {lv.status}
                </span>
                {canApprove && lv.status === 'Pending' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleDecision(lv, 'Approved')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision(lv, 'Rejected')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-medium"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function EventsView({
  events,
  registrations,
  account,
  canCreate,
}: {
  events: CampusEvent[];
  registrations: EventRegistration[];
  account: UserAccount;
  canCreate: boolean;
}) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CampusEvent['category']>('Workshop');
  const [date, setDate] = useState('2026-12-28');
  const [time, setTime] = useState('02:00 PM');
  const [venue, setVenue] = useState('Turing Seminar Hall');
  const [organizer, setOrganizer] = useState('Computer Science Society');
  const [capacity, setCapacity] = useState(120);
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const myRegMap = useMemo(() => {
    const map = new Map<string, EventRegistration>();
    registrations
      .filter((r) => r.userUid === account.uid)
      .forEach((r) => map.set(r.eventId, r));
    return map;
  }, [registrations, account.uid]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2 || description.trim().length < 4 || saving) return;
    setSaving(true);
    const id = makeId('evt');
    try {
      await setDoc(doc(db, 'events', id), {
        id,
        title: title.trim().slice(0, 160),
        category,
        date,
        time,
        venue: venue.trim() || 'Campus Auditorium',
        organizer: organizer.trim() || account.displayName,
        description: description.trim().slice(0, 1200),
        capacity: Math.max(5, Math.min(5000, Math.round(Number(capacity) || 100))),
        imageUrl: SYMPOSIUM_IMAGE,
        createdByUid: account.uid,
        createdAt: serverTimestamp(),
      });
      setTitle('');
      setDescription('');
      setShowForm(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `events/${id}`);
    } finally {
      setSaving(false);
    }
  };

  const toggleRsvp = async (ev: CampusEvent) => {
    const existing = myRegMap.get(ev.id);
    if (existing) {
      try {
        await deleteDoc(doc(db, 'eventRegistrations', existing.id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `eventRegistrations/${existing.id}`);
      }
      return;
    }
    const id = makeId('evreg');
    try {
      await setDoc(doc(db, 'eventRegistrations', id), {
        id,
        eventId: ev.id,
        eventTitle: ev.title.slice(0, 160),
        userUid: account.uid,
        userName: account.displayName.slice(0, 120),
        registeredAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `eventRegistrations/${id}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Campus Events & Technical Fests
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            RSVP for symposiums, workshops, and club activities
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Close' : 'Host Event'}
          </button>
        )}
      </div>

      {showForm && canCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
        >
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Event title..."
              className="sm:col-span-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CampusEvent['category'])}
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            >
              <option value="Symposium">Symposium</option>
              <option value="Workshop">Workshop</option>
              <option value="Cultural">Cultural</option>
              <option value="Sports">Sports</option>
              <option value="Career">Career</option>
            </select>
          </div>
          <div className="grid sm:grid-cols-4 gap-3">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <input
              type="text"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              placeholder="Time"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <input
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Venue"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <input
              type="number"
              min={10}
              max={5000}
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
              placeholder="Capacity"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={organizer}
              onChange={(e) => setOrganizer(e.target.value)}
              placeholder="Organizing body"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short event summary..."
              className="sm:col-span-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            {saving ? 'Creating...' : 'Create Event'}
          </button>
        </form>
      )}

      <div className="grid md:grid-cols-2 gap-5">
        {events.map((ev) => {
          const registered = myRegMap.has(ev.id);
          const count = registrations.filter((r) => r.eventId === ev.id).length;
          return (
            <div
              key={ev.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col"
            >
              {ev.imageUrl && (
                <img
                  src={ev.imageUrl}
                  alt={ev.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-44 object-cover"
                />
              )}
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {ev.category} · {ev.organizer}
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {ev.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {ev.description}
                  </p>
                  <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {ev.date}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {ev.time}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {ev.venue}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-xs text-slate-500 tabular-nums">
                    {count} / {ev.capacity} registered
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleRsvp(ev)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      registered
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    }`}
                  >
                    {registered ? 'Registered · Cancel RSVP' : 'RSVP Now'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PlacementsView({
  placements,
  applications,
  students,
  account,
  canManage,
}: {
  placements: PlacementDrive[];
  applications: PlacementApplication[];
  students: StudentRecord[];
  account: UserAccount;
  canManage: boolean;
}) {
  const [showForm, setShowForm] = useState(false);
  const [company, setCompany] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [packageLpa, setPackageLpa] = useState('16.0 LPA');
  const [location, setLocation] = useState('Bengaluru');
  const [minCgpa, setMinCgpa] = useState(7.5);
  const [deadline, setDeadline] = useState('2026-12-30');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const myRecord = students.find((s) => s.uid === account.uid) || students[0];
  const myCgpa = myRecord?.cgpa ?? 8.5;

  const appliedDriveIds = useMemo(() => {
    return new Set(
      applications.filter((a) => a.studentUid === account.uid).map((a) => a.driveId)
    );
  }, [applications, account.uid]);

  const handleAddDrive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (company.trim().length < 2 || roleTitle.trim().length < 2 || saving) return;
    setSaving(true);
    const id = makeId('plc');
    try {
      await setDoc(doc(db, 'placements', id), {
        id,
        company: company.trim().slice(0, 120),
        roleTitle: roleTitle.trim().slice(0, 140),
        packageLpa: packageLpa.trim().slice(0, 40),
        location: location.trim().slice(0, 100),
        minCgpa: Math.max(0, Math.min(10, Number(minCgpa) || 7)),
        deadline,
        description: (description.trim() || 'Campus full-time hiring drive.').slice(0, 1200),
        status: 'Open',
        createdByUid: account.uid,
        createdAt: serverTimestamp(),
      });
      setCompany('');
      setRoleTitle('');
      setDescription('');
      setShowForm(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `placements/${id}`);
    } finally {
      setSaving(false);
    }
  };

  const handleApply = async (drive: PlacementDrive) => {
    if (appliedDriveIds.has(drive.id)) return;
    const id = makeId('papp');
    try {
      await setDoc(doc(db, 'placementApplications', id), {
        id,
        driveId: drive.id,
        company: drive.company.slice(0, 120),
        roleTitle: drive.roleTitle.slice(0, 140),
        studentUid: account.uid,
        studentName: account.displayName.slice(0, 120),
        cgpa: myCgpa,
        status: 'Applied',
        appliedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `placementApplications/${id}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Campus Placement & Internship Cell
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Active recruiter drives · Verified eligibility CGPA{' '}
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              {myCgpa.toFixed(2)}
            </span>
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Close' : 'Add Placement Drive'}
          </button>
        )}
      </div>

      {showForm && canManage && (
        <form
          onSubmit={handleAddDrive}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
        >
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Company name"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <input
              type="text"
              required
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="Role title"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <input
              type="text"
              value={packageLpa}
              onChange={(e) => setPackageLpa(e.target.value)}
              placeholder="Package (e.g. 16 LPA)"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <input
              type="number"
              step="0.1"
              min={0}
              max={10}
              value={minCgpa}
              onChange={(e) => setMinCgpa(Number(e.target.value))}
              placeholder="Min CGPA"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
          </div>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Job description and interview rounds..."
            className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            {saving ? 'Publishing...' : 'Publish Drive'}
          </button>
        </form>
      )}

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {placements.map((drive) => {
          const applied = appliedDriveIds.has(drive.id);
          const eligible = myCgpa >= drive.minCgpa;
          return (
            <div
              key={drive.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 font-medium text-indigo-600 dark:text-indigo-400">
                    <Building2 className="w-3.5 h-3.5" />
                    {drive.company}
                  </span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {drive.packageLpa}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {drive.roleTitle}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {drive.location} · Min CGPA{' '}
                  <span className="font-mono tabular-nums">{drive.minCgpa.toFixed(1)}</span> · Due{' '}
                  {drive.deadline}
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {drive.description}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span
                  className={`text-xs font-medium ${
                    eligible ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'
                  }`}
                >
                  {eligible ? 'Eligible' : 'CGPA below cutoff'}
                </span>
                <button
                  type="button"
                  disabled={applied || !eligible || drive.status !== 'Open'}
                  onClick={() => handleApply(drive)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold ${
                    applied
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      : 'bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white'
                  }`}
                >
                  <Briefcase className="w-3.5 h-3.5" />
                  {applied ? 'Applied' : 'Apply'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ProfileView({
  account,
  departments,
  activeRole,
}: {
  account: UserAccount;
  departments: Department[];
  activeRole: UserRole;
}) {
  const [displayName, setDisplayName] = useState(account.displayName);
  const [phone, setPhone] = useState(account.phone || '');
  const [bio, setBio] = useState(account.bio || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const dept = departments.find((d) => d.id === account.departmentId);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (displayName.trim().length < 1 || saving) return;
    setSaving(true);
    setSaved(false);
    try {
      await updateDoc(doc(db, 'users', account.uid), {
        displayName: displayName.trim().slice(0, 120),
        phone: phone.trim().slice(0, 32),
        bio: bio.trim().slice(0, 500),
        avatarUrl: (account.avatarUrl || STUDENT_AVATAR).slice(0, 900),
        updatedAt: serverTimestamp(),
      });
      setSaved(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${account.uid}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <img
          src={account.avatarUrl || STUDENT_AVATAR}
          alt={account.displayName}
          referrerPolicy="no-referrer"
          className="w-20 h-20 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
        />
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-semibold uppercase tracking-wide">
              <UserCheck className="w-3.5 h-3.5" />
              {activeRole} Profile
            </span>
            <span>·</span>
            <span className="font-mono">{account.rollOrEmployeeId || 'CC-MEMBER'}</span>
            {dept && (
              <>
                <span>·</span>
                <span>{dept.name}</span>
              </>
            )}
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">{account.displayName}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{account.email}</p>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Academic Contact & Bio
        </h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Contact Phone</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Academic Bio / Focus</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2"
          />
        </div>
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-emerald-600 dark:text-emerald-400">
            {saved ? 'Profile changes saved to campus directory.' : ''}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
