import React from 'react';
import { useAttendance } from '../../context/AttendanceContext';
import { BookOpen, ArrowRight, Layers } from 'lucide-react';

interface AllottedSubjectsViewProps {
  onStartAttendance: () => void;
}

export const AllottedSubjectsView: React.FC<AllottedSubjectsViewProps> = ({
  onStartAttendance,
}) => {
  const { allottedSubjects, batches } = useAttendance();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-[28px] sm:text-[34px] leading-[1.15] tracking-[-0.02em] font-semibold text-on-surface">
          Allotted Subjects
        </h1>
        <span className="font-mono text-[12px] font-medium px-3 py-1 rounded-full bg-primary-container text-on-primary-container">
          {allottedSubjects.length} Subjects
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {allottedSubjects.map((sub) => (
          <div
            key={sub.code}
            className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col justify-between gap-5"
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center">
                  <BookOpen className="w-5 h-5" />
                </div>
                <span className="font-mono text-[12px] font-semibold px-2.5 py-1 rounded-full bg-surface-container text-on-surface">
                  {sub.code}
                </span>
              </div>
              <h2 className="font-headline text-[19px] font-semibold text-on-surface">
                {sub.name}
              </h2>
            </div>

            <button
              type="button"
              onClick={onStartAttendance}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-[13px] font-medium text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
            >
              <span>Mark Attendance</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {batches.length > 0 && (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary" />
            <h2 className="font-headline text-[18px] font-semibold text-on-surface">
              Available Batches
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {batches.map((b) => (
              <span
                key={b.batch_id}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant text-[12px] font-medium text-on-surface"
              >
                <span className="font-mono font-semibold text-primary">{b.batch_code}</span>
                <span className="text-on-surface-variant">({b.student_count})</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
