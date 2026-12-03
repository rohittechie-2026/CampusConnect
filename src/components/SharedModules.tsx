import React, { useState } from 'react';
import {
  Calendar,
  Check,
  MapPin,
  Pin,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { SYMPOSIUM_IMAGE } from '../services/seedService';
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
  TimetableSlot,
  UserAccount,
  UserRole,
} from '../types';

const DAYS: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

// 1. Notices View (Student read; Faculty & Admin publish/delete)
export const NoticesView: React.FC<{
  notices: Notice[];
  role: UserRole;
  account: UserAccount;
}> = ({ notices, role, account }) => {
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<Notice['category']>('Academic');
  const [audience, setAudience] = useState<Notice['audience']>('All');
  const [priority, setPriority] = useState<Notice['priority']>('Normal');
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);

  const canPublish = role === 'faculty' || role === 'admin';

  const filtered = notices.filter((n) => {
    const matchesCat = categoryFilter === 'All' || n.category === categoryFilter;
    const matchesAudience =
      role === 'admin' ||
      n.audience === 'All' ||
      (role === 'student' && n.audience === 'Students') ||
      (role === 'faculty' && n.audience === 'Faculty');
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q);
    return matchesCat && matchesAudience && matchesQuery;
  });

  const sorted = [...filtered].sort((a, b) => Number(b.pinned) - Number(a.pinned));

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim() || saving) return;
    setSaving(true);
    const id = makeId('not');
    try {
      await setDoc(doc(db, 'notices', id), {
        id,
        title: title.trim(),
        body: body.trim(),
        category,
        audience,
        priority,
        pinned,
        authorUid: account.uid,
        authorName: account.displayName,
        createdAt: serverTimestamp(),
      });
      const notifId = makeId('notif');
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: account.uid,
        broadcast: true,
        title: `${priority === 'Urgent' ? 'Urgent Notice: ' : ''}${title.trim().slice(0, 100)}`,
        message: body.trim().slice(0, 220),
        category: 'Notice',
        read: false,
        createdAt: serverTimestamp(),
      });
      setTitle('');
      setBody('');
      setPinned(false);
      setShowCreate(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `notices/${id}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(noticeId: string) {
    try {
      await deleteDoc(doc(db, 'notices', noticeId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `notices/${noticeId}`);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
            Campus Notices & Circulars
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Official academic circulars, examination bulletins, and departmental announcements.
          </p>
        </div>

        {canPublish && (
          <button
            type="button"
            onClick={() => setShowCreate((s) => !s)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {showCreate ? 'Close Form' : 'Publish Notice'}
          </button>
        )}
      </div>

      {showCreate && canPublish && (
        <form
          onSubmit={handlePublish}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
            New Campus Notice
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Notice Headline
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Semester 5 Project Viva Schedule"
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Notice['category'])}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                {['Academic', 'Examination', 'Events', 'Placement', 'General'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Audience
                </label>
                <select
                  value={audience}
                  onChange={(e) => setAudience(e.target.value as Notice['audience'])}
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                >
                  {['All', 'Students', 'Faculty'].map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as Notice['priority'])}
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                >
                  {['Normal', 'Important', 'Urgent'].map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Notice Details
              </label>
              <textarea
                rows={3}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write complete instructions, dates, and venue details..."
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              Pin notice to top of board
            </label>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
            >
              {saving ? 'Publishing...' : 'Publish Circular'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto">
          {['All', 'Academic', 'Examination', 'Events', 'Placement', 'General'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notices..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
          No notices match the selected filter.
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
          {sorted.map((notice) => (
            <article key={notice.id} className="p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span
                    className={`font-medium ${
                      notice.priority === 'Urgent'
                        ? 'text-red-700 dark:text-red-400'
                        : notice.priority === 'Important'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {notice.priority}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{notice.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>Audience: {notice.audience}</span>
                  {notice.pinned && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 font-medium">
                        <Pin className="w-3 h-3" /> Pinned
                      </span>
                    </>
                  )}
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
                  {notice.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{notice.body}</p>
                <p className="text-xs text-slate-400 dark:text-slate-500 pt-1">
                  Issued by {notice.authorName}
                </p>
              </div>

              {(role === 'admin' || (role === 'faculty' && notice.authorUid === account.uid)) && (
                <button
                  type="button"
                  onClick={() => handleDelete(notice.id)}
                  aria-label="Delete notice"
                  className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 self-start"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

// 2. Timetable View (Read for Student/Faculty; CRUD for Admin)
export const TimetableView: React.FC<{
  timetable: TimetableSlot[];
  courses: Course[];
  departments: Department[];
  role: UserRole;
}> = ({ timetable, courses, departments, role }) => {
  const [selectedDay, setSelectedDay] = useState<string>('All');
  const [showAdd, setShowAdd] = useState(false);
  const [day, setDay] = useState<DayOfWeek>('Monday');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [courseId, setCourseId] = useState(courses[0]?.id ?? '');
  const [room, setRoom] = useState('LH-301');

  async function handleAddSlot(e: React.FormEvent) {
    e.preventDefault();
    const course = courses.find((c) => c.id === courseId) ?? courses[0];
    if (!course) return;
    const id = makeId('tt');
    try {
      await setDoc(doc(db, 'timetable', id), {
        id,
        day,
        startTime,
        endTime,
        courseId: course.id,
        courseCode: course.code,
        courseTitle: course.title,
        departmentId: course.departmentId,
        semester: course.semester,
        room: room.trim() || 'LH-101',
        facultyName: course.facultyName,
      });
      setShowAdd(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `timetable/${id}`);
    }
  }

  async function handleDeleteSlot(id: string) {
    try {
      await deleteDoc(doc(db, 'timetable', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `timetable/${id}`);
    }
  }

  const visibleDays = selectedDay === 'All' ? DAYS : DAYS.filter((d) => d === selectedDay);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
            Academic Timetable
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Weekly lecture and laboratory schedule across departments.
          </p>
        </div>

        {role === 'admin' && (
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {showAdd ? 'Cancel' : 'Add Timetable Slot'}
          </button>
        )}
      </div>

      {showAdd && role === 'admin' && (
        <form
          onSubmit={handleAddSlot}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Day</label>
            <select
              value={day}
              onChange={(e) => setDay(e.target.value as DayOfWeek)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              {DAYS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Course</label>
            <select
              value={courseId || courses[0]?.id || ''}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.code} · {c.title}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Start</label>
              <input
                type="text"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">End</label>
              <input
                type="text"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Room / Lab</label>
            <input
              type="text"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
          >
            Save Slot
          </button>
        </form>
      )}

      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto w-fit max-w-full">
        {['All', ...DAYS].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setSelectedDay(d)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              selectedDay === d
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {d}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleDays.map((d) => {
          const daySlots = timetable
            .filter((s) => s.day === d)
            .sort((a, b) => a.startTime.localeCompare(b.startTime));
          return (
            <div
              key={d}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col"
            >
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-display">{d}</h3>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {daySlots.length} {daySlots.length === 1 ? 'session' : 'sessions'}
                </span>
              </div>

              {daySlots.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No scheduled classes</p>
              ) : (
                <div className="space-y-3">
                  {daySlots.map((slot) => {
                    const deptCode = departments.find((dp) => dp.id === slot.departmentId)?.code ?? 'GEN';
                    return (
                      <div
                        key={slot.id}
                        className="pb-3 last:pb-0 border-b last:border-b-0 border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-mono tabular-nums text-blue-700 dark:text-blue-400 font-medium">
                            {slot.startTime} – {slot.endTime} · {slot.courseCode}
                          </div>
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate mt-0.5">
                            {slot.courseTitle}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {slot.room} · {slot.facultyName} · {deptCode} Sem {slot.semester}
                          </div>
                        </div>
                        {role === 'admin' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSlot(slot.id)}
                            aria-label="Remove slot"
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-md"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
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
};

// 3. Leave Applications View
export const LeavesView: React.FC<{
  leaves: LeaveApplication[];
  role: UserRole;
  account: UserAccount;
}> = ({ leaves, role, account }) => {
  const [leaveType, setLeaveType] = useState<LeaveApplication['leaveType']>('Medical');
  const [startDate, setStartDate] = useState('2026-12-10');
  const [endDate, setEndDate] = useState('2026-12-11');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canReview = role === 'faculty' || role === 'admin';

  async function handleSubmitLeave(e: React.FormEvent) {
    e.preventDefault();
    if (reason.trim().length < 4 || submitting) return;
    setSubmitting(true);
    const id = makeId('leave');
    try {
      await setDoc(doc(db, 'leaves', id), {
        id,
        applicantUid: account.uid,
        applicantName: account.displayName,
        applicantRole: role === 'faculty' ? 'faculty' : 'student',
        leaveType,
        startDate,
        endDate,
        reason: reason.trim(),
        status: 'Pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setReason('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `leaves/${id}`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDecision(leaveId: string, status: 'Approved' | 'Rejected') {
    try {
      await updateDoc(doc(db, 'leaves', leaveId), {
        status,
        reviewerRemarks: status === 'Approved' ? 'Approved via CampusConnect Portal' : 'Insufficient justification provided',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `leaves/${leaveId}`);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
          Leave Applications
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Submit medical, academic, or personal leave requests and track approval decisions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <form
          onSubmit={handleSubmitLeave}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
            Apply for Leave
          </h3>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Leave Type
            </label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as LeaveApplication['leaveType'])}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              {['Medical', 'Academic', 'Personal', 'Duty'].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">From</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">To</label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Reason</label>
            <textarea
              rows={3}
              required
              minLength={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Provide supporting context for your absence..."
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <button
            type="submit"
            disabled={submitting || reason.trim().length < 4}
            className="w-full px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors"
          >
            {submitting ? 'Submitting...' : 'Submit Leave Request'}
          </button>
        </form>

        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
              {canReview ? 'Leave Queue & History' : 'My Leave History'}
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {leaves.length} total
            </span>
          </div>

          {leaves.length === 0 ? (
            <p className="p-8 text-sm text-slate-500 text-center">No leave applications submitted yet.</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {leaves.map((lv) => (
                <div key={lv.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-800 dark:text-slate-200">{lv.applicantName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{lv.leaveType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{lv.startDate} to {lv.endDate}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-medium ${
                          lv.status === 'Approved'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : lv.status === 'Rejected'
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {lv.status}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300">{lv.reason}</p>
                    {lv.reviewerRemarks && (
                      <p className="text-xs text-slate-400">Reviewer note: {lv.reviewerRemarks}</p>
                    )}
                  </div>

                  {canReview && lv.status === 'Pending' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDecision(lv.id, 'Approved')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-lg hover:bg-emerald-100 transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecision(lv.id, 'Rejected')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-lg hover:bg-red-100 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// 4. Events View
export const EventsView: React.FC<{
  events: CampusEvent[];
  registrations: EventRegistration[];
  role: UserRole;
  account: UserAccount;
}> = ({ events, registrations, role, account }) => {
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CampusEvent['category']>('Workshop');
  const [date, setDate] = useState('2026-12-28');
  const [time, setTime] = useState('10:00 AM');
  const [venue, setVenue] = useState('Turing Hall');
  const [description, setDescription] = useState('');
  const [capacity, setCapacity] = useState(120);

  const canCreate = role === 'faculty' || role === 'admin';

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    const id = makeId('evt');
    try {
      await setDoc(doc(db, 'events', id), {
        id,
        title: title.trim(),
        category,
        date,
        time,
        venue: venue.trim(),
        organizer: account.displayName,
        description: description.trim(),
        capacity: Number(capacity) || 100,
        createdByUid: account.uid,
        createdAt: serverTimestamp(),
      });
      setTitle('');
      setDescription('');
      setShowCreate(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `events/${id}`);
    }
  }

  async function toggleRsvp(ev: CampusEvent) {
    const existingReg = registrations.find((r) => r.eventId === ev.id && r.userUid === account.uid);
    if (existingReg) {
      try {
        await deleteDoc(doc(db, 'eventRegistrations', existingReg.id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `eventRegistrations/${existingReg.id}`);
      }
    } else {
      const id = makeId('reg');
      try {
        await setDoc(doc(db, 'eventRegistrations', id), {
          id,
          eventId: ev.id,
          eventTitle: ev.title,
          userUid: account.uid,
          userName: account.displayName,
          registeredAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `eventRegistrations/${id}`);
      }
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
            Campus Events & Symposiums
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Discover workshops, academic seminars, hackathons, and student club activities.
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => setShowCreate((s) => !s)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {showCreate ? 'Cancel' : 'Create Event'}
          </button>
        )}
      </div>

      {showCreate && canCreate && (
        <form
          onSubmit={handleCreateEvent}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Event Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Cloud Native Systems Workshop"
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CampusEvent['category'])}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              {['Symposium', 'Workshop', 'Cultural', 'Sports', 'Career'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Time & Venue</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
              <input
                type="text"
                required
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Capacity</label>
            <input
              type="number"
              min={5}
              max={5000}
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Description</label>
            <textarea
              rows={2}
              required
              minLength={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
            >
              Publish Event
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {events.map((ev, index) => {
          const isRegistered = registrations.some((r) => r.eventId === ev.id && r.userUid === account.uid);
          const regCount = registrations.filter((r) => r.eventId === ev.id).length;
          const imgSrc = ev.imageUrl || (index === 0 ? SYMPOSIUM_IMAGE : undefined);

          return (
            <div
              key={ev.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col"
            >
              {imgSrc ? (
                <div className="h-48 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <img
                    src={imgSrc}
                    alt={ev.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="h-24 w-full bg-slate-900 text-white px-6 flex items-center justify-between">
                  <span className="text-xs font-mono uppercase tracking-wider text-slate-300">{ev.category}</span>
                  <span className="text-xs font-mono tabular-nums text-slate-300">{ev.date}</span>
                </div>
              )}

              <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{ev.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ev.organizer}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{regCount} / {ev.capacity} registered</span>
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 font-display">
                    {ev.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{ev.description}</p>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <Calendar className="w-3.5 h-3.5" /> {ev.date} · {ev.time}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" /> {ev.venue}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleRsvp(ev)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      isRegistered
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700'
                        : 'bg-blue-700 hover:bg-blue-800 text-white'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    {isRegistered ? 'Registered (Cancel)' : 'Register RSVP'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// 5. Placements View
export const PlacementsView: React.FC<{
  placements: PlacementDrive[];
  applications: PlacementApplication[];
  role: UserRole;
  account: UserAccount;
  studentCgpa: number;
}> = ({ placements, applications, role, account, studentCgpa }) => {
  const [showCreate, setShowCreate] = useState(false);
  const [company, setCompany] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [packageLpa, setPackageLpa] = useState('16.0 LPA');
  const [location, setLocation] = useState('Bengaluru');
  const [minCgpa, setMinCgpa] = useState(7.5);
  const [deadline, setDeadline] = useState('2026-12-30');
  const [description, setDescription] = useState('');

  async function handleCreateDrive(e: React.FormEvent) {
    e.preventDefault();
    const id = makeId('plc');
    try {
      await setDoc(doc(db, 'placements', id), {
        id,
        company: company.trim(),
        roleTitle: roleTitle.trim(),
        packageLpa: packageLpa.trim(),
        location: location.trim(),
        minCgpa: Number(minCgpa) || 7.0,
        deadline,
        description: description.trim(),
        status: 'Open',
        createdByUid: account.uid,
        createdAt: serverTimestamp(),
      });
      setCompany('');
      setRoleTitle('');
      setDescription('');
      setShowCreate(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `placements/${id}`);
    }
  }

  async function handleApply(drive: PlacementDrive) {
    const id = makeId('app');
    try {
      await setDoc(doc(db, 'placementApplications', id), {
        id,
        driveId: drive.id,
        company: drive.company,
        roleTitle: drive.roleTitle,
        studentUid: account.uid,
        studentName: account.displayName,
        cgpa: studentCgpa,
        status: 'Applied',
        appliedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `placementApplications/${id}`);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
            Campus Placement Portal
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Active recruitment drives, CGPA eligibility verification, and application tracking.
          </p>
        </div>

        {role === 'admin' && (
          <button
            type="button"
            onClick={() => setShowCreate((s) => !s)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {showCreate ? 'Cancel' : 'Post Placement Drive'}
          </button>
        )}
      </div>

      {showCreate && role === 'admin' && (
        <form
          onSubmit={handleCreateDrive}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <input
            type="text"
            required
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="Company Name"
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <input
            type="text"
            required
            value={roleTitle}
            onChange={(e) => setRoleTitle(e.target.value)}
            placeholder="Role Title"
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <input
            type="text"
            required
            value={packageLpa}
            onChange={(e) => setPackageLpa(e.target.value)}
            placeholder="Compensation (e.g. 16.0 LPA)"
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <input
            type="text"
            required
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location"
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <input
            type="number"
            step="0.1"
            min={0}
            max={10}
            value={minCgpa}
            onChange={(e) => setMinCgpa(Number(e.target.value))}
            placeholder="Min CGPA"
            className="px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <input
            type="date"
            required
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <textarea
            rows={2}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Job description and selection rounds..."
            className="md:col-span-3 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              Publish Drive
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {placements.map((drive) => {
          const applied = applications.find((a) => a.driveId === drive.id && a.studentUid === account.uid);
          const eligible = studentCgpa >= drive.minCgpa;
          return (
            <div
              key={drive.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
                    {drive.packageLpa}
                  </span>
                  <span>Min CGPA {drive.minCgpa.toFixed(1)}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
                  {drive.company}
                </h3>
                <p className="text-sm font-medium text-blue-700 dark:text-blue-400">{drive.roleTitle}</p>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{drive.description}</p>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {drive.location} · Due {drive.deadline}
                </span>

                {role === 'student' ? (
                  applied ? (
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      Status: {applied.status}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!eligible || drive.status !== 'Open'}
                      onClick={() => handleApply(drive)}
                      className="px-3.5 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 dark:disabled:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      {eligible ? 'Apply Now' : 'CGPA Below Min'}
                    </button>
                  )
                ) : (
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {applications.filter((a) => a.driveId === drive.id).length} applicants
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// 6. Profile View
export const ProfileView: React.FC<{
  account: UserAccount;
  activeRole: UserRole;
  departments: Department[];
}> = ({ account, activeRole, departments }) => {
  const [displayName, setDisplayName] = useState(account.displayName);
  const [phone, setPhone] = useState(account.phone ?? '');
  const [bio, setBio] = useState(account.bio ?? '');
  const [saved, setSaved] = useState(false);

  const dept = departments.find((d) => d.id === account.departmentId);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      await updateDoc(doc(db, 'users', account.uid), {
        displayName: displayName.trim() || account.displayName,
        phone: phone.trim(),
        bio: bio.trim(),
        updatedAt: serverTimestamp(),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${account.uid}`);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
          {activeRole === 'student' ? 'Student Profile' : activeRole === 'faculty' ? 'Faculty Profile' : 'Administrator Profile'}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Verified institutional identity, department affiliation, and contact information.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
        <div className="flex items-center gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
          <img
            src={account.avatarUrl || '/src/assets/images/avatar_student_default_1796297781154.jpg'}
            alt={account.displayName}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
          />
          <div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 font-display">
              {account.displayName}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {account.email} · {dept?.name ?? 'Computer Science & Engineering'}
            </p>
            <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1">
              ID: {account.rollOrEmployeeId ?? 'CC-2026'} · Portal Role: {activeRole.toUpperCase()}
              {activeRole === 'student' ? ` · Semester ${account.semester ?? 5} · Section ${account.section ?? 'A'}` : ''}
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Contact Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Academic Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-emerald-700 dark:text-emerald-400">
              {saved ? 'Profile updated in Firestore.' : ''}
            </span>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
            >
              Save Profile Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
