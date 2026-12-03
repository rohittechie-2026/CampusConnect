import React, { useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  BookOpen,
  Building2,
  Download,
  GraduationCap,
  Plus,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { CampusDataState } from '../hooks/useCampusData';
import { FACULTY_AVATAR } from '../services/seedService';
import type { PortalSection } from '../types';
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

export function AdminPortal({
  section,
  setSection,
  data,
}: {
  section: PortalSection;
  setSection: (s: PortalSection) => void;
  data: CampusDataState;
}) {
  const account = data.account!;

  // Student management form
  const [stuRoll, setStuRoll] = useState('');
  const [stuName, setStuName] = useState('');
  const [stuEmail, setStuEmail] = useState('');
  const [stuDept, setStuDept] = useState(data.departments[0]?.id || 'dept_cse');
  const [stuSem, setStuSem] = useState(5);
  const [stuSec, setStuSec] = useState('A');
  const [stuCgpa, setStuCgpa] = useState(8.4);

  // Faculty management form
  const [facEmpId, setFacEmpId] = useState('');
  const [facName, setFacName] = useState('');
  const [facDept, setFacDept] = useState(data.departments[0]?.id || 'dept_cse');
  const [facDesig, setFacDesig] = useState('Assistant Professor');
  const [facHours, setFacHours] = useState('Mon & Thu · 14:00 - 16:00');
  const [facRoom, setFacRoom] = useState('Turing 205');

  // Department management form
  const [deptCode, setDeptCode] = useState('');
  const [deptName, setDeptName] = useState('');
  const [deptHod, setDeptHod] = useState('');
  const [deptBuilding, setDeptBuilding] = useState('');
  const [deptIntake, setDeptIntake] = useState(120);

  // Course management form
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [courseDept, setCourseDept] = useState(data.departments[0]?.id || 'dept_cse');
  const [courseSem, setCourseSem] = useState(5);
  const [courseCredits, setCourseCredits] = useState(4);
  const [courseFaculty, setCourseFaculty] = useState(data.faculty[0]?.name || 'Dr. Elena Vance');

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stuRoll.trim() || !stuName.trim() || !stuEmail.trim()) return;
    const id = makeId('stu');
    try {
      await setDoc(doc(db, 'studentDirectory', id), {
        id,
        rollNumber: stuRoll.trim().slice(0, 40),
        name: stuName.trim().slice(0, 120),
        email: stuEmail.trim().slice(0, 200),
        departmentId: stuDept || data.departments[0]?.id || 'dept_cse',
        semester: Math.max(1, Math.min(10, Math.round(Number(stuSem) || 1))),
        section: stuSec.trim().slice(0, 16) || 'A',
        cgpa: Math.max(0, Math.min(10, Number(stuCgpa) || 0)),
        status: 'active',
        createdAt: serverTimestamp(),
      });
      setStuRoll('');
      setStuName('');
      setStuEmail('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `studentDirectory/${id}`);
    }
  };

  const handleAddFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!facEmpId.trim() || !facName.trim()) return;
    const id = makeId('fac');
    try {
      await setDoc(doc(db, 'facultyDirectory', id), {
        id,
        employeeId: facEmpId.trim().slice(0, 40),
        name: facName.trim().slice(0, 120),
        departmentId: facDept || data.departments[0]?.id || 'dept_cse',
        designation: facDesig.trim().slice(0, 100),
        officeHours: facHours.trim().slice(0, 120),
        officeRoom: facRoom.trim().slice(0, 60),
        avatarUrl: FACULTY_AVATAR,
        createdAt: serverTimestamp(),
      });
      setFacEmpId('');
      setFacName('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `facultyDirectory/${id}`);
    }
  };

  const handleAddDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptCode.trim() || !deptName.trim() || !deptHod.trim()) return;
    const id = `dept_${deptCode.trim().toLowerCase().replace(/[^a-z0-9]/g, '')}_${Date.now().toString(36).slice(-3)}`;
    try {
      await setDoc(doc(db, 'departments', id), {
        id,
        code: deptCode.trim().toUpperCase().slice(0, 16),
        name: deptName.trim().slice(0, 120),
        hodName: deptHod.trim().slice(0, 120),
        building: deptBuilding.trim().slice(0, 80),
        intake: Math.max(10, Math.min(2000, Math.round(Number(deptIntake) || 60))),
        createdAt: serverTimestamp(),
      });
      setDeptCode('');
      setDeptName('');
      setDeptHod('');
      setDeptBuilding('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `departments/${id}`);
    }
  };

  const handleAddCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseCode.trim() || !courseTitle.trim()) return;
    const id = makeId('course');
    try {
      await setDoc(doc(db, 'courses', id), {
        id,
        code: courseCode.trim().toUpperCase().slice(0, 20),
        title: courseTitle.trim().slice(0, 150),
        departmentId: courseDept || data.departments[0]?.id || 'dept_cse',
        semester: Math.max(1, Math.min(10, Math.round(Number(courseSem) || 1))),
        credits: Math.max(1, Math.min(10, Math.round(Number(courseCredits) || 3))),
        facultyName: courseFaculty.trim().slice(0, 120) || 'Dr. Elena Vance',
        createdAt: serverTimestamp(),
      });
      setCourseCode('');
      setCourseTitle('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `courses/${id}`);
    }
  };

  const exportCsvReport = () => {
    const rows = [
      ['Roll Number', 'Name', 'Email', 'Department', 'Semester', 'CGPA', 'Status'],
      ...data.students.map((s) => [
        s.rollNumber,
        s.name,
        s.email,
        data.departments.find((d) => d.id === s.departmentId)?.code || s.departmentId,
        String(s.semester),
        s.cgpa.toFixed(2),
        s.status,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `campusconnect_institutional_report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (section === 'profile') {
    return (
      <ProfileView
        account={account}
        departments={data.departments}
        activeRole="admin"
      />
    );
  }
  if (section === 'timetable') {
    return (
      <TimetableView
        timetable={data.timetable}
        courses={data.courses}
        departments={data.departments}
        canManage={true}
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
        activeRole="admin"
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
  if (section === 'placements') {
    return (
      <PlacementsView
        placements={data.placements}
        applications={data.placementApplications}
        students={data.students}
        account={account}
        canManage={true}
      />
    );
  }

  if (section === 'students') {
    return (
      <div className="space-y-6">
        <form
          onSubmit={handleAddStudent}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Enroll New Student Record
          </h3>
          <div className="grid sm:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={stuRoll}
              onChange={(e) => setStuRoll(e.target.value)}
              placeholder="Roll No (e.g. CS24-051)"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <input
              type="text"
              required
              value={stuName}
              onChange={(e) => setStuName(e.target.value)}
              placeholder="Full Name"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <input
              type="email"
              required
              value={stuEmail}
              onChange={(e) => setStuEmail(e.target.value)}
              placeholder="Student Email"
              className="sm:col-span-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
          </div>
          <div className="grid sm:grid-cols-5 gap-3 items-center">
            <select
              value={stuDept}
              onChange={(e) => setStuDept(e.target.value)}
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            >
              {data.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} · {d.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={10}
              value={stuSem}
              onChange={(e) => setStuSem(Number(e.target.value))}
              placeholder="Semester"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <input
              type="text"
              value={stuSec}
              onChange={(e) => setStuSec(e.target.value)}
              placeholder="Section"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <input
              type="number"
              step="0.01"
              min={0}
              max={10}
              value={stuCgpa}
              onChange={(e) => setStuCgpa(Number(e.target.value))}
              placeholder="CGPA"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              Add Student
            </button>
          </div>
        </form>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Roll No</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Sem / Sec</th>
                  <th className="py-3 px-4 text-right">CGPA</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.students.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4 font-mono text-xs">{s.rollNumber}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{s.name}</div>
                      <div className="text-xs text-slate-500">{s.email}</div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {data.departments.find((d) => d.id === s.departmentId)?.code || s.departmentId}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs">
                      Sem {s.semester} · {s.section}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                      {s.cgpa.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => deleteDoc(doc(db, 'studentDirectory', s.id))}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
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

  if (section === 'faculty') {
    return (
      <div className="space-y-6">
        <form
          onSubmit={handleAddFaculty}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Onboard Faculty Member
          </h3>
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={facEmpId}
              onChange={(e) => setFacEmpId(e.target.value)}
              placeholder="Employee ID (e.g. FAC-122)"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <input
              type="text"
              required
              value={facName}
              onChange={(e) => setFacName(e.target.value)}
              placeholder="Faculty Name"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <select
              value={facDept}
              onChange={(e) => setFacDept(e.target.value)}
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            >
              {data.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} · {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid sm:grid-cols-4 gap-3 items-center">
            <input
              type="text"
              value={facDesig}
              onChange={(e) => setFacDesig(e.target.value)}
              placeholder="Designation"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <input
              type="text"
              value={facHours}
              onChange={(e) => setFacHours(e.target.value)}
              placeholder="Office Hours"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <input
              type="text"
              value={facRoom}
              onChange={(e) => setFacRoom(e.target.value)}
              placeholder="Office Room"
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              Add Faculty
            </button>
          </div>
        </form>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.faculty.map((f) => (
            <div
              key={f.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-start justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                  {f.employeeId}
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {f.name}
                </div>
                <div className="text-xs text-slate-500">{f.designation}</div>
                <div className="text-xs text-slate-500">{f.officeHours}</div>
              </div>
              <button
                type="button"
                onClick={() => deleteDoc(doc(db, 'facultyDirectory', f.id))}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'departments') {
    return (
      <div className="space-y-6">
        <form
          onSubmit={handleAddDepartment}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid sm:grid-cols-6 gap-3 items-end"
        >
          <input
            type="text"
            required
            value={deptCode}
            onChange={(e) => setDeptCode(e.target.value)}
            placeholder="Code (e.g. CIVIL)"
            className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
          />
          <input
            type="text"
            required
            value={deptName}
            onChange={(e) => setDeptName(e.target.value)}
            placeholder="Department Full Name"
            className="sm:col-span-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
          />
          <input
            type="text"
            required
            value={deptHod}
            onChange={(e) => setDeptHod(e.target.value)}
            placeholder="HOD Name"
            className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
          />
          <input
            type="number"
            min={10}
            max={2000}
            value={deptIntake}
            onChange={(e) => setDeptIntake(Number(e.target.value))}
            placeholder="Intake"
            className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            Add Dept
          </button>
        </form>

        <div className="grid md:grid-cols-3 gap-4">
          {data.departments.map((d) => (
            <div
              key={d.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-start justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  {d.code} · Intake {d.intake}
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {d.name}
                </h3>
                <p className="text-xs text-slate-500">HOD: {d.hodName}</p>
                {d.building && <p className="text-xs text-slate-400">{d.building}</p>}
              </div>
              <button
                type="button"
                onClick={() => deleteDoc(doc(db, 'departments', d.id))}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'courses') {
    return (
      <div className="space-y-6">
        <form
          onSubmit={handleAddCourse}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid sm:grid-cols-6 gap-3 items-end"
        >
          <input
            type="text"
            required
            value={courseCode}
            onChange={(e) => setCourseCode(e.target.value)}
            placeholder="Code (CS509)"
            className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
          />
          <input
            type="text"
            required
            value={courseTitle}
            onChange={(e) => setCourseTitle(e.target.value)}
            placeholder="Course Title"
            className="sm:col-span-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
          />
          <select
            value={courseDept}
            onChange={(e) => setCourseDept(e.target.value)}
            className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
          >
            {data.departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={courseFaculty}
            onChange={(e) => setCourseFaculty(e.target.value)}
            placeholder="Faculty Name"
            className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            Add Course
          </button>
        </form>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Course Title</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Credits</th>
                  <th className="py-3 px-4">Faculty</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.courses.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4 font-mono text-xs font-semibold">{c.code}</td>
                    <td className="py-3 px-4 font-medium">{c.title}</td>
                    <td className="py-3 px-4 text-xs">
                      {data.departments.find((d) => d.id === c.departmentId)?.code || c.departmentId}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums">
                      {c.credits} cr · Sem {c.semester}
                    </td>
                    <td className="py-3 px-4 text-xs">{c.facultyName}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => deleteDoc(doc(db, 'courses', c.id))}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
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

  // Reports & Analytics OR Admin Dashboard
  const deptBars = data.departments.map((d) => ({
    label: d.code,
    sublabel: d.name,
    value: Math.round((d.intake / 200) * 100),
  }));
  const courseAttData = data.courses.map((c) => {
    const recs = data.attendance.filter((a) => a.courseId === c.id);
    const ok = recs.filter((a) => a.status === 'present' || a.status === 'late').length;
    return {
      label: c.code,
      value: recs.length > 0 ? Math.round((ok / recs.length) * 100) : 100,
    };
  });

  if (section === 'reports') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Institutional Reports & Analytics
            </h2>
            <p className="text-xs text-slate-500">
              Live department intake, attendance metrics, and downloadable CSV academic rosters
            </p>
          </div>
          <button
            type="button"
            onClick={exportCsvReport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            <Download className="w-4 h-4" />
            Export Student Roster CSV
          </button>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <HorizontalBarChart
            title="Department Capacity Utilization"
            subtitle="Percentage of 200-seat benchmark per department"
            data={deptBars}
          />
          <TrendAreaChart
            title="Attendance Rate Across Courses"
            subtitle="Percentage of sessions attended"
            points={courseAttData}
            unit="%"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setSection('students')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Students Enrolled</span>
            <GraduationCap className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2">{data.students.length}</div>
          <div className="text-xs text-slate-500 mt-1">Manage student directory →</div>
        </button>

        <button
          type="button"
          onClick={() => setSection('faculty')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Faculty Roster</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2">{data.faculty.length}</div>
          <div className="text-xs text-slate-500 mt-1">Manage faculty & office hours →</div>
        </button>

        <button
          type="button"
          onClick={() => setSection('departments')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Departments & Courses</span>
            <Building2 className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2">
            {data.departments.length} / {data.courses.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Academic units & curriculum →</div>
        </button>

        <button
          type="button"
          onClick={() => setSection('reports')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Placement Drives & Leaves</span>
            <UserCheck className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2">
            {data.placements.length} / {data.leaves.filter((l) => l.status === 'Pending').length}
          </div>
          <div className="text-xs text-indigo-600 dark:text-indigo-400 mt-1 font-medium">
            Open Reports & CSV Export →
          </div>
        </button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <HorizontalBarChart
          title="Department Intake Distribution"
          subtitle="Seat capacity across college departments"
          data={deptBars}
        />
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-indigo-600" />
              Administration Shortcuts
            </h3>
            <button
              type="button"
              onClick={exportCsvReport}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {[
              { sec: 'timetable' as PortalSection, label: 'Timetable Builder', desc: 'Assign rooms and lecture hours' },
              { sec: 'notices' as PortalSection, label: 'Notice Management', desc: 'Publish pinned campus circulars' },
              { sec: 'placements' as PortalSection, label: 'Placement Cell', desc: 'Post hiring drives & CGPA cutoffs' },
              { sec: 'events' as PortalSection, label: 'Event Management', desc: 'Create college fests & track RSVPs' },
            ].map((item) => (
              <button
                key={item.sec}
                type="button"
                onClick={() => setSection(item.sec)}
                className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-indigo-400 text-left"
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {item.label}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{item.desc}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
