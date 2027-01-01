import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { 
  Teacher, 
  Student, 
  AttendanceRecord, 
  AttendanceSession, 
  AuditLogEntry,
  SessionStatus,
  YoloDetectionAlert,
  AuthUser,
  Batch
} from '../types/attendance';
import { 
  AUTHORIZED_TEACHERS, 
  INITIAL_STUDENTS, 
  INITIAL_SESSION, 
  INITIAL_ATTENDANCE_RECORDS, 
  INITIAL_AUDIT_LOGS,
  CURRENT_DATE_STRING,
  HISTORICAL_SESSIONS
} from '../data/mockData';
import { api } from '../services/api';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}

interface AttendanceContextType {
  currentUser: AuthUser | null;
  isAdmin: boolean;
  currentTeacher: Teacher | null;
  teachersList: Teacher[];
  backendConnected: boolean;
  refreshData: (overrideBatchId?: number | null) => Promise<void>;
  login: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  registerTeacher: (data: {
    name: string;
    email: string;
    employeeId: string;
    department: string;
    designation: string;
    phone: string;
    office: string;
    password: string;
  }) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  
  // Active session filters
  batches: Batch[];
  allottedSubjects: Array<{ subject_id?: number; code: string; name: string }>;
  selectedBatchId: number | null;
  setSelectedBatchId: (id: number | null) => void;
  selectedBatch: Batch | null;
  selectedClassId: string;
  setSelectedClassId: (val: string) => void;
  selectedSection: string;
  setSelectedSection: (val: string) => void;
  selectedSubjectCode: string;
  setSelectedSubjectCode: (val: string) => void;
  selectedDate: string;
  setSelectedDate: (val: string) => void;
  selectedTimeSlot: string;
  setSelectedTimeSlot: (val: string) => void;

  // Session control
  currentSession: AttendanceSession;
  sessionStatus: SessionStatus;
  isSessionLocked: boolean;
  startSession: () => void;
  startConfiguredSession: (params: {
    batchId: number | null;
    subjectCode: string;
    date: string;
    timeSlot: string;
  }) => Promise<{ success: boolean; error?: string }>;
  endSession: () => void;
  finalizeSession: () => void;
  submitAndResetAttendance: () => Promise<boolean>;

  // Records & counts
  attendanceRecords: AttendanceRecord[];
  students: Student[];
  presentRecords: AttendanceRecord[];
  absentRecords: AttendanceRecord[];
  totalStudentsCount: number;
  presentCount: number;
  absentCount: number;
  attendancePercentage: number;

  // Actions
  markAsPresentManual: (studentId: string, reason: string) => boolean;
  markAsAbsentManual: (studentId: string, reason: string) => boolean;
  simulateYoloDetection: (studentId?: string) => YoloDetectionAlert | null;
  
  // Audit Logs
  auditLogs: AuditLogEntry[];

  // Student Details Modal
  selectedStudentForDetails: Student | null;
  setSelectedStudentForDetails: (student: Student | null) => void;

  // Recent / Posted Sessions
  recentSessions: any[];
  loadRecentSessions: () => Promise<void>;

  // Toast notifications
  toasts: ToastItem[];
  addToast: (type: ToastItem['type'], title: string, message?: string) => void;
  removeToast: (id: string) => void;

  // CSV Export
  exportCsv: (filterType?: 'all' | 'present' | 'absent') => void;
}

const AttendanceContext = createContext<AttendanceContextType | undefined>(undefined);

export const AttendanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    const saved = sessionStorage.getItem('yolo_attendance_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });

  const isAdmin = currentUser?.role === 'ADMIN';

  const [currentTeacher, setCurrentTeacher] = useState<Teacher | null>(() => {
    const saved = sessionStorage.getItem('yolo_attendance_teacher');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });

  const [backendConnected, setBackendConnected] = useState<boolean>(false);
  const [teachersList, setTeachersList] = useState<Teacher[]>(AUTHORIZED_TEACHERS);

  // Batches & Subjects
  const [batches, setBatches] = useState<Batch[]>([]);
  const [allottedSubjects, setAllottedSubjects] = useState<Array<{ subject_id?: number; code: string; name: string }>>([
    { code: 'CP301', name: 'Competitive Programming' },
    { code: 'JFS302', name: 'Java Full Stack' },
    { code: 'AJ303', name: 'ADVANCE_JAVA' },
  ]);
  const [selectedBatchId, setSelectedBatchIdState] = useState<number | null>(() => {
    const saved = sessionStorage.getItem('yolo_selected_batch_id');
    if (saved && /^\d+$/.test(saved)) return parseInt(saved, 10);
    return null;
  });

  const setSelectedBatchId = useCallback((id: number | null) => {
    setSelectedBatchIdState(id);
    if (id != null) {
      sessionStorage.setItem('yolo_selected_batch_id', String(id));
    } else {
      sessionStorage.removeItem('yolo_selected_batch_id');
    }
  }, []);

  const selectedBatch = batches.find((b) => b.batch_id === selectedBatchId) || null;

  // Filters
  const [selectedClassId, setSelectedClassId] = useState('SU1');
  const [selectedSection, setSelectedSection] = useState('SU-1');
  const [selectedSubjectCode, setSelectedSubjectCode] = useState('CP301');
  const [selectedDate, setSelectedDate] = useState(CURRENT_DATE_STRING);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('09:30 AM - 12:15 PM');

  // Session
  const [currentSession, setCurrentSession] = useState<AttendanceSession>(INITIAL_SESSION);
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>(INITIAL_SESSION.status);

  // Student list and Records
  const [students, setStudents] = useState<Student[]>(INITIAL_STUDENTS);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>(INITIAL_ATTENDANCE_RECORDS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOGS);

  // Modal inspection
  const [selectedStudentForDetails, setSelectedStudentForDetails] = useState<Student | null>(null);

  // Recent / Posted Sessions
  const [recentSessions, setRecentSessions] = useState<any[]>([]);

  const loadRecentSessions = useCallback(async () => {
    try {
      const data = await api.getPostedSessions(selectedBatchId);
      if (Array.isArray(data)) {
        setRecentSessions(data);
      }
    } catch (err) {
      console.warn('Could not load recent posted sessions:', err);
    }
  }, [selectedBatchId]);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = (type: ToastItem['type'], title: string, message?: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      removeToast(id);
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Sync data from FastAPI backend
  const refreshData = useCallback(async (overrideBatchId?: number | null) => {
    try {
      await api.checkHealth();
      setBackendConnected(true);

      // Load Batches & Allotted Subjects
      let effectiveBatchId = overrideBatchId !== undefined ? overrideBatchId : selectedBatchId;
      try {
        const opts = await api.getSessionOptions();
        if (opts && Array.isArray(opts.batches)) {
          setBatches(opts.batches);
          if (opts.batches.length > 0) {
            const exists = effectiveBatchId != null && opts.batches.some((b: Batch) => b.batch_id === effectiveBatchId);
            if (!exists) {
              effectiveBatchId = opts.batches[0].batch_id;
              setSelectedBatchId(effectiveBatchId);
            }
          }
        }
        if (opts && Array.isArray(opts.subjects) && opts.subjects.length > 0) {
          setAllottedSubjects(opts.subjects);
        }
      } catch (optErr) {
        try {
          const remoteBatches = await api.getBatches();
          if (Array.isArray(remoteBatches)) {
            setBatches(remoteBatches);
            if (remoteBatches.length > 0) {
              const exists = effectiveBatchId != null && remoteBatches.some((b) => b.batch_id === effectiveBatchId);
              if (!exists) {
                effectiveBatchId = remoteBatches[0].batch_id;
                setSelectedBatchId(effectiveBatchId);
              }
            }
          }
        } catch (batchErr) {
          console.warn('Could not load batches:', batchErr);
        }
      }

      // Load Students
      const remoteStudents = await api.getStudents();
      if (Array.isArray(remoteStudents)) {
        setStudents(remoteStudents.map((s) => ({
          ...s,
          avatarUrl: s.avatarUrl || `/student-photos/${s.id}.jpg`,
          phone: s.phone || '—',
          guardianName: s.guardianName || 'Parent / Guardian',
          guardianPhone: s.guardianPhone || '—',
          overallAttendancePercentage: s.overallAttendancePercentage ?? 0.0,
          totalLecturesAttended: s.totalLecturesAttended ?? 0,
          totalLecturesConducted: s.totalLecturesConducted ?? 0
        })));
      }

      // Load Active Session and Attendance Records for the selected batch
      const activeData = await api.getActiveSession(effectiveBatchId, selectedSubjectCode);
      if (activeData && activeData.session) {
        setCurrentSession((prev) => ({
          ...prev,
          id: activeData.session.id,
          batchId: activeData.session.batchId ?? effectiveBatchId,
          batchCode: activeData.session.batchCode || activeData.session.classId,
          batchName: activeData.session.batchName || activeData.session.className,
          classId: activeData.session.batchCode || activeData.session.classId,
          className: activeData.session.batchName || activeData.session.className,
          section: activeData.session.section,
          status: activeData.session.status,
          date: activeData.session.date,
          totalStudents: activeData.totalStudents,
          presentCount: activeData.presentCount,
          absentCount: activeData.absentCount,
        }));
        if (activeData.session.status === 'in_progress') {
          if (activeData.session.batchId != null) {
            setSelectedBatchId(activeData.session.batchId);
          }
          if (activeData.session.subjectCode) {
            setSelectedSubjectCode(activeData.session.subjectCode);
          }
          if (activeData.session.date) {
            setSelectedDate(activeData.session.date);
          }
        }
        if (activeData.session.batchCode) {
          setSelectedClassId(activeData.session.batchCode);
          setSelectedSection(activeData.session.batchCode);
        }
        setSessionStatus(activeData.session.status);
        setAttendanceRecords(Array.isArray(activeData.records) ? activeData.records : []);
      }

      // Load Audit logs
      const remoteLogs = await api.getAuditLogs();
      if (Array.isArray(remoteLogs)) {
        setAuditLogs(remoteLogs);
      }

      // Load Recent / Posted Sessions (scoped to selected batch)
      const posted = await api.getPostedSessions(effectiveBatchId);
      if (Array.isArray(posted)) {
        setRecentSessions(posted);
      }
    } catch (err) {
      console.warn('Backend sync failed, running in local/offline mode:', err);
      setBackendConnected(false);
    }
  }, [selectedBatchId, selectedSubjectCode, setSelectedBatchId]);

  // Check health and initialize on mount
  useEffect(() => {
    refreshData();
    const interval = setInterval(refreshData, 10000);
    return () => clearInterval(interval);
  }, [refreshData]);

  const login = async (emailOrUsername: string, pass: string): Promise<{ success: boolean; error?: string }> => {
    const cleanInput = emailOrUsername.trim();

    try {
      // 1. Try real FastAPI Backend login
      const res = await api.login(cleanInput, pass);
      if (res && (res.token || res.access_token)) {
        setBackendConnected(true);
        const userRole: 'ADMIN' | 'TEACHER' = res.user?.role === 'ADMIN' ? 'ADMIN' : 'TEACHER';

        const authUser: AuthUser = {
          userId: res.user?.user_id || 1,
          username: res.user?.username || cleanInput,
          role: userRole,
          teacherId: res.user?.teacher_id ?? res.teacher?.teacher_id,
          name: res.teacher?.name || (userRole === 'ADMIN' ? 'System Administrator' : res.user?.username?.toUpperCase()),
          email: res.teacher?.email || `${res.user?.username || 'user'}@college.edu`,
          employeeId: res.teacher?.employeeId || (userRole === 'ADMIN' ? 'ADM-001' : `EMP-${res.user?.user_id || '001'}`),
          department: res.teacher?.department || (userRole === 'ADMIN' ? 'Administration & Governance' : 'SU1'),
          designation: userRole === 'ADMIN' ? 'System Administrator' : 'Faculty Member',
          avatarUrl: userRole === 'ADMIN' ? '' : '/src/assets/images/teacher_dr_priya_1791970193243.jpg'
        };

        setCurrentUser(authUser);
        sessionStorage.setItem('yolo_attendance_user', JSON.stringify(authUser));

        const teacherProfile: Teacher = res.teacher ? {
          id: String(res.teacher.id),
          name: res.teacher.name,
          email: res.teacher.email,
          employeeId: res.teacher.employeeId,
          department: res.teacher.department || 'SU1',
          designation: 'Faculty & Lab Incharge',
          role: userRole,
          avatarUrl: '/src/assets/images/teacher_dr_priya_1791970193243.jpg',
          phone: '+91 98765 43210',
          office: 'Academic Block 4, Room 312'
        } : {
          id: userRole === 'ADMIN' ? `ADM-${authUser.userId}` : `TCH-${authUser.userId}`,
          name: authUser.name,
          email: authUser.email,
          employeeId: authUser.employeeId || 'EMP-001',
          department: authUser.department || 'SU1',
          designation: authUser.designation || (userRole === 'ADMIN' ? 'Administrator' : 'Faculty Member'),
          role: userRole,
          avatarUrl: authUser.avatarUrl || '',
          phone: '+91 98765 43210',
          office: userRole === 'ADMIN' ? 'Admin Secretariat, Room 101' : 'Academic Block 1'
        };

        setCurrentTeacher(teacherProfile);
        sessionStorage.setItem('yolo_attendance_teacher', JSON.stringify(teacherProfile));
        addToast('success', `Welcome, ${authUser.name}`, `Authenticated as ${userRole === 'ADMIN' ? 'Administrator (Full Access)' : 'Faculty'}.`);
        
        // Refresh session data immediately
        setTimeout(refreshData, 100);
        return { success: true };
      }
    } catch (backendErr: any) {
      return {
        success: false,
        error:
          backendErr?.message ||
          'Invalid credentials or authentication server unreachable.',
      };
    }

    return { success: false, error: 'User account not found.' };
  };

  const registerTeacher = async (data: {
    name: string;
    email: string;
    employeeId: string;
    department: string;
    designation: string;
    phone: string;
    office: string;
    password: string;
  }): Promise<{ success: boolean; error?: string }> => {
    const cleanEmail = data.email.trim().toLowerCase();
    const cleanEmpId = data.employeeId.trim().toUpperCase();

    try {
      // 1. Try registering in FastAPI backend
      const res = await api.registerTeacher(data);
      if (res && (res.token || res.access_token)) {
        setBackendConnected(true);
        const newTeacher: Teacher = res.teacher ? {
          id: res.teacher.id,
          name: res.teacher.name,
          email: res.teacher.email,
          employeeId: res.teacher.employeeId,
          department: res.teacher.department,
          designation: data.designation,
          role: 'TEACHER',
          avatarUrl: '',
          phone: data.phone,
          office: data.office
        } : {
          id: `TCH-${res.user.user_id}`,
          name: data.name,
          email: cleanEmail,
          employeeId: cleanEmpId,
          department: data.department,
          designation: data.designation,
          role: 'TEACHER',
          avatarUrl: '',
          phone: data.phone,
          office: data.office
        };

        setCurrentTeacher(newTeacher);
        sessionStorage.setItem('yolo_attendance_teacher', JSON.stringify(newTeacher));
        setTeachersList((prev) => [newTeacher, ...prev]);
        addToast('success', 'Account Created in MySQL', `Welcome, ${newTeacher.name}! Faculty profile initialized.`);
        setTimeout(refreshData, 100);
        return { success: true };
      }
    } catch (err: any) {
      console.warn('Backend registration error, using local fallback:', err.message);

      // Check duplicate locally
      if (teachersList.some((t) => t.email.toLowerCase() === cleanEmail || t.employeeId === cleanEmpId)) {
        return { success: false, error: 'A faculty account with this Email or Employee ID already exists.' };
      }

      const newTeacher: Teacher = {
        id: `TCH-${Date.now().toString().slice(-4)}`,
        name: data.name.trim(),
        email: data.email.trim(),
        employeeId: cleanEmpId,
        department: data.department.trim(),
        designation: data.designation.trim(),
        role: 'TEACHER',
        avatarUrl: '',
        phone: data.phone.trim(),
        office: data.office.trim()
      };

      const updatedList = [newTeacher, ...teachersList];
      setTeachersList(updatedList);
      setCurrentTeacher(newTeacher);
      sessionStorage.setItem('yolo_attendance_teacher', JSON.stringify(newTeacher));
      addToast('success', 'Account Created Successfully', `Welcome, ${newTeacher.name}!`);
      return { success: true };
    }

    return { success: false, error: 'Could not create account.' };
  };

  const logout = () => {
    api.logout().catch(() => {});
    setCurrentUser(null);
    setCurrentTeacher(null);
    setSessionLock(false);
    sessionStorage.removeItem('yolo_attendance_user');
    sessionStorage.removeItem('yolo_attendance_teacher');
    addToast('info', 'Logged out successfully', 'Session terminated.');
  };

  // Track whether THIS faculty actively started an attendance session (never trap on login from stale DB rows)
  const [hasActiveAttendanceLock, setHasActiveAttendanceLock] = useState<boolean>(() => {
    return sessionStorage.getItem('yolo_attendance_session_locked') === 'true';
  });

  const setSessionLock = useCallback((locked: boolean) => {
    setHasActiveAttendanceLock(locked);
    if (locked) {
      sessionStorage.setItem('yolo_attendance_session_locked', 'true');
    } else {
      sessionStorage.removeItem('yolo_attendance_session_locked');
    }
  }, []);

  const isSessionLocked = hasActiveAttendanceLock && sessionStatus === 'in_progress';

  // Warn before closing/reloading browser tab while attendance session is locked/in progress
  useEffect(() => {
    if (!isSessionLocked) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isSessionLocked]);

  // Synchronize counts (scoped to current batch roster)
  const presentRecords = attendanceRecords.filter((r) => r.status === 'present');
  const absentRecords = attendanceRecords.filter((r) => r.status === 'absent');
  const totalStudentsCount = attendanceRecords.length > 0 ? attendanceRecords.length : (currentSession.totalStudents || students.length);
  const presentCount = presentRecords.length;
  const absentCount = absentRecords.length;
  const attendancePercentage = totalStudentsCount > 0 
    ? parseFloat(((presentCount / totalStudentsCount) * 100).toFixed(1)) 
    : 0;

  // Session state updates
  const startSession = () => {
    setSessionStatus('in_progress');
    const nowTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setCurrentSession((prev) => ({
      ...prev,
      status: 'in_progress',
      startTime: nowTime
    }));

    // Trigger backend session start for selected batch
    api.startActiveSession({
      batch_id: selectedBatchId,
      session_id: /^\d+$/.test(currentSession.id) ? parseInt(currentSession.id, 10) : undefined,
      subject_code: selectedSubjectCode,
    }).then(() => refreshData(selectedBatchId)).catch(console.warn);

    const batchLabel = selectedBatch?.batch_name || selectedClassId;
    const logEntry: AuditLogEntry = {
      id: `AUD-${Date.now()}`,
      timestamp: nowTime,
      action: 'SESSION_START',
      teacherId: currentTeacher?.id,
      teacherName: currentTeacher?.name,
      details: `Faculty ${currentTeacher?.name} started YOLO attendance scanner for ${selectedSubjectCode} (${batchLabel}).`
    };
    setAuditLogs((prev) => [logEntry, ...prev]);
    addToast('success', 'Attendance Session Active', `YOLO face recognition stream initialized for ${batchLabel}.`);
  };

  const endSession = () => {
    setSessionStatus('scheduled');
    const nowTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setCurrentSession((prev) => ({
      ...prev,
      status: 'scheduled',
      endTime: nowTime
    }));

    // Trigger backend session pause
    api.pauseActiveSession({
      batch_id: selectedBatchId,
      session_id: /^\d+$/.test(currentSession.id) ? parseInt(currentSession.id, 10) : undefined,
    }).then(() => refreshData(selectedBatchId)).catch(console.warn);

    const logEntry: AuditLogEntry = {
      id: `AUD-${Date.now()}`,
      timestamp: nowTime,
      action: 'SESSION_END',
      teacherId: currentTeacher?.id,
      teacherName: currentTeacher?.name,
      details: `Attendance session paused/ended by ${currentTeacher?.name}.`
    };
    setAuditLogs((prev) => [logEntry, ...prev]);
    addToast('info', 'Session Paused', 'YOLO scanner stream suspended.');
  };

  const finalizeSession = () => {
    const nowTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setSessionStatus('finalized');
    setCurrentSession((prev) => ({
      ...prev,
      status: 'finalized',
      finalizedAt: nowTime
    }));

    // Trigger backend finalize
    api.finalizeActiveSession({
      batch_id: selectedBatchId,
      session_id: /^\d+$/.test(currentSession.id) ? parseInt(currentSession.id, 10) : undefined,
    }).then(() => refreshData(selectedBatchId)).catch(console.warn);

    const logEntry: AuditLogEntry = {
      id: `AUD-${Date.now()}`,
      timestamp: nowTime,
      action: 'SESSION_FINALIZED',
      teacherId: currentTeacher?.id,
      teacherName: currentTeacher?.name,
      details: `Session finalized & locked for ${selectedBatch?.batch_name || selectedClassId} by ${currentTeacher?.name}. Records sealed in MySQL.`
    };
    setAuditLogs((prev) => [logEntry, ...prev]);
    addToast('success', 'Session Finalized & Sealed', 'Attendance records have been locked and submitted to MySQL.');
  };

  // Start a freshly configured & locked session from the Mark Attendance setup screen
  const startConfiguredSession = async (params: {
    batchId: number | null;
    subjectCode: string;
    date: string;
    timeSlot: string;
  }): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await api.startActiveSession({
        batch_id: params.batchId,
        subject_code: params.subjectCode,
        session_date: params.date,
        time_slot: params.timeSlot,
      });

      const chosenBatch = batches.find((b) => b.batch_id === (res.batch_id ?? params.batchId));
      const chosenSubject = allottedSubjects.find((s) => s.code === params.subjectCode);
      const batchCode = chosenBatch?.batch_code || selectedClassId;
      const batchLabel = chosenBatch?.batch_name || batchCode;

      setSelectedBatchId(res.batch_id ?? params.batchId);
      setSelectedClassId(batchCode);
      setSelectedSection(batchCode);
      setSelectedSubjectCode(params.subjectCode);
      setSelectedDate(params.date);
      setSelectedTimeSlot(params.timeSlot);
      setSessionStatus('in_progress');
      setSessionLock(true);

      const nowTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setCurrentSession((prev) => ({
        ...prev,
        id: String(res.session_id),
        batchId: res.batch_id ?? params.batchId,
        batchCode,
        batchName: batchLabel,
        classId: batchCode,
        className: batchLabel,
        section: batchCode,
        subjectCode: params.subjectCode,
        subjectName: chosenSubject?.name || params.subjectCode,
        date: params.date,
        timeSlot: params.timeSlot,
        status: 'in_progress',
        startTime: nowTime,
      }));

      await refreshData(res.batch_id ?? params.batchId);
      addToast(
        'success',
        'Attendance Session Started & Locked',
        `${batchLabel} · ${params.subjectCode}. Submit attendance to unlock other pages.`
      );
      return { success: true };
    } catch (err: any) {
      const msg = err?.message || 'Could not start attendance session.';
      addToast('error', 'Cannot Start Session', msg);
      return { success: false, error: msg };
    }
  };

  // Submit attendance and reset system for another attendance session
  const submitAndResetAttendance = async (): Promise<boolean> => {
    const nowTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const teacherName = currentTeacher ? currentTeacher.name : 'Authorized Teacher';
    const teacherId = currentTeacher ? currentTeacher.id : 'TCH-0000';
    const batchLabel = selectedBatch?.batch_name || selectedClassId;

    try {
      // 1. Submit and reset on FastAPI backend for the selected batch
      const res = await api.submitAndResetSession({
        batch_id: selectedBatchId,
        session_id: /^\d+$/.test(currentSession.id) ? parseInt(currentSession.id, 10) : undefined,
        subject_code: selectedSubjectCode,
      });

      // 2. Archive completed session to permanent historical log
      const completedSession: AttendanceSession = {
        ...currentSession,
        status: 'finalized',
        finalizedAt: nowTime,
      };
      HISTORICAL_SESSIONS.unshift(completedSession);

      // 3. Reset React state for another attendance session
      const nextSessionId = res?.new_session_id ? String(res.new_session_id) : `SES-${Date.now().toString().slice(-3)}`;

      setCurrentSession({
        id: nextSessionId,
        batchId: selectedBatchId,
        batchCode: selectedBatch?.batch_code || selectedClassId,
        batchName: batchLabel,
        classId: selectedBatch?.batch_code || selectedClassId,
        className: batchLabel,
        section: selectedBatch?.batch_code || selectedSection,
        subjectCode: selectedSubjectCode,
        subjectName: currentSession.subjectName,
        date: selectedDate,
        timeSlot: selectedTimeSlot,
        room: currentSession.room,
        teacherId,
        teacherName,
        status: 'scheduled',
        totalStudents: totalStudentsCount,
        presentCount: 0,
        absentCount: totalStudentsCount,
      });

      setSessionStatus('scheduled');
      setSessionLock(false);
      setAttendanceRecords([]);

      const logEntry: AuditLogEntry = {
        id: `AUD-${Date.now()}`,
        timestamp: nowTime,
        action: 'SESSION_FINALIZED',
        teacherId,
        teacherName,
        details: `Attendance session ${completedSession.id} (${batchLabel}) submitted & sealed by ${teacherName}. Ready for next session.`
      };
      setAuditLogs((prev) => [logEntry, ...prev]);

      addToast(
        'success',
        'Attendance Posted & Saved',
        `Records for ${batchLabel} permanently sealed in MySQL. Navigation unlocked.`
      );

      // Re-sync with backend to load clean session
      setTimeout(() => refreshData(selectedBatchId), 300);
      return true;
    } catch (err: any) {
      console.warn('Backend submit-and-reset failed:', err);
      addToast('error', 'Submit Failed', err.message || 'Could not post attendance to backend.');
      return false;
    }
  };

  // Manual correction: Absent -> Present
  const markAsPresentManual = (studentId: string, reason: string): boolean => {
    // Check if session is finalized: only ADMIN can change attendance after posting/finalization
    if (sessionStatus === 'finalized') {
      const isAdmin = currentTeacher?.role === 'ADMIN';
      if (!isAdmin) {
        addToast('error', 'Attendance Locked', 'This session has been finalized and locked. Only an Administrator has the authority to modify posted attendance.');
        return false;
      }
    }

    const student = students.find((s) => s.id === studentId);
    if (!student) {
      addToast('error', 'Student not found');
      return false;
    }

    const existingRecord = attendanceRecords.find((r) => r.studentId === studentId);
    if (existingRecord && existingRecord.status === 'present') {
      addToast('warning', 'Already Present', `${student.name} is already marked as Present.`);
      return false;
    }

    const nowFormatted = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const teacherName = currentTeacher ? currentTeacher.name : 'Authorized Teacher';
    const teacherId = currentTeacher ? currentTeacher.id : 'TCH-0000';

    setAttendanceRecords((prev) => {
      const idx = prev.findIndex((r) => r.studentId === studentId);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          status: 'present',
          method: 'manual',
          timestamp: nowFormatted,
          modifiedByTeacherId: teacherId,
          modifiedByTeacherName: teacherName,
          modificationReason: reason,
          modifiedAt: nowFormatted
        };
        return updated;
      } else {
        const newRecord: AttendanceRecord = {
          id: `REC-${Date.now()}`,
          sessionId: currentSession.id,
          studentId: student.id,
          studentName: student.name,
          rollNumber: student.rollNumber,
          classId: selectedClassId,
          className: student.className,
          section: student.section,
          subjectCode: selectedSubjectCode,
          subjectName: currentSession.subjectName,
          date: selectedDate,
          timeSlot: selectedTimeSlot,
          status: 'present',
          method: 'manual',
          timestamp: nowFormatted,
          modifiedByTeacherId: teacherId,
          modifiedByTeacherName: teacherName,
          modificationReason: reason,
          modifiedAt: nowFormatted
        };
        return [...prev, newRecord];
      }
    });

    // Update Session Counts immediately
    setCurrentSession((prev) => ({
      ...prev,
      presentCount: prev.presentCount + 1,
      absentCount: Math.max(0, prev.absentCount - 1)
    }));

    // Send to Backend API
    api.manualCorrect({
      student_id: studentId,
      session_id: currentSession.id,
      status: 'present',
      reason,
      teacher_name: teacherName,
      user_role: currentTeacher?.role || 'TEACHER'
    }).catch(console.warn);

    // Audit log
    const auditEntry: AuditLogEntry = {
      id: `AUD-${Date.now()}`,
      timestamp: nowFormatted,
      action: 'MANUAL_CORRECTION',
      teacherId,
      teacherName,
      studentId: student.id,
      studentName: student.name,
      previousStatus: 'absent',
      newStatus: 'present',
      reason,
      details: `Manual correction executed: Marked Present by ${teacherName}. Reason: ${reason}`
    };
    setAuditLogs((prev) => [auditEntry, ...prev]);

    addToast('success', 'Attendance Corrected', `${student.name} marked as Present.`);
    return true;
  };

  // Revert / Manual correction: Present -> Absent
  const markAsAbsentManual = (studentId: string, reason: string): boolean => {
    // Check if session is finalized: only ADMIN can change attendance after posting/finalization
    if (sessionStatus === 'finalized') {
      const isAdmin = currentTeacher?.role === 'ADMIN';
      if (!isAdmin) {
        addToast('error', 'Attendance Locked', 'This session has been finalized and locked. Only an Administrator has the authority to modify posted attendance.');
        return false;
      }
    }

    const student = students.find((s) => s.id === studentId);
    if (!student) return false;

    const existingRecord = attendanceRecords.find((r) => r.studentId === studentId);
    if (existingRecord && existingRecord.status === 'absent') {
      return false;
    }

    const nowFormatted = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const teacherName = currentTeacher ? currentTeacher.name : 'Authorized Teacher';
    const teacherId = currentTeacher ? currentTeacher.id : 'TCH-0000';

    setAttendanceRecords((prev) => {
      return prev.map((r) => {
        if (r.studentId === studentId) {
          return {
            ...r,
            status: 'absent',
            method: 'manual',
            modifiedByTeacherId: teacherId,
            modifiedByTeacherName: teacherName,
            modificationReason: reason,
            modifiedAt: nowFormatted
          };
        }
        return r;
      });
    });

    setCurrentSession((prev) => ({
      ...prev,
      presentCount: Math.max(0, prev.presentCount - 1),
      absentCount: prev.absentCount + 1
    }));

    // Send to Backend API
    api.manualCorrect({
      student_id: studentId,
      session_id: currentSession.id,
      status: 'absent',
      reason,
      teacher_name: teacherName,
      user_role: currentTeacher?.role || 'TEACHER'
    }).catch(console.warn);

    const auditEntry: AuditLogEntry = {
      id: `AUD-${Date.now()}`,
      timestamp: nowFormatted,
      action: 'MANUAL_CORRECTION',
      teacherId,
      teacherName,
      studentId: student.id,
      studentName: student.name,
      previousStatus: 'present',
      newStatus: 'absent',
      reason,
      details: `Manual status reversal: Marked Absent by ${teacherName}. Reason: ${reason}`
    };
    setAuditLogs((prev) => [auditEntry, ...prev]);

    addToast('info', 'Attendance Adjusted', `${student.name} marked as Absent.`);
    return true;
  };

  // Simulate YOLO Face Detection in action
  const simulateYoloDetection = (targetStudentId?: string): YoloDetectionAlert | null => {
    let candidate = absentRecords[0];
    if (targetStudentId) {
      candidate = absentRecords.find((r) => r.studentId === targetStudentId) || candidate;
    }

    if (!candidate) {
      addToast('info', 'All Students Present', 'Every student in the current session has already been marked present.');
      return null;
    }

    const student = students.find((s) => s.id === candidate.studentId);
    if (!student) return null;

    const confidence = parseFloat((0.95 + Math.random() * 0.045).toFixed(3));
    const nowFormatted = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    // Mark as present via YOLO Face Recognition
    setAttendanceRecords((prev) =>
      prev.map((r) => {
        if (r.studentId === student.id) {
          return {
            ...r,
            status: 'present',
            method: 'face_recognition',
            confidenceScore: confidence,
            timestamp: nowFormatted,
            modifiedByTeacherId: undefined,
            modifiedByTeacherName: undefined,
            modificationReason: undefined,
            modifiedAt: undefined
          };
        }
        return r;
      })
    );

    setCurrentSession((prev) => ({
      ...prev,
      presentCount: prev.presentCount + 1,
      absentCount: Math.max(0, prev.absentCount - 1)
    }));

    // Send to backend
    api.manualCorrect({
      student_id: student.id,
      session_id: currentSession.id,
      status: 'present',
      reason: `Automated YOLO Face Scan (${(confidence * 100).toFixed(1)}% confidence)`
    }).catch(console.warn);

    const auditEntry: AuditLogEntry = {
      id: `AUD-${Date.now()}`,
      timestamp: nowFormatted,
      action: 'AUTO_SCAN_MATCH',
      studentId: student.id,
      studentName: student.name,
      details: `YOLO Face Recognition Model verified student with ${(confidence * 100).toFixed(1)}% match probability.`
    };
    setAuditLogs((prev) => [auditEntry, ...prev]);

    addToast('success', 'Face Recognized by YOLO', `${student.name} detected (${(confidence * 100).toFixed(1)}% match)`);

    return {
      id: `ALERT-${Date.now()}`,
      timestamp: nowFormatted,
      studentId: student.id,
      studentName: student.name,
      confidence,
      boundingBox: {
        x: 20 + Math.floor(Math.random() * 50),
        y: 25 + Math.floor(Math.random() * 30),
        width: 140,
        height: 170
      },
      status: 'recognized'
    };
  };

  // CSV Exporter
  const exportCsv = (filterType: 'all' | 'present' | 'absent' = 'all') => {
    let rowsToExport = attendanceRecords;
    if (filterType === 'present') {
      rowsToExport = attendanceRecords.filter((r) => r.status === 'present');
    } else if (filterType === 'absent') {
      rowsToExport = attendanceRecords.filter((r) => r.status === 'absent');
    }

    const headers = [
      'Student ID',
      'Roll Number',
      'Student Name',
      'Class',
      'Section',
      'Subject Code',
      'Subject Name',
      'Date',
      'Session Time',
      'Status',
      'Method',
      'Confidence Score',
      'Timestamp Recorded',
      'Modified By Teacher',
      'Correction Reason'
    ];

    const csvContent = [
      headers.join(','),
      ...rowsToExport.map((r) => [
        `"${r.studentId}"`,
        `"${r.rollNumber}"`,
        `"${r.studentName}"`,
        `"${r.className}"`,
        `"${r.section}"`,
        `"${r.subjectCode}"`,
        `"${r.subjectName}"`,
        `"${r.date}"`,
        `"${r.timeSlot}"`,
        `"${r.status.toUpperCase()}"`,
        `"${r.method === 'face_recognition' ? 'YOLO Face Recognition' : r.method === 'manual' ? 'Manual Teacher Override' : 'N/A'}"`,
        `"${r.confidenceScore ? (r.confidenceScore * 100).toFixed(1) + '%' : 'N/A'}"`,
        `"${r.timestamp || 'N/A'}"`,
        `"${r.modifiedByTeacherName || 'N/A'}"`,
        `"${r.modificationReason ? r.modificationReason.replace(/"/g, '""') : 'N/A'}"`
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `Attendance_${selectedSubjectCode}_${selectedClassId}_${selectedDate}_${filterType}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    addToast('success', 'CSV Exported', `Generated ${rowsToExport.length} attendance records.`);
  };

  return (
    <AttendanceContext.Provider
      value={{
        currentUser,
        isAdmin,
        currentTeacher,
        teachersList,
        backendConnected,
        refreshData,
        login,
        registerTeacher,
        logout,
        batches,
        allottedSubjects,
        selectedBatchId,
        setSelectedBatchId,
        selectedBatch,
        selectedClassId,
        setSelectedClassId,
        selectedSection,
        setSelectedSection,
        selectedSubjectCode,
        setSelectedSubjectCode,
        selectedDate,
        setSelectedDate,
        selectedTimeSlot,
        setSelectedTimeSlot,
        currentSession,
        sessionStatus,
        isSessionLocked,
        startSession,
        startConfiguredSession,
        endSession,
        finalizeSession,
        submitAndResetAttendance,
        attendanceRecords,
        students,
        presentRecords,
        absentRecords,
        totalStudentsCount,
        presentCount,
        absentCount,
        attendancePercentage,
        markAsPresentManual,
        markAsAbsentManual,
        simulateYoloDetection,
        auditLogs,
        selectedStudentForDetails,
        setSelectedStudentForDetails,
        recentSessions,
        loadRecentSessions,
        toasts,
        addToast,
        removeToast,
        exportCsv
      }}
    >
      {children}
    </AttendanceContext.Provider>
  );
};

export const useAttendance = () => {
  const context = useContext(AttendanceContext);
  if (!context) {
    throw new Error('useAttendance must be used within an AttendanceProvider');
  }
  return context;
};
