export type UserRole = 'student' | 'faculty' | 'admin';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  departmentId?: string;
  rollOrEmployeeId?: string;
  semester?: number;
  section?: string;
  phone?: string;
  bio?: string;
  avatarUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  hodName: string;
  building?: string;
  intake: number;
  createdAt?: unknown;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  departmentId: string;
  semester: number;
  credits: number;
  facultyUid?: string;
  facultyName: string;
  createdAt?: unknown;
}

export interface StudentRecord {
  id: string;
  uid?: string;
  rollNumber: string;
  name: string;
  email: string;
  departmentId: string;
  semester: number;
  section: string;
  cgpa: number;
  mentorNotes?: string;
  status: 'active' | 'probation' | 'graduated';
  createdAt?: unknown;
}

export interface FacultyRecord {
  id: string;
  uid?: string;
  employeeId: string;
  name: string;
  departmentId: string;
  designation: string;
  specialization?: string;
  officeHours: string;
  officeRoom?: string;
  avatarUrl?: string;
  createdAt?: unknown;
}

export type DayOfWeek = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';

export interface TimetableSlot {
  id: string;
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  departmentId: string;
  semester: number;
  room: string;
  facultyName: string;
}

export interface AttendanceRecord {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle?: string;
  studentId: string;
  studentUid: string;
  studentName: string;
  date: string;
  status: 'present' | 'absent' | 'late';
  method: 'manual' | 'qr';
  qrSessionId?: string;
  markedByUid?: string;
  createdAt?: unknown;
}

export interface QrSession {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  token: string;
  date: string;
  facultyUid: string;
  facultyName?: string;
  active: boolean;
  expiresAt: string;
  createdAt?: unknown;
}

export interface Assignment {
  id: string;
  courseId: string;
  courseCode: string;
  title: string;
  description: string;
  dueDate: string;
  maxMarks: number;
  facultyUid: string;
  facultyName?: string;
  published: boolean;
  createdAt?: unknown;
}

export interface Submission {
  id: string;
  assignmentId: string;
  courseId: string;
  studentId: string;
  studentUid: string;
  studentName: string;
  content: string;
  attachmentLabel?: string;
  status: 'submitted' | 'graded';
  marksAwarded?: number;
  feedback?: string;
  plagiarismScore?: number;
  plagiarismVerdict?: string;
  submittedAt?: unknown;
  updatedAt?: unknown;
}

export interface StudyMaterial {
  id: string;
  courseId: string;
  courseCode: string;
  title: string;
  category: 'Lecture Notes' | 'Lab Manual' | 'Reference' | 'Question Bank';
  summary: string;
  resourceUrl?: string;
  uploadedByUid: string;
  uploadedByName: string;
  createdAt?: unknown;
}

export interface ExamMark {
  id: string;
  studentId: string;
  studentUid: string;
  studentName: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  semester: number;
  internalMarks: number;
  externalMarks: number;
  totalMarks: number;
  grade: string;
  updatedByUid?: string;
  updatedAt?: unknown;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  category: 'Academic' | 'Examination' | 'Events' | 'Placement' | 'General';
  audience: 'All' | 'Students' | 'Faculty';
  priority: 'Normal' | 'Important' | 'Urgent';
  pinned: boolean;
  authorUid: string;
  authorName: string;
  createdAt?: unknown;
}

export interface FacultyMessage {
  id: string;
  threadKey: string;
  senderUid: string;
  senderName: string;
  senderRole: UserRole;
  receiverUid: string;
  receiverName: string;
  subject?: string;
  body: string;
  createdAt?: unknown;
}

export interface LeaveApplication {
  id: string;
  applicantUid: string;
  applicantName: string;
  applicantRole: 'student' | 'faculty';
  leaveType: 'Medical' | 'Academic' | 'Personal' | 'Duty';
  startDate: string;
  endDate: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewerRemarks?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CampusEvent {
  id: string;
  title: string;
  category: 'Symposium' | 'Workshop' | 'Cultural' | 'Sports' | 'Career';
  date: string;
  time: string;
  venue: string;
  organizer: string;
  description: string;
  capacity: number;
  imageUrl?: string;
  createdByUid: string;
  createdAt?: unknown;
}

export interface EventRegistration {
  id: string;
  eventId: string;
  eventTitle: string;
  userUid: string;
  userName: string;
  registeredAt?: unknown;
}

export interface PlacementDrive {
  id: string;
  company: string;
  roleTitle: string;
  packageLpa: string;
  location: string;
  minCgpa: number;
  deadline: string;
  description: string;
  status: 'Open' | 'Closed';
  createdByUid: string;
  createdAt?: unknown;
}

export interface PlacementApplication {
  id: string;
  driveId: string;
  company: string;
  roleTitle: string;
  studentUid: string;
  studentName: string;
  cgpa: number;
  status: 'Applied' | 'Shortlisted' | 'Selected' | 'Rejected';
  appliedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  broadcast: boolean;
  title: string;
  message: string;
  category: 'Attendance' | 'Assignment' | 'Exam' | 'Notice' | 'Leave' | 'Placement' | 'Event';
  read: boolean;
  createdAt?: unknown;
}

export type PortalSection =
  | 'dashboard'
  | 'profile'
  | 'attendance'
  | 'timetable'
  | 'assignments'
  | 'materials'
  | 'results'
  | 'notices'
  | 'faculty-connect'
  | 'ai-assistant'
  | 'analytics'
  | 'leaves'
  | 'events'
  | 'placements'
  | 'students'
  | 'faculty'
  | 'departments'
  | 'courses'
  | 'reports';
