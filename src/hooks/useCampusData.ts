import { useEffect, useState } from 'react';
import { type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Query,
  type DocumentData,
} from 'firebase/firestore';
import { db } from '../firebase';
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
  UserRole,
} from '../types';

export interface CampusDataState {
  account: UserAccount | null;
  accountLoading: boolean;
  dataLoading: boolean;
  dataError: string | null;
  isBootstrapAdmin: boolean;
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
}

const EMPTY_STATE: Omit<CampusDataState, 'account' | 'accountLoading' | 'dataLoading' | 'dataError' | 'isBootstrapAdmin'> = {
  departments: [],
  courses: [],
  students: [],
  faculty: [],
  timetable: [],
  attendance: [],
  qrSessions: [],
  assignments: [],
  submissions: [],
  materials: [],
  marks: [],
  notices: [],
  messages: [],
  leaves: [],
  events: [],
  eventRegistrations: [],
  placements: [],
  placementApplications: [],
  notifications: [],
};

export function useCampusData(authUser: User | null): CampusDataState {
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [accountLoading, setAccountLoading] = useState<boolean>(false);
  const [dataLoading, setDataLoading] = useState<boolean>(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [collections, setCollections] = useState(EMPTY_STATE);

  const isBootstrapAdmin = Boolean(
    authUser?.emailVerified && authUser.email === BOOTSTRAP_ADMIN_EMAIL
  );

  // 1. Provision / sync user account + admin marker + seed campus dataset
  useEffect(() => {
    if (!authUser) {
      setAccount(null);
      setAccountLoading(false);
      setCollections(EMPTY_STATE);
      return;
    }

    let cancelled = false;
    setAccountLoading(true);
    setDataError(null);

    const userRef = doc(db, 'users', authUser.uid);

    async function ensureUserAndSeed() {
      try {
        if (isBootstrapAdmin) {
          const adminRef = doc(db, 'admins', authUser!.uid);
          const adminSnap = await getDoc(adminRef);
          if (!adminSnap.exists()) {
            await setDoc(adminRef, {
              uid: authUser!.uid,
              email: authUser!.email || BOOTSTRAP_ADMIN_EMAIL,
              grantedAt: serverTimestamp(),
            });
          }
          await seedCampusDatabase(authUser!.uid);
        }

        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          const defaultRole: UserRole = isBootstrapAdmin ? 'admin' : 'student';
          const safeName = (authUser!.displayName || authUser!.email?.split('@')[0] || 'Campus Member').slice(0, 120);
          const safeAvatar = (authUser!.photoURL || STUDENT_AVATAR).slice(0, 900);

          const newAccount: UserAccount = {
            uid: authUser!.uid,
            email: (authUser!.email || 'member@campusconnect.edu').slice(0, 200),
            displayName: safeName,
            role: defaultRole,
            departmentId: 'dept_cse',
            rollOrEmployeeId: isBootstrapAdmin ? 'ADM-001' : `CC-${authUser!.uid.slice(0, 6).toUpperCase()}`,
            semester: 5,
            section: 'A',
            phone: '+91 98450 22190',
            bio: isBootstrapAdmin
              ? 'CampusConnect Academic Coordinator & Portal Administrator.'
              : 'Undergraduate student in Computer Science & Engineering.',
            avatarUrl: safeAvatar,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newAccount);
        }
      } catch (err) {
        if (!cancelled) {
          setDataError(err instanceof Error ? err.message : 'Unable to initialize campus account.');
          setAccountLoading(false);
        }
      }
    }

    ensureUserAndSeed();

    const unsubUser = onSnapshot(
      userRef,
      (snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          setAccount(snap.data() as UserAccount);
          setAccountLoading(false);
        }
      },
      (err) => {
        if (!cancelled) {
          setDataError(err.message);
          setAccountLoading(false);
        }
      }
    );

    return () => {
      cancelled = true;
      unsubUser();
    };
  }, [authUser, isBootstrapAdmin]);

  // 2. Subscribe to CampusConnect Firestore collections with role-aware queries
  useEffect(() => {
    if (!authUser || !account) return;

    setDataLoading(true);
    const uid = authUser.uid;
    const isPrivileged = isBootstrapAdmin || account.role === 'admin' || account.role === 'faculty';
    const isAdminOnly = isBootstrapAdmin || account.role === 'admin';

    const unsubs: Array<() => void> = [];

    const subscribe = <T extends { id: string }>(
      key: keyof typeof EMPTY_STATE,
      q: Query<DocumentData>
    ) => {
      const unsub = onSnapshot(
        q,
        (snap) => {
          const items = snap.docs.map((d) => ({ ...(d.data() as T), id: d.id }));
          setCollections((prev) => ({ ...prev, [key]: items }));
          setDataLoading(false);
        },
        (err) => {
          console.error(`Firestore subscription error on ${key}:`, err);
          setDataLoading(false);
        }
      );
      unsubs.push(unsub);
    };

    // Institutional catalogs (readable by all verified campus accounts)
    subscribe<Department>('departments', query(collection(db, 'departments')));
    subscribe<Course>('courses', query(collection(db, 'courses')));
    subscribe<FacultyRecord>('faculty', query(collection(db, 'facultyDirectory')));
    subscribe<TimetableSlot>('timetable', query(collection(db, 'timetable')));
    subscribe<StudyMaterial>('materials', query(collection(db, 'studyMaterials')));
    subscribe<Notice>('notices', query(collection(db, 'notices')));
    subscribe<CampusEvent>('events', query(collection(db, 'events')));
    subscribe<PlacementDrive>('placements', query(collection(db, 'placements')));

    // Role-scoped queries
    subscribe<QrSession>(
      'qrSessions',
      isPrivileged
        ? query(collection(db, 'qrSessions'))
        : query(collection(db, 'qrSessions'), where('active', '==', true))
    );

    subscribe<Assignment>(
      'assignments',
      isPrivileged
        ? query(collection(db, 'assignments'))
        : query(collection(db, 'assignments'), where('published', '==', true))
    );

    subscribe<StudentRecord>(
      'students',
      isPrivileged
        ? query(collection(db, 'studentDirectory'))
        : query(collection(db, 'studentDirectory'), where('uid', '==', uid))
    );

    subscribe<AttendanceRecord>(
      'attendance',
      isPrivileged
        ? query(collection(db, 'attendance'))
        : query(collection(db, 'attendance'), where('studentUid', '==', uid))
    );

    subscribe<Submission>(
      'submissions',
      isPrivileged
        ? query(collection(db, 'submissions'))
        : query(collection(db, 'submissions'), where('studentUid', '==', uid))
    );

    subscribe<ExamMark>(
      'marks',
      isPrivileged
        ? query(collection(db, 'marks'))
        : query(collection(db, 'marks'), where('studentUid', '==', uid))
    );

    subscribe<LeaveApplication>(
      'leaves',
      isPrivileged
        ? query(collection(db, 'leaves'))
        : query(collection(db, 'leaves'), where('applicantUid', '==', uid))
    );

    subscribe<EventRegistration>(
      'eventRegistrations',
      isPrivileged
        ? query(collection(db, 'eventRegistrations'))
        : query(collection(db, 'eventRegistrations'), where('userUid', '==', uid))
    );

    subscribe<PlacementApplication>(
      'placementApplications',
      isAdminOnly
        ? query(collection(db, 'placementApplications'))
        : query(collection(db, 'placementApplications'), where('studentUid', '==', uid))
    );

    // Messages: privileged admins read all; others merge sent + received
    if (isAdminOnly) {
      subscribe<FacultyMessage>('messages', query(collection(db, 'messages')));
    } else {
      let sentDocs: FacultyMessage[] = [];
      let recvDocs: FacultyMessage[] = [];
      const mergeMessages = () => {
        const map = new Map<string, FacultyMessage>();
        [...sentDocs, ...recvDocs].forEach((m) => map.set(m.id, m));
        setCollections((prev) => ({ ...prev, messages: Array.from(map.values()) }));
      };
      unsubs.push(
        onSnapshot(
          query(collection(db, 'messages'), where('senderUid', '==', uid)),
          (snap) => {
            sentDocs = snap.docs.map((d) => ({ ...(d.data() as FacultyMessage), id: d.id }));
            mergeMessages();
          },
          (err) => console.error('Messages sent subscription error:', err)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'messages'), where('receiverUid', '==', uid)),
          (snap) => {
            recvDocs = snap.docs.map((d) => ({ ...(d.data() as FacultyMessage), id: d.id }));
            mergeMessages();
          },
          (err) => console.error('Messages recv subscription error:', err)
        )
      );
    }

    // Notifications: privileged read all; others merge personal + broadcast
    if (isAdminOnly) {
      subscribe<NotificationItem>('notifications', query(collection(db, 'notifications')));
    } else {
      let personalNotifs: NotificationItem[] = [];
      let broadcastNotifs: NotificationItem[] = [];
      const mergeNotifs = () => {
        const map = new Map<string, NotificationItem>();
        [...personalNotifs, ...broadcastNotifs].forEach((n) => map.set(n.id, n));
        setCollections((prev) => ({ ...prev, notifications: Array.from(map.values()) }));
      };
      unsubs.push(
        onSnapshot(
          query(collection(db, 'notifications'), where('recipientUid', '==', uid)),
          (snap) => {
            personalNotifs = snap.docs.map((d) => ({ ...(d.data() as NotificationItem), id: d.id }));
            mergeNotifs();
          },
          (err) => console.error('Notifications personal subscription error:', err)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'notifications'), where('broadcast', '==', true)),
          (snap) => {
            broadcastNotifs = snap.docs.map((d) => ({ ...(d.data() as NotificationItem), id: d.id }));
            mergeNotifs();
          },
          (err) => console.error('Notifications broadcast subscription error:', err)
        )
      );
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authUser, account, isBootstrapAdmin]);

  return {
    account,
    accountLoading,
    dataLoading,
    dataError,
    isBootstrapAdmin,
    ...collections,
  };
}
