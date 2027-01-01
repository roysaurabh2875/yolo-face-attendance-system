import React from 'react';
import { useAttendance } from '../../context/AttendanceContext';
import {
  LayoutDashboard,
  ScanFace,
  ClipboardCheck,
  BookOpen,
  SlidersHorizontal,
  X,
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  isOpen,
  onClose,
}) => {
  const { isSessionLocked, addToast } = useAttendance();

  const navItems = [
    {
      id: 'dashboard',
      label: 'Home Dashboard',
      icon: LayoutDashboard,
      badge: null,
      badgeClass: '',
    },
    {
      id: 'mark_attendance',
      label: 'Mark Attendance',
      icon: ScanFace,
      badge: isSessionLocked ? 'LIVE' : null,
      badgeClass: 'bg-secondary text-on-secondary animate-pulse',
    },
    {
      id: 'posted_attendance',
      label: 'Posted Attendance',
      icon: ClipboardCheck,
      badge: null,
      badgeClass: '',
    },
    {
      id: 'subjects',
      label: 'Allotted Subjects',
      icon: BookOpen,
      badge: null,
      badgeClass: '',
    },
    {
      id: 'settings',
      label: 'Profile',
      icon: SlidersHorizontal,
      badge: null,
      badgeClass: '',
    },
  ];

  const handleNavClick = (id: string) => {
    if (isSessionLocked && id !== 'mark_attendance') {
      addToast(
        'warning',
        'Finish Current Attendance',
        'Please submit the active attendance session before opening another page.'
      );
      return;
    }
    setActiveTab(id);
    onClose();
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-inverse-surface/40 z-40 lg:hidden backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Persistent Editorial Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 lg:z-20 w-72 shrink-0 h-full lg:h-screen bg-surface-container-low border-r border-outline-variant flex flex-col p-6 gap-6 transition-transform duration-200 ease-out overflow-y-auto ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Identity */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-primary text-on-primary flex items-center justify-center shrink-0">
              <span className="font-headline text-[16px] font-semibold tracking-tight">CV</span>
            </div>
            <div className="flex flex-col leading-tight min-w-0">
              <span className="font-headline text-[16px] font-semibold text-on-surface truncate">
                CollegeVision
              </span>
              <span className="text-[13px] text-on-surface-variant truncate">
                Faculty Attendance
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="lg:hidden p-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded-lg"
            aria-label="Close sidebar menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Primary Navigation */}
        <nav aria-label="Faculty console navigation" className="flex flex-col gap-1 pt-4 border-t border-outline-variant">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-[14px] font-medium transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge && (
                  <span
                    className={`inline-flex items-center justify-center px-2 py-0.5 rounded-full font-mono text-[11px] font-semibold tabular-nums ${item.badgeClass}`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>
    </>
  );
};
