/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Student, Staff } from './types';
import {
  Calendar,
  Clock,
  GraduationCap,
  User,
  Printer,
  Edit3,
  CheckCircle2,
  XCircle,
  Clock3,
  Trash2,
  Zap,
  X,
  FileSpreadsheet,
  Check,
  RotateCcw
} from 'lucide-react';

type Context = 'student' | 'teacher';

interface AttendanceReportModuleProps {
  students: Student[];
  staff: Staff[];
}

const RECORDS_KEY = 'attendance_records_v1';
const SETTINGS_KEY = 'attendance_settings_v1';

const getInitials = (name: string): string =>
  name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

const getDaysInMonth = (year: number, month: number) => {
  return new Date(year, month + 1, 0).getDate();
};

const getDayOfWeek = (year: number, month: number, day: number) => {
  const days = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  return days[new Date(year, month, day).getDay()];
};

const getMonthData = (offset: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() + offset);
  return {
    year: d.getFullYear(),
    month: d.getMonth(), // 0-11
    monthName: d.toLocaleDateString('en-US', { month: 'long' }),
    daysCount: getDaysInMonth(d.getFullYear(), d.getMonth()),
  };
};

interface CellEditTarget {
  personId: string;
  personName: string;
  context: Context;
  year: number;
  month: number;
  day: number;
  dateStr: string;
  dayOfWeek: string;
  currentStatus: string;
  currentTime?: string;
  isHoliday: boolean;
}

interface MonthEditTarget {
  person: Student | Staff;
  context: Context;
  year: number;
  month: number;
  monthName: string;
  daysCount: number;
}

export default function AttendanceReportModule({ students, staff }: AttendanceReportModuleProps) {
  const [context, setContext] = useState<Context>('student');
  const [monthOffset, setMonthOffset] = useState<number>(0);
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('All Classes');
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'info'; text: string } | null>(null);

  // Modal states
  const [activeCellModal, setActiveCellModal] = useState<CellEditTarget | null>(null);
  const [activeMonthEditTarget, setActiveMonthEditTarget] = useState<MonthEditTarget | null>(null);
  const [monthEditDraft, setMonthEditDraft] = useState<Record<number, { status: string; time?: string }>>({});

  const classGrades = [
    'New Nursery',
    'Red Nursery',
    'Prep Yellow',
    'Prep Pink',
    'Grade 1',
    'Grade 2',
    'Grade 3',
    'Grade 4',
    'Grade 5',
    'Grade 6',
    'Grade 7',
    'Grade 8'
  ];

  // Default to first class if not set
  useEffect(() => {
    if (context === 'student' && !selectedClassFilter) {
      setSelectedClassFilter(classGrades[0]);
    }
  }, [context, selectedClassFilter]);

  const monthData = useMemo(() => getMonthData(monthOffset), [monthOffset]);
  const daysArray = useMemo(() => Array.from({ length: monthData.daysCount }, (_, i) => i + 1), [monthData.daysCount]);

  const monthOptions = useMemo(() => {
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const isCurrent = i === 0;
      const isLast = i === 1;
      let label = `${d.toLocaleDateString('en-US', { month: 'long' })} ${d.getFullYear()}`;
      if (isCurrent) label += ' (Current Month)';
      if (isLast) label += ' (Last Month)';
      return { value: -i, label };
    });
  }, []);

  // Load records and settings
  const [records, setRecords] = useState<Record<string, any>>({});
  const [settings, setSettings] = useState<any>({});

  const reloadRecordsFromStorage = useCallback(() => {
    try {
      const rawRecords = localStorage.getItem(RECORDS_KEY);
      if (rawRecords) setRecords(JSON.parse(rawRecords));
      else setRecords({});

      const rawSettings = localStorage.getItem(SETTINGS_KEY);
      if (rawSettings) setSettings(JSON.parse(rawSettings));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    reloadRecordsFromStorage();
  }, [reloadRecordsFromStorage]);

  // Sync across other modules/tabs via custom window event
  useEffect(() => {
    const handleSync = (e: any) => {
      if (e.detail?.records) {
        setRecords(e.detail.records);
      } else {
        reloadRecordsFromStorage();
      }
    };
    window.addEventListener('attendance_updated', handleSync);
    return () => window.removeEventListener('attendance_updated', handleSync);
  }, [reloadRecordsFromStorage]);

  // Trigger auto-dismiss toast
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => {
        setToastMessage(null);
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  // Save records helper with broadcast
  const saveRecordsAndBroadcast = (newRecords: Record<string, any>, successText?: string) => {
    setRecords(newRecords);
    localStorage.setItem(RECORDS_KEY, JSON.stringify(newRecords));
    window.dispatchEvent(new CustomEvent('attendance_updated', { detail: { records: newRecords } }));
    if (successText) {
      setToastMessage({ type: 'success', text: successText });
    }
  };

  const getRecordForPersonDay = (id: string, year: number, month: number, day: number) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

    // Check if it's a holiday (Sunday or manual)
    const isSunday = new Date(year, month, day).getDay() === 0;
    const isManualHoliday = Array.isArray(settings?.manualHolidays) && settings.manualHolidays.includes(dateStr);

    if (isSunday || isManualHoliday) return 'H';

    const dayRecords = records[dateStr];
    const key = `${id}|${dateStr}|${context}`;
    const record = dayRecords ? dayRecords[key] : null;

    // Explicit record for THIS specific person
    if (record) {
      if (record.status === 'PRESENT') return 'P';
      if (record.status === 'LATE') return 'L';
      if (record.status === 'ABSENT') return 'A';
      if (record.status === 'LEAVE') return 'LV';
    }

    return '';
  };

  const filteredPeople = useMemo(() => {
    if (context === 'teacher') return staff;
    return students.filter(s => {
      if (selectedClassFilter === 'All Classes') return true;
      return s.classGrade === selectedClassFilter;
    });
  }, [context, students, staff, selectedClassFilter]);

  const reportData = useMemo(() => {
    return filteredPeople.map((person, index) => {
      let p = 0, l = 0, a = 0, h = 0, lv = 0;
      const days = daysArray.map(day => {
        const status = getRecordForPersonDay(person.id, monthData.year, monthData.month, day);
        if (status === 'P') p++;
        else if (status === 'L') l++;
        else if (status === 'A') a++;
        else if (status === 'H') h++;
        else if (status === 'LV') lv++;
        return status;
      });

      const totalWorkingDays = p + l + a + lv;
      const presentEquiv = p + l;
      const percentage = totalWorkingDays > 0 ? Math.round((presentEquiv / totalWorkingDays) * 100) : 0;

      return {
        ...person,
        index: index + 1,
        days,
        summary: { p, l, a, h, lv, percentage }
      };
    });
  }, [filteredPeople, daysArray, monthData, context, records, settings]);

  // Aggregated totals
  const totals = useMemo(() => {
    let p = 0, l = 0, a = 0, h = 0, lv = 0;
    reportData.forEach(r => {
      p += r.summary.p;
      l += r.summary.l;
      a += r.summary.a;
      h += r.summary.h;
      lv += r.summary.lv;
    });
    const count = reportData.length || 1;
    return {
      p: Math.round(p / count),
      l: Math.round(l / count),
      a: Math.round(a / count),
      h: Math.round(h / count),
      lv: Math.round(lv / count),
      totalDays: monthData.daysCount
    };
  }, [reportData, monthData.daysCount]);

  const currentTimeStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  useEffect(() => {
    const handleAfterPrint = () => {
      document.body.classList.remove('print-attendance-active');
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  const handlePrint = () => {
    const mainEl = document.querySelector('main');
    if (mainEl) mainEl.scrollTop = 0;
    document.body.classList.add('print-attendance-active');
    void document.body.offsetHeight;
    window.print();
  };

  // --- CELL CLICK EDIT ACTION ---
  const handleCellClick = (person: Student | Staff, day: number) => {
    const dateStr = `${monthData.year}-${String(monthData.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dateObj = new Date(monthData.year, monthData.month, day);
    const dayOfWeek = dateObj.toLocaleDateString('en-US', { weekday: 'long' });
    const isSunday = dateObj.getDay() === 0;
    const isManualHoliday = Array.isArray(settings?.manualHolidays) && settings.manualHolidays.includes(dateStr);
    const currentStatus = getRecordForPersonDay(person.id, monthData.year, monthData.month, day);

    const dayRecords = records[dateStr];
    const key = `${person.id}|${dateStr}|${context}`;
    const rec = dayRecords ? dayRecords[key] : null;

    setActiveCellModal({
      personId: person.id,
      personName: person.name,
      context,
      year: monthData.year,
      month: monthData.month,
      day,
      dateStr,
      dayOfWeek,
      currentStatus,
      currentTime: rec?.time || '',
      isHoliday: isSunday || isManualHoliday
    });
  };

  const handleUpdateSingleCellStatus = (newStatus: 'PRESENT' | 'LATE' | 'ABSENT' | 'LEAVE' | 'CLEAR') => {
    if (!activeCellModal) return;
    const { personId, personName, dateStr, day } = activeCellModal;
    const key = `${personId}|${dateStr}|${context}`;

    const newRecords = { ...records };
    if (!newRecords[dateStr]) {
      newRecords[dateStr] = {};
    }

    if (newStatus === 'CLEAR') {
      delete newRecords[dateStr][key];
      delete newRecords[dateStr][`${key}_name`];
      if (Object.keys(newRecords[dateStr]).length === 0) {
        delete newRecords[dateStr];
      }
    } else {
      let defaultTime = '08:00 AM';
      if (newStatus === 'LATE') defaultTime = context === 'teacher' ? '08:20 AM' : '08:45 AM';
      if (newStatus === 'ABSENT') defaultTime = '-';
      if (newStatus === 'LEAVE') defaultTime = 'Excused Leave';

      newRecords[dateStr][key] = {
        status: newStatus,
        time: activeCellModal.currentTime || defaultTime
      };
      newRecords[dateStr][`${key}_name`] = personName;
    }

    saveRecordsAndBroadcast(
      newRecords,
      `Updated ${personName}'s attendance for Day ${day} to ${newStatus === 'CLEAR' ? 'Unmarked' : newStatus}`
    );
    setActiveCellModal(null);
  };

  // --- FULL MONTH EDITOR MODAL ---
  const handleOpenMonthEditor = (person: Student | Staff) => {
    const draft: Record<number, { status: string; time?: string }> = {};

    for (let day = 1; day <= monthData.daysCount; day++) {
      const dateStr = `${monthData.year}-${String(monthData.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dayRecords = records[dateStr];
      const key = `${person.id}|${dateStr}|${context}`;
      const rec = dayRecords ? dayRecords[key] : null;

      if (rec) {
        draft[day] = { status: rec.status, time: rec.time };
      } else {
        const rawStatus = getRecordForPersonDay(person.id, monthData.year, monthData.month, day);
        if (rawStatus === 'P') draft[day] = { status: 'PRESENT', time: '08:00 AM' };
        else if (rawStatus === 'L') draft[day] = { status: 'LATE', time: '08:45 AM' };
        else if (rawStatus === 'A') draft[day] = { status: 'ABSENT', time: '-' };
        else if (rawStatus === 'LV') draft[day] = { status: 'LEAVE', time: 'Leave' };
        else draft[day] = { status: 'EMPTY' };
      }
    }

    setMonthEditDraft(draft);
    setActiveMonthEditTarget({
      person,
      context,
      year: monthData.year,
      month: monthData.month,
      monthName: monthData.monthName,
      daysCount: monthData.daysCount
    });
  };

  const handleBulkSetDraftStatus = (status: 'PRESENT' | 'LATE' | 'ABSENT' | 'EMPTY') => {
    if (!activeMonthEditTarget) return;
    const newDraft = { ...monthEditDraft };

    for (let day = 1; day <= activeMonthEditTarget.daysCount; day++) {
      const dateObj = new Date(activeMonthEditTarget.year, activeMonthEditTarget.month, day);
      const isSunday = dateObj.getDay() === 0;
      const dateStr = `${activeMonthEditTarget.year}-${String(activeMonthEditTarget.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const isManualHoliday = Array.isArray(settings?.manualHolidays) && settings.manualHolidays.includes(dateStr);

      if (!isSunday && !isManualHoliday) {
        let time = '08:00 AM';
        if (status === 'LATE') time = '08:45 AM';
        if (status === 'ABSENT') time = '-';
        newDraft[day] = { status, time };
      }
    }
    setMonthEditDraft(newDraft);
  };

  const handleSaveMonthEditor = () => {
    if (!activeMonthEditTarget) return;
    const { person, year, month, daysCount } = activeMonthEditTarget;
    const newRecords = { ...records };

    for (let day = 1; day <= daysCount; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const key = `${person.id}|${dateStr}|${context}`;
      const dayData = monthEditDraft[day];

      if (!newRecords[dateStr]) {
        newRecords[dateStr] = {};
      }

      if (!dayData || dayData.status === 'EMPTY' || dayData.status === 'CLEAR') {
        delete newRecords[dateStr][key];
        delete newRecords[dateStr][`${key}_name`];
        if (Object.keys(newRecords[dateStr]).length === 0) {
          delete newRecords[dateStr];
        }
      } else {
        newRecords[dateStr][key] = {
          status: dayData.status,
          time: dayData.time || (dayData.status === 'LATE' ? '08:45 AM' : '08:00 AM')
        };
        newRecords[dateStr][`${key}_name`] = person.name;
      }
    }

    saveRecordsAndBroadcast(
      newRecords,
      `Successfully saved monthly attendance for ${person.name} (${activeMonthEditTarget.monthName} ${year})`
    );
    setActiveMonthEditTarget(null);
  };

  return (
    <div className="space-y-6" id="printable-attendance-report">
      {/* Toast Alert */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-6 right-6 z-50 flex items-center gap-3 px-4 py-3 bg-[#1B2D5B] text-white rounded-xl shadow-xl border border-white/20 text-xs font-semibold"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Printable Header */}
      <div className="hidden print:block text-center pb-6 border-b border-slate-300 mb-6 font-sans w-full">
        <h2 className="font-sans font-extrabold text-slate-800 uppercase text-lg tracking-tight">National School System</h2>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Official Attendance Directory</p>
        <div className="flex justify-center gap-4 text-[10px] font-mono font-bold text-slate-500 mt-3.5 uppercase">
          <span>DATE: {new Date().toISOString().split('T')[0]}</span>
          <span>•</span>
          <span>
            {context === 'student' ? 'GRADE' : 'ROLE'}:{' '}
            {context === 'student'
              ? selectedClassFilter.startsWith('Grade ')
                ? selectedClassFilter.replace('Grade ', '')
                : selectedClassFilter
              : 'STAFF'}
          </span>
          <span>•</span>
          <span>
            RECORD COUNT: {reportData.length} {context === 'student' ? 'STUDENTS' : 'STAFF'}
          </span>
          <span>•</span>
          <span>
            MONTH: {monthData.monthName} {monthData.year}
          </span>
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-5 rounded-2xl shadow-sm border border-slate-100 print:hidden">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl font-bold text-[#1B2D5B] tracking-tight">Attendance Report</h2>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
              <Edit3 className="w-3 h-3" /> Live Editable
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Click on any date cell or the edit icon next to any person to modify attendance records.
          </p>
        </div>
        <div className="flex gap-4">
          <div className="flex items-center gap-3 bg-slate-50 px-4 py-2 rounded-xl border border-slate-200">
            <Calendar className="w-5 h-5 text-slate-400" />
            <div>
              <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Academic Year</p>
              <p className="text-sm font-bold text-slate-700">{monthData.year}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-slate-50 px-4 py-2 rounded-xl border border-slate-200">
            <Clock className="w-5 h-5 text-slate-400" />
            <div>
              <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Current Date</p>
              <p className="text-sm font-bold text-slate-700">{currentTimeStr}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Tabs */}
      <div className="flex gap-2 print:hidden">
        {(['student', 'teacher'] as Context[]).map(ctx => (
          <button
            key={ctx}
            onClick={() => setContext(ctx)}
            className={`flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm transition-all shadow-sm cursor-pointer ${
              context === ctx
                ? 'bg-[#1B2D5B] text-white'
                : 'bg-white text-slate-500 hover:bg-slate-50 border border-slate-200'
            }`}
          >
            {ctx === 'student' ? <GraduationCap className="w-5 h-5" /> : <User className="w-5 h-5" />}
            {ctx === 'student' ? 'Student Report' : 'Teacher Report'}
          </button>
        ))}
      </div>

      {/* Filters Row */}
      <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex flex-wrap gap-6 items-end print:hidden">
        <div className="flex-1 min-w-[240px]">
          <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Select Month</label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
              <Calendar className="h-4 w-4 text-slate-400" />
            </div>
            <select
              value={monthOffset}
              onChange={e => setMonthOffset(Number(e.target.value))}
              className="w-full appearance-none bg-white border border-slate-200 text-slate-700 py-2.5 pl-11 pr-10 rounded-xl font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2D5B] cursor-pointer shadow-sm"
            >
              {monthOptions.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-slate-500">
              <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" />
              </svg>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Quick Jump</label>
          <div className="flex bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm h-[42px]">
            <button
              onClick={() => setMonthOffset(-1)}
              className={`px-6 text-sm font-semibold transition-all cursor-pointer ${
                monthOffset === -1 ? 'bg-[#1B2D5B] text-white' : 'text-slate-500 hover:bg-slate-50'
              }`}
            >
              Last Month
            </button>
            <button
              onClick={() => setMonthOffset(0)}
              className={`px-6 text-sm font-semibold transition-all cursor-pointer border-l border-slate-200 ${
                monthOffset === 0 ? 'bg-[#1B2D5B] text-white border-[#1B2D5B]' : 'text-slate-500 hover:bg-slate-50'
              }`}
            >
              Current Month
            </button>
          </div>
        </div>

        <button
          onClick={handlePrint}
          className="flex items-center gap-2 bg-[#1B2D5B] hover:bg-[#142247] text-white px-5 py-2.5 rounded-xl font-bold text-sm transition-all shadow-sm cursor-pointer ml-auto print:hidden"
        >
          <Printer className="w-4 h-4" />
          Print Sheet
        </button>
      </div>

      {/* Class Pills (Only for Student) */}
      {context === 'student' && (
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 space-y-3 print:hidden">
          <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Select Class (Students)</label>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedClassFilter('All Classes')}
              className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all border cursor-pointer ${
                selectedClassFilter === 'All Classes'
                  ? 'bg-[#1B2D5B] text-white border-[#1B2D5B]'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              All Classes
            </button>
            {classGrades.map(g => (
              <button
                key={g}
                onClick={() => setSelectedClassFilter(g)}
                className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all border cursor-pointer ${
                  selectedClassFilter === g
                    ? 'bg-[#1B2D5B] text-white border-[#1B2D5B]'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Helper Banner */}
      <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between gap-3 text-xs text-blue-900 font-medium print:hidden">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
          <span>
            <strong>Interactive Mode:</strong> Click directly on any date box in the table to change that day's status, or click{' '}
            <strong className="underline">Edit Month</strong> for bulk marking.
          </span>
        </div>
      </div>

      {/* Legend & Summary Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-2 print:hidden">
        <div className="flex items-center gap-4">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Legend:</span>
          <div className="flex items-center gap-1.5">
            <span className="w-6 h-6 flex items-center justify-center rounded bg-emerald-100 text-emerald-700 font-bold text-xs">
              P
            </span>
            <span className="text-sm font-medium text-slate-600">Present</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-6 h-6 flex items-center justify-center rounded bg-amber-100 text-amber-700 font-bold text-xs">
              L
            </span>
            <span className="text-sm font-medium text-slate-600">Late</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-6 h-6 flex items-center justify-center rounded bg-rose-100 text-rose-700 font-bold text-xs">
              A
            </span>
            <span className="text-sm font-medium text-slate-600">Absent</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-6 h-6 flex items-center justify-center rounded bg-purple-100 text-purple-700 font-bold text-xs">
              LV
            </span>
            <span className="text-sm font-medium text-slate-600">Leave</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-6 h-6 flex items-center justify-center rounded bg-slate-100 text-slate-500 font-bold text-xs">
              H
            </span>
            <span className="text-sm font-medium text-slate-600">Holiday</span>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 text-slate-700">
            <Calendar className="w-4 h-4 text-slate-400" />
            <span className="text-sm font-semibold">
              Total Days: <span className="font-bold">{totals.totalDays}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden overflow-x-auto print:border-none print:shadow-none print:overflow-visible">
        <table className="w-full text-left border-collapse min-w-[1250px] print:min-w-0 print:w-full print:text-[10px] print:border print:border-slate-300">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 print:bg-slate-100 print:border-slate-300">
              <th className="py-3 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider w-10 text-center print:border-r print:border-slate-300">
                #
              </th>
              <th className="py-3 px-4 text-[11px] font-bold text-slate-500 uppercase tracking-wider sticky left-0 bg-slate-50 z-20 w-52 shadow-[1px_0_0_#e2e8f0] print:static print:shadow-none print:w-auto print:bg-slate-100 print:border-r print:border-slate-300">
                {context === 'student' ? 'Student Name (ID)' : 'Teacher Name (ID)'}
              </th>
              <th className="py-3 px-2 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-center w-24 print:hidden">
                Action
              </th>
              {daysArray.map(day => (
                <th key={day} className="py-2 px-1 text-center min-w-[30px] print:border-r print:border-slate-300">
                  <div className="text-xs font-bold text-slate-700">{day}</div>
                  <div className="text-[10px] font-semibold text-slate-400 mt-0.5">
                    {getDayOfWeek(monthData.year, monthData.month, day)}
                  </div>
                </th>
              ))}
              <th className="py-3 px-2 text-[11px] font-bold text-emerald-600 uppercase tracking-wider text-center w-8 print:border-r print:border-slate-300">
                P
              </th>
              <th className="py-3 px-2 text-[11px] font-bold text-amber-600 uppercase tracking-wider text-center w-8 print:border-r print:border-slate-300">
                L
              </th>
              <th className="py-3 px-2 text-[11px] font-bold text-rose-600 uppercase tracking-wider text-center w-8 print:border-r print:border-slate-300">
                A
              </th>
              <th className="py-3 px-2 text-[11px] font-bold text-purple-600 uppercase tracking-wider text-center w-8 print:border-r print:border-slate-300">
                LV
              </th>
              <th className="py-3 px-2 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-center w-8 print:border-r print:border-slate-300">
                H
              </th>
              <th className="py-3 px-3 text-[11px] font-bold text-slate-700 uppercase tracking-wider text-center w-12">%</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 print:divide-slate-300">
            {reportData.map(row => (
              <tr
                key={row.id}
                className="hover:bg-slate-50/70 transition-colors group print:border-b print:border-slate-300"
              >
                <td className="py-3 px-3 text-sm font-semibold text-slate-400 text-center print:border-r print:border-slate-300">
                  {row.index}
                </td>
                <td className="py-3 px-4 sticky left-0 bg-white group-hover:bg-slate-50 z-10 shadow-[1px_0_0_#f1f5f9] transition-colors print:static print:shadow-none print:border-r print:border-slate-300">
                  <div className="font-bold text-slate-800 text-sm whitespace-nowrap">{row.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{row.id}</div>
                </td>
                <td className="py-2 px-2 text-center print:hidden">
                  <button
                    onClick={() => handleOpenMonthEditor(row as any)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#1B2D5B] bg-blue-50 hover:bg-[#1B2D5B] hover:text-white border border-blue-200 transition-all cursor-pointer shadow-2xs whitespace-nowrap"
                    title={`Edit complete month attendance for ${row.name}`}
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                </td>
                {row.days.map((status, idx) => {
                  const dayNum = idx + 1;
                  return (
                    <td
                      key={idx}
                      onClick={() => handleCellClick(row as any, dayNum)}
                      className="py-2 px-1 text-center cursor-pointer transition-all hover:bg-blue-100/50 print:cursor-default print:border-r print:border-slate-300"
                      title={`Click to change Day ${dayNum} attendance for ${row.name}`}
                    >
                      {status ? (
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded text-[11px] font-bold shadow-2xs transition-transform active:scale-90 ${
                            status === 'P'
                              ? 'bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100'
                              : status === 'L'
                              ? 'bg-amber-50 text-amber-600 border border-amber-200 hover:bg-amber-100'
                              : status === 'A'
                              ? 'bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100'
                              : status === 'LV'
                              ? 'bg-purple-50 text-purple-600 border border-purple-200 hover:bg-purple-100'
                              : 'bg-slate-100 text-slate-400 border border-slate-200'
                          }`}
                        >
                          {status}
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded text-[10px] text-slate-300 hover:text-slate-500 hover:bg-slate-100 transition-colors">
                          •
                        </span>
                      )}
                    </td>
                  );
                })}
                <td className="py-3 px-2 text-center text-sm font-bold text-emerald-600 print:border-r print:border-slate-300">
                  {row.summary.p}
                </td>
                <td className="py-3 px-2 text-center text-sm font-bold text-amber-600 print:border-r print:border-slate-300">
                  {row.summary.l}
                </td>
                <td className="py-3 px-2 text-center text-sm font-bold text-rose-600 print:border-r print:border-slate-300">
                  {row.summary.a}
                </td>
                <td className="py-3 px-2 text-center text-sm font-bold text-purple-600 print:border-r print:border-slate-300">
                  {row.summary.lv}
                </td>
                <td className="py-3 px-2 text-center text-sm font-bold text-slate-500 print:border-r print:border-slate-300">
                  {row.summary.h}
                </td>
                <td className="py-3 px-3 text-center text-sm font-bold text-slate-700">{row.summary.percentage}%</td>
              </tr>
            ))}
            {reportData.length === 0 && (
              <tr>
                <td colSpan={daysArray.length + 9} className="py-12 text-center text-slate-500 font-medium">
                  No records found for the selected criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Printable Footer */}
      <div className="hidden print:block mt-8 pt-4 border-t border-slate-200 text-center text-[9px] text-slate-400 font-mono w-full">
        <p>
          © 2026 National School System. All rights reserved. Generated securely on{' '}
          {new Date().toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })}
        </p>
        <p className="mt-1 text-[8.5px] font-sans font-medium text-slate-500">
          Developed by Apex IT Solutions, 0343-9125442
        </p>
      </div>

      {/* --- SINGLE CELL QUICK-EDIT MODAL --- */}
      <AnimatePresence>
        {activeCellModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden"
            >
              {/* Modal Header */}
              <div className="p-5 bg-[#1B2D5B] text-white flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-base tracking-tight">Edit Day Attendance</h3>
                  <p className="text-xs text-white/70 mt-0.5">
                    {activeCellModal.dayOfWeek}, Day {activeCellModal.day} ({activeCellModal.dateStr})
                  </p>
                </div>
                <button
                  onClick={() => setActiveCellModal(null)}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 space-y-5">
                {/* Person Info Card */}
                <div className="flex items-center gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="w-10 h-10 rounded-xl bg-[#1B2D5B]/10 text-[#1B2D5B] flex items-center justify-center font-bold font-mono">
                    {getInitials(activeCellModal.personName)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-slate-800 text-sm truncate">{activeCellModal.personName}</div>
                    <div className="text-xs text-slate-500 font-mono">ID: {activeCellModal.personId}</div>
                  </div>
                  {activeCellModal.currentStatus && (
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        activeCellModal.currentStatus === 'P'
                          ? 'bg-emerald-100 text-emerald-800'
                          : activeCellModal.currentStatus === 'L'
                          ? 'bg-amber-100 text-amber-800'
                          : activeCellModal.currentStatus === 'A'
                          ? 'bg-rose-100 text-rose-800'
                          : activeCellModal.currentStatus === 'LV'
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      Currently: {activeCellModal.currentStatus}
                    </span>
                  )}
                </div>

                {/* Status Options */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Select New Attendance Status
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {/* Present */}
                    <button
                      onClick={() => handleUpdateSingleCellStatus('PRESENT')}
                      className="flex items-center gap-2.5 p-3 rounded-xl border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-100 text-emerald-900 text-xs font-bold transition-all text-left cursor-pointer group shadow-2xs"
                    >
                      <span className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-black">
                        P
                      </span>
                      <div>
                        <div>Present</div>
                        <span className="text-[10px] text-emerald-700 font-normal">On time (08:00 AM)</span>
                      </div>
                    </button>

                    {/* Late */}
                    <button
                      onClick={() => handleUpdateSingleCellStatus('LATE')}
                      className="flex items-center gap-2.5 p-3 rounded-xl border border-amber-200 bg-amber-50/60 hover:bg-amber-100 text-amber-900 text-xs font-bold transition-all text-left cursor-pointer group shadow-2xs"
                    >
                      <span className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center font-black">
                        L
                      </span>
                      <div>
                        <div>Late</div>
                        <span className="text-[10px] text-amber-700 font-normal">Late arrival (08:45 AM)</span>
                      </div>
                    </button>

                    {/* Absent */}
                    <button
                      onClick={() => handleUpdateSingleCellStatus('ABSENT')}
                      className="flex items-center gap-2.5 p-3 rounded-xl border border-rose-200 bg-rose-50/60 hover:bg-rose-100 text-rose-900 text-xs font-bold transition-all text-left cursor-pointer group shadow-2xs"
                    >
                      <span className="w-7 h-7 rounded-lg bg-rose-600 text-white flex items-center justify-center font-black">
                        A
                      </span>
                      <div>
                        <div>Absent</div>
                        <span className="text-[10px] text-rose-700 font-normal">Unexcused absence</span>
                      </div>
                    </button>

                    {/* Leave */}
                    <button
                      onClick={() => handleUpdateSingleCellStatus('LEAVE')}
                      className="flex items-center gap-2.5 p-3 rounded-xl border border-purple-200 bg-purple-50/60 hover:bg-purple-100 text-purple-900 text-xs font-bold transition-all text-left cursor-pointer group shadow-2xs"
                    >
                      <span className="w-7 h-7 rounded-lg bg-purple-600 text-white flex items-center justify-center font-black">
                        LV
                      </span>
                      <div>
                        <div>Approved Leave</div>
                        <span className="text-[10px] text-purple-700 font-normal">Excused by admin</span>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Clear / Reset Option */}
                <button
                  onClick={() => handleUpdateSingleCellStatus('CLEAR')}
                  className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-semibold transition-all cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-slate-400" />
                  <span>Clear Record (Reset to Default / Unmarked)</span>
                </button>
              </div>

              {/* Modal Footer */}
              <div className="p-4 bg-slate-50/50 border-t border-slate-100 flex justify-end">
                <button
                  onClick={() => setActiveCellModal(null)}
                  className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- FULL MONTH ATTENDANCE EDITOR MODAL --- */}
      <AnimatePresence>
        {activeMonthEditTarget && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full flex flex-col max-h-[90vh] overflow-hidden"
            >
              {/* Modal Header */}
              <div className="p-5 bg-[#1B2D5B] text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center font-bold font-mono">
                    <FileSpreadsheet className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base tracking-tight">
                      Monthly Attendance Editor • {activeMonthEditTarget.monthName} {activeMonthEditTarget.year}
                    </h3>
                    <p className="text-xs text-white/70 mt-0.5">
                      {activeMonthEditTarget.context === 'student' ? 'Student' : 'Staff Member'}:{' '}
                      <strong>{activeMonthEditTarget.person.name}</strong> ({activeMonthEditTarget.person.id})
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveMonthEditTarget(null)}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Bulk Toolbar */}
              <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-amber-500" />
                  <span>Quick Bulk Actions:</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleBulkSetDraftStatus('PRESENT')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>All Present</span>
                  </button>
                  <button
                    onClick={() => handleBulkSetDraftStatus('LATE')}
                    className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                  >
                    <Clock3 className="w-3.5 h-3.5" />
                    <span>All Late</span>
                  </button>
                  <button
                    onClick={() => handleBulkSetDraftStatus('ABSENT')}
                    className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>All Absent</span>
                  </button>
                  <button
                    onClick={() => handleBulkSetDraftStatus('EMPTY')}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear All</span>
                  </button>
                </div>
              </div>

              {/* Modal Body: Days Grid */}
              <div className="p-5 overflow-y-auto flex-1 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {Array.from({ length: activeMonthEditTarget.daysCount }, (_, i) => i + 1).map(day => {
                    const dateObj = new Date(activeMonthEditTarget.year, activeMonthEditTarget.month, day);
                    const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'short' });
                    const isSunday = dateObj.getDay() === 0;
                    const dateStr = `${activeMonthEditTarget.year}-${String(activeMonthEditTarget.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    const isManualHoliday = Array.isArray(settings?.manualHolidays) && settings.manualHolidays.includes(dateStr);
                    const currentDraft = monthEditDraft[day];
                    const currentStatus = currentDraft?.status || 'EMPTY';

                    return (
                      <div
                        key={day}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                          isSunday || isManualHoliday
                            ? 'bg-slate-50 border-slate-200'
                            : 'bg-white border-slate-200 hover:border-slate-300 shadow-2xs'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs font-mono ${
                              isSunday || isManualHoliday
                                ? 'bg-slate-200 text-slate-500'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {day}
                          </span>
                          <div>
                            <div className="text-xs font-bold text-slate-800">{dayName}</div>
                            <div className="text-[10px] text-slate-400">
                              {isSunday ? 'Sunday' : isManualHoliday ? 'Holiday' : dateStr.substring(5)}
                            </div>
                          </div>
                        </div>

                        {/* Interactive Selector Pill */}
                        <div className="flex items-center gap-1">
                          {(['PRESENT', 'LATE', 'ABSENT', 'LEAVE'] as const).map(st => {
                            const isSelected = currentStatus === st;
                            const label = st === 'PRESENT' ? 'P' : st === 'LATE' ? 'L' : st === 'ABSENT' ? 'A' : 'LV';
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => {
                                  setMonthEditDraft(prev => ({
                                    ...prev,
                                    [day]: isSelected
                                      ? { status: 'EMPTY' }
                                      : { status: st, time: st === 'LATE' ? '08:45 AM' : '08:00 AM' }
                                  }));
                                }}
                                className={`w-6 h-6 rounded text-[10px] font-black transition-all cursor-pointer ${
                                  isSelected
                                    ? st === 'PRESENT'
                                      ? 'bg-emerald-600 text-white shadow-xs scale-110'
                                      : st === 'LATE'
                                      ? 'bg-amber-500 text-white shadow-xs scale-110'
                                      : st === 'ABSENT'
                                      ? 'bg-rose-600 text-white shadow-xs scale-110'
                                      : 'bg-purple-600 text-white shadow-xs scale-110'
                                    : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                                }`}
                                title={`Set Day ${day} as ${st}`}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                <button
                  onClick={() => setActiveMonthEditTarget(null)}
                  className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveMonthEditor}
                  className="px-6 py-2.5 bg-[#1B2D5B] hover:bg-[#142247] text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-sm cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Save Month Attendance</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
