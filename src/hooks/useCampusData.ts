import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { BOOTSTRAP_ADMIN_EMAIL, seedCampusDatabase, STUDENT_AVATAR } from '../services/seedService';
import type {
  Assignment,
  AttendanceRecord,
  CampusEvent,
  Course,
  Department,
  EventRegistration,
  ExamMark,
  FacultyMessage,
  FacultyRecord,
  LeaveApplication,
  Notice,
  NotificationItem,
  PlacementApplication,
  PlacementDrive,
  QrSession,
  StudentRecord,
  StudyMaterial,
  Submission,
  TimetableSlot,
  UserAccount,
} from '../types';

export interface CampusState {
  account: UserAccount | null;
  departments: Department[];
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
  leaves: LeaveApplication[];
  events: CampusEvent[];
  eventRegistrations: EventRegistration[];
  placements: PlacementDrive[];
  placementApplications: PlacementApplication[];
  notifications: NotificationItem[];
  loading: boolean;
  error: string | null;
}

export function useCampusData(user: User | null, authReady: boolean): CampusState {
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [faculty, setFaculty] = useState<FacultyRecord[]>([]);
  const [timetable, setTimetable] = useState<TimetableSlot[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [qrSessions, setQrSessions] = useState<QrSession[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [marks, setMarks] = useState<ExamMark[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [messages, setMessages] = useState<FacultyMessage[]>([]);
  const [leaves, setLeaves] = useState<LeaveApplication[]>([]);
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [eventRegistrations, setEventRegistrations] = useState<EventRegistration[]>([]);
  const [placements, setPlacements] = useState<PlacementDrive[]>([]);
  const [placementApplications, setPlacementApplications] = useState<PlacementApplication[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setAccount(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let unsubscribers: Array<() => void> = [];

    async function bootstrapAndSubscribe(currentUser: User) {
      setLoading(true);
      setError(null);
      try {
        const userRef = doc(db, 'users', currentUser.uid);
        const snap = await getDoc(userRef);
        const isBootstrap = currentUser.email === BOOTSTRAP_ADMIN_EMAIL && currentUser.emailVerified;

        let resolvedAccount: UserAccount;
        if (!snap.exists()) {
          const newAccount: UserAccount = {
            uid: currentUser.uid,
            email: currentUser.email ?? 'member@campusconnect.edu',
            displayName: (currentUser.displayName ?? (isBootstrap ? 'Campus Administrator' : 'Campus Student')).slice(0, 120),
            role: isBootstrap ? 'admin' : 'student',
            departmentId: 'dept_cse',
            rollOrEmployeeId: isBootstrap ? 'ADM-001' : `STU-${currentUser.uid.slice(0, 6).toUpperCase()}`,
            semester: 5,
            section: 'A',
            phone: '+91 98450 11220',
            bio: isBootstrap
              ? 'Institution Administrator overseeing academic operations, departments, and student services.'
              : 'Undergraduate Computer Science student.',
            avatarUrl: (currentUser.photoURL || STUDENT_AVATAR).slice(0, 900),
          };
          await setDoc(userRef, {
            ...newAccount,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          resolvedAccount = newAccount;
        } else {
          resolvedAccount = snap.data() as UserAccount;
        }

        if (isBootstrap) {
          const adminRef = doc(db, 'admins', currentUser.uid);
          const adminSnap = await getDoc(adminRef);
          if (!adminSnap.exists()) {
            await setDoc(adminRef, {
              uid: currentUser.uid,
              email: currentUser.email ?? BOOTSTRAP_ADMIN_EMAIL,
              grantedAt: serverTimestamp(),
            });
          }
          await seedCampusDatabase(currentUser.uid);
        }

        if (cancelled) return;
        setAccount(resolvedAccount);

        const isPrivileged = resolvedAccount.role === 'admin' || resolvedAccount.role === 'faculty' || isBootstrap;

        const subscribe = <T,>(
          qRef: ReturnType<typeof query> | ReturnType<typeof collection>,
          path: string,
          setter: (items: T[]) => void
        ) => {
          const unsub = onSnapshot(
            qRef,
            (snapshot) => {
              const items = snapshot.docs.map((d) => ({ ...(d.data() as T), id: d.id }));
              setter(items);
            },
            (err) => {
              try {
                handleFirestoreError(err, OperationType.LIST, path);
              } catch (wrapped) {
                setError(wrapped instanceof Error ? wrapped.message : String(wrapped));
              }
            }
          );
          unsubscribers.push(unsub);
        };

        // Account live listener
        unsubscribers.push(
          onSnapshot(
            userRef,
            (docSnap) => {
              if (docSnap.exists()) {
                setAccount(docSnap.data() as UserAccount);
              }
            },
            (err) => {
              try {
                handleFirestoreError(err, OperationType.GET, `users/${currentUser.uid}`);
              } catch (wrapped) {
                setError(wrapped instanceof Error ? wrapped.message : String(wrapped));
              }
            }
          )
        );

        // Public-to-campus institutional collections
        subscribe<Department>(collection(db, 'departments'), 'departments', setDepartments);
        subscribe<Course>(collection(db, 'courses'), 'courses', setCourses);
        subscribe<FacultyRecord>(collection(db, 'facultyDirectory'), 'facultyDirectory', setFaculty);
        subscribe<TimetableSlot>(collection(db, 'timetable'), 'timetable', setTimetable);
        subscribe<StudyMaterial>(
          query(collection(db, 'studyMaterials'), orderBy('createdAt', 'desc')),
          'studyMaterials',
          setMaterials
        );
        subscribe<Notice>(query(collection(db, 'notices'), orderBy('createdAt', 'desc')), 'notices', setNotices);
        subscribe<CampusEvent>(query(collection(db, 'events'), orderBy('date', 'asc')), 'events', setEvents);
        subscribe<PlacementDrive>(collection(db, 'placements'), 'placements', setPlacements);

        // Conditional RBAC-scoped queries
        subscribe<StudentRecord>(
          isPrivileged
            ? collection(db, 'studentDirectory')
            : query(collection(db, 'studentDirectory'), where('uid', '==', currentUser.uid)),
          'studentDirectory',
          setStudents
        );

        subscribe<QrSession>(
          isPrivileged
            ? collection(db, 'qrSessions')
            : query(collection(db, 'qrSessions'), where('active', '==', true)),
          'qrSessions',
          setQrSessions
        );

        subscribe<Assignment>(
          isPrivileged
            ? collection(db, 'assignments')
            : query(collection(db, 'assignments'), where('published', '==', true)),
          'assignments',
          setAssignments
        );

        subscribe<AttendanceRecord>(
          isPrivileged
            ? collection(db, 'attendance')
            : query(collection(db, 'attendance'), where('studentUid', '==', currentUser.uid)),
          'attendance',
          setAttendance
        );

        subscribe<Submission>(
          isPrivileged
            ? collection(db, 'submissions')
            : query(collection(db, 'submissions'), where('studentUid', '==', currentUser.uid)),
          'submissions',
          setSubmissions
        );

        subscribe<ExamMark>(
          isPrivileged
            ? collection(db, 'marks')
            : query(collection(db, 'marks'), where('studentUid', '==', currentUser.uid)),
          'marks',
          setMarks
        );

        subscribe<LeaveApplication>(
          isPrivileged
            ? collection(db, 'leaves')
            : query(collection(db, 'leaves'), where('applicantUid', '==', currentUser.uid)),
          'leaves',
          setLeaves
        );

        subscribe<EventRegistration>(
          isPrivileged
            ? collection(db, 'eventRegistrations')
            : query(collection(db, 'eventRegistrations'), where('userUid', '==', currentUser.uid)),
          'eventRegistrations',
          setEventRegistrations
        );

        subscribe<PlacementApplication>(
          resolvedAccount.role === 'admin' || isBootstrap
            ? collection(db, 'placementApplications')
            : query(collection(db, 'placementApplications'), where('studentUid', '==', currentUser.uid)),
          'placementApplications',
          setPlacementApplications
        );

        subscribe<FacultyMessage>(
          isBootstrap || resolvedAccount.role === 'admin'
            ? collection(db, 'messages')
            : query(collection(db, 'messages'), where('senderUid', '==', currentUser.uid)),
          'messages',
          (sent) => {
            if (isBootstrap || resolvedAccount.role === 'admin') {
              setMessages(sent);
            } else {
              setMessages((prev) => {
                const map = new Map<string, FacultyMessage>();
                for (const m of prev) map.set(m.id, m);
                for (const m of sent) map.set(m.id, m);
                return Array.from(map.values());
              });
            }
          }
        );

        if (!isBootstrap && resolvedAccount.role !== 'admin') {
          subscribe<FacultyMessage>(
            query(collection(db, 'messages'), where('receiverUid', '==', currentUser.uid)),
            'messages',
            (received) => {
              setMessages((prev) => {
                const map = new Map<string, FacultyMessage>();
                for (const m of prev) map.set(m.id, m);
                for (const m of received) map.set(m.id, m);
                return Array.from(map.values());
              });
            }
          );
        }

        subscribe<NotificationItem>(
          isBootstrap || resolvedAccount.role === 'admin'
            ? collection(db, 'notifications')
            : query(collection(db, 'notifications'), where('broadcast', '==', true)),
          'notifications',
          setNotifications
        );

        setLoading(false);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setLoading(false);
        }
      }
    }

    bootstrapAndSubscribe(user);

    return () => {
      cancelled = true;
      for (const unsub of unsubscribers) {
        unsub();
      }
      unsubscribers = [];
    };
  }, [user, authReady]);

  return {
    account,
    departments,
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
    leaves,
    events,
    eventRegistrations,
    placements,
    placementApplications,
    notifications,
    loading,
    error,
  };
}
