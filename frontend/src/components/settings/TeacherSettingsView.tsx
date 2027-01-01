import React, { useState } from 'react';
import { useAttendance } from '../../context/AttendanceContext';
import {
  ShieldCheck,
  CheckCircle2,
  GraduationCap,
  Building,
  Mail,
  Phone,
  BadgeCheck,
} from 'lucide-react';

export const TeacherSettingsView: React.FC = () => {
  const { currentTeacher } = useAttendance();
  const [imgError, setImgError] = useState(false);

  const displayName = currentTeacher?.name || 'Faculty Member';
  const initials = displayName
    .replace(/^Dr\.\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'FC';

  return (
    <div className="max-w-lg mx-auto">
      <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-4 pb-5 border-b border-outline-variant">
          {currentTeacher?.avatarUrl && !imgError ? (
            <img
              src={currentTeacher.avatarUrl}
              alt={displayName}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-16 h-16 rounded-full object-cover border border-outline-variant shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-primary text-on-primary font-headline font-semibold text-xl flex items-center justify-center shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-headline text-[20px] font-semibold text-on-surface truncate">
              {displayName}
            </h1>
            <p className="text-[13px] text-primary font-medium">
              {currentTeacher?.designation || 'Assistant Professor'}
            </p>
            <p className="text-[12px] text-on-surface-variant mt-0.5">
              {currentTeacher?.department || 'Computer Science & Engineering'}
            </p>
          </div>
        </div>

        <div className="space-y-3 text-[13px]">
          <div className="flex items-center justify-between gap-4 py-1.5 border-b border-outline-variant/60">
            <span className="text-on-surface-variant flex items-center gap-2">
              <BadgeCheck className="w-4 h-4 text-outline shrink-0" /> Employee ID:
            </span>
            <span className="font-mono font-medium text-on-surface">
              {currentTeacher?.employeeId || 'EMP-2026-089'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 py-1.5 border-b border-outline-variant/60">
            <span className="text-on-surface-variant flex items-center gap-2">
              <Mail className="w-4 h-4 text-outline shrink-0" /> Official Email:
            </span>
            <span className="font-mono text-on-surface text-[12px] truncate">
              {currentTeacher?.email || 'faculty@collegevision.edu'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 py-1.5 border-b border-outline-variant/60">
            <span className="text-on-surface-variant flex items-center gap-2">
              <Building className="w-4 h-4 text-outline shrink-0" /> Faculty Office:
            </span>
            <span className="text-on-surface font-medium text-right">
              {currentTeacher?.office || 'Block B, Room 304, CS Wing'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 py-1.5 border-b border-outline-variant/60">
            <span className="text-on-surface-variant flex items-center gap-2">
              <Phone className="w-4 h-4 text-outline shrink-0" /> Phone:
            </span>
            <span className="font-mono text-on-surface">
              {currentTeacher?.phone || '+91 98765 43210'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 py-1.5 border-b border-outline-variant/60">
            <span className="text-on-surface-variant flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-outline shrink-0" /> Security Clearance:
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-secondary">
              <ShieldCheck className="w-4 h-4" />
              FACULTY_TEACHER
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 py-1.5">
            <span className="text-on-surface-variant flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-outline shrink-0" /> Account Status:
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[12px] font-medium bg-success-container text-on-success-container">
              <CheckCircle2 className="w-3.5 h-3.5 text-secondary" /> Active
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
