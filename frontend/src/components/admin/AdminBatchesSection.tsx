import React, { useState, useMemo } from 'react';
import { Batch, Student } from '../../types/attendance';
import { api } from '../../services/api';
import {
  Layers,
  Plus,
  Search,
  Users,
  Edit2,
  Trash2,
  X,
  Check,
  CheckSquare,
  Square,
  Filter,
  AlertCircle,
  Loader2,
  Eye,
  Sparkles,
} from 'lucide-react';

interface AdminBatchesSectionProps {
  batches: Batch[];
  students: Student[];
  onRefresh: () => Promise<void> | void;
  addToast: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
}

export const AdminBatchesSection: React.FC<AdminBatchesSectionProps> = ({
  batches,
  students,
  onRefresh,
  addToast,
}) => {
  const [searchBatch, setSearchBatch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null);
  const [loadingModal, setLoadingModal] = useState(false);
  const [saving, setSaving] = useState(false);

  // Batch form fields
  const [batchCode, setBatchCode] = useState('');
  const [batchName, setBatchName] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Student picker filters
  const [studentQuery, setStudentQuery] = useState('');
  const [filterBranch, setFilterBranch] = useState('ALL');
  const [filterSection, setFilterSection] = useState('ALL');
  const [filterBatch, setFilterBatch] = useState('ALL');
  const [showSelectedOnly, setShowSelectedOnly] = useState(false);
  const [rangeStart, setRangeStart] = useState('');
  const [rangeEnd, setRangeEnd] = useState('');
  const [showAllPickerRows, setShowAllPickerRows] = useState(false);

  // Quick view modal
  const [viewingBatch, setViewingBatch] = useState<{ batch: Batch; members: Student[] } | null>(null);
  const [loadingView, setLoadingView] = useState(false);
  const [viewSearch, setViewSearch] = useState('');

  // Derived filter options from actual student data
  const branches = useMemo(() => {
    const s = new Set<string>();
    students.forEach((st) => {
      if (st.department) s.add(st.department);
    });
    return Array.from(s).sort();
  }, [students]);

  const sections = useMemo(() => {
    const s = new Set<string>();
    students.forEach((st) => {
      if (st.section) s.add(st.section);
    });
    return Array.from(s).sort();
  }, [students]);

  const filteredBatches = useMemo(() => {
    const q = searchBatch.trim().toLowerCase();
    if (!q) return batches;
    return batches.filter(
      (b) =>
        b.batch_code.toLowerCase().includes(q) ||
        b.batch_name.toLowerCase().includes(q) ||
        (b.description || '').toLowerCase().includes(q)
    );
  }, [batches, searchBatch]);

  const sortedRollNumbers = useMemo(() => {
    return Array.from(new Set(students.map((s) => s.rollNumber))).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true })
    );
  }, [students]);

  const filteredPickerStudents = useMemo(() => {
    const rawQuery = studentQuery.trim().toLowerCase();
    // Support multi-term search separated by commas, semicolons, or newlines
    const multiTerms = rawQuery
      .split(/[,;\n]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    return students.filter((st) => {
      if (showSelectedOnly && !selectedIds.has(st.id)) return false;
      if (filterBranch !== 'ALL' && (st.department || '') !== filterBranch) return false;
      if (filterSection !== 'ALL' && (st.section || '') !== filterSection) return false;
      if (filterBatch === 'UNASSIGNED') {
        if (st.batchCodes && st.batchCodes.length > 0) return false;
      } else if (filterBatch !== 'ALL') {
        if (!(st.batchCodes || []).includes(filterBatch)) return false;
      }
      if (multiTerms.length > 0) {
        const roll = st.rollNumber.toLowerCase();
        const name = st.name.toLowerCase();
        const dept = (st.department || '').toLowerCase();
        return multiTerms.some(
          (term) => roll.includes(term) || name.includes(term) || dept.includes(term)
        );
      }
      return true;
    });
  }, [students, studentQuery, filterBranch, filterSection, filterBatch, showSelectedOnly, selectedIds]);

  const rangeBounds = useMemo(() => {
    const start = rangeStart.trim().toUpperCase();
    const end = rangeEnd.trim().toUpperCase();
    if (!start || !end) return null;
    const lo = start <= end ? start : end;
    const hi = start <= end ? end : start;
    return { lo, hi };
  }, [rangeStart, rangeEnd]);

  const rangeMatchedStudents = useMemo(() => {
    if (!rangeBounds) return [];
    const { lo, hi } = rangeBounds;
    return students.filter((s) => {
      const r = s.rollNumber.toUpperCase();
      return r >= lo && r <= hi;
    });
  }, [students, rangeBounds]);

  const allFilteredSelected = useMemo(() => {
    return (
      filteredPickerStudents.length > 0 &&
      filteredPickerStudents.every((s) => selectedIds.has(s.id))
    );
  }, [filteredPickerStudents, selectedIds]);

  const openCreateModal = () => {
    setEditingBatch(null);
    setBatchCode('');
    setBatchName('');
    setDescription('');
    setIsActive(true);
    setSelectedIds(new Set());
    setStudentQuery('');
    setFilterBranch('ALL');
    setFilterSection('ALL');
    setFilterBatch('ALL');
    setShowSelectedOnly(false);
    setRangeStart('');
    setRangeEnd('');
    setShowAllPickerRows(false);
    setShowModal(true);
  };

  const openEditModal = async (batch: Batch) => {
    setEditingBatch(batch);
    setBatchCode(batch.batch_code);
    setBatchName(batch.batch_name);
    setDescription(batch.description || '');
    setIsActive(batch.is_active);
    setStudentQuery('');
    setFilterBranch('ALL');
    setFilterSection('ALL');
    setFilterBatch('ALL');
    setShowSelectedOnly(false);
    setRangeStart('');
    setRangeEnd('');
    setShowAllPickerRows(false);
    setShowModal(true);
    setLoadingModal(true);

    try {
      const detail = await api.getAdminBatchDetail(batch.batch_id);
      setSelectedIds(new Set<string>(detail?.student_ids || []));
    } catch (err: any) {
      addToast('error', 'Failed to load batch members', err.message);
      setSelectedIds(new Set());
    } finally {
      setLoadingModal(false);
    }
  };

  const openViewModal = async (batch: Batch) => {
    setLoadingView(true);
    setViewSearch('');
    setViewingBatch({ batch, members: [] });
    try {
      const detail = await api.getAdminBatchDetail(batch.batch_id);
      setViewingBatch({
        batch,
        members: detail?.students || [],
      });
    } catch (err: any) {
      addToast('error', 'Could not load batch roster', err.message);
      setViewingBatch(null);
    } finally {
      setLoadingView(false);
    }
  };

  const toggleStudent = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllFiltered = () => {
    if (filteredPickerStudents.length === 0) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredPickerStudents.forEach((s) => next.add(s.id));
      return next;
    });
    addToast('success', 'Students Added', `Selected ${filteredPickerStudents.length} matching student(s).`);
  };

  const selectAllStudents = () => {
    if (students.length === 0) return;
    setSelectedIds(new Set(students.map((s) => s.id)));
    addToast('success', 'All Students Added', `Selected all ${students.length} student(s).`);
  };

  const deselectFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredPickerStudents.forEach((s) => next.delete(s.id));
      return next;
    });
  };

  const addRollRange = () => {
    if (!rangeBounds) {
      addToast('warning', 'Enter both roll numbers', 'Provide a start and end roll number.');
      return;
    }
    const { lo, hi } = rangeBounds;
    if (rangeMatchedStudents.length === 0) {
      addToast('warning', 'No matching students', `No students found between ${lo} and ${hi}.`);
      return;
    }
    setSelectedIds((prev) => {
      const next = new Set(prev);
      rangeMatchedStudents.forEach((s) => next.add(s.id));
      return next;
    });
    addToast('success', 'Range Added', `Added ${rangeMatchedStudents.length} student(s) from ${lo} to ${hi}.`);
  };

  const removeRollRange = () => {
    if (!rangeBounds || rangeMatchedStudents.length === 0) return;
    const { lo, hi } = rangeBounds;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      rangeMatchedStudents.forEach((s) => next.delete(s.id));
      return next;
    });
    addToast('info', 'Range Removed', `Removed ${rangeMatchedStudents.length} student(s) from ${lo} to ${hi}.`);
  };

  const handleSaveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchCode.trim() || !batchName.trim()) {
      addToast('error', 'Missing Fields', 'Batch Code and Batch Name are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        batch_code: batchCode.trim().toUpperCase(),
        batch_name: batchName.trim(),
        description: description.trim(),
        student_ids: Array.from(selectedIds),
      };
      if (editingBatch) {
        const res = await api.updateAdminBatch(editingBatch.batch_id, {
          ...payload,
          is_active: isActive,
        });
        addToast('success', 'Batch Updated', res.message || `Updated ${payload.batch_name}`);
      } else {
        const res = await api.createAdminBatch(payload);
        addToast('success', 'Batch Created', res.message || `Created ${payload.batch_name}`);
      }
      setShowModal(false);
      await onRefresh();
    } catch (err: any) {
      addToast('error', 'Save Failed', err.message || 'Could not save batch.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBatch = async (batch: Batch) => {
    if (
      !window.confirm(
        `Delete batch "${batch.batch_name}" (${batch.batch_code})? Students themselves will NOT be deleted, only the batch grouping.`
      )
    ) {
      return;
    }
    try {
      const res = await api.deleteAdminBatch(batch.batch_id);
      addToast('info', 'Batch Deleted', res.message);
      await onRefresh();
    } catch (err: any) {
      addToast('error', 'Delete Failed', err.message);
    }
  };

  const filteredViewMembers = useMemo(() => {
    if (!viewingBatch) return [];
    const q = viewSearch.trim().toLowerCase();
    if (!q) return viewingBatch.members;
    return viewingBatch.members.filter(
      (m) =>
        m.rollNumber.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        (m.department || '').toLowerCase().includes(q)
    );
  }, [viewingBatch, viewSearch]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-amber-400" />
            Batch Management & Student Grouping
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Create custom batches by selecting students individually, by branch/section, or by roll number range. Faculty can choose any batch to scan & post attendance.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white shadow-md transition-colors shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Batch</span>
        </button>
      </div>

      {/* Summary & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchBatch}
            onChange={(e) => setSearchBatch(e.target.value)}
            placeholder="Search batches by code or name..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
          />
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-300">
          <span className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 font-mono">
            {batches.length} Batches
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 font-mono">
            {students.length} Total Students
          </span>
        </div>
      </div>

      {/* Batch Cards Grid */}
      {filteredBatches.length === 0 ? (
        <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-12 text-center space-y-3">
          <Layers className="w-10 h-10 text-slate-500 mx-auto" />
          <p className="text-sm font-bold text-white">No batches found</p>
          <p className="text-xs text-slate-400">
            Click "Create New Batch" to group students into attendance batches.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredBatches.map((batch) => (
            <div
              key={batch.batch_id}
              className="bg-slate-800/90 border border-slate-700/80 hover:border-amber-500/40 rounded-2xl p-5 flex flex-col justify-between transition-all shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono text-xs font-bold">
                      {batch.batch_code}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        batch.is_active
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-slate-700 text-slate-400'
                      }`}
                    >
                      {batch.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-white bg-slate-900/70 px-2.5 py-1 rounded-lg border border-slate-700">
                    <Users className="w-3.5 h-3.5 text-blue-400" />
                    {batch.student_count}
                  </div>
                </div>

                <h3 className="text-sm font-bold text-white mt-3">{batch.batch_name}</h3>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2 min-h-[32px]">
                  {batch.description || 'Custom student batch for attendance tracking.'}
                </p>
              </div>

              <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-700/70">
                <button
                  onClick={() => openViewModal(batch)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-700/70 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Roster
                </button>
                <button
                  onClick={() => openEditModal(batch)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 transition-colors cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit / Students
                </button>
                <button
                  onClick={() => handleDeleteBatch(batch)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                  title="Delete Batch"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ================================================================= */}
      {/* CREATE / EDIT BATCH MODAL WITH MULTI-SELECT STUDENT PICKER        */}
      {/* ================================================================= */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  {editingBatch
                    ? `Edit Batch: ${editingBatch.batch_name} (${editingBatch.batch_code})`
                    : 'Create New Attendance Batch'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Select students to include in this batch. Changes apply immediately to the Faculty portal.
                </p>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSaveBatch} className="flex-1 flex flex-col overflow-hidden">
              <div className="p-5 border-b border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-3 shrink-0 bg-slate-900/80">
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                    Batch Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={batchCode}
                    onChange={(e) => setBatchCode(e.target.value)}
                    placeholder="e.g. C1 or LAB-A"
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white font-mono uppercase focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                    Batch Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={batchName}
                    onChange={(e) => setBatchName(e.target.value)}
                    placeholder="e.g. MERN Lab Batch C1"
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Optional notes about schedule or cohort..."
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                {editingBatch && (
                  <div className="sm:col-span-12 flex items-center gap-2 pt-1">
                    <input
                      id="batch-active-toggle"
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="rounded border-slate-600 bg-slate-800 text-amber-500"
                    />
                    <label htmlFor="batch-active-toggle" className="text-xs text-slate-300">
                      Active (visible to faculty for attendance)
                    </label>
                  </div>
                )}
              </div>

              {/* Picker Filter Bar */}
              <div className="px-5 py-3 bg-slate-950/60 border-b border-slate-800 space-y-2.5 shrink-0">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={studentQuery}
                      onChange={(e) => setStudentQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          selectAllFiltered();
                        }
                      }}
                      placeholder="Search roll number, name, or comma-separated list..."
                      className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                    />
                    {studentQuery && (
                      <button
                        type="button"
                        onClick={() => setStudentQuery('')}
                        title="Clear search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {studentQuery.trim() && (
                    <button
                      type="button"
                      onClick={selectAllFiltered}
                      disabled={filteredPickerStudents.length === 0}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 text-emerald-200 border border-emerald-500/40 text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      + Add Search ({filteredPickerStudents.length})
                    </button>
                  )}
                  <select
                    value={filterBranch}
                    onChange={(e) => setFilterBranch(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-200"
                  >
                    <option value="ALL">All Branches</option>
                    {branches.map((br) => (
                      <option key={br} value={br}>
                        {br}
                      </option>
                    ))}
                  </select>
                  <select
                    value={filterSection}
                    onChange={(e) => setFilterSection(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-200"
                  >
                    <option value="ALL">All Sections</option>
                    {sections.map((sec) => (
                      <option key={sec} value={sec}>
                        Section {sec}
                      </option>
                    ))}
                  </select>
                  <select
                    value={filterBatch}
                    onChange={(e) => setFilterBatch(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-200"
                  >
                    <option value="ALL">All Existing Batches</option>
                    <option value="UNASSIGNED">Unassigned Only</option>
                    {batches.map((b) => (
                      <option key={b.batch_id} value={b.batch_code}>
                        In Batch {b.batch_code}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowSelectedOnly((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      showSelectedOnly
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                    }`}
                  >
                    <Filter className="w-3 h-3 inline mr-1" />
                    Selected Only ({selectedIds.size})
                  </button>
                </div>

                {/* Quick Range & Bulk Selection */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-slate-400">Quick Range:</span>
                    <datalist id="batch-roll-options">
                      {sortedRollNumbers.map((rn) => (
                        <option key={rn} value={rn} />
                      ))}
                    </datalist>
                    <input
                      type="text"
                      list="batch-roll-options"
                      value={rangeStart}
                      onChange={(e) => setRangeStart(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addRollRange();
                        }
                      }}
                      placeholder="25951A0501"
                      className="w-28 px-2 py-1 rounded bg-slate-800 border border-slate-700 text-[11px] font-mono text-white"
                    />
                    <span className="text-slate-500">to</span>
                    <input
                      type="text"
                      list="batch-roll-options"
                      value={rangeEnd}
                      onChange={(e) => setRangeEnd(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addRollRange();
                        }
                      }}
                      placeholder="25951A0540"
                      className="w-28 px-2 py-1 rounded bg-slate-800 border border-slate-700 text-[11px] font-mono text-white"
                    />
                    <button
                      type="button"
                      onClick={addRollRange}
                      className="px-2.5 py-1 rounded bg-blue-600/30 hover:bg-blue-600/50 text-blue-200 border border-blue-500/40 text-[11px] font-semibold cursor-pointer"
                    >
                      + Add Range{rangeBounds ? ` (${rangeMatchedStudents.length})` : ''}
                    </button>
                    {rangeBounds && rangeMatchedStudents.length > 0 && (
                      <button
                        type="button"
                        onClick={removeRollRange}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[11px] font-semibold cursor-pointer"
                      >
                        − Remove
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={selectAllStudents}
                      className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-[11px] font-semibold cursor-pointer"
                    >
                      Select All ({students.length})
                    </button>
                    <button
                      type="button"
                      onClick={selectAllFiltered}
                      className="px-2.5 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold cursor-pointer"
                    >
                      Select Filtered ({filteredPickerStudents.length})
                    </button>
                    <button
                      type="button"
                      onClick={deselectFiltered}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[11px] font-semibold cursor-pointer"
                    >
                      Deselect Filtered
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedIds(new Set())}
                      className="px-2.5 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[11px] font-semibold cursor-pointer"
                    >
                      Clear All
                    </button>
                  </div>
                </div>
              </div>

              {/* Scrollable Student Checkbox List */}
              <div className="flex-1 overflow-y-auto min-h-[260px]">
                {loadingModal ? (
                  <div className="flex items-center justify-center h-48 text-xs text-slate-400 gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading batch student list...
                  </div>
                ) : filteredPickerStudents.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-48 text-xs text-slate-400 gap-1">
                    <AlertCircle className="w-5 h-5 text-slate-500" />
                    <span>No students match the current filters.</span>
                  </div>
                ) : (
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-800 text-slate-400 uppercase text-[10px] font-bold sticky top-0 z-10">
                      <tr>
                        <th className="py-2.5 px-4 w-10">
                          <button
                            type="button"
                            onClick={() => (allFilteredSelected ? deselectFiltered() : selectAllFiltered())}
                            title={allFilteredSelected ? 'Deselect all filtered' : 'Select all filtered'}
                            className="flex items-center justify-center cursor-pointer"
                          >
                            {allFilteredSelected ? (
                              <CheckSquare className="w-4 h-4 text-amber-400" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-500 hover:text-slate-300" />
                            )}
                          </button>
                        </th>
                        <th className="py-2.5 px-3">Student</th>
                        <th className="py-2.5 px-3">Roll Number</th>
                        <th className="py-2.5 px-3">Branch</th>
                        <th className="py-2.5 px-3">Sec</th>
                        <th className="py-2.5 px-3">Current Batch(es)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {(showAllPickerRows
                        ? filteredPickerStudents
                        : filteredPickerStudents.slice(0, 300)
                      ).map((st) => {
                        const checked = selectedIds.has(st.id);
                        return (
                          <tr
                            key={st.id}
                            onClick={() => toggleStudent(st.id)}
                            className={`cursor-pointer transition-colors ${
                              checked ? 'bg-amber-500/10 hover:bg-amber-500/15' : 'hover:bg-slate-800/60'
                            }`}
                          >
                            <td className="py-2 px-4">
                              {checked ? (
                                <CheckSquare className="w-4 h-4 text-amber-400" />
                              ) : (
                                <Square className="w-4 h-4 text-slate-600" />
                              )}
                            </td>
                            <td className="py-2 px-3">
                              <div className="flex items-center gap-2.5">
                                <img
                                  src={st.avatarUrl || `/api/students/${st.id}/photo`}
                                  alt={st.name}
                                  loading="lazy"
                                  onError={(e) => {
                                    const t = e.currentTarget;
                                    if (!t.dataset.fb) {
                                      t.dataset.fb = '1';
                                      t.src = `/api/students/${st.id}/photo`;
                                    } else {
                                      t.onerror = null;
                                    }
                                  }}
                                  className="w-7 h-7 rounded-full object-cover bg-slate-700 shrink-0"
                                />
                                <span className="font-semibold text-white truncate max-w-[220px]">
                                  {st.name}
                                </span>
                              </div>
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-200">{st.rollNumber}</td>
                            <td className="py-2 px-3 text-slate-300">{st.department || '—'}</td>
                            <td className="py-2 px-3 font-mono text-slate-400">{st.section || '—'}</td>
                            <td className="py-2 px-3">
                              <div className="flex items-center gap-1 flex-wrap">
                                {(st.batchCodes || []).length > 0 ? (
                                  (st.batchCodes || []).map((bc) => (
                                    <span
                                      key={bc}
                                      className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-200 font-mono text-[10px]"
                                    >
                                      {bc}
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-[10px] text-slate-500 italic">None</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
                {!showAllPickerRows && filteredPickerStudents.length > 300 && (
                  <div className="p-3 text-center text-[11px] text-amber-300 bg-amber-500/10 border-t border-amber-500/20 flex flex-wrap items-center justify-center gap-3">
                    <span>
                      Showing first 300 of {filteredPickerStudents.length} filtered students.
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAllPickerRows(true)}
                      className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 font-semibold cursor-pointer"
                    >
                      Show All {filteredPickerStudents.length}
                    </button>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-4 shrink-0">
                <div className="text-xs text-slate-300 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 font-mono font-bold border border-amber-500/30">
                    <Check className="w-3.5 h-3.5" />
                    {selectedIds.size} selected
                  </span>
                  <span className="text-slate-500 hidden sm:inline">
                    of {students.length} total students
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white shadow-md disabled:opacity-50 cursor-pointer"
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{editingBatch ? 'Save Batch Changes' : 'Create Batch'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW ROSTER MODAL                                                 */}
      {/* ================================================================= */}
      {viewingBatch && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-xs">
                    {viewingBatch.batch.batch_code}
                  </span>
                  {viewingBatch.batch.batch_name}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {viewingBatch.members.length} student(s) in this batch
                </p>
              </div>
              <button
                onClick={() => setViewingBatch(null)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 border-b border-slate-800 bg-slate-900">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={viewSearch}
                  onChange={(e) => setViewSearch(e.target.value)}
                  placeholder="Search students in this batch..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {loadingView ? (
                <div className="flex items-center justify-center h-40 text-xs text-slate-400 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading roster...
                </div>
              ) : filteredViewMembers.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-400">No students found in this batch.</div>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-800 text-slate-400 uppercase text-[10px] sticky top-0">
                    <tr>
                      <th className="py-2.5 px-4">#</th>
                      <th className="py-2.5 px-3">Roll Number</th>
                      <th className="py-2.5 px-3">Student Name</th>
                      <th className="py-2.5 px-3">Branch</th>
                      <th className="py-2.5 px-3">Sec</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {filteredViewMembers.map((m, idx) => (
                      <tr key={m.id} className="hover:bg-slate-800/50">
                        <td className="py-2 px-4 font-mono text-slate-500">{idx + 1}</td>
                        <td className="py-2 px-3 font-mono font-semibold text-white">{m.rollNumber}</td>
                        <td className="py-2 px-3 text-slate-200">{m.name}</td>
                        <td className="py-2 px-3 text-slate-400">{m.department}</td>
                        <td className="py-2 px-3 font-mono text-slate-400">{m.section}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
