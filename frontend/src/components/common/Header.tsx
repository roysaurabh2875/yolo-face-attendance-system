import React from 'react';
import { useAttendance } from '../../context/AttendanceContext';
import { LogOut, Menu } from 'lucide-react';

interface HeaderProps {
  onToggleMobileMenu?: () => void;
  activeTab: string;
}

export const Header: React.FC<HeaderProps> = ({ onToggleMobileMenu, activeTab }) => {
  const { currentTeacher, logout, sessionStatus, isSessionLocked, backendConnected, addToast } = useAttendance();

  const getPageTitle = (tab: string) => {
    switch (tab) {
      case 'dashboard': return 'Home Dashboard';
      case 'mark_attendance': return 'Mark Attendance';
      case 'present': return 'Present Students';
      case 'absent': return 'Absent Students';
      case 'scanner': return 'Live Face Scanner';
      case 'posted_attendance':
      case 'reports': return 'Posted Attendance';
      case 'subjects': return 'Allotted Subjects';
      case 'settings': return 'Profile';
      default: return 'Faculty Dashboard';
    }
  };

  const handleLogoutClick = () => {
    logout();
  };

  return (
    <header className="sticky top-0 z-30 bg-surface-container-lowest border-b border-outline-variant px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
      {/* Left: Mobile Menu + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleMobileMenu}
          className="lg:hidden p-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded-lg transition-colors"
          aria-label="Open sidebar menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <span className="text-on-surface-variant hidden sm:inline">Academic Year 2026–27</span>
          <span className="text-on-surface-variant hidden sm:inline" aria-hidden="true">/</span>
          <span className="font-medium text-on-surface text-[14px]">{getPageTitle(activeTab)}</span>
        </div>
      </div>

      {/* Right: Status Pills + Faculty Profile & Logout */}
      <div className="flex flex-wrap items-center gap-3 sm:gap-4 shrink-0">
        <div className="hidden md:flex flex-wrap items-center gap-2">
          <span
            role="status"
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-medium ${
              sessionStatus === 'in_progress'
                ? 'bg-success-container text-on-success-container'
                : sessionStatus === 'finalized'
                ? 'bg-surface-container text-on-surface-variant'
                : 'bg-warning-container text-on-warning-container'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                sessionStatus === 'in_progress'
                  ? 'bg-success animate-pulse'
                  : sessionStatus === 'finalized'
                  ? 'bg-outline'
                  : 'bg-warning'
              }`}
              aria-hidden="true"
            />
            <span>
              {sessionStatus === 'in_progress'
                ? 'Scanner Live'
                : sessionStatus === 'finalized'
                ? 'Session Finalized'
                : 'Session Ready'}
            </span>
          </span>

          <span
            role="status"
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-medium ${
              backendConnected
                ? 'bg-success-container text-on-success-container'
                : 'bg-surface-container text-on-surface-variant'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                backendConnected ? 'bg-success' : 'bg-warning animate-ping'
              }`}
              aria-hidden="true"
            />
            <span>{backendConnected ? 'Backend: Online' : 'Backend: Connecting...'}</span>
            {backendConnected && (
              <span className="font-mono text-[12px]">(:8000)</span>
            )}
          </span>
        </div>

        {currentTeacher ? (
          <div className="flex items-center gap-3 sm:gap-4 sm:pl-4 sm:border-l sm:border-outline-variant">
            <div className="flex items-center gap-2.5">
              {currentTeacher.avatarUrl ? (
                <img
                  src={currentTeacher.avatarUrl}
                  alt={currentTeacher.name}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border border-outline-variant shrink-0"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center font-semibold text-xs border border-outline-variant shrink-0">
                  {currentTeacher.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                </div>
              )}
              <div className="hidden sm:flex flex-col leading-tight">
                <span className="text-[14px] font-medium text-on-surface">
                  {currentTeacher.name}
                </span>
                <span className="text-[12px] text-secondary">
                  Verified Faculty
                </span>
              </div>
            </div>

            <button
              onClick={handleLogoutClick}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-surface-container-lowest text-on-surface border border-outline-variant text-[12px] font-medium transition-colors duration-150 hover:bg-surface-container-low hover:border-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap shrink-0 cursor-pointer"
              title="Logout from Faculty Portal"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        ) : (
          <div className="text-xs text-on-surface-variant font-medium">Guest Mode</div>
        )}
      </div>
    </header>
  );
};
