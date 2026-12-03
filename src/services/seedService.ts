import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export const BOOTSTRAP_ADMIN_EMAIL = 'rsairohit2026@gmail.com';

export const STUDENT_AVATAR = '/src/assets/images/avatar_student_default_1796297781154.jpg';
export const FACULTY_AVATAR = '/src/assets/images/avatar_faculty_default_1796297782345.jpg';
export const SYMPOSIUM_IMAGE = '/src/assets/images/event_tech_symposium_1796297780857.jpg';
export const CAMPUS_BANNER = '/src/assets/images/campus_hero_banner_1796297780750.jpg';

export async function seedCampusDatabase(adminUid: string): Promise<boolean> {
  try {
    const existingDepts = await getDocs(query(collection(db, 'departments'), limit(1)));
    if (!existingDepts.empty) {
      return false;
    }

    const batch = writeBatch(db);
    const now = serverTimestamp();

    // 1. Departments
    const departments = [
      {
        id: 'dept_cse',
        code: 'CSE',
        name: 'Computer Science & Engineering',
        hodName: 'Dr. Elena Vance',
        building: 'Turing Academic Block',
        intake: 180,
      },
      {
        id: 'dept_ece',
        code: 'ECE',
        name: 'Electronics & Communication Engineering',
        hodName: 'Prof. Marcus Chen',
        building: 'Maxwell Innovation Wing',
        intake: 120,
      },
      {
        id: 'dept_mech',
        code: 'MECH',
        name: 'Mechanical & Robotics Engineering',
        hodName: 'Dr. Priya Nair',
        building: 'Newton Design Center',
        intake: 90,
      },
    ];
    for (const dept of departments) {
      batch.set(doc(db, 'departments', dept.id), { ...dept, createdAt: now });
    }

    // 2. Faculty Directory
    const facultyList = [
      {
        id: 'fac_elena',
        uid: adminUid,
        employeeId: 'FAC-101',
        name: 'Dr. Elena Vance',
        departmentId: 'dept_cse',
        designation: 'Professor & HOD',
        specialization: 'Distributed Systems & Cloud Architecture',
        officeHours: 'Mon & Wed · 14:00 - 16:00',
        officeRoom: 'Turing 304',
        avatarUrl: FACULTY_AVATAR,
      },
      {
        id: 'fac_marcus',
        uid: 'fac_marcus_uid',
        employeeId: 'FAC-108',
        name: 'Prof. Marcus Chen',
        departmentId: 'dept_ece',
        designation: 'Associate Professor',
        specialization: 'VLSI Design & Embedded Signal Processing',
        officeHours: 'Tue & Thu · 11:00 - 13:00',
        officeRoom: 'Maxwell 210',
        avatarUrl: FACULTY_AVATAR,
      },
      {
        id: 'fac_priya',
        uid: 'fac_priya_uid',
        employeeId: 'FAC-115',
        name: 'Dr. Priya Nair',
        departmentId: 'dept_cse',
        designation: 'Assistant Professor',
        specialization: 'Applied Machine Learning & NLP',
        officeHours: 'Fri · 10:00 - 13:00',
        officeRoom: 'Turing 218',
        avatarUrl: FACULTY_AVATAR,
      },
    ];
    for (const fac of facultyList) {
      batch.set(doc(db, 'facultyDirectory', fac.id), { ...fac, createdAt: now });
    }

    // 3. Courses
    const courses = [
      {
        id: 'course_cs501',
        code: 'CS501',
        title: 'Distributed Systems & Cloud Computing',
        departmentId: 'dept_cse',
        semester: 5,
        credits: 4,
        facultyUid: adminUid,
        facultyName: 'Dr. Elena Vance',
      },
      {
        id: 'course_cs502',
        code: 'CS502',
        title: 'Machine Learning & Neural Networks',
        departmentId: 'dept_cse',
        semester: 5,
        credits: 4,
        facultyUid: 'fac_priya_uid',
        facultyName: 'Dr. Priya Nair',
      },
      {
        id: 'course_cs503',
        code: 'CS503',
        title: 'Database Internals & Query Optimization',
        departmentId: 'dept_cse',
        semester: 5,
        credits: 3,
        facultyUid: adminUid,
        facultyName: 'Dr. Elena Vance',
      },
      {
        id: 'course_ec504',
        code: 'EC504',
        title: 'Embedded IoT & Real-Time Systems',
        departmentId: 'dept_ece',
        semester: 5,
        credits: 3,
        facultyUid: 'fac_marcus_uid',
        facultyName: 'Prof. Marcus Chen',
      },
    ];
    for (const course of courses) {
      batch.set(doc(db, 'courses', course.id), { ...course, createdAt: now });
    }

    // 4. Student Directory
    const students = [
      {
        id: 'stu_01',
        uid: adminUid,
        rollNumber: 'CS24-014',
        name: 'Aarav Mehta',
        email: 'aarav.mehta@campusconnect.edu',
        departmentId: 'dept_cse',
        semester: 5,
        section: 'A',
        cgpa: 8.92,
        mentorNotes: 'Consistent lab performance; shortlisted for honors distributed systems track.',
        status: 'active',
      },
      {
        id: 'stu_02',
        uid: 'stu_02_uid',
        rollNumber: 'CS24-022',
        name: 'Maya Lin',
        email: 'maya.lin@campusconnect.edu',
        departmentId: 'dept_cse',
        semester: 5,
        section: 'A',
        cgpa: 9.28,
        mentorNotes: 'Lead student organizer for Annual Tech Symposium.',
        status: 'active',
      },
      {
        id: 'stu_03',
        uid: 'stu_03_uid',
        rollNumber: 'CS24-039',
        name: 'Rohan Kulkarni',
        email: 'rohan.kulkarni@campusconnect.edu',
        departmentId: 'dept_cse',
        semester: 5,
        section: 'B',
        cgpa: 7.45,
        mentorNotes: 'Needs attendance check-in for morning ML lab.',
        status: 'active',
      },
      {
        id: 'stu_04',
        uid: 'stu_04_uid',
        rollNumber: 'EC24-011',
        name: 'Sophia Alvarez',
        email: 'sophia.alvarez@campusconnect.edu',
        departmentId: 'dept_ece',
        semester: 5,
        section: 'A',
        cgpa: 8.64,
        mentorNotes: 'Strong embedded firmware project prototype.',
        status: 'active',
      },
    ];
    for (const stu of students) {
      batch.set(doc(db, 'studentDirectory', stu.id), { ...stu, createdAt: now });
    }

    // 5. Timetable Slots
    const slots = [
      {
        id: 'tt_mon_1',
        day: 'Monday',
        startTime: '09:00',
        endTime: '10:00',
        courseId: 'course_cs501',
        courseCode: 'CS501',
        courseTitle: 'Distributed Systems & Cloud Computing',
        departmentId: 'dept_cse',
        semester: 5,
        room: 'LH-201',
        facultyName: 'Dr. Elena Vance',
      },
      {
        id: 'tt_mon_2',
        day: 'Monday',
        startTime: '10:15',
        endTime: '11:15',
        courseId: 'course_cs502',
        courseCode: 'CS502',
        courseTitle: 'Machine Learning & Neural Networks',
        departmentId: 'dept_cse',
        semester: 5,
        room: 'LH-204',
        facultyName: 'Dr. Priya Nair',
      },
      {
        id: 'tt_tue_1',
        day: 'Tuesday',
        startTime: '09:00',
        endTime: '10:00',
        courseId: 'course_cs503',
        courseCode: 'CS503',
        courseTitle: 'Database Internals & Query Optimization',
        departmentId: 'dept_cse',
        semester: 5,
        room: 'Lab-02',
        facultyName: 'Dr. Elena Vance',
      },
      {
        id: 'tt_wed_1',
        day: 'Wednesday',
        startTime: '11:30',
        endTime: '12:30',
        courseId: 'course_ec504',
        courseCode: 'EC504',
        courseTitle: 'Embedded IoT & Real-Time Systems',
        departmentId: 'dept_cse',
        semester: 5,
        room: 'Maxwell-105',
        facultyName: 'Prof. Marcus Chen',
      },
      {
        id: 'tt_thu_1',
        day: 'Thursday',
        startTime: '14:00',
        endTime: '15:30',
        courseId: 'course_cs501',
        courseCode: 'CS501',
        courseTitle: 'Distributed Systems & Cloud Computing',
        departmentId: 'dept_cse',
        semester: 5,
        room: 'Cloud Lab 1',
        facultyName: 'Dr. Elena Vance',
      },
      {
        id: 'tt_fri_1',
        day: 'Friday',
        startTime: '10:15',
        endTime: '11:15',
        courseId: 'course_cs502',
        courseCode: 'CS502',
        courseTitle: 'Machine Learning & Neural Networks',
        departmentId: 'dept_cse',
        semester: 5,
        room: 'AI Studio Lab',
        facultyName: 'Dr. Priya Nair',
      },
    ];
    for (const slot of slots) {
      batch.set(doc(db, 'timetable', slot.id), slot);
    }

    // 6. Active QR Session
    const todayIso = new Date().toISOString().slice(0, 10);
    const qrExpires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    batch.set(doc(db, 'qrSessions', 'qr_cs501_live'), {
      id: 'qr_cs501_live',
      courseId: 'course_cs501',
      courseCode: 'CS501',
      courseTitle: 'Distributed Systems & Cloud Computing',
      token: 'CC501A',
      date: todayIso,
      facultyUid: adminUid,
      facultyName: 'Dr. Elena Vance',
      active: true,
      expiresAt: qrExpires,
      createdAt: now,
    });

    // 7. Attendance Logs
    const attendanceSeeds = [
      { id: 'att_01', courseId: 'course_cs501', courseCode: 'CS501', courseTitle: 'Distributed Systems & Cloud Computing', studentId: 'stu_01', studentUid: adminUid, studentName: 'Aarav Mehta', date: '2026-11-24', status: 'present', method: 'qr' },
      { id: 'att_02', courseId: 'course_cs501', courseCode: 'CS501', courseTitle: 'Distributed Systems & Cloud Computing', studentId: 'stu_01', studentUid: adminUid, studentName: 'Aarav Mehta', date: '2026-11-26', status: 'present', method: 'manual' },
      { id: 'att_03', courseId: 'course_cs501', courseCode: 'CS501', courseTitle: 'Distributed Systems & Cloud Computing', studentId: 'stu_01', studentUid: adminUid, studentName: 'Aarav Mehta', date: '2026-11-28', status: 'present', method: 'qr' },
      { id: 'att_04', courseId: 'course_cs502', courseCode: 'CS502', courseTitle: 'Machine Learning & Neural Networks', studentId: 'stu_01', studentUid: adminUid, studentName: 'Aarav Mehta', date: '2026-11-25', status: 'present', method: 'manual' },
      { id: 'att_05', courseId: 'course_cs502', courseCode: 'CS502', courseTitle: 'Machine Learning & Neural Networks', studentId: 'stu_01', studentUid: adminUid, studentName: 'Aarav Mehta', date: '2026-11-27', status: 'absent', method: 'manual' },
      { id: 'att_06', courseId: 'course_cs503', courseCode: 'CS503', courseTitle: 'Database Internals & Query Optimization', studentId: 'stu_01', studentUid: adminUid, studentName: 'Aarav Mehta', date: '2026-11-25', status: 'present', method: 'qr' },
      { id: 'att_07', courseId: 'course_ec504', courseCode: 'EC504', courseTitle: 'Embedded IoT & Real-Time Systems', studentId: 'stu_01', studentUid: adminUid, studentName: 'Aarav Mehta', date: '2026-11-26', status: 'late', method: 'manual' },
      { id: 'att_08', courseId: 'course_cs501', courseCode: 'CS501', courseTitle: 'Distributed Systems & Cloud Computing', studentId: 'stu_02', studentUid: 'stu_02_uid', studentName: 'Maya Lin', date: '2026-11-28', status: 'present', method: 'qr' },
      { id: 'att_09', courseId: 'course_cs501', courseCode: 'CS501', courseTitle: 'Distributed Systems & Cloud Computing', studentId: 'stu_03', studentUid: 'stu_03_uid', studentName: 'Rohan Kulkarni', date: '2026-11-28', status: 'absent', method: 'manual' },
    ];
    for (const att of attendanceSeeds) {
      batch.set(doc(db, 'attendance', att.id), { ...att, markedByUid: adminUid, createdAt: now });
    }

    // 8. Assignments & Submissions
    const assignments = [
      {
        id: 'asgn_raft',
        courseId: 'course_cs501',
        courseCode: 'CS501',
        title: 'Raft Consensus Leader Election Analysis',
        description: 'Design and explain how split-vote scenarios are mitigated using randomized election timeouts in Raft. Include term transition edge cases.',
        dueDate: '2026-12-12',
        maxMarks: 100,
        facultyUid: adminUid,
        facultyName: 'Dr. Elena Vance',
        published: true,
      },
      {
        id: 'asgn_backprop',
        courseId: 'course_cs502',
        courseCode: 'CS502',
        title: 'Gradient Vanishing & Residual Connections Report',
        description: 'Compare standard deep MLPs against ResNet skip-connection architectures on gradient norm stability during backpropagation.',
        dueDate: '2026-12-15',
        maxMarks: 100,
        facultyUid: 'fac_priya_uid',
        facultyName: 'Dr. Priya Nair',
        published: true,
      },
      {
        id: 'asgn_btree',
        courseId: 'course_cs503',
        courseCode: 'CS503',
        title: 'B+ Tree vs LSM-Tree Write Amplification Benchmark',
        description: 'Evaluate sequential vs random write workloads across B+ Tree page splits and LSM-Tree SSTable compaction.',
        dueDate: '2026-12-18',
        maxMarks: 50,
        facultyUid: adminUid,
        facultyName: 'Dr. Elena Vance',
        published: true,
      },
    ];
    for (const asgn of assignments) {
      batch.set(doc(db, 'assignments', asgn.id), { ...asgn, createdAt: now });
    }

    batch.set(doc(db, 'submissions', 'sub_01'), {
      id: 'sub_01',
      assignmentId: 'asgn_raft',
      courseId: 'course_cs501',
      studentId: 'stu_01',
      studentUid: adminUid,
      studentName: 'Aarav Mehta',
      content:
        'In the Raft consensus protocol, randomized election timeouts between 150ms and 300ms break symmetry when followers transition to candidates simultaneously. Each server increments its currentTerm, votes for itself, and broadcasts RequestVote RPCs. Because timers diverge, one node typically reaches majority quorum before peers restart their elections.',
      attachmentLabel: 'raft_leader_election_notes.pdf',
      status: 'submitted',
      submittedAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'submissions', 'sub_02'), {
      id: 'sub_02',
      assignmentId: 'asgn_raft',
      courseId: 'course_cs501',
      studentId: 'stu_02',
      studentUid: 'stu_02_uid',
      studentName: 'Maya Lin',
      content:
        'Raft separates leader election from log replication to simplify safety proofs. When two candidates split the cluster vote equally, neither collects a majority in that term. Their randomized election timers expire independently, allowing a subsequent term to elect a single stable leader without external coordination.',
      attachmentLabel: 'maya_raft_writeup.pdf',
      status: 'graded',
      marksAwarded: 94,
      feedback: 'Clear explanation of term monotonicity and RequestVote quorum guarantees.',
      plagiarismScore: 6,
      plagiarismVerdict: 'Original work with standard protocol terminology.',
      submittedAt: now,
      updatedAt: now,
    });

    // 9. Study Materials
    const materials = [
      {
        id: 'mat_01',
        courseId: 'course_cs501',
        courseCode: 'CS501',
        title: 'Module 04: Consensus Algorithms — Paxos & Raft',
        category: 'Lecture Notes',
        summary: 'Complete slide deck covering state machine replication, quorum intersection, Raft safety invariants, and log compaction snapshots.',
        resourceUrl: 'https://campusconnect.edu/resources/cs501-consensus-notes',
        uploadedByUid: adminUid,
        uploadedByName: 'Dr. Elena Vance',
      },
      {
        id: 'mat_02',
        courseId: 'course_cs502',
        courseCode: 'CS502',
        title: 'Lab Manual 03: Regularization, Dropout & Adam Optimizer',
        category: 'Lab Manual',
        summary: 'Step-by-step PyTorch lab manual examining L2 weight decay, batch normalization, and learning rate scheduling.',
        resourceUrl: 'https://campusconnect.edu/resources/cs502-lab03',
        uploadedByUid: 'fac_priya_uid',
        uploadedByName: 'Dr. Priya Nair',
      },
      {
        id: 'mat_03',
        courseId: 'course_cs503',
        courseCode: 'CS503',
        title: 'Mid-Semester Practice Question Bank & Solutions',
        category: 'Question Bank',
        summary: 'Curated set of 25 solved problems on MVCC isolation levels, write-ahead logging (ARIES), and hash joins.',
        resourceUrl: 'https://campusconnect.edu/resources/cs503-qb',
        uploadedByUid: adminUid,
        uploadedByName: 'Dr. Elena Vance',
      },
    ];
    for (const mat of materials) {
      batch.set(doc(db, 'studyMaterials', mat.id), { ...mat, createdAt: now });
    }

    // 10. Exam Marks
    const marks = [
      {
        id: 'mark_cs501_stu01',
        studentId: 'stu_01',
        studentUid: adminUid,
        studentName: 'Aarav Mehta',
        courseId: 'course_cs501',
        courseCode: 'CS501',
        courseTitle: 'Distributed Systems & Cloud Computing',
        semester: 5,
        internalMarks: 44,
        externalMarks: 86,
        totalMarks: 130,
        grade: 'A+',
        updatedByUid: adminUid,
      },
      {
        id: 'mark_cs502_stu01',
        studentId: 'stu_01',
        studentUid: adminUid,
        studentName: 'Aarav Mehta',
        courseId: 'course_cs502',
        courseCode: 'CS502',
        courseTitle: 'Machine Learning & Neural Networks',
        semester: 5,
        internalMarks: 41,
        externalMarks: 79,
        totalMarks: 120,
        grade: 'A',
        updatedByUid: adminUid,
      },
      {
        id: 'mark_cs503_stu01',
        studentId: 'stu_01',
        studentUid: adminUid,
        studentName: 'Aarav Mehta',
        courseId: 'course_cs503',
        courseCode: 'CS503',
        courseTitle: 'Database Internals & Query Optimization',
        semester: 5,
        internalMarks: 46,
        externalMarks: 88,
        totalMarks: 134,
        grade: 'O',
        updatedByUid: adminUid,
      },
      {
        id: 'mark_ec504_stu01',
        studentId: 'stu_01',
        studentUid: adminUid,
        studentName: 'Aarav Mehta',
        courseId: 'course_ec504',
        courseCode: 'EC504',
        courseTitle: 'Embedded IoT & Real-Time Systems',
        semester: 5,
        internalMarks: 38,
        externalMarks: 74,
        totalMarks: 112,
        grade: 'B+',
        updatedByUid: adminUid,
      },
    ];
    for (const m of marks) {
      batch.set(doc(db, 'marks', m.id), { ...m, updatedAt: now });
    }

    // 11. Notices
    const notices = [
      {
        id: 'not_01',
        title: 'End-Semester Practical Examination Schedule Released',
        body: 'Laboratory practical evaluations for Semester 5 CSE & ECE cohorts commence on December 18. Students must carry signed lab journals and campus ID cards.',
        category: 'Examination',
        audience: 'All',
        priority: 'Urgent',
        pinned: true,
        authorUid: adminUid,
        authorName: 'Office of Controller of Examinations',
      },
      {
        id: 'not_02',
        title: 'Minimum 75% Attendance Verification Window',
        body: 'Attendance condonation applications for documented medical leave must be submitted through the CampusConnect Leave Portal before December 14.',
        category: 'Academic',
        audience: 'Students',
        priority: 'Important',
        pinned: true,
        authorUid: adminUid,
        authorName: 'Dean of Academics',
      },
      {
        id: 'not_03',
        title: 'Faculty Research Grant Proposals — Spring Cycle',
        body: 'Department heads and faculty members are invited to submit interdisciplinary lab equipment proposals for the Spring 2027 cycle.',
        category: 'General',
        audience: 'Faculty',
        priority: 'Normal',
        pinned: false,
        authorUid: adminUid,
        authorName: 'Research & Innovation Cell',
      },
    ];
    for (const n of notices) {
      batch.set(doc(db, 'notices', n.id), { ...n, createdAt: now });
    }

    // 12. Events
    const events = [
      {
        id: 'evt_symposium',
        title: 'Annual University Technology Symposium 2026',
        category: 'Symposium',
        date: '2026-12-19',
        time: '10:00 AM - 04:30 PM',
        venue: 'Main Convocation Auditorium',
        organizer: 'School of Computing & Engineering',
        description: 'Keynote talks by distributed systems architects, live AI research demos, and student capstone paper presentations.',
        capacity: 320,
        imageUrl: SYMPOSIUM_IMAGE,
        createdByUid: adminUid,
      },
      {
        id: 'evt_hackathon',
        title: '24-Hour Smart Campus Systems Hackathon',
        category: 'Workshop',
        date: '2026-12-22',
        time: '09:00 AM',
        venue: 'Turing Innovation Commons',
        organizer: 'ACM Student Chapter',
        description: 'Build practical digital campus tools, sustainable energy dashboards, and accessibility utilities with faculty mentorship.',
        capacity: 150,
        createdByUid: adminUid,
      },
    ];
    for (const ev of events) {
      batch.set(doc(db, 'events', ev.id), { ...ev, createdAt: now });
    }

    // 13. Placement Drives
    const placements = [
      {
        id: 'plc_vertex',
        company: 'Vertex Cloud Systems',
        roleTitle: 'Associate Software Engineer — Platform',
        packageLpa: '18.5 LPA',
        location: 'Bengaluru / Hybrid',
        minCgpa: 7.5,
        deadline: '2026-12-20',
        description: 'Work on high-throughput distributed storage engines, Kubernetes control planes, and observability pipelines.',
        status: 'Open',
        createdByUid: adminUid,
      },
      {
        id: 'plc_auroraml',
        company: 'Aurora AI Labs',
        roleTitle: 'Applied ML Engineer (New Grad)',
        packageLpa: '22.0 LPA',
        location: 'Hyderabad',
        minCgpa: 8.2,
        deadline: '2026-12-24',
        description: 'Optimize transformer inference latency and build domain-specific evaluation benchmarks.',
        status: 'Open',
        createdByUid: adminUid,
      },
      {
        id: 'plc_silicon',
        company: 'Helios Semiconductors',
        roleTitle: 'Embedded Firmware Engineer',
        packageLpa: '14.0 LPA',
        location: 'Pune',
        minCgpa: 7.0,
        deadline: '2026-12-16',
        description: 'Develop real-time RTOS drivers and low-power edge telemetry firmware.',
        status: 'Open',
        createdByUid: adminUid,
      },
    ];
    for (const p of placements) {
      batch.set(doc(db, 'placements', p.id), { ...p, createdAt: now });
    }

    // 14. Leave Applications
    batch.set(doc(db, 'leaves', 'leave_01'), {
      id: 'leave_01',
      applicantUid: adminUid,
      applicantName: 'Aarav Mehta',
      applicantRole: 'student',
      leaveType: 'Academic',
      startDate: '2026-12-10',
      endDate: '2026-12-11',
      reason: 'Representing the college ACM team at the regional collegiate programming finals.',
      status: 'Pending',
      createdAt: now,
      updatedAt: now,
    });

    // 15. Faculty Messages
    batch.set(doc(db, 'messages', 'msg_01'), {
      id: 'msg_01',
      threadKey: `${adminUid}_fac_elena`,
      senderUid: adminUid,
      senderName: 'Aarav Mehta',
      senderRole: 'student',
      receiverUid: 'fac_elena',
      receiverName: 'Dr. Elena Vance',
      subject: 'CS501 Raft Assignment Clarification',
      body: 'Hello Professor Vance, should our Raft leader election report include diagrams for pre-vote extensions as well?',
      createdAt: now,
    });

    // 16. Notifications
    const notifications = [
      {
        id: 'notif_01',
        recipientUid: adminUid,
        broadcast: true,
        title: 'Live QR Attendance Open · CS501',
        message: 'Dr. Elena Vance opened QR check-in for Distributed Systems (Token: CC501A).',
        category: 'Attendance',
        read: false,
      },
      {
        id: 'notif_02',
        recipientUid: adminUid,
        broadcast: true,
        title: 'Exam Schedule Published',
        message: 'Semester 5 practical exam timetable is now available in Notices.',
        category: 'Exam',
        read: false,
      },
    ];
    for (const nf of notifications) {
      batch.set(doc(db, 'notifications', nf.id), { ...nf, createdAt: now });
    }

    await batch.commit();
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seedCampusDatabase');
  }
}
