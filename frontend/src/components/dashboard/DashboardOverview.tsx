import React, { useState, useMemo } from 'react';
import { useAttendance } from '../../context/AttendanceContext';
import { Student } from '../../types/attendance';
import {
  Users,
  Layers,
  ClipboardCheck,
  Percent,
  ScanFace,
  Settings,
  ArrowRight,
  Search,
  Calendar,
  BookOpen,
} from 'lucide-react';

interface DashboardOverviewProps {
  onNavigate: (tab: string) => void;
  onOpenDetails: (studentId: string) => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  onNavigate,
  onOpenDetails,
}) => {
  const {
    currentTeacher,
    batches,
    allottedSubjects,
    students,
    recentSessions,
    selectedDate,
  } = useAttendance();

  const [searchRollInput, setSearchRollInput] = useState('');
  const [searchedStudent, setSearchedStudent] = useState<Student | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const handleRollSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const query = searchRollInput.trim().toLowerCase();
    if (!query) {
      setSearchedStudent(null);
      setHasSearched(false);
      return;
    }
    const found = students.find(
      (s) =>
        s.rollNumber.toLowerCase() === query ||
        s.id.toLowerCase() === query ||
        s.rollNumber.toLowerCase().includes(query)
    );
    setSearchedStudent(found || null);
    setHasSearched(true);
  };

  const todayPostedCount = useMemo(
    () => recentSessions.filter((s) => s.date === selectedDate).length,
    [recentSessions, selectedDate]
  );

  const avgAttendanceRate = useMemo(() => {
    if (recentSessions.length === 0) return '0.0';
    const sum = recentSessions.reduce((acc, s) => acc + Number(s.attendance_rate || 0), 0);
    return (sum / recentSessions.length).toFixed(1);
  }, [recentSessions]);

  return (
    <div className="flex flex-col gap-6">
      {/* Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <h1 className="font-display text-[28px] sm:text-[36px] leading-[1.15] tracking-[-0.02em] font-semibold text-on-surface">
          Welcome back, {currentTeacher?.name || 'Faculty'}
        </h1>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant self-start sm:self-auto shrink-0">
          <Calendar className="w-3.5 h-3.5 text-primary" />
          <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
            {selectedDate}
          </span>
        </div>
      </div>

      {/* 1. Summary KPI Row FIRST */}
      <section
        aria-label="Faculty overview metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch"
      >
        <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-variant">
              Active Batches
            </span>
            <Layers className="w-[18px] h-[18px] text-primary" />
          </header>
          <div className="flex items-baseline justify-between">
            <span className="font-headline text-[34px] leading-none font-semibold tabular-nums text-on-surface">
              {batches.length}
            </span>
            <span className="text-[12px] text-on-surface-variant">batches</span>
          </div>
        </article>

        <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-variant">
              Total Students
            </span>
            <Users className="w-[18px] h-[18px] text-on-surface-variant" />
          </header>
          <div className="flex items-baseline justify-between">
            <span className="font-headline text-[34px] leading-none font-semibold tabular-nums text-on-surface">
              {students.length}
            </span>
            <span className="text-[12px] text-on-surface-variant">enrolled</span>
          </div>
        </article>

        <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-variant">
              Posted Sessions
            </span>
            <ClipboardCheck className="w-[18px] h-[18px] text-secondary" />
          </header>
          <div className="flex items-baseline justify-between">
            <span className="font-headline text-[34px] leading-none font-semibold tabular-nums text-secondary">
              {recentSessions.length}
            </span>
            <span className="text-[12px] text-on-surface-variant">
              {todayPostedCount} today
            </span>
          </div>
        </article>

        <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-variant">
              Avg Attendance
            </span>
            <Percent className="w-[18px] h-[18px] text-primary" />
          </header>
          <div className="flex items-baseline justify-between">
            <span className="font-headline text-[34px] leading-none font-semibold tabular-nums text-on-surface">
              {avgAttendanceRate}%
            </span>
            <span className="text-[12px] text-on-surface-variant">average</span>
          </div>
        </article>
      </section>

      {/* 2. Separate Action Cards */}
      <section
        aria-label="Primary faculty actions"
        className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch"
      >
        {/* Mark Attendance */}
        <div className="bg-inverse-surface text-inverse-on-surface rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-secondary text-on-secondary flex items-center justify-center shrink-0">
              <ScanFace className="w-6 h-6" />
            </div>
            <h2 className="font-headline text-[22px] leading-snug font-semibold text-inverse-on-surface">
              Mark Attendance
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('mark_attendance')}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-secondary text-on-secondary text-[14px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
          >
            <span>Open Attendance Session</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* View Posted Attendance */}
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <ClipboardCheck className="w-6 h-6" />
            </div>
            <h2 className="font-headline text-[22px] leading-snug font-semibold text-on-surface">
              View Posted Attendance
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('posted_attendance')}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-on-primary text-[14px] font-medium hover:opacity-90 transition-opacity cursor-pointer"
          >
            <span>View Posted Registers</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Allotted Subjects (Separate Card) */}
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-lg bg-surface-container text-primary flex items-center justify-center border border-outline-variant shrink-0">
                <BookOpen className="w-6 h-6" />
              </div>
              <h2 className="font-headline text-[22px] leading-snug font-semibold text-on-surface">
                Allotted Subjects
              </h2>
            </div>
            <span className="font-mono text-[12px] font-semibold px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container">
              {allottedSubjects.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('subjects')}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface text-[14px] font-medium hover:bg-surface-container transition-colors cursor-pointer"
          >
            <span>View Subjects</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Profile (Separate Card) */}
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-surface-container text-primary flex items-center justify-center border border-outline-variant shrink-0">
              <Settings className="w-6 h-6" />
            </div>
            <h2 className="font-headline text-[22px] leading-snug font-semibold text-on-surface">
              Profile
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface text-[14px] font-medium hover:bg-surface-container transition-colors cursor-pointer"
          >
            <span>Open Profile</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* 3. Quick Student Lookup */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-[20px] font-semibold text-on-surface">
            Quick Student Lookup
          </h2>
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-surface-container text-on-surface-variant font-mono text-[12px] font-medium">
            {students.length} Students
          </span>
        </div>

        <form onSubmit={handleRollSearch} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <label className="flex-1 relative flex items-center">
            <span className="sr-only">Student roll number</span>
            <Search className="w-[18px] h-[18px] text-on-surface-variant absolute left-3 pointer-events-none" />
            <input
              type="search"
              placeholder="Enter student roll number (e.g. 25951A0501)..."
              value={searchRollInput}
              onChange={(e) => setSearchRollInput(e.target.value)}
              className="w-full rounded-lg bg-surface-container-low border border-outline-variant pl-10 pr-4 py-2.5 font-mono text-[13px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </label>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-on-primary text-[14px] font-medium hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>Search</span>
          </button>
          {hasSearched && (
            <button
              type="button"
              onClick={() => {
                setSearchRollInput('');
                setSearchedStudent(null);
                setHasSearched(false);
              }}
              className="px-4 py-2.5 rounded-lg bg-surface-container text-on-surface-variant border border-outline-variant text-[13px] font-medium cursor-pointer"
            >
              Clear
            </button>
          )}
        </form>

        {hasSearched && (
          <div className="rounded-lg bg-surface-container-low border border-outline-variant p-4">
            {searchedStudent ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src={searchedStudent.avatarUrl || `/api/students/${searchedStudent.id}/photo`}
                    alt={searchedStudent.name}
                    className="w-11 h-11 rounded-full object-cover border border-outline-variant shrink-0"
                    onError={(e) => {
                      const t = e.currentTarget;
                      if (!t.dataset.fb) {
                        t.dataset.fb = '1';
                        t.src = `/api/students/${searchedStudent.id}/photo`;
                      }
                    }}
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-semibold text-on-surface">{searchedStudent.name}</span>
                      <span className="font-mono text-[12px] px-2 py-0.5 rounded bg-primary-container text-on-primary-container">
                        {searchedStudent.rollNumber}
                      </span>
                    </div>
                    <p className="text-[12px] text-on-surface-variant mt-0.5">
                      {searchedStudent.department || '—'} · Sec {searchedStudent.section || '—'}
                      {(searchedStudent.batchCodes || []).length > 0 ? ` · Batch ${searchedStudent.batchCodes!.join(', ')}` : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenDetails(searchedStudent.id)}
                  className="px-3.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-[12px] font-medium text-on-surface hover:bg-surface-container cursor-pointer shrink-0"
                >
                  View Profile
                </button>
              </div>
            ) : (
              <div className="text-center py-2 text-[13px] text-on-surface-variant">
                No student found matching &ldquo;<strong className="font-mono text-on-surface">{searchRollInput}</strong>&rdquo;.
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
