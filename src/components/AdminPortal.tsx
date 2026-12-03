import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Building2,
  Download,
  GraduationCap,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { CoursePerformanceSvg, HorizontalBarChart } from './AnalyticsCharts';
import type {
  AttendanceRecord,
  Course,
  Department,
  ExamMark,
  FacultyRecord,
  LeaveApplication,
  PortalSection,
  StudentRecord,
  UserAccount,
} from '../types';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

interface AdminPortalProps {
  section: PortalSection;
  onNavigate: (s: PortalSection) => void;
  account: UserAccount;
  departments: Department[];
  courses: Course[];
  students: StudentRecord[];
  faculty: FacultyRecord[];
  attendance: AttendanceRecord[];
  marks: ExamMark[];
  leaves: LeaveApplication[];
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  section,
  onNavigate,
  departments,
  courses,
  students,
  faculty,
  attendance,
  marks,
  leaves,
}) => {
  // Student form
  const [stuRoll, setStuRoll] = useState('');
  const [stuName, setStuName] = useState('');
  const [stuEmail, setStuEmail] = useState('');
  const [stuDept, setStuDept] = useState(departments[0]?.id ?? 'dept_cse');
  const [stuSem, setStuSem] = useState(5);
  const [stuSec, setStuSec] = useState('A');
  const [stuCgpa, setStuCgpa] = useState(8.5);

  // Faculty form
  const [facEmpId, setFacEmpId] = useState('');
  const [facName, setFacName] = useState('');
  const [facDept, setFacDept] = useState(departments[0]?.id ?? 'dept_cse');
  const [facDesig, setFacDesig] = useState('Assistant Professor');
  const [facSpec, setFacSpec] = useState('');
  const [facHours, setFacHours] = useState('Tue & Thu · 14:00 - 16:00');

  // Department form
  const [deptCode, setDeptCode] = useState('');
  const [deptName, setDeptName] = useState('');
  const [deptHod, setDeptHod] = useState('');
  const [deptBuilding, setDeptBuilding] = useState('');
  const [deptIntake, setDeptIntake] = useState(120);

  // Course form
  const [crsCode, setCrsCode] = useState('');
  const [crsTitle, setCrsTitle] = useState('');
  const [crsDept, setCrsDept] = useState(departments[0]?.id ?? 'dept_cse');
  const [crsSem, setCrsSem] = useState(5);
  const [crsCredits, setCrsCredits] = useState(4);
  const [crsFacName, setCrsFacName] = useState(faculty[0]?.name ?? 'Dr. Elena Vance');

  const overallAttendance = useMemo(() => {
    if (attendance.length === 0) return 0;
    const ok = attendance.filter((a) => a.status === 'present' || a.status === 'late').length;
    return Math.round((ok / attendance.length) * 100);
  }, [attendance]);

  const deptAnalytics = useMemo(() => {
    return departments.map((d) => {
      const deptStudents = students.filter((s) => s.departmentId === d.id);
      const deptCourses = courses.filter((c) => c.departmentId === d.id);
      return {
        label: `${d.code} · ${d.name}`,
        sublabel: `${deptStudents.length} students · ${deptCourses.length} courses`,
        value: Math.min(100, Math.round((deptStudents.length / Math.max(1, students.length)) * 100)),
      };
    });
  }, [departments, students, courses]);

  const courseScoreAverages = useMemo(() => {
    return courses.map((c) => {
      const courseMarks = marks.filter((m) => m.courseId === c.id);
      if (courseMarks.length === 0) {
        return { code: c.code, internal: 38, external: 76, total: 114 };
      }
      const internal = Math.round(courseMarks.reduce((a, m) => a + m.internalMarks, 0) / courseMarks.length);
      const external = Math.round(courseMarks.reduce((a, m) => a + m.externalMarks, 0) / courseMarks.length);
      return { code: c.code, internal, external, total: internal + external };
    });
  }, [courses, marks]);

  function handleExportCsv() {
    const headers = ['RollNumber', 'Name', 'Email', 'Department', 'Semester', 'Section', 'CGPA', 'Status'];
    const rows = students.map((s) => [
      s.rollNumber,
      `"${s.name.replace(/"/g, '""')}"`,
      s.email,
      s.departmentId,
      String(s.semester),
      s.section,
      s.cgpa.toFixed(2),
      s.status,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `campusconnect_academic_report_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleAddStudent(e: React.FormEvent) {
    e.preventDefault();
    const id = makeId('stu');
    try {
      await setDoc(doc(db, 'studentDirectory', id), {
        id,
        rollNumber: stuRoll.trim(),
        name: stuName.trim(),
        email: stuEmail.trim(),
        departmentId: stuDept || departments[0]?.id || 'dept_cse',
        semester: Number(stuSem) || 1,
        section: stuSec.trim() || 'A',
        cgpa: Number(stuCgpa) || 8.0,
        status: 'active',
        createdAt: serverTimestamp(),
      });
      setStuRoll('');
      setStuName('');
      setStuEmail('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `studentDirectory/${id}`);
    }
  }

  async function handleAddFaculty(e: React.FormEvent) {
    e.preventDefault();
    const id = makeId('fac');
    try {
      await setDoc(doc(db, 'facultyDirectory', id), {
        id,
        employeeId: facEmpId.trim(),
        name: facName.trim(),
        departmentId: facDept || departments[0]?.id || 'dept_cse',
        designation: facDesig.trim(),
        specialization: facSpec.trim(),
        officeHours: facHours.trim(),
        officeRoom: 'Academic Block 201',
        createdAt: serverTimestamp(),
      });
      setFacEmpId('');
      setFacName('');
      setFacSpec('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `facultyDirectory/${id}`);
    }
  }

  async function handleAddDepartment(e: React.FormEvent) {
    e.preventDefault();
    const id = `dept_${deptCode.trim().toLowerCase().replace(/[^a-z0-9]/g, '')}_${Date.now().toString(36)}`;
    try {
      await setDoc(doc(db, 'departments', id), {
        id,
        code: deptCode.trim().toUpperCase(),
        name: deptName.trim(),
        hodName: deptHod.trim(),
        building: deptBuilding.trim() || 'Main Academic Block',
        intake: Number(deptIntake) || 60,
        createdAt: serverTimestamp(),
      });
      setDeptCode('');
      setDeptName('');
      setDeptHod('');
      setDeptBuilding('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `departments/${id}`);
    }
  }

  async function handleAddCourse(e: React.FormEvent) {
    e.preventDefault();
    const id = `course_${crsCode.trim().toLowerCase().replace(/[^a-z0-9]/g, '')}_${Date.now().toString(36)}`;
    try {
      await setDoc(doc(db, 'courses', id), {
        id,
        code: crsCode.trim().toUpperCase(),
        title: crsTitle.trim(),
        departmentId: crsDept || departments[0]?.id || 'dept_cse',
        semester: Number(crsSem) || 1,
        credits: Number(crsCredits) || 3,
        facultyName: crsFacName.trim() || 'Faculty Member',
        createdAt: serverTimestamp(),
      });
      setCrsCode('');
      setCrsTitle('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `courses/${id}`);
    }
  }

  // --- ADMIN DASHBOARD ---
  if (section === 'dashboard') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
              Administrator Control Center
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Institution-wide operations, academic governance, and live campus metrics.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Export Roster CSV
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Enrolled Students', value: String(students.length), sub: 'Active academic records', icon: GraduationCap },
            { label: 'Faculty Members', value: String(faculty.length), sub: 'Across all departments', icon: Users },
            { label: 'Departments & Courses', value: `${departments.length} / ${courses.length}`, sub: 'Active curriculum', icon: Building2 },
            { label: 'Campus Attendance', value: `${overallAttendance}%`, sub: `${leaves.filter((l) => l.status === 'Pending').length} pending leaves`, icon: BookOpen },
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
              <div className="text-xs text-slate-500 mt-1">{k.sub}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <HorizontalBarChart
            title="Student Distribution by Department"
            subtitle="Percentage share of enrolled cohort"
            items={deptAnalytics}
          />
          <CoursePerformanceSvg title="Average Course Examination Scores" points={courseScoreAverages} />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white font-display">
              Quick Administrative Modules
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Jump directly to directory management, timetables, or compliance reports.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['students', 'Manage Students'],
                ['faculty', 'Manage Faculty'],
                ['departments', 'Departments'],
                ['courses', 'Courses'],
                ['timetable', 'Timetable'],
                ['reports', 'Analytics'],
              ] as Array<[PortalSection, string]>
            ).map(([sec, label]) => (
              <button
                key={sec}
                type="button"
                onClick={() => onNavigate(sec)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // --- STUDENT MANAGEMENT ---
  if (section === 'students') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
            Student Management
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Enroll new students, maintain roll numbers, and manage academic standing.
          </p>
        </div>

        <form
          onSubmit={handleAddStudent}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <input
            type="text"
            required
            value={stuRoll}
            onChange={(e) => setStuRoll(e.target.value)}
            placeholder="Roll No (e.g. CS24-051)"
            className="px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <input
            type="text"
            required
            value={stuName}
            onChange={(e) => setStuName(e.target.value)}
            placeholder="Full Name"
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <input
            type="email"
            required
            value={stuEmail}
            onChange={(e) => setStuEmail(e.target.value)}
            placeholder="Student Email"
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <select
            value={stuDept}
            onChange={(e) => setStuDept(e.target.value)}
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.code} · {d.name}</option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            max={10}
            value={stuSem}
            onChange={(e) => setStuSem(Number(e.target.value))}
            placeholder="Semester"
            className="px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <input
            type="text"
            value={stuSec}
            onChange={(e) => setStuSec(e.target.value)}
            placeholder="Section (A/B)"
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <input
            type="number"
            step="0.01"
            min={0}
            max={10}
            value={stuCgpa}
            onChange={(e) => setStuCgpa(Number(e.target.value))}
            placeholder="CGPA"
            className="px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
          >
            <Plus className="w-4 h-4" /> Enroll Student
          </button>
        </form>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3 font-medium">Roll No</th>
                  <th className="px-6 py-3 font-medium">Name</th>
                  <th className="px-6 py-3 font-medium">Department</th>
                  <th className="px-6 py-3 font-medium">Sem / Sec</th>
                  <th className="px-6 py-3 font-medium text-right">CGPA</th>
                  <th className="px-6 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {students.map((s) => {
                  const deptCode = departments.find((d) => d.id === s.departmentId)?.code ?? s.departmentId;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3.5 font-mono text-xs">{s.rollNumber}</td>
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-slate-900 dark:text-white">{s.name}</div>
                        <div className="text-xs text-slate-500">{s.email}</div>
                      </td>
                      <td className="px-6 py-3.5 text-xs">{deptCode}</td>
                      <td className="px-6 py-3.5 font-mono text-xs">Sem {s.semester} · {s.section}</td>
                      <td className="px-6 py-3.5 text-right font-mono tabular-nums">{s.cgpa.toFixed(2)}</td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await deleteDoc(doc(db, 'studentDirectory', s.id));
                            } catch (err) {
                              handleFirestoreError(err, OperationType.DELETE, `studentDirectory/${s.id}`);
                            }
                          }}
                          aria-label="Remove student"
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-md"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // --- FACULTY MANAGEMENT ---
  if (section === 'faculty') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
            Faculty Management
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Onboard faculty members, assign academic designations, and publish office hours.
          </p>
        </div>

        <form
          onSubmit={handleAddFaculty}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          <input
            type="text"
            required
            value={facEmpId}
            onChange={(e) => setFacEmpId(e.target.value)}
            placeholder="Employee ID (e.g. FAC-122)"
            className="px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <input
            type="text"
            required
            value={facName}
            onChange={(e) => setFacName(e.target.value)}
            placeholder="Faculty Full Name"
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <select
            value={facDept}
            onChange={(e) => setFacDept(e.target.value)}
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.code} · {d.name}</option>
            ))}
          </select>
          <input
            type="text"
            required
            value={facDesig}
            onChange={(e) => setFacDesig(e.target.value)}
            placeholder="Designation"
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <input
            type="text"
            value={facSpec}
            onChange={(e) => setFacSpec(e.target.value)}
            placeholder="Research Specialization"
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <div className="flex gap-2">
            <input
              type="text"
              required
              value={facHours}
              onChange={(e) => setFacHours(e.target.value)}
              placeholder="Office Hours"
              className="flex-1 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap shrink-0"
            >
              Add Faculty
            </button>
          </div>
        </form>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {faculty.map((f) => {
            const deptCode = departments.find((d) => d.id === f.departmentId)?.code ?? f.departmentId;
            return (
              <div key={f.id} className="p-5 flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-blue-700 dark:text-blue-400">
                    {f.employeeId} · {deptCode}
                  </div>
                  <div className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">{f.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {f.designation} · {f.specialization} · Office Hours: {f.officeHours}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteDoc(doc(db, 'facultyDirectory', f.id));
                    } catch (err) {
                      handleFirestoreError(err, OperationType.DELETE, `facultyDirectory/${f.id}`);
                    }
                  }}
                  aria-label="Remove faculty"
                  className="p-2 text-slate-400 hover:text-red-600 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // --- DEPARTMENT MANAGEMENT ---
  if (section === 'departments') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
            Department Management
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Configure academic departments, assign department heads, and manage annual intake capacity.
          </p>
        </div>

        <form
          onSubmit={handleAddDepartment}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4"
        >
          <input
            type="text"
            required
            value={deptCode}
            onChange={(e) => setDeptCode(e.target.value)}
            placeholder="Code (e.g. CIVIL)"
            className="px-3 py-2 text-sm font-mono uppercase bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <input
            type="text"
            required
            value={deptName}
            onChange={(e) => setDeptName(e.target.value)}
            placeholder="Department Name"
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <input
            type="text"
            required
            value={deptHod}
            onChange={(e) => setDeptHod(e.target.value)}
            placeholder="Head of Department"
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <input
            type="text"
            value={deptBuilding}
            onChange={(e) => setDeptBuilding(e.target.value)}
            placeholder="Building / Wing"
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={10}
              max={2000}
              value={deptIntake}
              onChange={(e) => setDeptIntake(Number(e.target.value))}
              className="w-24 px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <button
              type="submit"
              className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              Add Dept
            </button>
          </div>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {departments.map((d) => (
            <div
              key={d.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-semibold text-blue-700 dark:text-blue-400">{d.code}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deleteDoc(doc(db, 'departments', d.id));
                      } catch (err) {
                        handleFirestoreError(err, OperationType.DELETE, `departments/${d.id}`);
                      }
                    }}
                    aria-label="Delete department"
                    className="p-1 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white font-display mt-1">{d.name}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">HOD: {d.hodName}</p>
              </div>
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 flex justify-between font-mono tabular-nums">
                <span>{d.building}</span>
                <span>Intake {d.intake}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // --- COURSE MANAGEMENT ---
  if (section === 'courses') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
            Course Management
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Define curriculum courses, credit weightage, semester mapping, and faculty instructors.
          </p>
        </div>

        <form
          onSubmit={handleAddCourse}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4"
        >
          <input
            type="text"
            required
            value={crsCode}
            onChange={(e) => setCrsCode(e.target.value)}
            placeholder="Code (CS505)"
            className="px-3 py-2 text-sm font-mono uppercase bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <input
            type="text"
            required
            value={crsTitle}
            onChange={(e) => setCrsTitle(e.target.value)}
            placeholder="Course Title"
            className="lg:col-span-2 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <select
            value={crsDept}
            onChange={(e) => setCrsDept(e.target.value)}
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.code}</option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={1}
              max={10}
              value={crsSem}
              onChange={(e) => setCrsSem(Number(e.target.value))}
              placeholder="Sem"
              className="px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <input
              type="number"
              min={1}
              max={10}
              value={crsCredits}
              onChange={(e) => setCrsCredits(Number(e.target.value))}
              placeholder="Credits"
              className="px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              required
              value={crsFacName}
              onChange={(e) => setCrsFacName(e.target.value)}
              placeholder="Instructor"
              className="flex-1 min-w-0 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <button
              type="submit"
              className="px-3.5 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg shrink-0"
            >
              Add
            </button>
          </div>
        </form>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3 font-medium">Code</th>
                  <th className="px-6 py-3 font-medium">Course Title</th>
                  <th className="px-6 py-3 font-medium">Department</th>
                  <th className="px-6 py-3 font-medium">Instructor</th>
                  <th className="px-6 py-3 font-medium text-right">Credits / Sem</th>
                  <th className="px-6 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {courses.map((c) => {
                  const deptCode = departments.find((d) => d.id === c.departmentId)?.code ?? c.departmentId;
                  return (
                    <tr key={c.id}>
                      <td className="px-6 py-3.5 font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">{c.code}</td>
                      <td className="px-6 py-3.5 font-medium text-slate-900 dark:text-white">{c.title}</td>
                      <td className="px-6 py-3.5 text-xs">{deptCode}</td>
                      <td className="px-6 py-3.5 text-xs text-slate-600 dark:text-slate-300">{c.facultyName}</td>
                      <td className="px-6 py-3.5 text-right font-mono tabular-nums text-xs">
                        {c.credits} cr · Sem {c.semester}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await deleteDoc(doc(db, 'courses', c.id));
                            } catch (err) {
                              handleFirestoreError(err, OperationType.DELETE, `courses/${c.id}`);
                            }
                          }}
                          aria-label="Delete course"
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // --- REPORTS & ANALYTICS ---
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
            Institutional Reports & Analytics
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Departmental metrics, examination averages, attendance trends, and CSV export.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          Download Student Roster CSV
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <HorizontalBarChart
          title="Course Attendance Compliance"
          subtitle="Institution target 75%"
          threshold={75}
          items={courses.map((c) => {
            const logs = attendance.filter((a) => a.courseId === c.id);
            const ok = logs.filter((a) => a.status === 'present' || a.status === 'late').length;
            return {
              label: `${c.code} · ${c.title}`,
              value: logs.length > 0 ? Math.round((ok / logs.length) * 100) : 100,
            };
          })}
        />
        <CoursePerformanceSvg title="Average Marks Across Courses" points={courseScoreAverages} />
      </div>
    </div>
  );
};
