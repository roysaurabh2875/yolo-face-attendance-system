import React, { useState, useMemo, useEffect } from 'react';
import { useAttendance } from '../../context/AttendanceContext';
import { Student } from '../../types/attendance';
import { YoloScannerView } from './YoloScannerView';
import {
  Lock,
  ArrowLeft,
  Play,
  CheckCircle2,
  ScanFace,
  UserCheck,
  UserX,
  Search,
  Calendar,
  BookOpen,
  Clock,
  Users,
  Eye,
  ShieldAlert,
  Loader2,
} from 'lucide-react';

interface MarkAttendanceViewProps {
  onBackHome: () => void;
  onAfterSubmit: () => void;
  onOpenDetails: (studentId: string) => void;
  onOpenCorrectionModal: (student: Student, action: 'mark_present' | 'mark_absent') => void;
}

const TIME_SLOTS = [
  '09:30 AM - 12:15 PM',
  '01:15 PM - 03:45 PM',
  '02:15 PM - 04:45 PM (Lab)',
];

export const MarkAttendanceView: React.FC<MarkAttendanceViewProps> = ({
  onBackHome,
  onAfterSubmit,
  onOpenDetails,
  onOpenCorrectionModal,
}) => {
  const {
    batches,
    allottedSubjects,
    selectedBatchId,
    selectedBatch,
    selectedSubjectCode,
    selectedDate,
    selectedTimeSlot,
    sessionStatus,
    isSessionLocked,
    startConfiguredSession,
    submitAndResetAttendance,
    presentRecords,
    absentRecords,
    totalStudentsCount,
    presentCount,
    absentCount,
    attendancePercentage,
    students,
    currentSession,
  } = useAttendance();

  // Setup draft form state (ONLY editable BEFORE the session starts!)
  const [draftDate, setDraftDate] = useState(selectedDate);
  const [draftBatchId, setDraftBatchId] = useState<number | null>(selectedBatchId);
  const [draftSubjectCode, setDraftSubjectCode] = useState(selectedSubjectCode);
  const [draftTimeSlot, setDraftTimeSlot] = useState(selectedTimeSlot || TIME_SLOTS[0]);
  const [isStarting, setIsStarting] = useState(false);

  // Sync draft defaults when batches/subjects first load (only while unlocked)
  useEffect(() => {
    if (isSessionLocked) return;
    if (draftBatchId == null && batches.length > 0) {
      setDraftBatchId(batches[0].batch_id);
    }
    if (!draftSubjectCode && allottedSubjects.length > 0) {
      setDraftSubjectCode(allottedSubjects[0].code);
    }
  }, [batches, allottedSubjects, draftBatchId, draftSubjectCode, isSessionLocked]);

  // Active in-session sub-tab (keeps faculty strictly inside this locked page)
  const [sessionTab, setSessionTab] = useState<'scanner' | 'present' | 'absent'>('scanner');
  const [rosterSearch, setRosterSearch] = useState('');
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const chosenDraftBatch = batches.find((b) => b.batch_id === draftBatchId) || null;
  const chosenDraftSubject = allottedSubjects.find((s) => s.code === draftSubjectCode) || null;

  const filteredPresent = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return presentRecords;
    return presentRecords.filter(
      (r) =>
        r.rollNumber.toLowerCase().includes(q) ||
        r.studentName.toLowerCase().includes(q)
    );
  }, [presentRecords, rosterSearch]);

  const filteredAbsent = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return absentRecords;
    return absentRecords.filter(
      (r) =>
        r.rollNumber.toLowerCase().includes(q) ||
        r.studentName.toLowerCase().includes(q)
    );
  }, [absentRecords, rosterSearch]);

  const handleStartSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftDate || !draftSubjectCode || !draftTimeSlot) return;
    if (batches.length > 0 && draftBatchId == null) return;

    setIsStarting(true);
    const res = await startConfiguredSession({
      batchId: draftBatchId,
      subjectCode: draftSubjectCode,
      date: draftDate,
      timeSlot: draftTimeSlot,
    });
    setIsStarting(false);
    if (res.success) {
      setSessionTab('scanner');
      setRosterSearch('');
    }
  };

  const handleConfirmSubmit = async () => {
    setIsSubmitting(true);
    const ok = await submitAndResetAttendance();
    setIsSubmitting(false);
    if (ok) {
      setShowSubmitConfirm(false);
      onAfterSubmit();
    }
  };

  // =========================================================================
  // MODE A: SESSION SETUP (before starting — faculty selects Date/Batch/Subject/Slot)
  // =========================================================================
  if (!isSessionLocked) {
    return (
      <div className="flex flex-col gap-6 max-w-4xl mx-auto">
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-on-surface-variant hover:text-primary transition-colors self-start cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Faculty Dashboard</span>
          </button>

          <div>
            <h1 className="font-display text-[28px] sm:text-[34px] leading-[1.15] tracking-[-0.02em] font-semibold text-on-surface">
              Mark Attendance
            </h1>
          </div>
        </div>

        {/* Session Setup Form */}
        <form
          onSubmit={handleStartSession}
          className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 sm:p-8 flex flex-col gap-6"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Date */}
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-variant">
                <Calendar className="w-3.5 h-3.5 text-primary" />
                Date *
              </span>
              <input
                type="date"
                required
                value={draftDate}
                onChange={(e) => setDraftDate(e.target.value)}
                className="w-full rounded-lg bg-surface-container-low border border-outline-variant px-3.5 py-2.5 font-mono text-[13px] text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </label>

            {/* Batch */}
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-variant">
                <Users className="w-3.5 h-3.5 text-primary" />
                Batch *
              </span>
              <select
                required
                value={draftBatchId ?? ''}
                onChange={(e) => setDraftBatchId(e.target.value ? parseInt(e.target.value, 10) : null)}
                className="w-full rounded-lg bg-surface-container-low border border-outline-variant px-3.5 py-2.5 text-[14px] text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              >
                {batches.length > 0 ? (
                  batches.map((b) => (
                    <option key={b.batch_id} value={b.batch_id}>
                      {b.batch_name} ({b.batch_code}) — {b.student_count} students
                    </option>
                  ))
                ) : (
                  <option value="">All Enrolled Students</option>
                )}
              </select>
            </label>

            {/* Subject */}
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-variant">
                <BookOpen className="w-3.5 h-3.5 text-primary" />
                Allotted Subject *
              </span>
              <select
                required
                value={draftSubjectCode}
                onChange={(e) => setDraftSubjectCode(e.target.value)}
                className="w-full rounded-lg bg-surface-container-low border border-outline-variant px-3.5 py-2.5 text-[14px] text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              >
                {allottedSubjects.map((sub) => (
                  <option key={sub.code} value={sub.code}>
                    {sub.code} — {sub.name}
                  </option>
                ))}
              </select>
            </label>

            {/* Lecture Session / Time Slot */}
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-variant">
                <Clock className="w-3.5 h-3.5 text-primary" />
                Lecture Session *
              </span>
              <select
                required
                value={draftTimeSlot}
                onChange={(e) => setDraftTimeSlot(e.target.value)}
                className="w-full rounded-lg bg-surface-container-low border border-outline-variant px-3.5 py-2.5 font-mono text-[13px] text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Summary Confirmation Preview */}
          <div className="bg-surface-container-low border border-outline-variant rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
              <div>
                <span className="text-on-surface-variant">Batch: </span>
                <strong className="font-semibold text-on-surface">
                  {chosenDraftBatch ? `${chosenDraftBatch.batch_name} (${chosenDraftBatch.student_count} students)` : 'All Students'}
                </strong>
              </div>
              <div>
                <span className="text-on-surface-variant">Subject: </span>
                <strong className="font-mono font-semibold text-on-surface">
                  {chosenDraftSubject ? `${chosenDraftSubject.code}` : draftSubjectCode}
                </strong>
              </div>
              <div>
                <span className="text-on-surface-variant">Date: </span>
                <strong className="font-mono font-semibold text-on-surface">{draftDate}</strong>
              </div>
              <div>
                <span className="text-on-surface-variant">Slot: </span>
                <strong className="font-mono font-semibold text-on-surface">{draftTimeSlot}</strong>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-outline-variant">
            <button
              type="button"
              onClick={onBackHome}
              className="px-4 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-[13px] font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isStarting}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-primary text-on-primary text-[14px] font-medium hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {isStarting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4 fill-current" />
              )}
              <span>{isStarting ? 'Starting Session...' : 'Start Attendance Session'}</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  // =========================================================================
  // MODE B: LOCKED ACTIVE ATTENDANCE SESSION
  // (Navigation & batch changes are blocked until attendance is submitted!)
  // =========================================================================
  const lockedBatchName = selectedBatch?.batch_name || currentSession.batchName || currentSession.className;
  const lockedBatchCode = selectedBatch?.batch_code || currentSession.batchCode || currentSession.classId;

  return (
    <div className="flex flex-col gap-5">
      {/* Locked Dark Forest Session Header */}
      <section className="bg-inverse-surface text-inverse-on-surface rounded-xl p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-mono text-[11px] font-semibold uppercase">
                <Lock className="w-3 h-3" />
                Session Locked
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary text-on-secondary font-mono text-[11px] font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-on-secondary animate-pulse" />
                LIVE · {lockedBatchCode}
              </span>
            </div>

            <h1 className="font-headline text-[24px] sm:text-[26px] font-semibold leading-tight text-inverse-on-surface">
              {lockedBatchName}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-mono text-inverse-on-surface/80">
              <span>{currentSession.subjectCode} · {currentSession.subjectName}</span>
              <span>•</span>
              <span>{currentSession.date}</span>
              <span>•</span>
              <span>{selectedTimeSlot}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="px-4 py-2 rounded-lg bg-surface-container-lowest/10 border border-inverse-on-surface/15 text-center">
              <div className="font-mono text-[18px] font-semibold tabular-nums text-primary-container">
                {presentCount} / {totalStudentsCount}
              </div>
              <div className="text-[11px] text-inverse-on-surface/70">Present ({attendancePercentage}%)</div>
            </div>

            <button
              type="button"
              onClick={() => setShowSubmitConfirm(true)}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-secondary text-on-secondary text-[14px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Submit Attendance</span>
            </button>
          </div>
        </div>
      </section>

      {/* In-Session Sub-Tabs (no leaving the locked page) */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-container-lowest border border-outline-variant rounded-xl p-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSessionTab('scanner')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
              sessionTab === 'scanner'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            }`}
          >
            <ScanFace className="w-4 h-4" />
            <span>Live Camera Scanner</span>
          </button>

          <button
            type="button"
            onClick={() => setSessionTab('present')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
              sessionTab === 'present'
                ? 'bg-secondary text-on-secondary'
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>Present ({presentCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setSessionTab('absent')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
              sessionTab === 'absent'
                ? 'bg-error text-on-error'
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            }`}
          >
            <UserX className="w-4 h-4" />
            <span>Absent ({absentCount})</span>
          </button>
        </div>

        {sessionTab !== 'scanner' && (
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={rosterSearch}
              onChange={(e) => setRosterSearch(e.target.value)}
              placeholder="Search roll no or name..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant font-mono text-[12px] text-on-surface focus:outline-none focus:border-primary"
            />
          </div>
        )}
      </div>

      {/* Tab Content */}
      {sessionTab === 'scanner' && (
        <YoloScannerView
          lockedMode
          onOpenDetails={onOpenDetails}
          onOpenCorrectionModal={onOpenCorrectionModal}
        />
      )}

      {sessionTab === 'present' && (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
          {filteredPresent.length === 0 ? (
            <div className="p-10 text-center text-[13px] text-on-surface-variant">
              No students marked present yet in this session.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] text-left">
                <thead className="bg-surface-container-low border-b border-outline-variant text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                  <tr>
                    <th className="py-3 px-4">Roll No</th>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4">Method &amp; Match</th>
                    <th className="py-3 px-4">Time</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60">
                  {filteredPresent.map((rec) => {
                    const student = students.find((s) => s.id === rec.studentId);
                    const isFace = rec.method === 'face_recognition';
                    return (
                      <tr key={rec.id} className="hover:bg-surface-container-low/60">
                        <td className="py-3 px-4 font-mono font-medium text-on-surface">{rec.rollNumber}</td>
                        <td className="py-3 px-4 font-medium text-on-surface">{rec.studentName}</td>
                        <td className="py-3 px-4">
                          {isFace ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12px] font-medium bg-success-container text-on-success-container">
                              <ScanFace className="w-3.5 h-3.5" />
                              Face Match{rec.confidenceScore != null ? ` (${(rec.confidenceScore * 100).toFixed(1)}%)` : ''}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12px] font-medium bg-warning-container text-on-warning-container">
                              Manual Override
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-[12px] text-on-surface-variant">{rec.timestamp || '—'}</td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onOpenDetails(rec.studentId)}
                            className="p-1.5 text-on-surface-variant hover:text-on-surface rounded-lg cursor-pointer"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {student && (
                            <button
                              type="button"
                              onClick={() => onOpenCorrectionModal(student, 'mark_absent')}
                              className="ml-1 px-2.5 py-1 rounded-lg bg-error-container text-on-error-container text-[12px] font-medium hover:opacity-85 cursor-pointer"
                            >
                              Mark Absent
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {sessionTab === 'absent' && (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
          {filteredAbsent.length === 0 ? (
            <div className="p-10 text-center text-[13px] text-secondary font-medium">
              All students in {lockedBatchName} are marked present!
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[540px]">
              <table className="w-full text-[13px] text-left">
                <thead className="bg-surface-container-low border-b border-outline-variant text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant sticky top-0">
                  <tr>
                    <th className="py-3 px-4">Roll No</th>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4">Branch</th>
                    <th className="py-3 px-4 text-right">Manual Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60">
                  {filteredAbsent.map((rec) => {
                    const student = students.find((s) => s.id === rec.studentId);
                    return (
                      <tr key={rec.id} className="hover:bg-surface-container-low/60">
                        <td className="py-3 px-4 font-mono font-medium text-on-surface">{rec.rollNumber}</td>
                        <td className="py-3 px-4 font-medium text-on-surface">{rec.studentName}</td>
                        <td className="py-3 px-4 text-on-surface-variant">{student?.department || '—'}</td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {student && (
                            <button
                              type="button"
                              onClick={() => onOpenCorrectionModal(student, 'mark_present')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-secondary-container text-on-secondary-container text-[12px] font-medium hover:opacity-85 border border-outline-variant cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5 text-secondary" />
                              Mark Present
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Submit Attendance Confirmation Modal */}
      {showSubmitConfirm && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl max-w-md w-full p-6 shadow-2xl flex flex-col gap-4">
            <div>
              <h3 className="font-headline text-[20px] font-semibold text-on-surface">
                Submit &amp; Seal Attendance?
              </h3>
              <p className="text-[13px] text-on-surface-variant mt-1">
                Submitting will permanently save this attendance session in MySQL, mark remaining unmarked students as <strong>Absent</strong>, and unlock navigation.
              </p>
            </div>

            <div className="bg-surface-container-low border border-outline-variant rounded-lg p-4 grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="font-headline text-[22px] font-semibold text-on-surface tabular-nums">{totalStudentsCount}</div>
                <div className="text-[11px] text-on-surface-variant uppercase">Total</div>
              </div>
              <div>
                <div className="font-headline text-[22px] font-semibold text-secondary tabular-nums">{presentCount}</div>
                <div className="text-[11px] text-on-surface-variant uppercase">Present</div>
              </div>
              <div>
                <div className="font-headline text-[22px] font-semibold text-error tabular-nums">{absentCount}</div>
                <div className="text-[11px] text-on-surface-variant uppercase">Absent</div>
              </div>
            </div>

            <div className="text-[12px] font-mono text-on-surface-variant">
              {lockedBatchName} · {currentSession.subjectCode} · {currentSession.date}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowSubmitConfirm(false)}
                className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] font-medium text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleConfirmSubmit}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-secondary text-on-secondary text-[13px] font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>{isSubmitting ? 'Submitting...' : 'Confirm & Submit'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
