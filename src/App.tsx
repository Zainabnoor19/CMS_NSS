/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { supabase } from './lib/supabaseClient';
import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  GraduationCap,
  ReceiptText,
  UserPlus,
  Plus,
  Check,
  CheckCircle,
  Printer,
  ArrowLeft,
  Coins,
  Lock,
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  CreditCard,
  MessageSquare,
  Sparkles,
  School,
  AlertTriangle,
  FileSpreadsheet,
  Grid,
  Info,
  LogOut,
  ShieldCheck,
  ShieldAlert,
  Key,
  Maximize2,
  Minimize2,
  Trash2,
  ArrowUpCircle,
  Users,
  ClipboardCheck,
  UserCheck,
  UserX,
  Clock,
  Palmtree,
  TrendingUp,
  TrendingDown,
  X,
  XCircle,
  Edit3,
} from 'lucide-react';import { Student, FeePayment, Staff } from './types';
import { ALL_MONTHS, INITIAL_STUDENTS, INITIAL_ALL_PAYMENTS } from './data';
import AttendanceModule from './AttendanceModule';
import AttendanceReportModule from './AttendanceReportModule';
// import { collection, onSnapshot, doc, writeBatch } from 'firebase/firestore';
// import {
//   db,
//   isFirebaseConfigured,
//   getNextReceiptNumber,
//   incrementReceiptNumber,
//   migrateDataIfEmpty,
//   handleFirestoreError,
//   OperationType,
//   ensureDatabaseConnection,
//   cleanUndefined,
//   formatReceiptNumber
// } from './firebase';
import {
  isSupabaseConfigured as isFirebaseConfigured,
  getNextReceiptNumber,
  incrementReceiptNumber,
  migrateDataIfEmpty,
  handleFirestoreError,
  OperationType,
  ensureDatabaseConnection,
  cleanUndefined,
  formatReceiptNumber
} from './supabase';

const getTodayDateString = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getTodayDisplayString = () => {
  const options: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  };
  return new Date().toLocaleDateString('en-US', options);
};
const formatDateDDMMYYYY = (dateValue?: string) => {
  if (!dateValue) return '';
  const [year, month, day] = dateValue.split('-');
  if (!year || !month || !day) return dateValue;
  return `${day}-${month}-${year}`;
};

const formatPhoneNumber = (value: string) => {
  const digitsOnly = value.replace(/\D/g, '');
  if (digitsOnly.length > 0 && digitsOnly[0] !== '0') {
    return '';
  }
  return digitsOnly.slice(0, 11);
};

const getCurrentMonthName = () => {
  const d = new Date();
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  return monthNames[d.getMonth()];
};

const getAdmissionYearFromStudent = (student: Student) => {
  const year = new Date(student.admissionDate).getFullYear();
  return Number.isFinite(year) ? year : new Date().getFullYear();
};

const getStudentSequenceFromId = (studentId: string) => {
  const compactMatch = studentId.match(/^(\d{2})(\d{4})$/);
  if (compactMatch) {
    return Number.parseInt(compactMatch[2], 10);
  }

  const legacyMatch = studentId.match(/^STU-(\d{4})-(\d{3})$/i);
  if (legacyMatch) {
    return Number.parseInt(legacyMatch[2], 10);
  }

  return 0;
};

const buildStudentId = (admissionYear: number, sequence: number) => {
  const yearPrefix = String(admissionYear).slice(-2);
  return `${yearPrefix}${String(sequence).padStart(4, '0')}`;
};
const LEGACY_PAID_MONTHS_YEAR = 2026;

const getStudentMonthlyAttendanceStats = (
  personId: string,
  year: number,
  monthIndex: number,
  joiningOrAdmissionDateStr?: string,
  contextType: 'student' | 'teacher' = 'student'
) => {
  let records: Record<string, any> = {};
  let settings: any = {};
  try {
    const rawRecs = localStorage.getItem('attendance_records_v1');
    if (rawRecs) records = JSON.parse(rawRecs);
    const rawSet = localStorage.getItem('attendance_settings_v1');
    if (rawSet) settings = JSON.parse(rawSet);
  } catch {
    // fallback
  }

  const daysCount = new Date(year, monthIndex + 1, 0).getDate();
  let presentDays = 0;
  let absentDays = 0;
  let lateDays = 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let startDate: Date | null = null;
  if (joiningOrAdmissionDateStr) {
    startDate = new Date(joiningOrAdmissionDateStr);
    startDate.setHours(0, 0, 0, 0);
  }

  for (let day = 1; day <= daysCount; day++) {
    const dateObj = new Date(year, monthIndex, day);
    dateObj.setHours(0, 0, 0, 0);

    const dateStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const isSunday = dateObj.getDay() === 0;
    const isManualHoliday = Array.isArray(settings?.manualHolidays) && settings.manualHolidays.includes(dateStr);

    const dayRecords = records[dateStr];
    const key = `${personId}|${dateStr}|${contextType}`;
    const rec = dayRecords ? dayRecords[key] : null;

    if (rec) {
      if (rec.status === 'PRESENT') presentDays++;
      else if (rec.status === 'LATE') lateDays++;
      else if (rec.status === 'ABSENT') absentDays++;
      else if (rec.status === 'LEAVE') {
        // Excused leave, not marked absent
      }
    } else {
      if (!isSunday && !isManualHoliday && dateObj <= today && (!startDate || dateObj >= startDate)) {
        absentDays++;
      }
    }
  }

  return {
    totalDays: daysCount,
    presentDays,
    absentDays,
    lateDays
  };
};

const getMonthlyDetailedLog = (
  personId: string,
  year: number,
  monthIndex: number,
  joiningOrAdmissionDateStr?: string,
  contextType: 'student' | 'teacher' = 'student'
) => {
  let records: Record<string, any> = {};
  let settings: any = {};
  try {
    const rawRecs = localStorage.getItem('attendance_records_v1');
    if (rawRecs) records = JSON.parse(rawRecs);
    const rawSet = localStorage.getItem('attendance_settings_v1');
    if (rawSet) settings = JSON.parse(rawSet);
  } catch {
    // fallback
  }

  const daysCount = new Date(year, monthIndex + 1, 0).getDate();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let startDate: Date | null = null;
  if (joiningOrAdmissionDateStr) {
    startDate = new Date(joiningOrAdmissionDateStr);
    startDate.setHours(0, 0, 0, 0);
  }

  const dailyLogs: Array<{
    day: number;
    dateStr: string;
    dayName: string;
    status: 'PRESENT' | 'LATE' | 'ABSENT' | 'SUNDAY' | 'HOLIDAY' | 'FUTURE' | 'PRE_ADMISSION' | 'LEAVE';
    time?: string;
  }> = [];

  for (let day = 1; day <= daysCount; day++) {
    const dateObj = new Date(year, monthIndex, day);
    dateObj.setHours(0, 0, 0, 0);

    const dateStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'short' });
    const isSunday = dateObj.getDay() === 0;
    const isManualHoliday = Array.isArray(settings?.manualHolidays) && settings.manualHolidays.includes(dateStr);

    const dayRecords = records[dateStr];
    const key = `${personId}|${dateStr}|${contextType}`;
    const rec = dayRecords ? dayRecords[key] : null;

    if (startDate && dateObj < startDate) {
      dailyLogs.push({ day, dateStr, dayName, status: 'PRE_ADMISSION' });
    } else if (isSunday) {
      dailyLogs.push({ day, dateStr, dayName, status: 'SUNDAY' });
    } else if (isManualHoliday) {
      dailyLogs.push({ day, dateStr, dayName, status: 'HOLIDAY' });
    } else if (rec) {
      if (rec.status === 'PRESENT') {
        dailyLogs.push({ day, dateStr, dayName, status: 'PRESENT', time: rec.time || (contextType === 'teacher' ? '07:45 AM' : '08:00 AM') });
      } else if (rec.status === 'LATE') {
        dailyLogs.push({ day, dateStr, dayName, status: 'LATE', time: rec.time || (contextType === 'teacher' ? '08:16 AM' : '08:35 AM') });
      } else if (rec.status === 'ABSENT') {
        dailyLogs.push({ day, dateStr, dayName, status: 'ABSENT' });
      } else if (rec.status === 'LEAVE') {
        dailyLogs.push({ day, dateStr, dayName, status: 'LEAVE', time: rec.time || 'Approved Leave' });
      } else {
        dailyLogs.push({ day, dateStr, dayName, status: 'PRESENT', time: rec.time });
      }
    } else {
      if (dateObj <= today) {
        dailyLogs.push({ day, dateStr, dayName, status: 'ABSENT' });
      } else {
        dailyLogs.push({ day, dateStr, dayName, status: 'FUTURE' });
      }
    }
  }

  return dailyLogs;
};

const getNextClass = (currentClass: string): string | null => {
  switch (currentClass) {
    case 'New Nursery':
      return 'Prep Yellow';
    case 'Red Nursery':
      return 'Prep Pink';
    case 'Prep Yellow':
    case 'Prep Pink':
      return 'Grade 1';
    case 'Grade 1':
      return 'Grade 2';
    case 'Grade 2':
      return 'Grade 3';
    case 'Grade 3':
      return 'Grade 4';
    case 'Grade 4':
      return 'Grade 5';
    case 'Grade 5':
      return 'Grade 6';
    case 'Grade 6':
      return 'Grade 7';
    case 'Grade 7':
      return 'Grade 8';
    default:
      return null;
  }
};

export default function App() {
  // --- AUTHENTICATION STATE ---
const [currentUser, setCurrentUser] = useState<{ email: string; role: 'super_admin' | 'regular_admin'; user_id?: string } | null>(() => {
  const stored = localStorage.getItem('khyber_academy_session');
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return null;
    }
  }
  return null;
});

const [currentSchoolId, setCurrentSchoolId] = useState<string | null>(() => {
  return localStorage.getItem('khyber_school_id');
});

const [currentSchoolName, setCurrentSchoolName] = useState<string>(() => {
  return localStorage.getItem('khyber_school_name') || 'School';
});

// --- CLASS FEE MANAGEMENT STATE ---
const [classFees, setClassFees] = useState<any[]>([]);
const [classFeeHistory, setClassFeeHistory] = useState<any[]>([]);
const [feeMgmtClass, setFeeMgmtClass] = useState<string>('Class 1');
const [feeMgmtAmount, setFeeMgmtAmount] = useState<string>('');
const [feeMgmtApplyMode, setFeeMgmtApplyMode] = useState<'future' | 'all'>('future');
const [feeMgmtEffectiveDate, setFeeMgmtEffectiveDate] = useState<string>(getTodayDateString());
const [isUpdatingClassFee, setIsUpdatingClassFee] = useState<boolean>(false);
// --- CURRENT SCHOOL PLAN STATE ---
const [currentSchoolPlan, setCurrentSchoolPlan] = useState<{
  id: string;
  name: string;
  max_students: number | null;
  max_staff: number | null;
  attendance_enabled: boolean;
  reports_enabled: boolean;
  fee_collection_enabled: boolean;
} | null>(null);

// --- CENTRAL ADMIN PANEL STATE ---
const [allSchools, setAllSchools] = useState<any[]>([]);
const [schoolStats, setSchoolStats] = useState<Record<string, { students: number; staff: number; payments: number }>>({});
const [isPlatformAdmin, setIsPlatformAdmin] = useState<boolean>(false);
const [showCreateSchoolModal, setShowCreateSchoolModal] = useState<boolean>(false);
const [newSchoolName, setNewSchoolName] = useState('');
const [newSchoolSlug, setNewSchoolSlug] = useState('');
const [newSchoolEmail, setNewSchoolEmail] = useState('');
const [newSchoolPassword, setNewSchoolPassword] = useState('');
const [newSchoolPhone, setNewSchoolPhone] = useState('');
const [newSchoolPlan, setNewSchoolPlan] = useState('trial');
const [isCreatingSchool, setIsCreatingSchool] = useState(false);

const [loginEmail, setLoginEmail] = useState('');
const [loginPassword, setLoginPassword] = useState('');
const [loginError, setLoginError] = useState('');
const [isLoggingIn, setIsLoggingIn] = useState(false);

  // --- APPLICATION STATE ---
  const [students, setStudents] = useState<Student[]>(INITIAL_STUDENTS);
  const [payments, setPayments] = useState<FeePayment[]>(INITIAL_ALL_PAYMENTS);
  const [staff, setStaff] = useState<Staff[]>([]);
const [activeTab, setActiveTab] = useState<'dashboard' | 'fee_submission' | 'student_list' | 'new_admission' | 'staff_list' | 'add_staff' | 'attendance' | 'attendance_report' | 'central_admin' | 'class_fee_management'>('dashboard');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [currentDashboardDate, setCurrentDashboardDate] = useState<string>(getTodayDateString());
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [attendanceSyncVersion, setAttendanceSyncVersion] = useState(0);

  // Cross-module live sync listener for attendance records
  useEffect(() => {
    const handleAttendanceSync = () => {
      setAttendanceSyncVersion(v => v + 1);
    };
    window.addEventListener('attendance_updated', handleAttendanceSync);
    return () => window.removeEventListener('attendance_updated', handleAttendanceSync);
  }, []);

  // --- ATTENDANCE STATS FOR DASHBOARD ---
  const dashboardAttendanceStats = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let holidaysCount = 0;
    let nextHolidayText = 'None';

    try {
      const recordsStr = localStorage.getItem('attendance_records_v1');
      if (recordsStr) {
        const records = JSON.parse(recordsStr);
        const todayRecords = records[currentDashboardDate];
        if (todayRecords) {
          Object.values(todayRecords).forEach((record: any) => {
            if (record.status === 'PRESENT') present++;
            else if (record.status === 'LATE') late++;
          });
        }
      }
      
      let isHoliday = new Date(currentDashboardDate).getDay() === 0;
      
      const settingsStr = localStorage.getItem('attendance_settings_v1');
      const settings = settingsStr ? JSON.parse(settingsStr) : {};
      const holidays: string[] = settings.manualHolidays || [];
      
      if (holidays.includes(currentDashboardDate)) {
        isHoliday = true;
      }

      // Count holidays for the current month including Sundays
      const currentYear = parseInt(currentDashboardDate.substring(0, 4));
      const currentMonth = parseInt(currentDashboardDate.substring(5, 7)) - 1; // 0-indexed
      
      const allHolidaysInMonth = new Set<string>();
      
      // Add all Sundays
      const iterDate = new Date(currentYear, currentMonth, 1);
      while (iterDate.getMonth() === currentMonth) {
        if (iterDate.getDay() === 0) {
          const sundayStr = `${iterDate.getFullYear()}-${String(iterDate.getMonth() + 1).padStart(2, '0')}-${String(iterDate.getDate()).padStart(2, '0')}`;
          allHolidaysInMonth.add(sundayStr);
        }
        iterDate.setDate(iterDate.getDate() + 1);
      }
      
      // Add manual holidays for this month
      const currentMonthPrefix = currentDashboardDate.substring(0, 7);
      holidays.forEach((h: string) => {
        if (h.startsWith(currentMonthPrefix)) {
          allHolidaysInMonth.add(h);
        }
      });
      
      holidaysCount = allHolidaysInMonth.size;
      
      // Find next holiday (Sunday or manual)
      const futureHolidaysSet = new Set<string>();
      holidays.filter((h: string) => h >= currentDashboardDate).forEach((h: string) => futureHolidaysSet.add(h));
      
      const d = new Date(currentDashboardDate);
      for (let i = 0; i < 30; i++) {
        if (d.getDay() === 0) {
          const sundayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          if (sundayStr >= currentDashboardDate) futureHolidaysSet.add(sundayStr);
        }
        d.setDate(d.getDate() + 1);
      }
      
      const sortedFutureHolidays = Array.from(futureHolidaysSet).sort();
      if (sortedFutureHolidays.length > 0) {
        const nextDate = new Date(sortedFutureHolidays[0]);
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        
        let eventName = 'Sunday Off';
        if (holidays.includes(sortedFutureHolidays[0])) {
          eventName = 'Holiday';
        }
        nextHolidayText = `${eventName} (${monthNames[nextDate.getMonth()]} ${nextDate.getDate()})`;
      }

      if (!isHoliday && students.length > 0) {
        absent = Math.max(0, students.length - (present + late));
      }
      
    } catch (e) {
      console.error('Error computing dashboard attendance stats', e);
    }
    
    return { present, late, absent, holidaysCount, nextHolidayText };
  }, [currentDashboardDate, students.length, activeTab, attendanceSyncVersion]);

  useEffect(() => {
    const syncFullscreenState = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    syncFullscreenState();
    document.addEventListener('fullscreenchange', syncFullscreenState);

    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreenState);
    };
  }, []);

  const handleToggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch (err) {
      console.error('Unable to toggle fullscreen mode:', err);
      setToastMessage({ type: 'info', text: 'Fullscreen mode is not available in this browser window.' });
    }
  };

  useEffect(() => {
    const syncDashboardDate = () => {
      setCurrentDashboardDate(getTodayDateString());
    };

    syncDashboardDate();

    const now = new Date();
    const nextMidnight = new Date(now);
    nextMidnight.setHours(24, 0, 0, 0);
    const timeoutId = window.setTimeout(syncDashboardDate, nextMidnight.getTime() - now.getTime());

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, []);

  // --- REAL-TIME FIREBASE SYNCRONIZATION & SEEDING ---
  // useEffect(() => {
  //   let active = true;

  //   async function initFirebaseSync() {
  //     if (!isFirebaseConfigured) return;

  //     // Ensure Firestore database is properly resolved and connected
  //     try {
  //       await ensureDatabaseConnection();
  //     } catch (err) {
  //       console.error('Database connection verification failed:', err);
  //     }

  //     if (!active || !db) return;

  //     try {
  //       // Run migration/seeding if database has no student records
  //       await migrateDataIfEmpty();
  //     } catch (err) {
  //       console.error('Migration failed:', err);
  //     }

  //     if (!active) return;

  //     // Subscribe to students collection in real-time
  //     const unsubscribeStudents = onSnapshot(collection(db, 'students'), (snapshot) => {
  //       const loadedStudents: Student[] = [];
  //       snapshot.forEach((docRef) => {
  //         loadedStudents.push(docRef.data() as Student);
  //       });

  //       if (active) {
  //         setStudents(loadedStudents);
  //       }
  //     }, (error) => {
  //       handleFirestoreError(error, OperationType.LIST, 'students');
  //     });

  //     // Subscribe to staff collection in real-time
  //     const unsubscribeStaff = onSnapshot(collection(db, 'staff'), (snapshot) => {
  //       const loadedStaff: Staff[] = [];
  //       snapshot.forEach((docRef) => {
  //         loadedStaff.push(docRef.data() as Staff);
  //       });

  //       if (active) {
  //         setStaff(loadedStaff);
  //       }
  //     }, (error) => {
  //       handleFirestoreError(error, OperationType.LIST, 'staff');
  //     });

  //     // Subscribe to payments log in real-time
  //     const unsubscribePayments = onSnapshot(collection(db, 'payments'), (snapshot) => {
  //       const loadedPayments: FeePayment[] = [];
  //       snapshot.forEach((docRef) => {
  //         loadedPayments.push(docRef.data() as FeePayment);
  //       });

  //       if (active) {
  //         setPayments(loadedPayments);
  //       }
  //     }, (error) => {
  //       handleFirestoreError(error, OperationType.LIST, 'payments');
  //     });

  //     return () => {
  //       unsubscribeStudents();
  //       unsubscribePayments();
  //       unsubscribeStaff();
  //     };
  //   }

  //   let cleanupPromise: Promise<void | (() => void)> | null = null;
  //   if (isFirebaseConfigured && db) {
  //     cleanupPromise = initFirebaseSync();
  //   }

  //   return () => {
  //     active = false;
  //     if (cleanupPromise) {
  //       cleanupPromise.then((cleanup) => {
  //         if (cleanup) cleanup();
  //       });
  //     }
  //   };
  // }, []);

// --- SUPABASE DATA LOAD ---
useEffect(() => {
  let active = true;

  async function loadAllData() {
    if (!isFirebaseConfigured || !currentSchoolId) return;

    try {
      await ensureDatabaseConnection();
    } catch (err) {
      console.error('Supabase connection failed:', err);
    }

    // Students load karo — sirf apne school ke
    const { data: studentsData, error: studentsErr } = await supabase
      .from('students')
      .select('*')
      .eq('school_id', currentSchoolId);
    if (active && !studentsErr && studentsData) {
      setStudents(studentsData as Student[]);
    }

    // Staff load karo — sirf apne school ka
    const { data: staffData, error: staffErr } = await supabase
      .from('staff')
      .select('*')
      .eq('school_id', currentSchoolId);
    if (active && !staffErr && staffData) {
      setStaff(staffData as Staff[]);
    }

    // Payments load karo — sirf apne school ke
    const { data: paymentsData, error: paymentsErr } = await supabase
      .from('payments')
      .select('*')
      .eq('school_id', currentSchoolId);
    if (active && !paymentsErr && paymentsData) {
      setPayments(paymentsData as FeePayment[]);
    }
  }

  loadAllData();

  return () => {
    active = false;
  };
}, [currentSchoolId]);

useEffect(() => {
  if (isPlatformAdmin) {
    loadAllSchools();
  }
}, [isPlatformAdmin]);

useEffect(() => {
  async function checkPlatformAdmin() {
    if (!currentUser?.user_id) return;
    const { data } = await supabase
      .from('platform_admins')
      .select('user_id')
      .eq('user_id', currentUser.user_id)
      .maybeSingle();
    setIsPlatformAdmin(Boolean(data));
    if (data) {
      setActiveTab('central_admin');
    }
  }
  checkPlatformAdmin();
}, [currentUser?.user_id]);
// Page load par school ka naam load karo
useEffect(() => {
  async function loadSchoolName() {
    if (!currentSchoolId) return;
    const { data } = await supabase
      .from('schools')
      .select('name')
      .eq('id', currentSchoolId)
      .maybeSingle();
    if (data?.name) {
      localStorage.setItem('khyber_school_name', data.name);
      setCurrentSchoolName(data.name);
    }
  }
  loadSchoolName();
}, [currentSchoolId]);
// load current school plan on page load
useEffect(() => {
  async function loadCurrentPlan() {
    if (!currentSchoolId) return;
    
    const { data: schoolData } = await supabase
      .from('schools')
      .select('subscription_plan')
      .eq('id', currentSchoolId)
      .maybeSingle();

    if (schoolData?.subscription_plan) {
      const { data: planData } = await supabase
        .from('plans')
        .select('*')
        .eq('id', schoolData.subscription_plan)
        .maybeSingle();

      if (planData) {
        setCurrentSchoolPlan(planData);
      }
    }
  }
  loadCurrentPlan();
}, [currentSchoolId]);

// Load Class fees when school or tab change
useEffect(() => {
  if (currentSchoolId) {
    loadClassFees();
  }
}, [currentSchoolId, activeTab]);

// Refresh plan on every 30 sec
useEffect(() => {
  if (!currentSchoolId) return;

  const interval = setInterval(async () => {
    const { data: schoolData } = await supabase
      .from('schools')
      .select('subscription_plan')
      .eq('id', currentSchoolId)
      .maybeSingle();

    if (schoolData?.subscription_plan) {
      const { data: planData } = await supabase
        .from('plans')
        .select('*')
        .eq('id', schoolData.subscription_plan)
        .maybeSingle();

      if (planData) {
        setCurrentSchoolPlan(prev => {
          // Sirf tab update karo jab plan actually badla ho
          if (prev?.id !== planData.id) return planData;
          return prev;
        });
      }
    }
  }, 30000); // 30 seconds

  return () => clearInterval(interval);
}, [currentSchoolId]);

  // Auto-redirect if regular admin lands on restricted tabs
  useEffect(() => {
    if (currentUser?.role === 'regular_admin' && (activeTab === 'fee_submission' || activeTab === 'new_admission')) {
      setActiveTab('dashboard');
    }
  }, [currentUser, activeTab]);

 const handleManualLogin = async (e: React.FormEvent) => {
  e.preventDefault();
  setLoginError('');
  setIsLoggingIn(true);

  try {
    // 1. Supabase Auth se login karo
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: loginEmail.trim().toLowerCase(),
      password: loginPassword
    });

    // 2. Pehle authError check
    if (authError || !authData.user) {
      setLoginError('Invalid email or password combination.');
      setIsLoggingIn(false);
      return;
    }

    // 3. Platform admin check — user_schools se PEHLE
    const { data: platformCheck } = await supabase
      .from('platform_admins')
      .select('user_id')
      .eq('user_id', authData.user.id)
      .maybeSingle();

    if (platformCheck) {
      // Platform admin — school_id ki zaroorat nahi
      const session = {
        email: authData.user.email || loginEmail,
        role: 'super_admin' as const,
        user_id: authData.user.id
      };
      localStorage.setItem('khyber_academy_session', JSON.stringify(session));
      localStorage.removeItem('khyber_school_id');
      setCurrentUser(session);
      setIsPlatformAdmin(true);
      localStorage.removeItem('khyber_school_name');
setCurrentSchoolName('Central Admin Panel');
      setCurrentSchoolId(null);
      setActiveTab('central_admin');
      setToastMessage({ type: 'success', text: 'Welcome, Platform Admin!' });
      setIsLoggingIn(false);
      return;
    }

    // 4. Platform admin nahi — normal school flow
    const { data: userSchoolData, error: schoolError } = await supabase
      .from('user_schools')
      .select('school_id, role')
      .eq('user_id', authData.user.id)
      .eq('is_active', true)
      .maybeSingle();

    if (schoolError || !userSchoolData) {
      setLoginError('No school assigned to this account. Contact admin.');
      setIsLoggingIn(false);
      return;
    }

    // 5. School status check
    const { data: schoolStatusData } = await supabase
      .from('schools')
      .select('status')
      .eq('id', userSchoolData.school_id)
      .maybeSingle();

    if (schoolStatusData?.status === 'suspended') {
      setLoginError('This school account has been suspended. Contact platform admin.');
      await supabase.auth.signOut();
      setIsLoggingIn(false);
      return;
    }

    // 6. School session save
    const session = {
      email: authData.user.email || loginEmail,
      role: userSchoolData.role === 'school_admin' ? 'super_admin' as const : 'regular_admin' as const,
      user_id: authData.user.id
    };
    localStorage.setItem('khyber_academy_session', JSON.stringify(session));
    localStorage.setItem('khyber_school_id', userSchoolData.school_id);
    // School ka naam load karo
const { data: schoolNameData } = await supabase
  .from('schools')
  .select('name')
  .eq('id', userSchoolData.school_id)
  .maybeSingle();

if (schoolNameData?.name) {
  localStorage.setItem('khyber_school_name', schoolNameData.name);
  setCurrentSchoolName(schoolNameData.name);
}
    setCurrentUser(session);
    setCurrentSchoolId(userSchoolData.school_id);

    // 7. Plan load
    const { data: schoolPlanData } = await supabase
      .from('schools')
      .select('subscription_plan')
      .eq('id', userSchoolData.school_id)
      .maybeSingle();

    if (schoolPlanData?.subscription_plan) {
      const { data: planData } = await supabase
        .from('plans')
        .select('*')
        .eq('id', schoolPlanData.subscription_plan)
        .maybeSingle();
      if (planData) {
        setCurrentSchoolPlan(planData);
      }
    }

    setToastMessage({ type: 'success', text: 'Welcome back!' });
  } catch (err: any) {
    console.error('Login error:', err);
    setLoginError('Login failed. Please try again.');
  } finally {
    setIsLoggingIn(false);
  }
};

// --- CLASS FEE: Load current fees & history ---
const loadClassFees = async () => {
  if (!currentSchoolId) return;

  const { data: feesData, error: feesErr } = await supabase
    .from('class_fees')
    .select('*')
    .eq('school_id', currentSchoolId)
    .order('class_grade');

  console.log('Class fees loaded:', feesData, 'Error:', feesErr);  // ⬅️ ye add karo

  if (feesData) setClassFees(feesData);

  const { data: historyData } = await supabase
    .from('class_fee_history')
    .select('*')
    .eq('school_id', currentSchoolId)
    .order('created_at', { ascending: false });

  if (historyData) setClassFeeHistory(historyData);
};

// --- CLASS FEE: Class ke hisaab se fee dhoondo (admission ke liye) ---
const getConfiguredFeeForClass = (classGrade: string): number | null => {
  const found = classFees.find(f => f.class_grade === classGrade);
  if (found) return Number(found.monthly_fee);
  return null;
};

// --- CLASS FEE: Update class fee (future months + history) ---
const handleUpdateClassFee = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!currentSchoolId) return;

  const newFee = Number(feeMgmtAmount);
  if (!newFee || newFee <= 0) {
    alert('Please enter a valid fee amount.');
    return;
  }

  setIsUpdatingClassFee(true);
  try {
    const existing = classFees.find(f => f.class_grade === feeMgmtClass);
    const previousFee = existing ? Number(existing.monthly_fee) : 0;

    // 1. class_fees mein save/update karo
    const { error: feeErr } = await supabase
      .from('class_fees')
      .upsert(
        {
          school_id: currentSchoolId,
          class_grade: feeMgmtClass,
          monthly_fee: newFee,
          effective_date: feeMgmtEffectiveDate,
          updated_by: currentUser?.email || 'Admin',
          updated_at: new Date().toISOString()
        },
        { onConflict: 'school_id,class_grade' }
      );
    if (feeErr) throw feeErr;

    // 2. History save karo — effective month/year ke saath
    const effDate = new Date(feeMgmtEffectiveDate);
    const effMonth = getCurrentMonthName();
    const effYear = effDate.getFullYear();

    if (previousFee > 0 && previousFee !== newFee) {
      await supabase.from('class_fee_history').insert({
        school_id: currentSchoolId,
        class_grade: feeMgmtClass,
        previous_fee: previousFee,
        new_fee: newFee,
        effective_date: feeMgmtEffectiveDate,
        effective_month: effMonth,
        effective_year: effYear,
        updated_by: currentUser?.email || 'Admin'
      });
    }

    // 3. Existing students ke liye naya fee "pendingFeeUpdate" set karo
    //    (current month ka fee purana rahega, future months par naya lagega)
    if (feeMgmtApplyMode === 'all' && previousFee > 0 && previousFee !== newFee) {
      // Un students ko dhoondo is class mein jinka fee purani hai
      const { data: studentsToUpdate } = await supabase
        .from('students')
        .select('*')
        .eq('school_id', currentSchoolId)
        .eq('classGrade', feeMgmtClass)
        .eq('monthlyTuitionFee', previousFee);

      if (studentsToUpdate) {
        for (const stu of studentsToUpdate) {
          // Student ka pendingFeeUpdate set karo (monthlyTuitionFee abhi purana hi rahega)
          await supabase
            .from('students')
            .update({
              pendingFeeUpdate: {
                newFee: newFee,
                effectiveMonth: getCurrentMonthName(),  // agle mahine se apply
                effectiveYear: effDate.getFullYear(),
                setAt: new Date().toISOString()
              }
            } as any)
            .eq('id', stu.id)
            .eq('school_id', currentSchoolId);
        }
      }
    }

    setToastMessage({
      type: 'success',
      text: `${feeMgmtClass} fee updated to Rs. ${newFee.toLocaleString()}. New admissions will get the new fee; existing students will get it from next month.`
    });

    setFeeMgmtAmount('');
    await loadClassFees();
  } catch (err: any) {
    console.error('Class fee update error:', err);
    alert('Error updating class fee: ' + err.message);
  } finally {
    setIsUpdatingClassFee(false);
  }
};

// --- CENTRAL ADMIN: Load all schools ---
const loadAllSchools = async () => {
  const { data: schoolsData, error } = await supabase
    .from('schools')
    .select('*')
    .order('created_at', { ascending: false });

  if (error || !schoolsData) return;

  setAllSchools(schoolsData);

  const stats: Record<string, { students: number; staff: number; payments: number }> = {};

  for (const school of schoolsData) {
    const [studentsRes, staffRes, paymentsRes] = await Promise.all([
      supabase.from('students').select('id', { count: 'exact', head: true }).eq('school_id', school.id),
      supabase.from('staff').select('id', { count: 'exact', head: true }).eq('school_id', school.id),
      supabase.from('payments').select('receiptNo', { count: 'exact', head: true }).eq('school_id', school.id),
    ]);

    stats[school.id] = {
      students: studentsRes.count || 0,
      staff: staffRes.count || 0,
      payments: paymentsRes.count || 0,
    };
  }

  setSchoolStats(stats);
};

// --- CENTRAL ADMIN: Create new school (Edge Function call) ---
const handleCreateSchool = async (schoolData: {
  name: string;
  slug: string;
  email: string;
  password: string;
  phone?: string;
  plan?: string;
}) => {
  try {
    const { data, error } = await supabase.functions.invoke('create-school', {
      body: schoolData
    });

    if (error) throw error;

    setToastMessage({
      type: 'success',
      text: `School ${schoolData.name} created successfully!`
    });

    return data;
  } catch (err: any) {
    console.error('Create school error:', err);
    alert('Error creating school: ' + (err.message || 'Unknown error'));
    return null;
  }
};



  // Student detail state (Window 3 sub-navigation)
  const [selectedStudentDetailId, setSelectedStudentDetailId] = useState<string | null>(null);
  const [detailAcademicYear, setDetailAcademicYear] = useState<number>(new Date().getFullYear());
  const [attendanceAcademicYear, setAttendanceAcademicYear] = useState<number>(new Date().getFullYear());
  const [staffAttendanceAcademicYear, setStaffAttendanceAcademicYear] = useState<number>(new Date().getFullYear());
  const [selectedAttendanceMonthModal, setSelectedAttendanceMonthModal] = useState<{
    monthName: string;
    monthIndex: number;
    year: number;
    personType: 'student' | 'teacher';
  } | null>(null);

  // Success Feedback
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'info'; text: string } | null>(null);

  const [printTarget, setPrintTarget] = useState<'receipt' | 'registry' | null>(null);

  // Trigger auto-dismiss toast
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => {
        setToastMessage(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);



  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  const handleToggleSelectStudent = (id: string) => {
    setSelectedStudentIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    const visibleIds = filteredStudents.map(s => s.id);
    const allSelected = visibleIds.every(id => selectedStudentIds.includes(id));
    if (allSelected) {
      setSelectedStudentIds(prev => prev.filter(id => !visibleIds.includes(id)));
    } else {
      setSelectedStudentIds(prev => {
        const merged = [...prev, ...visibleIds];
        return Array.from(new Set(merged));
      });
    }
  };

  // const handleBulkDeleteStudents = async () => {
  //   if (selectedStudentIds.length === 0) return;
  //   const confirmDelete = window.confirm(
  //     `Are you sure you want to permanently delete the ${selectedStudentIds.length} selected student(s) and all of their fee payment history records? This action cannot be undone.`
  //   );
  //   if (!confirmDelete) return;

  //   try {
  //     setLoaderTitle('Deleting Student Records');
  //     setLoaderSubtitle(`Permanently removing ${selectedStudentIds.length} selected student profile(s) and associated fee history records from the database...`);
  //     setIsSubmittingFee(true);
  //     const batch = writeBatch(db);

  //     selectedStudentIds.forEach(studentId => {
  //       batch.delete(doc(db, 'students', studentId));
  //       const studentPayments = payments.filter(p => p.studentId === studentId);
  //       studentPayments.forEach(payment => {
  //         batch.delete(doc(db, 'payments', payment.receiptNo));
  //       });
  //     });

  //     await batch.commit();
  //     setSelectedStudentIds([]);
  //     setToastMessage({
  //       type: 'success',
  //       text: `Successfully deleted ${selectedStudentIds.length} student(s) and their payment history records.`
  //     });
  //   } catch (error: any) {
  //     console.error("Error bulk deleting students:", error);
  //     alert("Error deleting students: " + error.message);
  //   } finally {
  //     setIsSubmittingFee(false);
  //   }
  // };

  const handleBulkDeleteStudents = async () => {
  if (selectedStudentIds.length === 0) return;
  const confirmDelete = window.confirm(
    `Are you sure you want to permanently delete the ${selectedStudentIds.length} selected student(s) and all of their fee payment history records? This action cannot be undone.`
  );
  if (!confirmDelete) return;

  try {
    setLoaderTitle('Deleting Student Records');
    setLoaderSubtitle(`Permanently removing ${selectedStudentIds.length} selected student profile(s) and associated fee history records from the database...`);
    setIsSubmittingFee(true);

    // Supabase: students delete karo
    const { error: studentsErr } = await supabase
      .from('students')
      .delete()
      .in('id', selectedStudentIds);
    if (studentsErr) throw studentsErr;

    // Supabase: unke payments delete karo
    const { error: paymentsErr } = await supabase
      .from('payments')
      .delete()
      .in('studentId', selectedStudentIds);
    if (paymentsErr) throw paymentsErr;

    setSelectedStudentIds([]);
    setStudents(prev => prev.filter(s => !selectedStudentIds.includes(s.id)));

    setToastMessage({
      type: 'success',
      text: `Successfully deleted ${selectedStudentIds.length} student(s) and their payment history records.`
    });
  } catch (error: any) {
    console.error("Error bulk deleting students:", error);
    alert("Error deleting students: " + error.message);
  } finally {
    setIsSubmittingFee(false);
  }
};
  // const handleBulkPromoteStudents = async () => {
  //   if (selectedStudentIds.length === 0) return;

  //   // Find all students to be promoted
  //   const studentsToPromote = students.filter(s => selectedStudentIds.includes(s.id));

  //   // Check if any selected student is eligible for promotion
  //   const canPromoteAny = studentsToPromote.some(s => getNextClass(s.classGrade) !== null);
  //   if (!canPromoteAny) {
  //     alert("Selected student(s) are already in the highest grade (Grade 8) and cannot be promoted further.");
  //     return;
  //   }

  //   const confirmPromote = window.confirm(
  //     `Are you sure you want to promote the ${selectedStudentIds.length} selected student(s) to their next respective classes?`
  //   );
  //   if (!confirmPromote) return;

  //   try {
  //     setLoaderTitle('Promoting Students');
  //     setLoaderSubtitle(`Promoting ${selectedStudentIds.length} selected student(s) to the next class grade in the database...`);
  //     setIsSubmittingFee(true);

  //     if (isFirebaseConfigured && db) {
  //       const batch = writeBatch(db);
  //       let promotedCount = 0;

  //       studentsToPromote.forEach(student => {
  //         const nextClass = getNextClass(student.classGrade);
  //         if (nextClass) {
  //           const docRef = doc(db, 'students', student.id);
  //           batch.update(docRef, { classGrade: nextClass });
  //           promotedCount++;
  //         }
  //       });

  //       if (promotedCount > 0) {
  //         await batch.commit();
  //       }

  //       setToastMessage({
  //         type: 'success',
  //         text: `Successfully promoted ${promotedCount} student(s) to the next class.`
  //       });
  //     } else {
  //       // Local state fallback
  //       let promotedCount = 0;
  //       setStudents(prev =>
  //         prev.map(student => {
  //           if (selectedStudentIds.includes(student.id)) {
  //             const nextClass = getNextClass(student.classGrade);
  //             if (nextClass) {
  //               promotedCount++;
  //               return { ...student, classGrade: nextClass };
  //             }
  //           }
  //           return student;
  //         })
  //       );

  //       setToastMessage({
  //         type: 'success',
  //         text: `Successfully promoted ${promotedCount} student(s) to the next class (Local Mode).`
  //       });
  //     }

  //     setSelectedStudentIds([]);
  //   } catch (error: any) {
  //     console.error("Error promoting students:", error);
  //     alert("Error promoting students: " + error.message);
  //   } finally {
  //     setIsSubmittingFee(false);
  //   }
  // };

  // --- WINDOW 1: FEE SUBMISSION FORM STATE ---

  const handleBulkPromoteStudents = async () => {
  if (selectedStudentIds.length === 0) return;

  const studentsToPromote = students.filter(s => selectedStudentIds.includes(s.id));
  const canPromoteAny = studentsToPromote.some(s => getNextClass(s.classGrade) !== null);
  if (!canPromoteAny) {
    alert("Selected student(s) are already in the highest grade (Grade 8) and cannot be promoted further.");
    return;
  }

  const confirmPromote = window.confirm(
    `Are you sure you want to promote the ${selectedStudentIds.length} selected student(s) to their next respective classes?`
  );
  if (!confirmPromote) return;

  try {
    setLoaderTitle('Promoting Students');
    setLoaderSubtitle(`Promoting ${selectedStudentIds.length} selected student(s) to the next class grade in the database...`);
    setIsSubmittingFee(true);

    let promotedCount = 0;

    // update student
    for (const student of studentsToPromote) {
      const nextClass = getNextClass(student.classGrade);
      if (nextClass) {
        const { error } = await supabase
          .from('students')
          .update({ classGrade: nextClass })
          .eq('id', student.id);
        if (!error) promotedCount++;
      }
    }

    setToastMessage({
      type: 'success',
      text: `Successfully promoted ${promotedCount} student(s) to the next class.`
    });

    setSelectedStudentIds([]);
  } catch (error: any) {
    console.error("Error promoting students:", error);
    alert("Error promoting students: " + error.message);
  } finally {
    setIsSubmittingFee(false);
  }
};

  const [feeStudentId, setFeeStudentId] = useState<string>('');
  const [feeMonth, setFeeMonth] = useState<string>(getCurrentMonthName()); // Default to current month name dynamically
  const [feeYear, setFeeYear] = useState<number>(new Date().getFullYear());
  const [paymentDate, setPaymentDate] = useState<string>(getTodayDateString()); // Today
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Bank Transfer' | 'Cheque' | 'Online'>('Cash');
  const [remarks, setRemarks] = useState<string>('');

  // Fee checked options & amounts
  const [tuitionChecked, setTuitionChecked] = useState<boolean>(true);
  const [tuitionAmount, setTuitionAmount] = useState<number | ''>(3500);
  const [transportChecked, setTransportChecked] = useState<boolean>(false);
  const [transportAmount, setTransportAmount] = useState<number | ''>(3000);
  const [examChecked, setExamChecked] = useState<boolean>(false);
  const [examAmount, setExamAmount] = useState<number | ''>(500);
  const [bookletChecked, setBookletChecked] = useState<boolean>(false);
  const [bookletAmount, setBookletAmount] = useState<number | ''>(600);

  // Partial payment state — Tuition Fee only
  // receivedTuitionAmount: how much tuition the user is paying RIGHT NOW in this session
  const [receivedTuitionAmount, setReceivedTuitionAmount] = useState<number | ''>(3500);

  // Receipt numbering with auto-generated state synced with Firebase / local storage fallback
  const [receiptSequence, setReceiptSequence] = useState<number>(1);

  useEffect(() => {
    let active = true;
    async function loadReceiptNo() {
      const nextNo = await getNextReceiptNumber();
      if (active) {
        setReceiptSequence(nextNo);
      }
    }
    // Load whenever tab shifts or payments log changes
    if (activeTab === 'fee_submission' || activeTab === 'dashboard') {
      loadReceiptNo();
    }
    return () => {
      active = false;
    };
  }, [activeTab, payments]);

  const currentReceiptNo = useMemo(() => {
    return formatReceiptNumber(receiptSequence, feeYear);
  }, [receiptSequence, feeYear]);

  // Detected student on submission form
  const matchedSubmissionStudent = useMemo(() => {
    if (!feeStudentId.trim()) return null;
    return students.find(s => s.id.toLowerCase() === feeStudentId.trim().toLowerCase()) || null;
  }, [feeStudentId, students]);

// Keep fee form in sync when matched student changes
useEffect(() => {
  if (matchedSubmissionStudent) {
    let studentFee = matchedSubmissionStudent.monthlyTuitionFee ?? 3500;

    // Check karo ke student ka pendingFeeUpdate hai aur selected month usse aage hai
    const pendingUpdate = (matchedSubmissionStudent as any)?.pendingFeeUpdate;
    if (pendingUpdate) {
      const selectedMonthIndex = ALL_MONTHS.indexOf(feeMonth);
      const effectiveMonthIndex = ALL_MONTHS.indexOf(pendingUpdate.effectiveMonth);
      const selectedYear = feeYear;
      const effectiveYear = pendingUpdate.effectiveYear;

      if (
        selectedYear > effectiveYear ||
        (selectedYear === effectiveYear && selectedMonthIndex > effectiveMonthIndex)
      ) {
        studentFee = pendingUpdate.newFee;
      }
    }

    const monthRecord = selectedYearPaidMonths[feeMonth];
    if (monthRecord?.partiallyPaid && !monthRecord?.paid && monthRecord.tuitionRemaining) {
      setReceivedTuitionAmount(monthRecord.tuitionRemaining);
      setTuitionAmount(monthRecord.tuitionTotal ?? studentFee);
    } else {
      setTuitionAmount(studentFee);
      setReceivedTuitionAmount(studentFee);
    }
  }
}, [matchedSubmissionStudent?.id, matchedSubmissionStudent?.monthlyTuitionFee, feeMonth, feeYear]);
  // Dynamically resolve paid months mapping for the selected academic feeYear
  const selectedYearPaidMonths = useMemo(() => {
    if (!matchedSubmissionStudent) return {};

    const baseMonths = feeYear === LEGACY_PAID_MONTHS_YEAR
      ? { ...matchedSubmissionStudent.paidMonths }
      : {};

    // Legacy student.paidMonths belongs to the seeded 2026 data only. Other years
    // are rebuilt from payment logs so paid buttons reset when the year changes.

    // Now, override with actual payments found in our payments database for this student and this selected feeYear!
    const studentPaymentsForYear = payments.filter(p => p.studentId === matchedSubmissionStudent.id && p.academicYear === feeYear);
    
    // We group payments by month for this year to reconstruct the paid/partially-paid status!
    studentPaymentsForYear.forEach(p => {
      const month = p.month;
      
      // Find total tuition paid for this month across all payments in this year
      const monthlyTuitionPayments = studentPaymentsForYear.filter(pm => pm.month === month);
      const totalTuitionPaid = monthlyTuitionPayments.reduce((sum, pm) => sum + pm.tuitionFee, 0);
      const totalPaidOverall = monthlyTuitionPayments.reduce((sum, pm) => sum + pm.totalPaid, 0);
      const totalTransportPaid = monthlyTuitionPayments.reduce((sum, pm) => sum + pm.transportFee, 0);
      const totalExamPaid = monthlyTuitionPayments.reduce((sum, pm) => sum + pm.examFee, 0);
      const totalBookletPaid = monthlyTuitionPayments.reduce((sum, pm) => sum + (pm.bookletFee ?? 0), 0);
      
      // Dynamically resolve expected full tuition for this month:
      // 1. If any payment in this month recorded tuitionTotal, take the latest one.
      // 2. Or if baseMonths[month]?.tuitionTotal is already recorded.
      // 3. Or student's configured monthlyTuitionFee.
      // 4. Default fallback: 3500.
      const paymentsWithTotal = monthlyTuitionPayments.filter(pm => typeof pm.tuitionTotal === 'number' && pm.tuitionTotal > 0);
      const expectedTuition = paymentsWithTotal.length > 0
        ? paymentsWithTotal[paymentsWithTotal.length - 1].tuitionTotal!
        : (baseMonths[month]?.tuitionTotal ?? matchedSubmissionStudent.monthlyTuitionFee ?? 3500);
      
      if (totalTuitionPaid >= expectedTuition) {
        baseMonths[month] = {
          paid: true,
          partiallyPaid: false,
          amountPaid: totalPaidOverall,
          tuitionTotal: expectedTuition,
          tuitionPaid: expectedTuition,
          tuitionRemaining: 0,
          transportPaid: totalTransportPaid,
          examPaid: totalExamPaid,
          bookletPaid: totalBookletPaid,
          receiptNo: p.receiptNo,
          paymentDate: p.paymentDate,
          paymentMethod: p.paymentMethod
        };
      } else {
        baseMonths[month] = {
          paid: false,
          partiallyPaid: true,
          amountPaid: totalPaidOverall,
          tuitionTotal: expectedTuition,
          tuitionPaid: totalTuitionPaid,
          tuitionRemaining: Math.max(0, expectedTuition - totalTuitionPaid),
          transportPaid: totalTransportPaid,
          examPaid: totalExamPaid,
          bookletPaid: totalBookletPaid,
          receiptNo: p.receiptNo,
          paymentDate: p.paymentDate,
          paymentMethod: p.paymentMethod
        };
      }
    });

    return baseMonths;
  }, [matchedSubmissionStudent, feeYear, payments]);

  // Auto-detect partial payment info when student + month change
  const partialPaymentInfo = useMemo(() => {
    if (!matchedSubmissionStudent || !feeMonth) return null;
    const monthRecord = selectedYearPaidMonths[feeMonth];
    if (monthRecord?.partiallyPaid && !monthRecord?.paid) {
      return {
        tuitionTotal: monthRecord.tuitionTotal ?? Number(tuitionAmount || 0),
        tuitionPaid: monthRecord.tuitionPaid ?? 0,
        tuitionRemaining: monthRecord.tuitionRemaining ?? (monthRecord.tuitionTotal ?? Number(tuitionAmount || 0)),
      };
    }
    return null;
  }, [matchedSubmissionStudent, feeMonth, tuitionAmount, selectedYearPaidMonths]);

  // Total fee = received tuition (partial or full) + other checked fees
  // receivedTuitionAmount drives the tuition portion; tuitionAmount stores the full fee reference
  const totalCalculatedFee = useMemo(() => {
    let sum = 0;
    if (tuitionChecked) sum += Number(receivedTuitionAmount || 0);
    if (transportChecked) sum += Number(transportAmount || 0);
    if (examChecked) sum += Number(examAmount || 0);
    if (bookletChecked) sum += Number(bookletAmount || 0);
    return sum;
  }, [tuitionChecked, receivedTuitionAmount, transportChecked, transportAmount, examChecked, examAmount, bookletChecked, bookletAmount]);

  // Receipt preview states
  const [receiptPreview, setReceiptPreview] = useState<{
    receiptNo: string;
    student: Student;
    month: string;
    year: number;
    paymentDate: string;
    tuitionPaid: number;
    transportPaid: number;
    examPaid: number;
    bookletPaid: number;
    total: number;
    totalAmount?: number;
    receivedAmount?: number;
    remainingAmount?: number;
    paymentMethod: string;
    remarks: string;
  } | null>(null);

  // Print popup state
  const [showPrintOverlay, setShowPrintOverlay] = useState<boolean>(false);
  const [printReceiptData, setPrintReceiptData] = useState<any | null>(null);
  const [isSubmittingFee, setIsSubmittingFee] = useState<boolean>(false);
  const [loaderTitle, setLoaderTitle] = useState<string>('Generating Secure Challan');
  const [loaderSubtitle, setLoaderSubtitle] = useState<string>('Syncing database records and preparing your print receipt. Please wait...');

  // Manage print class hooks for body styling sizing (A6 vs A4)
  useEffect(() => {
    if (showPrintOverlay && printReceiptData) {
      if (printReceiptData.historyOnly) {
        document.body.classList.add('print-history-active');
        document.body.classList.remove('print-a6-active', 'print-registry-active');
      } else {
        document.body.classList.add('print-a6-active');
        document.body.classList.remove('print-history-active', 'print-registry-active');
      }
    } else if (printTarget === 'registry') {
      document.body.classList.add('print-registry-active');
      document.body.classList.remove('print-a6-active', 'print-history-active');
    } else {
      document.body.classList.remove('print-a6-active', 'print-registry-active', 'print-history-active');
    }
  }, [showPrintOverlay, printReceiptData, printTarget]);

  // Helper autofills
  const handleSelectStudentForFeeSubmission = (studentId: string) => {
    setFeeStudentId(studentId);
    setReceiptPreview(null);
  };

  // --- WINDOW 2: STUDENT LIST STATE ---
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('All');

  const filteredStudents = useMemo(() => {
    return students.filter(student => {
      const matchesSearch = student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.id.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesClass = selectedClassFilter === 'All' || student.classGrade === selectedClassFilter;
      return matchesSearch && matchesClass;
    });
  }, [students, searchQuery, selectedClassFilter]);

  // Class list options
  const classGrades = ['New Nursery', 'Red Nursery', 'Prep Yellow', 'Prep Pink', 'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8'];

  const currentMonthName = getCurrentMonthName();
  const currentYearVal = new Date().getFullYear();
  const academicYearOptions = useMemo(() => {
    const years: number[] = [];
    for (let y = currentYearVal - 1; y <= currentYearVal + 5; y++) {
      years.push(y);
    }
    return years;
  }, [currentYearVal]);
  const visibleAcademicYear = selectedStudentDetailId
    ? detailAcademicYear
    : activeTab === 'fee_submission'
      ? feeYear
      : currentYearVal;
  const paymentsForVisibleAcademicYear = useMemo(() => {
    return payments.filter(payment => payment.academicYear === visibleAcademicYear);
  }, [payments, visibleAcademicYear]);

  // Dynamic Month Status Checker for a student in a specific year and month
  const getStudentMonthStatus = (student: Student, month: string, year: number) => {
    // 1. Check if the month is before student's admission date (LOCKED / INACTIVE)
    const monthIndex = ALL_MONTHS.indexOf(month);
    let admissionMonthIndex = -1;
    let admissionYear = -1;
    if (student.admissionDate) {
      const admDate = new Date(student.admissionDate);
      admissionMonthIndex = admDate.getMonth();
      admissionYear = admDate.getFullYear();
    }
    const isBeforeAdmission = admissionYear > 0 && (
      year < admissionYear || 
      (year === admissionYear && monthIndex < admissionMonthIndex)
    );

    if (isBeforeAdmission) {
      return 'INACTIVE';
    }

    // 2. Check payments database for this student, month, and year
    const paymentsForMonth = payments.filter(
      p => p.studentId === student.id && p.academicYear === year && p.month === month
    );

    if (paymentsForMonth.length > 0) {
      const totalTuitionPaid = paymentsForMonth.reduce((sum, pm) => sum + pm.tuitionFee, 0);
      const paymentsWithTotal = paymentsForMonth.filter(pm => typeof pm.tuitionTotal === 'number' && pm.tuitionTotal > 0);
      const expectedTuition = paymentsWithTotal.length > 0
        ? paymentsWithTotal[paymentsWithTotal.length - 1].tuitionTotal!
        : (student.paidMonths?.[month]?.tuitionTotal ?? student.monthlyTuitionFee ?? 3500);

      if (totalTuitionPaid >= expectedTuition) {
        return 'PAID';
      } else if (totalTuitionPaid > 0) {
        return 'PARTIAL';
      }
    }

    return 'PENDING';
  };

  // --- WINDOW 3: FEE PAYMENT HISTORY LOGS ---
  const selectedStudentDetailed = useMemo(() => {
    return students.find(s => s.id === selectedStudentDetailId) || null;
  }, [selectedStudentDetailId, students]);

  const selectedStudentPaymentsHistory = useMemo(() => {
    if (!selectedStudentDetailed) return [];
    return payments.filter(p => p.studentId === selectedStudentDetailed.id && p.academicYear === detailAcademicYear);
  }, [selectedStudentDetailed, detailAcademicYear, payments]);

  const selectedStudentResolvedMonths = useMemo(() => {
    if (!selectedStudentDetailed) return {};

    const baseMonths = detailAcademicYear === LEGACY_PAID_MONTHS_YEAR
      ? { ...selectedStudentDetailed.paidMonths }
      : {};
    const studentPaymentsForYear = payments.filter(p => p.studentId === selectedStudentDetailed.id && p.academicYear === detailAcademicYear);

    studentPaymentsForYear.forEach(p => {
      const month = p.month;
      const monthlyTuitionPayments = studentPaymentsForYear.filter(pm => pm.month === month);
      const totalTuitionPaid = monthlyTuitionPayments.reduce((sum, pm) => sum + pm.tuitionFee, 0);
      const totalPaidOverall = monthlyTuitionPayments.reduce((sum, pm) => sum + pm.totalPaid, 0);
      const totalTransportPaid = monthlyTuitionPayments.reduce((sum, pm) => sum + pm.transportFee, 0);
      const totalExamPaid = monthlyTuitionPayments.reduce((sum, pm) => sum + pm.examFee, 0);
      const totalBookletPaid = monthlyTuitionPayments.reduce((sum, pm) => sum + (pm.bookletFee ?? 0), 0);

      const paymentsWithTotal = monthlyTuitionPayments.filter(pm => typeof pm.tuitionTotal === 'number' && pm.tuitionTotal > 0);
      const expectedTuition = paymentsWithTotal.length > 0
        ? paymentsWithTotal[paymentsWithTotal.length - 1].tuitionTotal!
        : (baseMonths[month]?.tuitionTotal ?? selectedStudentDetailed.monthlyTuitionFee ?? 3500);
      
      if (totalTuitionPaid >= expectedTuition) {
        baseMonths[month] = {
          paid: true,
          partiallyPaid: false,
          amountPaid: totalPaidOverall,
          tuitionTotal: expectedTuition,
          tuitionPaid: expectedTuition,
          tuitionRemaining: 0,
          transportPaid: totalTransportPaid,
          examPaid: totalExamPaid,
          bookletPaid: totalBookletPaid,
          receiptNo: p.receiptNo,
          paymentDate: p.paymentDate,
          paymentMethod: p.paymentMethod
        };
      } else {
        baseMonths[month] = {
          paid: false,
          partiallyPaid: true,
          amountPaid: totalPaidOverall,
          tuitionTotal: expectedTuition,
          tuitionPaid: totalTuitionPaid,
          tuitionRemaining: Math.max(0, expectedTuition - totalTuitionPaid),
          transportPaid: totalTransportPaid,
          examPaid: totalExamPaid,
          bookletPaid: totalBookletPaid,
          receiptNo: p.receiptNo,
          paymentDate: p.paymentDate,
          paymentMethod: p.paymentMethod
        };
      }
    });

    return baseMonths;
  }, [selectedStudentDetailed, detailAcademicYear, payments]);

  // --- WINDOW 4: ADMISSION FORM STATE ---
  const [admFullName, setAdmFullName] = useState<string>('');
  const [admFatherName, setAdmFatherName] = useState<string>('');
  const [admDob, setAdmDob] = useState<string>('');
  const [admGender, setAdmGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const admissionClassGrades = ['New Nursery', 'Red Nursery', 'Prep Yellow', 'Prep Pink', 'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8'];
  const [admClass, setAdmClass] = useState<string>('New Nursery');
  const [admSection, setAdmSection] = useState<'A' | 'B'>('A');
  const [admStudentMobile, setAdmStudentMobile] = useState<string>('');
  const [admGuardianName, setAdmGuardianName] = useState<string>('');
  const [admParentMobile, setAdmParentMobile] = useState<string>('');
  const [admParentEmail, setAdmParentEmail] = useState<string>('');
  const [admAddress, setAdmAddress] = useState<string>('');
  const [admAdmissionDate, setAdmAdmissionDate] = useState<string>(getTodayDateString());
  const [admTuitionFee, setAdmTuitionFee] = useState<number | ''>(3500);
  const [admFormError, setAdmFormError] = useState<string | null>(null);
// auto-set configured fee when class select
useEffect(() => {
  if (admClass && classFees.length > 0) {
    const configured = getConfiguredFeeForClass(admClass);
    if (configured !== null) {
      setAdmTuitionFee(configured);
    }
  }
}, [admClass, classFees]);

  // --- STAFF REGISTRY FORM STATE ---
  const [admStaffFullName, setAdmStaffFullName] = useState<string>('');
  const [admStaffFatherName, setAdmStaffFatherName] = useState<string>('');
  const [admStaffDob, setAdmStaffDob] = useState<string>('');
  const [admStaffGender, setAdmStaffGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const staffDesignations = ['Teacher', 'Senior Teacher', 'Principal', 'Vice Principal', 'Admin Staff', 'Coordinator', 'Clerk', 'Support Staff', 'Other'];
  const staffDepartments = ['Academic', 'Admin', 'Accounts', 'Operations', 'Transport', 'Other'];
  const [admStaffDesignation, setAdmStaffDesignation] = useState<string>('Teacher');
  const [admStaffDepartment, setAdmStaffDepartment] = useState<string>('Academic');
  const [admStaffMobile, setAdmStaffMobile] = useState<string>('');
  const [admStaffEmergencyName, setAdmStaffEmergencyName] = useState<string>('');
  const [admStaffEmergencyMobile, setAdmStaffEmergencyMobile] = useState<string>('');
  const [admStaffEmail, setAdmStaffEmail] = useState<string>('');
  const [admStaffAddress, setAdmStaffAddress] = useState<string>('');
  const [admStaffJoiningDate, setAdmStaffJoiningDate] = useState<string>(getTodayDateString());
  const [admStaffFormError, setAdmStaffFormError] = useState<string | null>(null);

  // --- EDIT STAFF PROFILE STATE ---
  const [isEditingStaff, setIsEditingStaff] = useState<boolean>(false);
  const [editStaffId, setEditStaffId] = useState<string>('');
  const [editStaffFullName, setEditStaffFullName] = useState<string>('');
  const [editStaffFatherName, setEditStaffFatherName] = useState<string>('');
  const [editStaffDob, setEditStaffDob] = useState<string>('');
  const [editStaffGender, setEditStaffGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [editStaffDesignation, setEditStaffDesignation] = useState<string>('Teacher');
  const [editStaffDepartment, setEditStaffDepartment] = useState<string>('Academic');
  const [editStaffMobile, setEditStaffMobile] = useState<string>('');
  const [editStaffEmergencyName, setEditStaffEmergencyName] = useState<string>('');
  const [editStaffEmergencyMobile, setEditStaffEmergencyMobile] = useState<string>('');
  const [editStaffEmail, setEditStaffEmail] = useState<string>('');
  const [editStaffAddress, setEditStaffAddress] = useState<string>('');
  const [editStaffJoiningDate, setEditStaffJoiningDate] = useState<string>('');
  const [editStaffFormError, setEditStaffFormError] = useState<string | null>(null);

  const [selectedStaffDetailId, setSelectedStaffDetailId] = useState<string | null>(null);
  const selectedStaffDetailed = useMemo(() => {
    return staff.find(s => s.id === selectedStaffDetailId) || null;
  }, [staff, selectedStaffDetailId]);

  const [staffSearchQuery, setStaffSearchQuery] = useState<string>('');
  const [selectedDesignationFilter, setSelectedDesignationFilter] = useState<string>('All');
  const [selectedDepartmentFilter, setSelectedDepartmentFilter] = useState<string>('All');

  const filteredStaff = useMemo(() => {
    return staff.filter(member => {
      const matchesSearch = member.name.toLowerCase().includes(staffSearchQuery.toLowerCase()) ||
        member.id.toLowerCase().includes(staffSearchQuery.toLowerCase());
      const matchesDesignation = selectedDesignationFilter === 'All' || member.designation === selectedDesignationFilter;
      const matchesDepartment = selectedDepartmentFilter === 'All' || member.department === selectedDepartmentFilter;
      return matchesSearch && matchesDesignation && matchesDepartment;
    });
  }, [staff, staffSearchQuery, selectedDesignationFilter, selectedDepartmentFilter]);

  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>([]);

  const handleToggleSelectStaff = (id: string) => {
    setSelectedStaffIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAllStaff = () => {
    const visibleIds = filteredStaff.map(s => s.id);
    const allSelected = visibleIds.every(id => selectedStaffIds.includes(id));
    if (allSelected) {
      setSelectedStaffIds(prev => prev.filter(id => !visibleIds.includes(id)));
    } else {
      setSelectedStaffIds(prev => {
        const toAdd = visibleIds.filter(id => !prev.includes(id));
        return [...prev, ...toAdd];
      });
    }
  };

  const getNextStaffId = (existingStaff: Staff[]) => {
    const highestSeq = existingStaff.reduce((highest, item) => {
      const match = item.id.match(/^TC-(\d{4})$/i);
      if (match) {
        const seq = parseInt(match[1], 10);
        return Math.max(highest, seq);
      }
      return highest;
    }, 0);
    const nextSeq = highestSeq + 1;
    return `TC-${String(nextSeq).padStart(4, '0')}`;
  };

  const clearStaffForm = () => {
    setAdmStaffFullName('');
    setAdmStaffFatherName('');
    setAdmStaffDob('');
    setAdmStaffGender('Male');
    setAdmStaffDesignation('Teacher');
    setAdmStaffDepartment('Academic');
    setAdmStaffMobile('');
    setAdmStaffEmergencyName('');
    setAdmStaffEmergencyMobile('');
    setAdmStaffEmail('');
    setAdmStaffAddress('');
    setAdmStaffJoiningDate(getTodayDateString());
    setAdmStaffFormError(null);
  };

  const handleSaveStaff = (e: React.FormEvent) => {
    e.preventDefault();
// Plan limit check: max staff
if (currentSchoolPlan?.max_staff && staff.length >= currentSchoolPlan.max_staff) {
  setAdmStaffFormError(`Staff limit reached (${currentSchoolPlan.max_staff}). Upgrade your plan to add more staff.`);
  return;
}
    if (!admStaffFullName.trim()) {
      setAdmStaffFormError("Staff Full Name is required.");
      return;
    }
    if (!admStaffFatherName.trim()) {
      setAdmStaffFormError("Father's Name is required.");
      return;
    }
    if (!admStaffDob) {
      setAdmStaffFormError("Date of Birth is required.");
      return;
    }
    if (!admStaffMobile.trim()) {
      setAdmStaffFormError("Contact Mobile Number is required.");
      return;
    }
    if (admStaffMobile.length !== 11) {
      setAdmStaffFormError("Contact Mobile Number must be exactly 11 digits starting with 0.");
      return;
    }
    if (admStaffEmergencyMobile && admStaffEmergencyMobile.length !== 11) {
      setAdmStaffFormError("Emergency Mobile Number must be exactly 11 digits starting with 0 if provided.");
      return;
    }
    if (!admStaffAddress.trim()) {
      setAdmStaffFormError("Residential Address is required.");
      return;
    }

    const formattedId = getNextStaffId(staff);

    const newStaff: Staff = {
  id: formattedId,
  name: admStaffFullName.trim(),
  fatherName: admStaffFatherName.trim(),
  dateOfBirth: admStaffDob,
  gender: admStaffGender,
  designation: admStaffDesignation,
  department: admStaffDepartment,
  mobile: admStaffMobile.trim(),
  emergencyName: admStaffEmergencyName.trim(),
  emergencyMobile: admStaffEmergencyMobile.trim(),
  email: admStaffEmail.trim() || undefined,
  address: admStaffAddress.trim(),
  joiningDate: admStaffJoiningDate,
  school_id: currentSchoolId || undefined
};

    // const saveToDb = async () => {
    //   if (isFirebaseConfigured && db) {
    //     try {
    //       const batch = writeBatch(db);
    //       batch.set(doc(db, 'staff', formattedId), cleanUndefined(newStaff));
    //       await batch.commit();
    //     } catch (err) {
    //       handleFirestoreError(err, OperationType.WRITE, `staff/${formattedId}`);
    //     }
    //   } else {
    //     setStaff(prev => [...prev, newStaff]);
    //   }
    // };

    const saveToDb = async () => {
  if (isFirebaseConfigured) {
    try {
      const { error } = await supabase
        .from('staff')
        .upsert(cleanUndefined(newStaff));
      if (error) throw error;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `staff/${formattedId}`);
    }
  } else {
    setStaff(prev => [...prev, newStaff]);
  }
};

    saveToDb();

setStaff(prev => [...prev, newStaff]);

setToastMessage({
  type: 'success',
  text: `Staff ${admStaffFullName} has been registered successfully! Staff ID is: ${formattedId}`
});

    clearStaffForm();
    setActiveTab('staff_list');
  };

  const handleUpdateStaff = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editStaffFullName.trim()) {
      setEditStaffFormError("Staff Full Name is required.");
      return;
    }
    if (!editStaffFatherName.trim()) {
      setEditStaffFormError("Father's Name is required.");
      return;
    }
    if (!editStaffDob) {
      setEditStaffFormError("Date of Birth is required.");
      return;
    }
    if (!editStaffMobile.trim()) {
      setEditStaffFormError("Contact Mobile Number is required.");
      return;
    }
    if (editStaffMobile.length !== 11) {
      setEditStaffFormError("Contact Mobile Number must be exactly 11 digits starting with 0.");
      return;
    }
    if (editStaffEmergencyMobile && editStaffEmergencyMobile.length !== 11) {
      setEditStaffFormError("Emergency Mobile Number must be exactly 11 digits starting with 0 if provided.");
      return;
    }
    if (!editStaffAddress.trim()) {
      setEditStaffFormError("Residential Address is required.");
      return;
    }

    const updatedStaff: Staff = {
      id: editStaffId,
      name: editStaffFullName.trim(),
      fatherName: editStaffFatherName.trim(),
      dateOfBirth: editStaffDob,
      gender: editStaffGender,
      designation: editStaffDesignation,
      department: editStaffDepartment,
      mobile: editStaffMobile.trim(),
      emergencyName: editStaffEmergencyName.trim(),
      emergencyMobile: editStaffEmergencyMobile.trim(),
      email: editStaffEmail.trim() || undefined,
      address: editStaffAddress.trim(),
      joiningDate: editStaffJoiningDate
    };

    // const updateDb = async () => {
    //   if (isFirebaseConfigured && db) {
    //     try {
    //       const batch = writeBatch(db);
    //       batch.set(doc(db, 'staff', editStaffId), cleanUndefined(updatedStaff), { merge: true });
    //       await batch.commit();
    //     } catch (err) {
    //       handleFirestoreError(err, OperationType.WRITE, `staff/${editStaffId}`);
    //     }
    //   } else {
    //     setStaff(prev => prev.map(s => s.id === editStaffId ? updatedStaff : s));
    //   }
    // };

    const updateDb = async () => {
  if (isFirebaseConfigured) {
    try {
      const { error } = await supabase
        .from('staff')
        .upsert(cleanUndefined(updatedStaff));
      if (error) throw error;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `staff/${editStaffId}`);
    }
  } else {
    setStaff(prev => prev.map(s => s.id === editStaffId ? updatedStaff : s));
  }
};

    await updateDb();

    setToastMessage({
      type: 'success',
      text: `Staff details for ${editStaffFullName} updated successfully.`
    });

    setIsEditingStaff(false);
  };

  const handleBulkDeleteStaff = async () => {
    if (selectedStaffIds.length === 0) return;

    const confirmDelete = window.confirm(
      `Are you sure you want to permanently delete the ${selectedStaffIds.length} selected staff member(s)? This action cannot be undone.`
    );
    if (!confirmDelete) return;

    setLoaderTitle('Deleting Staff Records');
    setLoaderSubtitle(`Removing ${selectedStaffIds.length} staff profile(s) from database...`);
    setIsSubmittingFee(true);

    // try {
    //   if (isFirebaseConfigured && db) {
    //     const batch = writeBatch(db);
    //     selectedStaffIds.forEach(id => {
    //       batch.delete(doc(db, 'staff', id));
    //     });
    //     await batch.commit();
    //   } else {
    //     setStaff(prev => prev.filter(s => !selectedStaffIds.includes(s.id)));
    //   }

    try {
    if (isFirebaseConfigured) {
      const { error } = await supabase
        .from('staff')
        .delete()
        .in('id', selectedStaffIds);
      if (error) throw error;
    } else {
      setStaff(prev => prev.filter(s => !selectedStaffIds.includes(s.id)));
    }

    setSelectedStaffIds([]);
    setStaff(prev => prev.filter(s => !selectedStaffIds.includes(s.id)));
    setToastMessage({
      type: 'success',
      text: `Successfully deleted ${selectedStaffIds.length} staff member(s).`
    });
  } catch (error: any) {
    console.error("Error bulk deleting staff:", error);
    alert("Error deleting staff: " + error.message);
  } finally {
    setIsSubmittingFee(false);
  }
};


  // --- EDIT STUDENT PROFILE STATE ---
  const [isEditingStudent, setIsEditingStudent] = useState<boolean>(false);
  const [editStudentId, setEditStudentId] = useState<string>('');
  const [editFullName, setEditFullName] = useState<string>('');
  const [editFatherName, setEditFatherName] = useState<string>('');
  const [editDob, setEditDob] = useState<string>('');
  const [editGender, setEditGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [editClass, setEditClass] = useState<string>('New Nursery');
  const [editSection, setEditSection] = useState<'A' | 'B' | 'C'>('A');
  const [editStudentMobile, setEditStudentMobile] = useState<string>('');
  const [editGuardianName, setEditGuardianName] = useState<string>('');
  const [editParentMobile, setEditParentMobile] = useState<string>('');
  const [editParentEmail, setEditParentEmail] = useState<string>('');
  const [editAddress, setEditAddress] = useState<string>('');
  const [editAdmissionDate, setEditAdmissionDate] = useState<string>('');
  const [editTuitionFee, setEditTuitionFee] = useState<number | ''>(3500);
  const [editPhotoUrl, setEditPhotoUrl] = useState<string>('');
  const [editFormError, setEditFormError] = useState<string | null>(null);

  const clearAdmissionForm = () => {
    setAdmFullName('');
    setAdmFatherName('');
    setAdmDob('');
    setAdmGender('Male');
    setAdmClass('New Nursery');
    setAdmSection('A');
    setAdmStudentMobile('');
    setAdmGuardianName('');
    setAdmParentMobile('');
    setAdmParentEmail('');
    setAdmAddress('');
    setAdmAdmissionDate(getTodayDateString());
    setAdmTuitionFee(3500);
    setAdmFormError(null);
  };

  const handleSaveAdmission = (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!admFullName.trim()) {
      setAdmFormError("Student Full Name is required.");
      return;
    }
    if (!admFatherName.trim()) {
      setAdmFormError("Student Father's Name is required.");
      return;
    }
    if (!admDob) {
      setAdmFormError("Student Date of Birth is required.");
      return;
    }
    if (!admGuardianName.trim()) {
      setAdmFormError("Parent or Guardian Name is required.");
      return;
    }
    if (!admParentMobile.trim()) {
      setAdmFormError("Parent Mobile Number is required.");
      return;
    }
    if (admParentMobile.length !== 11) {
      setAdmFormError("Parent Mobile Number must be exactly 11 digits starting with 0.");
      return;
    }
    if (admStudentMobile && admStudentMobile.length !== 11) {
      setAdmFormError("Student Mobile Number must be exactly 11 digits starting with 0 if provided.");
      return;
    }
    if (!admAddress.trim()) {
      setAdmFormError("Residential Address is required.");
      return;
    }
// Plan limit check: max students
if (currentSchoolPlan?.max_students && students.length >= currentSchoolPlan.max_students) {
  setAdmFormError(`Student limit reached (${currentSchoolPlan.max_students}). Upgrade your plan to add more students.`);
  return;
}
    // Auto-generate student ID: YYNNNN based on the admission year.
    const admissionYear = new Date(admAdmissionDate).getFullYear();
    const nextSeq = students.reduce((highest, student) => {
      if (getAdmissionYearFromStudent(student) !== admissionYear) {
        return highest;
      }

      return Math.max(highest, getStudentSequenceFromId(student.id));
    }, 0) + 1;
    const formattedId = buildStudentId(admissionYear, nextSeq);

    // Fee check: Class fee should be configured
const configuredFee = getConfiguredFeeForClass(admClass);
if (configuredFee === null) {
  setAdmFormError(`No fee configured for ${admClass}. Please ask admin to set the class fee first.`);
  return;
}

    // Construct new student
    const newStudent: Student = {
  id: formattedId,
  name: admFullName.trim(),
  fatherName: admFatherName.trim(),
  dateOfBirth: admDob,
  gender: admGender,
  classGrade: admClass,
  section: admSection,
  studentMobile: admStudentMobile.trim() || undefined,
  guardianName: admGuardianName.trim(),
  parentMobile: admParentMobile.trim(),
  parentEmail: admParentEmail.trim() || undefined,
  address: admAddress.trim(),
  admissionDate: admAdmissionDate,
  monthlyTuitionFee: configuredFee,
  paidMonths: {},
  school_id: currentSchoolId || undefined
};

    // const saveToDb = async () => {
    //   if (isFirebaseConfigured && db) {
    //     try {
    //       const batch = writeBatch(db);
    //       batch.set(doc(db, 'students', formattedId), cleanUndefined(newStudent));
    //       await batch.commit();
    //     } catch (err) {
    //       handleFirestoreError(err, OperationType.WRITE, `students/${formattedId}`);
    //     }
    //   } else {
    //     // Fallback
    //     setStudents(prev => [...prev, newStudent]);
    //   }
    // };

  const saveToDb = async () => {
  if (isFirebaseConfigured) {
    try {
      const { error } = await supabase
        .from('students')
        .insert(cleanUndefined(newStudent));  // ⬅️ upsert ki jagah insert
      if (error) throw error;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `students/${formattedId}`);
    }
  } else {
    setStudents(prev => [...prev, newStudent]);
  }
};
    saveToDb();

setStudents(prev => [...prev, newStudent]);

setToastMessage({
  type: 'success',
  text: `Student ${admFullName} has been Admitted Successfully! Student ID is: ${formattedId}`
});

    // Reset admission state & navigate to Student List
    clearAdmissionForm();
    setActiveTab('student_list');
  };

  const handleUpdateStudent = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!editFullName.trim()) {
      setEditFormError("Student Full Name is required.");
      return;
    }
    if (!editFatherName.trim()) {
      setEditFormError("Student Father's Name is required.");
      return;
    }
    if (!editDob) {
      setEditFormError("Student Date of Birth is required.");
      return;
    }
    if (!editGuardianName.trim()) {
      setEditFormError("Parent or Guardian Name is required.");
      return;
    }
    if (!editParentMobile.trim()) {
      setEditFormError("Parent Mobile Number is required.");
      return;
    }
    if (editParentMobile.length !== 11) {
      setEditFormError("Parent Mobile Number must be exactly 11 digits starting with 0.");
      return;
    }
    if (editStudentMobile && editStudentMobile.length !== 11) {
      setEditFormError("Student Mobile Number must be exactly 11 digits starting with 0 if provided.");
      return;
    }
    if (!editAddress.trim()) {
      setEditFormError("Residential Address is required.");
      return;
    }

    const currentStudent = students.find(s => s.id === editStudentId);
    if (!currentStudent) {
      setEditFormError("Error: Student record not found.");
      return;
    }

    const updatedStudent: Student = {
      ...currentStudent,
      name: editFullName.trim(),
      fatherName: editFatherName.trim(),
      dateOfBirth: editDob,
      gender: editGender,
      classGrade: editClass,
      section: editSection,
      studentMobile: editStudentMobile.trim() || undefined,
      guardianName: editGuardianName.trim(),
      parentMobile: editParentMobile.trim(),
      parentEmail: editParentEmail.trim() || undefined,
      address: editAddress.trim(),
      admissionDate: editAdmissionDate,
      monthlyTuitionFee: editTuitionFee === '' ? 3500 : Number(editTuitionFee),
      photoUrl: editPhotoUrl.trim() || undefined
    };

    try {
      setLoaderTitle('Updating Student Profile');
      setLoaderSubtitle(`Syncing changes for student ${editFullName} (${editStudentId}) to the database...`);
      setIsSubmittingFee(true);

      // if (isFirebaseConfigured && db) {
      //   const batch = writeBatch(db);
      //   batch.set(doc(db, 'students', editStudentId), cleanUndefined(updatedStudent));
      //   await batch.commit();
      // } else {
      //   setStudents(prev => prev.map(s => s.id === editStudentId ? updatedStudent : s));
      // }

      if (isFirebaseConfigured) {
  const { error } = await supabase
    .from('students')
    .update(cleanUndefined(updatedStudent))
    .eq('id', editStudentId)
    .eq('school_id', currentSchoolId);
  if (error) throw error;
}

setStudents(prev => prev.map(s => s.id === editStudentId ? updatedStudent : s));
      setIsEditingStudent(false);
      setToastMessage({
        type: 'success',
        text: `Student ${editFullName} (${editStudentId}) profile has been updated successfully!`
      });
    } catch (err: any) {
      console.error("Error updating student profile:", err);
      alert("Error updating student: " + err.message);
    } finally {
      setIsSubmittingFee(false);
    }
  };

  // --- WINDOW 1: PROCESS FEE SUBMISSION ---
  const handleFeeSubmissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!matchedSubmissionStudent) {
      alert("Please specify a valid Student ID first to auto-fill details.");
      return;
    }

    if (!tuitionChecked && !transportChecked && !examChecked && !bookletChecked) {
      alert("Please select at least one fee breakdown category.");
      return;
    }

    if (totalCalculatedFee <= 0) {
      alert("Total fee paid must be greater than 0 PKR.");
      return;
    }

    const existingMonthRecord = selectedYearPaidMonths[feeMonth];

    if (existingMonthRecord?.paid && !existingMonthRecord?.partiallyPaid) {
      alert(`Fee for month ${feeMonth} is already fully paid for ${matchedSubmissionStudent.name}!`);
      return;
    }

    setLoaderTitle('Generating Secure Challan');
    setLoaderSubtitle('Syncing database records and preparing your print receipt. Please wait...');
    setIsSubmittingFee(true);

    try {
      const currentTuitionPaid = tuitionChecked ? Number(receivedTuitionAmount || 0) : 0;

      // Check karo ke student ka pendingFeeUpdate hai aur current month usse aage hai
// let effectiveTuitionTotal = Number(tuitionAmount || 0);
// const pendingUpdate = (matchedSubmissionStudent as any)?.pendingFeeUpdate;
// if (pendingUpdate) {
//   const currentMonthIndex = ALL_MONTHS.indexOf(feeMonth);
//   const effectiveMonthIndex = ALL_MONTHS.indexOf(pendingUpdate.effectiveMonth);
//   const currentYear = feeYear;
//   const effectiveYear = pendingUpdate.effectiveYear;

//   // Agar current month, effective month se aage hai (ya effective year se aage), to naya fee apply karo
//   if (
//     currentYear > effectiveYear ||
//     (currentYear === effectiveYear && currentMonthIndex > effectiveMonthIndex)
//   ) {
//     effectiveTuitionTotal = pendingUpdate.newFee;
//     // Student ka monthlyTuitionFee bhi update kar do (future ke liye)
//     await supabase
//       .from('students')
//       .update({
//         monthlyTuitionFee: pendingUpdate.newFee,
//         pendingFeeUpdate: null
//       })
//       .eq('id', matchedSubmissionStudent.id)
//       .eq('school_id', currentSchoolId);
//   }
// }
      const currentTransportPaid = transportChecked ? Number(transportAmount || 0) : 0;
      const currentExamPaid = examChecked ? Number(examAmount || 0) : 0;
      const currentBookletPaid = bookletChecked ? Number(bookletAmount || 0) : 0;
const tuitionTotal = Number(tuitionAmount || 0);
      const previousTuitionPaid = partialPaymentInfo?.tuitionPaid ?? 0;
      const previousTransportPaid = existingMonthRecord?.transportPaid ?? 0;
      const previousExamPaid = existingMonthRecord?.examPaid ?? 0;
      const previousBookletPaid = existingMonthRecord?.bookletPaid ?? 0;
      const cumulativeTuitionPaid = previousTuitionPaid + currentTuitionPaid;
      const cumulativeTransportPaid = previousTransportPaid + currentTransportPaid;
      const cumulativeExamPaid = previousExamPaid + currentExamPaid;
      const cumulativeBookletPaid = previousBookletPaid + currentBookletPaid;
      const isFullyPaid = tuitionTotal > 0 && cumulativeTuitionPaid >= tuitionTotal;

      const newFeePayment: FeePayment = {
  receiptNo: currentReceiptNo,
  studentId: matchedSubmissionStudent.id,
  academicYear: feeYear,
  month: feeMonth,
  tuitionFee: currentTuitionPaid,
  tuitionTotal: tuitionTotal,
  transportFee: currentTransportPaid,
  examFee: currentExamPaid,
  bookletFee: currentBookletPaid,
  totalPaid: totalCalculatedFee,
  paymentMethod: paymentMethod,
  paymentDate: paymentDate,
  remarks: remarks || undefined,
  school_id: currentSchoolId || undefined
};

      const updatedMonthEntry = isFullyPaid
        ? {
          paid: true,
          partiallyPaid: false,
          amountPaid: totalCalculatedFee + (partialPaymentInfo ? (existingMonthRecord?.amountPaid ?? 0) : 0),
          tuitionTotal: tuitionTotal,
          tuitionPaid: tuitionTotal,
          tuitionRemaining: 0,
          transportPaid: cumulativeTransportPaid,
          examPaid: cumulativeExamPaid,
          bookletPaid: cumulativeBookletPaid,
          receiptNo: currentReceiptNo,
          paymentDate: paymentDate,
          paymentMethod: paymentMethod
        }
        : {
          paid: false,
          partiallyPaid: true,
          amountPaid: totalCalculatedFee + (existingMonthRecord?.amountPaid ?? 0),
          tuitionTotal: tuitionTotal,
          tuitionPaid: cumulativeTuitionPaid,
          tuitionRemaining: tuitionTotal - cumulativeTuitionPaid,
          transportPaid: cumulativeTransportPaid,
          examPaid: cumulativeExamPaid,
          bookletPaid: cumulativeBookletPaid,
          receiptNo: currentReceiptNo,
          paymentDate: paymentDate,
          paymentMethod: paymentMethod
        };

      // if (isFirebaseConfigured) {
      //   try {
      //     await ensureDatabaseConnection();
      //     if (db) {
      //       const batch = writeBatch(db);
      //       batch.set(doc(db, 'payments', currentReceiptNo), cleanUndefined(newFeePayment));

      //       const studentUpdates: Partial<Student> = {};
      //       if (tuitionTotal > 0) {
      //         studentUpdates.monthlyTuitionFee = tuitionTotal;
      //       }
      //       if (feeYear === LEGACY_PAID_MONTHS_YEAR) {
      //         studentUpdates.paidMonths = {
      //           ...matchedSubmissionStudent.paidMonths,
      //           [feeMonth]: updatedMonthEntry
      //         };
      //       }
      //       batch.update(doc(db, 'students', matchedSubmissionStudent.id), cleanUndefined(studentUpdates));

      //       await batch.commit();
      //       console.log(`Successfully logged fee payment ${currentReceiptNo} and updated student ${matchedSubmissionStudent.id} in Firestore.`);
      //     } else {
      //       throw new Error("Firestore DB is not initialized.");
      //     }
      //   } catch (err: any) {
      //     console.error("Firestore fee submission failed:", err);
      //     handleFirestoreError(err, OperationType.WRITE, `payments/${currentReceiptNo}`);
      //   }
      // } else {
      //   setStudents(prevStudents => {
      //     return prevStudents.map(student => {
      //       if (student.id === matchedSubmissionStudent.id) {
      //         return {
      //           ...student,
      //           ...(tuitionTotal > 0 ? { monthlyTuitionFee: tuitionTotal } : {}),
      //           ...(feeYear === LEGACY_PAID_MONTHS_YEAR ? {
      //             paidMonths: {
      //               ...student.paidMonths,
      //               [feeMonth]: updatedMonthEntry
      //             }
      //           } : {})
      //         };
      //       }
      //       return student;
      //     });
      //   });

      //   setPayments(prev => [...prev, newFeePayment]);
      // }

      if (isFirebaseConfigured) {
  try {
    await ensureDatabaseConnection();

    // 1. Payment insert karo
    const { error: paymentErr } = await supabase
      .from('payments')
      .upsert(cleanUndefined(newFeePayment));
    if (paymentErr) throw paymentErr;

    // 2. Student update karo (tuition fee + paidMonths)
    const studentUpdates: any = {};
    if (tuitionTotal > 0) {
      studentUpdates.monthlyTuitionFee = tuitionTotal;
    }
    if (feeYear === LEGACY_PAID_MONTHS_YEAR) {
      studentUpdates.paidMonths = {
        ...matchedSubmissionStudent.paidMonths,
        [feeMonth]: updatedMonthEntry
      };
    }

    if (Object.keys(studentUpdates).length > 0) {
      const { error: studentErr } = await supabase
  .from('students')
  .update(cleanUndefined(studentUpdates))
  .eq('id', matchedSubmissionStudent.id)
  .eq('school_id', currentSchoolId);
      if (studentErr) throw studentErr;
    }

    // Agar student ke paas pendingFeeUpdate tha aur ye month usse aage hai, to ab monthlyTuitionFee update karo
const pendingUpdate = (matchedSubmissionStudent as any)?.pendingFeeUpdate;
if (pendingUpdate) {
  const currentMonthIndex = ALL_MONTHS.indexOf(feeMonth);
  const effectiveMonthIndex = ALL_MONTHS.indexOf(pendingUpdate.effectiveMonth);
  if (
    feeYear > pendingUpdate.effectiveYear ||
    (feeYear === pendingUpdate.effectiveYear && currentMonthIndex > effectiveMonthIndex)
  ) {
    // Student ka monthlyTuitionFee update karo aur pendingFeeUpdate clear karo
    const { error: updateErr } = await supabase
      .from('students')
      .update({
        monthlyTuitionFee: pendingUpdate.newFee,
        pendingFeeUpdate: null
      })
      .eq('id', matchedSubmissionStudent.id)
      .eq('school_id', currentSchoolId);
    if (updateErr) console.error('Pending fee update error:', updateErr);
  }
}

    console.log(`Successfully logged fee payment ${currentReceiptNo} and updated student ${matchedSubmissionStudent.id} in Supabase.`);
  } catch (err: any) {
    console.error("Supabase fee submission failed:", err);
    handleFirestoreError(err, OperationType.WRITE, `payments/${currentReceiptNo}`);
  }
} else {
  setStudents(prevStudents => {
    return prevStudents.map(student => {
      if (student.id === matchedSubmissionStudent.id) {
        return {
          ...student,
          ...(tuitionTotal > 0 ? { monthlyTuitionFee: tuitionTotal } : {}),
          ...(feeYear === LEGACY_PAID_MONTHS_YEAR ? {
            paidMonths: {
              ...student.paidMonths,
              [feeMonth]: updatedMonthEntry
            }
          } : {})
        };
      }
      return student;
    });
  });

  setPayments(prev => [...prev, newFeePayment]);
}

      try {
        await incrementReceiptNumber(receiptSequence);
        const nextNo = await getNextReceiptNumber();
        setReceiptSequence(nextNo);
      } catch (err) {
        console.error("Failed to increment/refresh receipt number:", err);
      }

      const totalAmountVal = (tuitionChecked ? Number(tuitionAmount || 0) : 0) +
        (transportChecked ? Number(transportAmount || 0) : 0) +
        (examChecked ? Number(examAmount || 0) : 0) +
        (bookletChecked ? Number(bookletAmount || 0) : 0);
      const receivedAmountVal = totalCalculatedFee;
      const alreadyPaidTuition = tuitionChecked ? previousTuitionPaid : 0;
      const remainingAmountVal = Math.max(0, totalAmountVal - (alreadyPaidTuition + receivedAmountVal));

      setPrintReceiptData({
        receiptNo: currentReceiptNo,
        studentName: matchedSubmissionStudent.name,
        studentId: matchedSubmissionStudent.id,
        classGrade: matchedSubmissionStudent.classGrade,
        section: matchedSubmissionStudent.section,
        parentMobile: matchedSubmissionStudent.parentMobile,
        month: feeMonth,
        year: feeYear,
        paymentDate: paymentDate,
        tuitionPaid: tuitionChecked ? Number(receivedTuitionAmount || 0) : 0,
        transportPaid: transportChecked ? Number(transportAmount || 0) : 0,
        examPaid: examChecked ? Number(examAmount || 0) : 0,
        bookletPaid: bookletChecked ? Number(bookletAmount || 0) : 0,
        totalPaid: totalCalculatedFee,
        totalAmount: totalAmountVal,
        receivedAmount: receivedAmountVal,
        remainingAmount: remainingAmountVal,
        paymentMethod: paymentMethod,
        remarks: remarks,
        isPartialPayment: !isFullyPaid,
        remainingTuition: isFullyPaid ? 0 : (Number(tuitionAmount || 0) - cumulativeTuitionPaid)
      });

      setShowPrintOverlay(true);
setPayments(prev => [...prev, newFeePayment]);
      setToastMessage({
        type: 'success',
        text: isFullyPaid
          ? `Fee Paid Successfully for ${matchedSubmissionStudent.name}! Receipt no. ${currentReceiptNo} logged.`
          : `Partial Tuition Fee of PKR ${Number(receivedTuitionAmount || 0).toLocaleString()} recorded for ${matchedSubmissionStudent.name} (${feeMonth}). Remaining balance: PKR ${(Number(tuitionAmount || 0) - cumulativeTuitionPaid).toLocaleString()}.`
      });

      setFeeStudentId('');
      setRemarks('');
      setTuitionChecked(true);
      setTuitionAmount(3500);
      setReceivedTuitionAmount(3500);
      setTransportChecked(false);
      setTransportAmount(3000);
      setExamChecked(false);
      setExamAmount(500);
      setBookletChecked(false);
      setBookletAmount(600);
      setFeeMonth(getCurrentMonthName());
      setReceiptPreview(null);
    } finally {
      setIsSubmittingFee(false);
    }
  };
  // Preview Receipt logic
  const handlePreviewReceiptClick = () => {
    if (!matchedSubmissionStudent) {
      alert("Specify a valid Student ID first to load details for Preview.");
      return;
    }

    if (!tuitionChecked && !transportChecked && !examChecked && !bookletChecked) {
      alert("Please select at least one fee breakdown category for Preview.");
      return;
    }

    const totalAmountVal = (tuitionChecked ? Number(tuitionAmount || 0) : 0) +
      (transportChecked ? Number(transportAmount || 0) : 0) +
      (examChecked ? Number(examAmount || 0) : 0) +
      (bookletChecked ? Number(bookletAmount || 0) : 0);
    const receivedAmountVal = totalCalculatedFee;
    const previousTuitionPaid = partialPaymentInfo?.tuitionPaid ?? 0;
    const alreadyPaidTuition = tuitionChecked ? previousTuitionPaid : 0;
    const remainingAmountVal = Math.max(0, totalAmountVal - (alreadyPaidTuition + receivedAmountVal));

    setReceiptPreview({
      receiptNo: currentReceiptNo,
      student: matchedSubmissionStudent,
      month: feeMonth,
      year: feeYear,
      paymentDate: paymentDate,
      tuitionPaid: tuitionChecked ? Number(receivedTuitionAmount || 0) : 0,
      transportPaid: transportChecked ? Number(transportAmount || 0) : 0,
      examPaid: examChecked ? Number(examAmount || 0) : 0,
      bookletPaid: bookletChecked ? Number(bookletAmount || 0) : 0,
      total: totalCalculatedFee,
      totalAmount: totalAmountVal,
      receivedAmount: receivedAmountVal,
      remainingAmount: remainingAmountVal,
      paymentMethod: paymentMethod,
      remarks: remarks
    });
  };

  const handlePrintRegistry = () => {
    setPrintTarget('registry');
    setTimeout(() => {
      window.print();
      setPrintTarget(null);
    }, 150);
  };

  // Switch to specific views helper
  const navigateToStudentDetails = (id: string) => {
    setSelectedStudentDetailId(id);
    setActiveTab('student_list'); // Keeping list active but sub-state changes rendering
  };

  // --- DASHBOARD CALCULATIONS ---
  const unpaidStudentsForCurrentMonth = useMemo(() => students.filter(s => getStudentMonthStatus(s, currentMonthName, currentYearVal) === 'PENDING' || getStudentMonthStatus(s, currentMonthName, currentYearVal) === 'PARTIAL'), [students, payments, currentMonthName, currentYearVal]);
  const paidStudentsForCurrentMonth = useMemo(() => students.filter(s => getStudentMonthStatus(s, currentMonthName, currentYearVal) === 'PAID'), [students, payments, currentMonthName, currentYearVal]);

  const getExpectedFeeForStudent = (student: Student) => {
    const lastMonthPaid = Object.keys(student.paidMonths).pop();
    if (lastMonthPaid && student.paidMonths[lastMonthPaid]?.amountPaid) {
      return student.paidMonths[lastMonthPaid].amountPaid;
    }
    return student.monthlyTuitionFee ?? 3500; // Base tuition default
  };

  const totalFeesCollected = useMemo(() => {
    return payments
      .filter(p => p.academicYear === currentYearVal)
      .reduce((sum, p) => sum + p.totalPaid, 0);
  }, [payments, currentYearVal]);

  const totalFeesPending = useMemo(() => {
    return unpaidStudentsForCurrentMonth.reduce((sum, s) => sum + getExpectedFeeForStudent(s), 0);
  }, [unpaidStudentsForCurrentMonth]);

  const monthlyCollectionData = useMemo(() => {
    const currentMonthIndex = ALL_MONTHS.indexOf(currentMonthName);
    const targetMonths = currentMonthIndex >= 0 ? ALL_MONTHS.slice(0, currentMonthIndex + 1) : ['January', 'February', 'March', 'April', 'May'];
    return targetMonths.map(m => {
      const total = payments
        .filter(p => p.month === m && p.academicYear === currentYearVal)
        .reduce((sum, p) => sum + p.totalPaid, 0);
      return { month: m, total };
    });
  }, [payments, currentMonthName, currentYearVal]);

  const recentSubmissionsList = useMemo(() => {
    return payments
      .filter(payment => payment.paymentDate === currentDashboardDate && payment.academicYear === currentYearVal)
      .slice()
      .sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime())
      .map(p => {
        const student = students.find(s => s.id === p.studentId);
        return {
          ...p,
          studentName: student ? student.name : 'Unknown Student',
          classGrade: student ? student.classGrade : 'N/A',
          section: student ? student.section : 'N/A'
        };
      });
  }, [payments, students, currentDashboardDate, currentYearVal]);

  const todayPaymentsTotal = useMemo(() => {
    return payments
      .filter(payment => payment.paymentDate === currentDashboardDate && payment.academicYear === currentYearVal)
      .reduce((sum, payment) => sum + payment.totalPaid, 0);
  }, [payments, currentDashboardDate, currentYearVal]);

  if (!currentUser) {
    return (
      <div id="login-screen" className="min-h-screen bg-[#F4F6FB] flex items-center justify-center p-4 antialiased font-sans">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md bg-white border border-slate-200 shadow-xl rounded-2xl overflow-hidden"
        >
          {/* Main Logo Header Banner */}
          <div className="bg-[#1B2D5B] text-white p-8 text-center relative overflow-hidden">
            {/* Subtle decorative lights overlay */}
            <div className="absolute inset-0 bg-gradient-to-tr from-[#132247] to-[#253e7d] opacity-90 animate-pulse duration-[8000ms]" />

            <div className="relative z-10 space-y-3.5">
              <div className="w-14 h-14 bg-white/10 text-white rounded-2xl flex items-center justify-center mx-auto shadow-inner">
                <School className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-xl font-bold tracking-tight">National School System</h2>
                <p className="text-xs text-white/60 font-semibold uppercase tracking-widest mt-1">Secure Accounts Portal</p>
              </div>
            </div>
          </div>

          <div className="p-8 space-y-6">
            <div className="text-center space-y-1">
              <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center justify-center gap-1.5">
                <Lock className="w-4 h-4 text-[#1B2D5B]" /> Login Authenticator
              </h3>
              <p className="text-xs text-slate-400 font-medium">Please enter your credentials to access school accounts records</p>
            </div>

            {loginError && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-rose-50 border border-rose-100 p-3.5 rounded-xl text-rose-800 text-xs font-semibold flex items-start gap-2 shadow-sm"
              >
                <ShieldAlert className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
                <span>{loginError}</span>
              </motion.div>
            )}

            <form onSubmit={handleManualLogin} className="space-y-4">
              <div className="space-y-1.5 text-left">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider" htmlFor="login-email">
                  Email Address
                </label>
                <div className="relative">
                  <input
                    id="login-email"
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="name@national.edu"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#1B2D5B] focus:ring-1 focus:ring-[#1B2D5B] focus:outline-none bg-slate-50 text-sm font-semibold text-slate-800 transition-all font-mono"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5 text-left">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider" htmlFor="login-password">
                  Security Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#1B2D5B] focus:ring-1 focus:ring-[#1B2D5B] focus:outline-none bg-slate-50 text-sm font-semibold text-slate-800 transition-all font-mono"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full py-3 bg-[#1B2D5B] hover:bg-[#142247] text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-150 shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
              >
                <Key className="w-4 h-4" />
                <span>{isLoggingIn ? 'Verifying Account...' : 'Log In Securely'}</span>
              </button>
            </form>


          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div id="school-fee-app" className="min-h-screen h-screen overflow-hidden bg-[#F4F6FB] flex text-slate-800 font-sans antialiased">

      {/* SIDEBAR NAVIGATION */}
      {/* Mobile Sidebar overlay backdrop */}
      {isMobileSidebarOpen && (
        <div
          id="sidebar-overlay"
          onClick={() => setIsMobileSidebarOpen(false)}
          className="fixed inset-0 bg-[#1B2D5B]/40 backdrop-blur-xs z-30 lg:hidden transition-all duration-200"
        />
      )}

      {/* SIDEBAR NAVIGATION */}
      <aside
        id="sidebar"
        className={`fixed inset-y-0 left-0 z-40 w-72 h-screen bg-[#1B2D5B] text-white flex flex-col justify-between shrink-0 shadow-md overflow-hidden transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 ${
          isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          {/* Logo Brand Header */}
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-[#132247]">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-white/10 text-white rounded-xl shrink-0">
                <School className="w-5 h-5" />
              </div>
              <div>
<h1 className="font-bold text-sm tracking-tight leading-none text-white">
  {isPlatformAdmin ? 'Central Admin Panel' : currentSchoolName}
</h1>
                <p className="text-[9px] text-white/50 tracking-wider uppercase mt-1">central management system</p>
              </div>
            </div>
            {/* Close button for mobile drawer */}
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(false)}
              className="lg:hidden p-1.5 hover:bg-white/10 rounded-lg text-white/70 hover:text-white transition-all cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Nav Links */}
<nav className="px-3 py-3 space-y-1">
  {isPlatformAdmin ? (
    // Platform admin — sirf Central Admin button
    <button
      id="nav-btn-central-admin"
      onClick={() => {
        setActiveTab('central_admin');
        setIsMobileSidebarOpen(false);
      }}
      className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-full text-[11px] font-semibold uppercase tracking-wider transition-all duration-150 ${activeTab === 'central_admin'
        ? 'bg-white text-[#1B2D5B] shadow-sm'
        : 'text-white/80 hover:bg-white/10 hover:text-white'
        }`}
    >
      <ShieldCheck className="w-4 h-4 shrink-0" />
      <span>Central Admin</span>
    </button>
  ) : (
    // School admin — saare school buttons
    <>
      <button
        id="nav-btn-dashboard"
        onClick={() => {
          setActiveTab('dashboard');
          setSelectedStudentDetailId(null);
          setIsMobileSidebarOpen(false);
        }}
        className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-full text-[11px] font-semibold uppercase tracking-wider transition-all duration-150 ${activeTab === 'dashboard' && !selectedStudentDetailId
          ? 'bg-white text-[#1B2D5B] shadow-sm'
          : 'text-white/80 hover:bg-white/10 hover:text-white'
          }`}
      >
        <Grid className="w-4 h-4 shrink-0" />
        <span>Dashboard</span>
      </button>

      {currentUser?.role === 'super_admin' && (
        <button
          id="nav-btn-fee"
          onClick={() => {
            setActiveTab('fee_submission');
            setSelectedStudentDetailId(null);
            setIsMobileSidebarOpen(false);
          }}
          className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-full text-[11px] font-semibold uppercase tracking-wider transition-all duration-150 ${activeTab === 'fee_submission' && !selectedStudentDetailId
            ? 'bg-white text-[#1B2D5B] shadow-sm'
            : 'text-white/80 hover:bg-white/10 hover:text-white'
            }`}
        >
          <ReceiptText className="w-4 h-4 shrink-0" />
          <span>Fee Collection</span>
        </button>
        
      )}

      <button
  id="nav-btn-class-fee"
  onClick={() => {
    setActiveTab('class_fee_management');
    setSelectedStudentDetailId(null);
    setIsMobileSidebarOpen(false);
  }}
  className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-full text-[11px] font-semibold uppercase tracking-wider transition-all duration-150 ${activeTab === 'class_fee_management' && !selectedStudentDetailId
    ? 'bg-white text-[#1B2D5B] shadow-sm'
    : 'text-white/80 hover:bg-white/10 hover:text-white'
    }`}
>
  <School className="w-4 h-4 shrink-0" />
  <span>Class Fee Management</span>
</button>

      <button
        id="nav-btn-students"
        onClick={() => {
          setActiveTab('student_list');
          setSelectedStudentDetailId(null);
          setIsMobileSidebarOpen(false);
        }}
        className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-full text-[11px] font-semibold uppercase tracking-wider transition-all duration-150 ${activeTab === 'student_list' && !selectedStudentDetailId
          ? 'bg-white text-[#1B2D5B] shadow-sm'
          : 'text-white/80 hover:bg-white/10 hover:text-white'
          }`}
      >
        <GraduationCap className="w-4 h-4 shrink-0" />
        <span>Student Registry</span>
      </button>

      <button
        id="nav-btn-staff"
        onClick={() => {
          setActiveTab('staff_list');
          setSelectedStaffDetailId(null);
          setSelectedStudentDetailId(null);
          setIsMobileSidebarOpen(false);
        }}
        className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-full text-[11px] font-semibold uppercase tracking-wider transition-all duration-150 ${activeTab === 'staff_list' && !selectedStaffDetailId
          ? 'bg-white text-[#1B2D5B] shadow-sm'
          : 'text-white/80 hover:bg-white/10 hover:text-white'
          }`}
      >
        <Users className="w-4 h-4 shrink-0" />
        <span>Staff Registry</span>
      </button>

      <button
        id="nav-btn-attendance"
        disabled={!currentSchoolPlan?.attendance_enabled && !isPlatformAdmin}
        onClick={() => {
          if (!currentSchoolPlan?.attendance_enabled && !isPlatformAdmin) {
            setToastMessage({ type: 'info', text: 'Attendance is not available in your plan. Upgrade to Pro.' });
            return;
          }
          setActiveTab('attendance');
          setSelectedStaffDetailId(null);
          setSelectedStudentDetailId(null);
          setIsMobileSidebarOpen(false);
        }}
        className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-full text-[11px] font-semibold uppercase tracking-wider transition-all duration-150 ${
          !currentSchoolPlan?.attendance_enabled && !isPlatformAdmin
            ? 'text-white/30 cursor-not-allowed'
            : activeTab === 'attendance'
              ? 'bg-white text-[#1B2D5B] shadow-sm'
              : 'text-white/80 hover:bg-white/10 hover:text-white'
        }`}
      >
        <ClipboardCheck className="w-4 h-4 shrink-0" />
        <span>Attendance</span>
      </button>

      <button
        id="nav-btn-attendance-report"
        disabled={!currentSchoolPlan?.reports_enabled && !isPlatformAdmin}
        onClick={() => {
          if (!currentSchoolPlan?.reports_enabled && !isPlatformAdmin) {
            setToastMessage({ type: 'info', text: 'Reports are not available in your plan. Upgrade to Pro.' });
            return;
          }
          setActiveTab('attendance_report');
          setSelectedStaffDetailId(null);
          setSelectedStudentDetailId(null);
          setIsMobileSidebarOpen(false);
        }}
        className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-full text-[11px] font-semibold uppercase tracking-wider transition-all duration-150 ${
          !currentSchoolPlan?.reports_enabled && !isPlatformAdmin
            ? 'text-white/30 cursor-not-allowed'
            : activeTab === 'attendance_report'
              ? 'bg-white text-[#1B2D5B] shadow-sm'
              : 'text-white/80 hover:bg-white/10 hover:text-white'
        }`}
      >
        <FileSpreadsheet className="w-4 h-4 shrink-0" />
        <span>Attendance Report</span>
      </button>

      {currentUser?.role === 'super_admin' && (
        <button
          id="nav-btn-admission"
          onClick={() => {
            setActiveTab('new_admission');
            setSelectedStudentDetailId(null);
            setIsMobileSidebarOpen(false);
          }}
          className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-full text-[11px] font-semibold uppercase tracking-wider transition-all duration-150 ${activeTab === 'new_admission' && !selectedStudentDetailId
            ? 'bg-white text-[#1B2D5B] shadow-sm'
            : 'text-white/80 hover:bg-white/10 hover:text-white'
            }`}
        >
          <UserPlus className="w-4 h-4 shrink-0" />
          <span>New Admission</span>
        </button>
      )}
    </>
  )}
</nav>
          {/* Logged in User Profile Info & Sign Out */}
          {currentUser && (
            <div className="px-4 py-2 mx-3 border-t border-white/10 space-y-2.5">
              <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-lg p-2.5">
                <div className="flex items-center space-x-2.5 truncate">
                  <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-white shrink-0">
                    <User className="w-3.5 h-3.5" />
                  </div>
                  <div className="truncate text-left leading-tight">
                    <div className="text-[10px] font-bold text-white truncate max-w-[125px]">{currentUser.email}</div>
                    <div className="text-[8px] text-white/65 font-bold flex items-center gap-1.5 uppercase tracking-wider mt-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block"></span>
                      <span>{currentUser.role === 'super_admin' ? 'Super Admin' : 'Regular Admin'}</span>
                    </div>
                  </div>
                </div>
                <button
                  id="logout-btn"
                  onClick={async () => {
  await supabase.auth.signOut();
  localStorage.removeItem('khyber_academy_session');
  localStorage.removeItem('khyber_school_id');
  localStorage.removeItem('khyber_school_name');
setCurrentSchoolName('School');
  setCurrentUser(null);
  setCurrentSchoolId(null);
    setIsPlatformAdmin(false); 
  setActiveTab('dashboard');
  setSelectedStudentDetailId(null);
}}
                  title="Sign Out"
                  className="p-1.5 text-white/60 hover:text-rose-400 hover:bg-white/10 rounded-md transition-colors cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar Info Section (Pakistani School Details) */}
        <div className="mx-4 mb-4 p-3 bg-white/5 border border-white/10 rounded-lg space-y-2">
          <div className="flex items-center space-x-2 text-[11px] font-semibold text-white/90 tracking-wider uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block animate-pulse"></span>
            <span>System Status</span>
          </div>
          <div className="text-[11px] text-white/60 space-y-1.5 font-medium">
            <div className="flex justify-between border-b border-white/5 pb-1">
              <span>ACADEMIC YEAR:</span>
              <span className="text-white font-semibold">{visibleAcademicYear}</span>
            </div>
            <div className="flex justify-between border-b border-white/5 pb-1">
              <span>TOTAL STUDENTS:</span>
              <span className="text-white font-semibold">{students.length}</span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span>PAYMENTS LOGGED:</span>
              <span className="text-white font-semibold">{paymentsForVisibleAcademicYear.length}</span>
            </div>
          </div>
        </div>

        {/* Developer Branding Footer */}
        <div className="mx-4 mb-3 pt-2.5 border-t border-white/10 text-center">
          <p className="text-[10px] text-white/60 font-medium tracking-wide">
            Developed by <span className="text-white/90 font-semibold">Apex IT Solutions</span>
          </p>
          <p className="text-[9.5px] text-white/50 font-mono mt-0.5 tracking-wider">
            0343-9125442
          </p>
        </div>
      </aside>

      {/* MAIN VIEWPORT WRAPPER */}
      <main className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto">

        {/* TOP STATUS HEADER BAR */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-100 px-4 sm:px-8 py-5 flex items-center justify-between shrink-0 shadow-sm">
          <div className="flex items-center space-x-3 min-w-0">
            {/* Hamburger Menu Trigger Button for mobile */}
            <button
              type="button"
              id="mobile-sidebar-toggle"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-500 hover:text-[#1B2D5B] hover:bg-slate-100 transition-all cursor-pointer shrink-0"
              title="Open Navigation Menu"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            <h2 className="text-sm sm:text-lg font-bold tracking-tight text-[#1B2D5B] truncate">
              {selectedStaffDetailId
                ? 'Staff Member Profile Details'
                : selectedStudentDetailId
                  ? 'Student Fee Profile Details'
                  : activeTab === 'dashboard'
                    ? 'Accounts Dashboard Overview'
                    : activeTab === 'fee_submission'
                      ? 'Student Fee Submission'
                      : activeTab === 'student_list'
                        ? 'Student Database Directory'
                        : activeTab === 'staff_list'
                          ? 'Staff Database Directory'
                          : activeTab === 'add_staff'
                            ? 'Staff Registration Form'
                            : activeTab === 'attendance'
                              ? 'Attendance Management'
                              : activeTab === 'attendance_report'
                                ? 'Attendance Report'
                                : activeTab === 'class_fee_management'
                                 ? 'Class Fee Management'
                                 : activeTab === 'central_admin'
                                  ? 'Central Admin Panel'
                                  : 'New Admission Form'}
            </h2>
          </div>

          <div className="flex items-center space-x-4">
            {/* Quick Pakistan Standard Time Info Accent */}
            <div className="text-right text-xs">
              <span className="text-slate-400 font-semibold uppercase tracking-wider block text-[9px]">Current Standard Date</span>
              <span className="font-semibold text-slate-700 text-xs">{getTodayDisplayString()}</span>
            </div>
            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={isFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}
              aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
              className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 hover:text-[#1B2D5B] hover:border-slate-300 hover:bg-white transition-colors cursor-pointer shrink-0"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* TOAST SYSTEM */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              className="px-8 mt-4"
            >
              <div
                className={`p-4 rounded-xl border flex items-start space-x-3 shadow-md ${toastMessage.type === 'success'
                  ? 'bg-emerald-50 border-emerald-100 text-emerald-800'
                  : 'bg-blue-50 border-blue-100 text-blue-900'
                  }`}
              >
                <CheckCircle className={`w-5 h-5 shrink-0 select-none mt-0.5 ${toastMessage.type === 'success' ? 'text-emerald-600' : 'text-[#1B2D5B]'}`} />
                <div className="flex-1 text-sm font-medium leading-relaxed">
                  {toastMessage.text}
                </div>
                <button
                  onClick={() => setToastMessage(null)}
                  className="text-slate-450 hover:text-slate-800 text-xs font-bold tracking-wider uppercase ml-2 transition-colors cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* WORKSPACE CONTAINERS */}
        <section className="flex-1 p-8">

          {selectedStaffDetailId ? (
            /* =========================================================
               WINDOW X — STAFF PROFILE DETAILS SECTION (SUB-TAB)
               ========================================================= */
            <motion.div
              id="window-staff-details"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="max-w-4xl mx-auto space-y-6"
            >
              {/* Back Header Nav bar */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-none">
                <button
                  id="staff-details-back"
                  onClick={() => setSelectedStaffDetailId(null)}
                  className="inline-flex items-center space-x-2 text-[#1B2D5B] bg-white hover:bg-slate-50 border border-slate-200 rounded-lg p-2.5 py-1.5 shadow-sm duration-150 transition-all font-semibold text-xs tracking-wider uppercase cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Staff List</span>
                </button>
                <div className="flex flex-wrap items-center gap-2.5">
                  {selectedStaffDetailed && currentUser?.role === 'super_admin' && (
                    <button
                      id="edit-staff-profile-btn"
                      onClick={() => {
                        setEditStaffId(selectedStaffDetailed.id);
                        setEditStaffFullName(selectedStaffDetailed.name);
                        setEditStaffFatherName(selectedStaffDetailed.fatherName);
                        setEditStaffDob(selectedStaffDetailed.dateOfBirth);
                        setEditStaffGender(selectedStaffDetailed.gender);
                        setEditStaffDesignation(selectedStaffDetailed.designation);
                        setEditStaffDepartment(selectedStaffDetailed.department);
                        setEditStaffMobile(selectedStaffDetailed.mobile);
                        setEditStaffEmergencyName(selectedStaffDetailed.emergencyName);
                        setEditStaffEmergencyMobile(selectedStaffDetailed.emergencyMobile);
                        setEditStaffEmail(selectedStaffDetailed.email || '');
                        setEditStaffAddress(selectedStaffDetailed.address);
                        setEditStaffJoiningDate(selectedStaffDetailed.joiningDate);
                        setEditStaffFormError(null);
                        setIsEditingStaff(true);
                      }}
                      className="inline-flex items-center space-x-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold shadow-sm transition-all duration-150 uppercase tracking-wider cursor-pointer border border-slate-200"
                    >
                      <User className="w-4 h-4 text-slate-500" />
                      <span>Edit Profile</span>
                    </button>
                  )}
                </div>
              </div>

              {selectedStaffDetailed ? (
                <>
                  {/* Staff Info Profile Hero Panel */}
                  <div className="bg-white border border-slate-100 shadow-sm rounded-xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                    <div className="flex items-center space-x-4">
                      {/* Avatar preview */}
                      <div className="w-16 h-16 rounded-xl bg-[#F4F6FB] border border-slate-100 flex items-center justify-center text-[#1B2D5B] font-bold text-xl shrink-0 overflow-hidden">
                        {selectedStaffDetailed.photoUrl ? (
                          <img
                            src={selectedStaffDetailed.photoUrl}
                            alt={selectedStaffDetailed.name}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          selectedStaffDetailed.name.substring(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="space-y-1 font-semibold">
                        <div className="flex items-center space-x-2">
                          <h3 className="text-lg font-bold text-[#1B2D5B]">{selectedStaffDetailed.name}</h3>
                          <span className="px-2 py-0.5 bg-[#F4F6FB] text-[#1B2D5B] rounded text-[11px] font-semibold font-mono border border-slate-100">
                            {selectedStaffDetailed.id}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 font-medium flex flex-wrap items-center gap-x-4 gap-y-1">
                          <span className="flex items-center gap-1">
                            <span className="font-semibold text-slate-600">Designation:</span> {selectedStaffDetailed.designation} ({selectedStaffDetailed.department})
                          </span>
                          <span className="text-slate-300">•</span>
                          <span className="flex items-center gap-1">
                            <span className="font-semibold text-slate-600">Father's Name:</span> {selectedStaffDetailed.fatherName}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Quick Contacts Panel */}
                    <div className="w-full md:w-auto p-4 bg-slate-50 border border-slate-200/60 rounded-xl text-xs space-y-1.5 font-medium text-slate-600 shadow-sm">
                      <div className="flex items-center space-x-2">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span><strong className="text-slate-700 font-semibold">Contact Mobile:</strong> <span className="font-mono">{selectedStaffDetailed.mobile}</span></span>
                      </div>
                      {selectedStaffDetailed.email && (
                        <div className="flex items-center space-x-2">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          <span><strong className="text-slate-700 font-semibold">Email:</strong> {selectedStaffDetailed.email}</span>
                        </div>
                      )}
                      <div className="flex items-center space-x-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span className="truncate max-w-xs"><strong className="text-slate-700 font-semibold">Address:</strong> {selectedStaffDetailed.address}</span>
                      </div>
                    </div>

                  </div>

                  {/* Staff Info Details Board */}
                  <div className="bg-white border border-slate-100 shadow-sm rounded-xl p-6 space-y-4">
                    <div>
                      <h4 className="text-[#1B2D5B] font-bold text-base">Full Profile Information</h4>
                      <p className="text-xs text-slate-400 mt-0.5">Comprehensive view of staff member records.</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-slate-650 font-medium">
                      <div className="space-y-3.5 bg-slate-50/50 p-4 border border-slate-100 rounded-xl">
                        <h5 className="font-bold text-[#1B2D5B] uppercase text-[10px] tracking-wider border-b pb-2">Employment & Role</h5>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Designation / Position:</span>
                          <span className="font-semibold text-slate-800">{selectedStaffDetailed.designation}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Department:</span>
                          <span className="font-semibold text-slate-800">{selectedStaffDetailed.department}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Joining Date:</span>
                          <span className="font-semibold text-slate-800 font-mono">{selectedStaffDetailed.joiningDate}</span>
                        </div>
                      </div>

                      <div className="space-y-3.5 bg-slate-50/50 p-4 border border-slate-100 rounded-xl">
                        <h5 className="font-bold text-[#1B2D5B] uppercase text-[10px] tracking-wider border-b pb-2">Personal & Family</h5>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Father's Name:</span>
                          <span className="font-semibold text-slate-800">{selectedStaffDetailed.fatherName}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Date of Birth:</span>
                          <span className="font-semibold text-slate-800 font-mono">{selectedStaffDetailed.dateOfBirth}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Gender:</span>
                          <span className="font-semibold text-slate-800">{selectedStaffDetailed.gender}</span>
                        </div>
                      </div>

                      <div className="md:col-span-2 space-y-3.5 bg-slate-50/50 p-4 border border-slate-100 rounded-xl">
                        <h5 className="font-bold text-[#1B2D5B] uppercase text-[10px] tracking-wider border-b pb-2">Emergency Contacts & Info</h5>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="flex justify-between">
                            <span className="text-slate-500">Emergency Contact Person:</span>
                            <span className="font-semibold text-slate-800">{selectedStaffDetailed.emergencyName || 'N/A'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Emergency Contact Number:</span>
                            <span className="font-semibold text-slate-800 font-mono">{selectedStaffDetailed.emergencyMobile || 'N/A'}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 12 Months Staff Attendance Schedule Calendar Board */}
                  <div className="bg-white border border-slate-100 shadow-sm rounded-xl p-6 space-y-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h4 className="text-[#1B2D5B] font-bold text-base">Annual Attendance Schedule Calendar ({staffAttendanceAcademicYear})</h4>
                        <p className="text-xs text-slate-400 mt-0.5">Twelve-month overview grid for tracking staff member attendance records.</p>
                      </div>
                      <select
                        value={staffAttendanceAcademicYear}
                        onChange={(e) => setStaffAttendanceAcademicYear(Number(e.target.value))}
                        className="w-full sm:w-44 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:border-[#1B2D5B] focus:ring-1 focus:ring-[#1B2D5B] focus:outline-none cursor-pointer"
                        aria-label="Staff attendance academic year filter"
                      >
                        {academicYearOptions.map(year => (
                          <option key={year} value={year}>
                            {year === new Date().getFullYear() ? `${year} (Active Year)` : year}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
                      {ALL_MONTHS.map(month => {
                        const monthIndex = ALL_MONTHS.indexOf(month);
                        let joiningMonthIndex = -1;
                        let joiningYear = -1;
                        if (selectedStaffDetailed.joiningDate) {
                          const joinDate = new Date(selectedStaffDetailed.joiningDate);
                          joiningMonthIndex = joinDate.getMonth();
                          joiningYear = joinDate.getFullYear();
                        }
                        const calendarYear = staffAttendanceAcademicYear;
                        const isBeforeJoining = joiningYear > 0 && (
                          calendarYear < joiningYear || 
                          (calendarYear === joiningYear && monthIndex < joiningMonthIndex)
                        );

                        const today = new Date();
                        const currentYear = today.getFullYear();
                        const currentMonthIndex = today.getMonth();
                        const isUpcoming = (calendarYear > currentYear) || (calendarYear === currentYear && monthIndex > currentMonthIndex);

                        const attStats = getStudentMonthlyAttendanceStats(
                          selectedStaffDetailed.id,
                          calendarYear,
                          monthIndex,
                          selectedStaffDetailed.joiningDate,
                          'teacher'
                        );

                        const canClick = !isBeforeJoining && !isUpcoming;

                        return (
                          <div
                            key={month}
                            onClick={() => {
                              if (canClick) {
                                setSelectedAttendanceMonthModal({ monthName: month, monthIndex, year: calendarYear, personType: 'teacher' });
                              }
                            }}
                            className={`p-3.5 rounded-xl border flex flex-col justify-between text-left transition-all ${
                              isBeforeJoining
                                ? 'bg-slate-50 border-slate-100 text-slate-300 h-24 opacity-60 cursor-not-allowed'
                                : isUpcoming
                                  ? 'bg-slate-50 border-slate-100 text-slate-300 h-24 opacity-60 cursor-not-allowed'
                                  : 'bg-white border-slate-200 text-slate-700 h-24 cursor-pointer hover:border-[#1B2D5B] hover:shadow-md hover:scale-[1.02]'
                            }`}
                          >
                            <span className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                              <span>{month}</span>
                              {canClick && (
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Click for details" />
                              )}
                            </span>

                            <div>
                              {isBeforeJoining ? (
                                <div className="space-y-0.5">
                                  <span className="px-2 py-0.5 bg-slate-150 text-slate-400 rounded-full text-[9px] font-semibold tracking-wider uppercase inline-block">
                                    INACTIVE
                                  </span>
                                  <div className="text-[10px] font-mono text-slate-450 mt-1">Pre-Joining</div>
                                </div>
                              ) : isUpcoming ? (
                                <div className="space-y-0.5">
                                  <span className="px-2 py-0.5 bg-slate-150 text-slate-400 rounded-full text-[9px] font-semibold tracking-wider uppercase inline-block">
                                    UPCOMING
                                  </span>
                                  <div className="text-[10px] font-mono text-slate-450 mt-1">Future Month</div>
                                </div>
                              ) : (
                                <div className="flex items-center justify-around gap-1 mt-1 bg-slate-50 p-2 rounded-lg border border-slate-100 font-mono font-bold text-xs sm:text-sm shadow-2xs">
                                  <span className="text-emerald-600 flex-1 text-center" title="Total Days">{attStats.totalDays}</span>
                                  <span className="text-blue-600 flex-1 text-center border-l border-slate-200" title="Present Days">{attStats.presentDays}</span>
                                  <span className="text-rose-600 flex-1 text-center border-l border-slate-200" title="Absentees">{attStats.absentDays}</span>
                                  <span className="text-amber-500 flex-1 text-center border-l border-slate-200" title="Late Come">{attStats.lateDays}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-6 bg-rose-50 border border-rose-100 rounded-xl text-rose-800 font-semibold text-sm uppercase">
                  Staff record could not be extracted correctly.
                </div>
              )}
            </motion.div>
          ) : selectedStudentDetailId ? (
            /* =========================================================
               WINDOW 3 — STUDENT FEE DETAILS SECTION (SUB-TAB)
               ========================================================= */
            <motion.div
              id="window-3-student-details"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="max-w-4xl mx-auto space-y-6"
            >
              {/* Back Header Nav bar */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-none">
                <button
                  id="student-details-back"
                  onClick={() => setSelectedStudentDetailId(null)}
                  className="inline-flex items-center space-x-2 text-[#1B2D5B] bg-white hover:bg-slate-50 border border-slate-200 rounded-lg p-2.5 py-1.5 shadow-sm duration-150 transition-all font-semibold text-xs tracking-wider uppercase cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Student List</span>
                </button>
                <div className="flex flex-wrap items-center gap-2.5">
                  {selectedStudentDetailed && currentUser?.role === 'super_admin' && (
                    <button
                      id="collect-student-fee-btn"
                      onClick={() => {
                        handleSelectStudentForFeeSubmission(selectedStudentDetailed.id);
                        setActiveTab('fee_submission');
                        setSelectedStudentDetailId(null);
                      }}
                      className="inline-flex items-center space-x-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all duration-150 uppercase tracking-wider cursor-pointer"
                    >
                      <Coins className="w-4 h-4" />
                      <span>Collect / Submit Fee</span>
                    </button>
                  )}
                  {selectedStudentDetailed && currentUser?.role === 'super_admin' && (
                    <button
                      id="edit-student-profile-btn"
                      onClick={() => {
                        setEditStudentId(selectedStudentDetailed.id);
                        setEditFullName(selectedStudentDetailed.name);
                        setEditFatherName(selectedStudentDetailed.fatherName);
                        setEditDob(selectedStudentDetailed.dateOfBirth);
                        setEditGender(selectedStudentDetailed.gender);
                        setEditClass(selectedStudentDetailed.classGrade);
                        setEditSection(selectedStudentDetailed.section);
                        setEditStudentMobile(selectedStudentDetailed.studentMobile || '');
                        setEditGuardianName(selectedStudentDetailed.guardianName);
                        setEditParentMobile(selectedStudentDetailed.parentMobile);
                        setEditParentEmail(selectedStudentDetailed.parentEmail || '');
                        setEditAddress(selectedStudentDetailed.address);
                        setEditAdmissionDate(selectedStudentDetailed.admissionDate);
                        setEditTuitionFee(selectedStudentDetailed.monthlyTuitionFee ?? 3500);
                        setEditPhotoUrl(selectedStudentDetailed.photoUrl || '');
                        setEditFormError(null);
                        setIsEditingStudent(true);
                      }}
                      className="inline-flex items-center space-x-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold shadow-sm transition-all duration-150 uppercase tracking-wider cursor-pointer border border-slate-200"
                    >
                      <User className="w-4 h-4 text-slate-500" />
                      <span>Edit Profile</span>
                    </button>
                  )}
                  {selectedStudentDetailed && (
                    <button
                      id="print-fee-history-btn"
                      onClick={() => {
                        setPrintReceiptData({
                          historyOnly: true,
                          student: selectedStudentDetailed,
                          payments: selectedStudentPaymentsHistory
                        });
                        setShowPrintOverlay(true);
                      }}
                      className="inline-flex items-center space-x-2 px-4 py-2 bg-[#1B2D5B] hover:bg-[#142247] text-white rounded-lg text-xs font-semibold shadow-sm transition-all duration-150 uppercase tracking-wider cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Print Fee History Statement</span>
                    </button>
                  )}
                </div>
              </div>

              {selectedStudentDetailed ? (
                <>
                  {/* Student Info Profile Hero Panel */}
                  <div className="bg-white border border-slate-100 shadow-sm rounded-xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                    <div className="flex items-center space-x-4">
                      {/* Avatar preview */}
                      <div className="w-16 h-16 rounded-xl bg-[#F4F6FB] border border-slate-100 flex items-center justify-center text-[#1B2D5B] font-bold text-xl shrink-0 overflow-hidden">
                        {selectedStudentDetailed.photoUrl ? (
                          <img
                            src={selectedStudentDetailed.photoUrl}
                            alt={selectedStudentDetailed.name}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          selectedStudentDetailed.name.substring(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="space-y-1 font-semibold">
                        <div className="flex items-center space-x-2">
                          <h3 className="text-lg font-bold text-[#1B2D5B]">{selectedStudentDetailed.name}</h3>
                          <span className="px-2 py-0.5 bg-[#F4F6FB] text-[#1B2D5B] rounded text-[11px] font-semibold font-mono border border-slate-100">
                            {selectedStudentDetailed.id}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 font-medium flex flex-wrap items-center gap-x-4 gap-y-1">
                          <span className="flex items-center gap-1">
                            <span className="font-semibold text-slate-600">Class:</span> {selectedStudentDetailed.classGrade} (Sec {selectedStudentDetailed.section})
                          </span>
                          <span className="text-slate-300">•</span>
                          <span className="flex items-center gap-1">
                            <span className="font-semibold text-slate-600">Father's Name:</span> {selectedStudentDetailed.fatherName}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Quick Contacts Panel */}
                    <div className="w-full md:w-auto p-4 bg-slate-50 border border-slate-200/60 rounded-xl text-xs space-y-1.5 font-medium text-slate-600 shadow-sm">
                      <div className="flex items-center space-x-2">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span><strong className="text-slate-700 font-semibold">Parent Mobile:</strong> <span className="font-mono">{selectedStudentDetailed.parentMobile}</span></span>
                      </div>
                      {selectedStudentDetailed.parentEmail && (
                        <div className="flex items-center space-x-2">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          <span><strong className="text-slate-700 font-semibold">Parent Email:</strong> {selectedStudentDetailed.parentEmail}</span>
                        </div>
                      )}
                      <div className="flex items-center space-x-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span className="truncate max-w-xs"><strong className="text-slate-700 font-semibold">Address:</strong> {selectedStudentDetailed.address}</span>
                      </div>
                    </div>

                  </div>

                  {/* 12 Months Fee Payment Calendar Board */}
                  <div className="bg-white border border-slate-100 shadow-sm rounded-xl p-6 space-y-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h4 className="text-[#1B2D5B] font-bold text-base">Annual Fee Schedule Calendar ({detailAcademicYear})</h4>
                        <p className="text-xs text-slate-400 mt-0.5">Twelve-month overview grid for tracking fee records.</p>
                      </div>
                      <select
                        value={detailAcademicYear}
                        onChange={(e) => setDetailAcademicYear(Number(e.target.value))}
                        className="w-full sm:w-44 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:border-[#1B2D5B] focus:ring-1 focus:ring-[#1B2D5B] focus:outline-none"
                        aria-label="Student profile academic year"
                      >
                        {academicYearOptions.map(year => (
                          <option key={year} value={year}>
                            {year === currentYearVal ? `${year} (Active Year)` : year}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
                      {ALL_MONTHS.map(month => {
                        const feeDetail = selectedStudentResolvedMonths[month];
                        const isPaid = feeDetail?.paid === true && !feeDetail?.partiallyPaid;
                        const isPartial = feeDetail?.partiallyPaid === true && !feeDetail?.paid;

                        const monthIndex = ALL_MONTHS.indexOf(month);
                        let admissionMonthIndex = -1;
                        let admissionYear = -1;
                        if (selectedStudentDetailed.admissionDate) {
                          const admDate = new Date(selectedStudentDetailed.admissionDate);
                          admissionMonthIndex = admDate.getMonth();
                          admissionYear = admDate.getFullYear();
                        }
                        const calendarYear = detailAcademicYear;
                        const isBeforeAdmission = admissionYear > 0 && (
                          calendarYear < admissionYear || 
                          (calendarYear === admissionYear && monthIndex < admissionMonthIndex)
                        );

                        return (
                          <div
                            key={month}
                            className={`p-3.5 rounded-xl border flex flex-col justify-between text-left transition-all ${isPaid
                              ? 'bg-emerald-50/50 border-emerald-100 text-emerald-800 shadow-sm min-h-40'
                              : isPartial
                                ? 'bg-amber-50/60 border-amber-200 text-amber-800 shadow-sm min-h-40'
                                : isBeforeAdmission
                                  ? 'bg-slate-50 border-slate-100 text-slate-300 h-24 opacity-60'
                                  : 'bg-slate-50 border-slate-100 text-slate-500 h-24'
                              }`}
                          >
                            <span className="text-xs font-semibold text-slate-700">{month}</span>

                            <div>
                              {isPaid ? (
                                <div className="space-y-0.5">
                                  <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[9px] font-semibold tracking-wider uppercase inline-flex items-center gap-0.5">
                                    <Check className="w-2.5 h-2.5" /> PAID
                                  </span>
                                  <div className="mt-1 space-y-1">
                                    <div>
                                      <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-600">Total Paid</div>
                                      <div className="text-xs font-semibold font-mono text-emerald-900">
                                        ₨ {Number(feeDetail?.amountPaid).toLocaleString()}
                                      </div>
                                    </div>
                                    <div className="space-y-0.5 text-[9px] font-semibold text-emerald-800/85 leading-tight">
                                      {Number(feeDetail?.tuitionPaid ?? 0) > 0 && (
                                        <div className="flex justify-between gap-2">
                                          <span>Tuition</span>
                                          <span className="font-mono">₨ {Number(feeDetail?.tuitionPaid ?? 0).toLocaleString()}</span>
                                        </div>
                                      )}
                                      {Number(feeDetail?.transportPaid ?? 0) > 0 && (
                                        <div className="flex justify-between gap-2">
                                          <span>Adm/Prom</span>
                                          <span className="font-mono">₨ {Number(feeDetail?.transportPaid ?? 0).toLocaleString()}</span>
                                        </div>
                                      )}
                                      {Number(feeDetail?.examPaid ?? 0) > 0 && (
                                        <div className="flex justify-between gap-2">
                                          <span>Exam</span>
                                          <span className="font-mono">₨ {Number(feeDetail?.examPaid ?? 0).toLocaleString()}</span>
                                        </div>
                                      )}
                                      {Number(feeDetail?.bookletPaid ?? 0) > 0 && (
                                        <div className="flex justify-between gap-2">
                                          <span>Booklet</span>
                                          <span className="font-mono">₨ {Number(feeDetail?.bookletPaid ?? 0).toLocaleString()}</span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                  {feeDetail?.paymentDate && (
                                    <div className="text-[10px] font-mono text-emerald-700 font-semibold mt-1">
                                      {formatDateDDMMYYYY(feeDetail.paymentDate)}
                                    </div>
                                  )}
                                </div>
                              ) : isPartial ? (
                                <div className="space-y-0.5">
                                  <span className="px-2 py-0.5 bg-amber-200 text-amber-800 rounded-full text-[9px] font-semibold tracking-wider uppercase inline-flex items-center gap-0.5">
                                    <span className="text-[8px] font-bold mr-0.5">½</span> PARTIAL
                                  </span>
                                  <div className="mt-1 space-y-0.5 text-[9px] font-semibold text-amber-900 leading-tight">
                                    <div className="flex justify-between gap-2">
                                      <span>Tuition Paid</span>
                                      <span className="font-mono">₨ {Number(feeDetail?.tuitionPaid ?? 0).toLocaleString()}</span>
                                    </div>
                                    {Number(feeDetail?.transportPaid ?? 0) > 0 && (
                                      <div className="flex justify-between gap-2">
                                        <span>Adm/Prom</span>
                                        <span className="font-mono">₨ {Number(feeDetail?.transportPaid ?? 0).toLocaleString()}</span>
                                      </div>
                                    )}
                                    {Number(feeDetail?.examPaid ?? 0) > 0 && (
                                      <div className="flex justify-between gap-2">
                                        <span>Exam</span>
                                        <span className="font-mono">₨ {Number(feeDetail?.examPaid ?? 0).toLocaleString()}</span>
                                      </div>
                                    )}
                                    {Number(feeDetail?.bookletPaid ?? 0) > 0 && (
                                      <div className="flex justify-between gap-2">
                                        <span>Booklet</span>
                                        <span className="font-mono">₨ {Number(feeDetail?.bookletPaid ?? 0).toLocaleString()}</span>
                                      </div>
                                    )}
                                    <div className="flex justify-between gap-2 text-amber-700">
                                      <span>Tuition Due</span>
                                      <span className="font-mono">₨ {Number(feeDetail?.tuitionRemaining ?? 0).toLocaleString()}</span>
                                    </div>
                                  </div>
                                </div>
                              ) : isBeforeAdmission ? (
                                <div className="space-y-0.5">
                                  <span className="px-2 py-0.5 bg-slate-150 text-slate-400 rounded-full text-[9px] font-semibold tracking-wider uppercase inline-block">
                                    INACTIVE
                                  </span>
                                  <div className="text-[10px] font-mono text-slate-450 mt-1">Pre-Admission</div>
                                </div>
                              ) : (
                                <div className="space-y-0.5">
                                  <span className="px-2 py-0.5 bg-slate-200 text-slate-600 rounded-full text-[9px] font-semibold tracking-wider uppercase inline-block">
                                    UNPAID
                                  </span>
                                  <div className="text-[10px] font-mono text-slate-400 mt-1">Pending</div>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                  </div>

                  {/* 12 Months Attendance Schedule Calendar Board */}
                  <div className="bg-white border border-slate-100 shadow-sm rounded-xl p-6 space-y-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h4 className="text-[#1B2D5B] font-bold text-base">Annual Attendance Schedule Calendar ({attendanceAcademicYear})</h4>
                        <p className="text-xs text-slate-400 mt-0.5">Twelve-month overview grid for tracking attendance records.</p>
                      </div>
                      <select
                        value={attendanceAcademicYear}
                        onChange={(e) => setAttendanceAcademicYear(Number(e.target.value))}
                        className="w-full sm:w-44 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:border-[#1B2D5B] focus:ring-1 focus:ring-[#1B2D5B] focus:outline-none cursor-pointer"
                        aria-label="Student attendance academic year filter"
                      >
                        {academicYearOptions.map(year => (
                          <option key={year} value={year}>
                            {year === new Date().getFullYear() ? `${year} (Active Year)` : year}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
                      {ALL_MONTHS.map(month => {
                        const monthIndex = ALL_MONTHS.indexOf(month);
                        let admissionMonthIndex = -1;
                        let admissionYear = -1;
                        if (selectedStudentDetailed.admissionDate) {
                          const admDate = new Date(selectedStudentDetailed.admissionDate);
                          admissionMonthIndex = admDate.getMonth();
                          admissionYear = admDate.getFullYear();
                        }
                        const calendarYear = attendanceAcademicYear;
                        const isBeforeAdmission = admissionYear > 0 && (
                          calendarYear < admissionYear || 
                          (calendarYear === admissionYear && monthIndex < admissionMonthIndex)
                        );

                        const today = new Date();
                        const currentYear = today.getFullYear();
                        const currentMonthIndex = today.getMonth();
                        const isUpcoming = (calendarYear > currentYear) || (calendarYear === currentYear && monthIndex > currentMonthIndex);

                        const attStats = getStudentMonthlyAttendanceStats(
                          selectedStudentDetailed.id,
                          calendarYear,
                          monthIndex,
                          selectedStudentDetailed.admissionDate
                        );

                        const canClick = !isBeforeAdmission && !isUpcoming;

                        return (
                          <div
                            key={month}
                            onClick={() => {
                              if (canClick) {
                                setSelectedAttendanceMonthModal({ monthName: month, monthIndex, year: calendarYear, personType: 'student' });
                              }
                            }}
                            className={`p-3.5 rounded-xl border flex flex-col justify-between text-left transition-all ${
                              isBeforeAdmission
                                ? 'bg-slate-50 border-slate-100 text-slate-300 h-24 opacity-60 cursor-not-allowed'
                                : isUpcoming
                                  ? 'bg-slate-50 border-slate-100 text-slate-300 h-24 opacity-60 cursor-not-allowed'
                                  : 'bg-white border-slate-200 text-slate-700 h-24 cursor-pointer hover:border-[#1B2D5B] hover:shadow-md hover:scale-[1.02]'
                            }`}
                          >
                            <span className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                              <span>{month}</span>
                              {canClick && (
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Click for details" />
                              )}
                            </span>

                            <div>
                              {isBeforeAdmission ? (
                                <div className="space-y-0.5">
                                  <span className="px-2 py-0.5 bg-slate-150 text-slate-400 rounded-full text-[9px] font-semibold tracking-wider uppercase inline-block">
                                    INACTIVE
                                  </span>
                                  <div className="text-[10px] font-mono text-slate-450 mt-1">Pre-Admission</div>
                                </div>
                              ) : isUpcoming ? (
                                <div className="space-y-0.5">
                                  <span className="px-2 py-0.5 bg-slate-150 text-slate-400 rounded-full text-[9px] font-semibold tracking-wider uppercase inline-block">
                                    UPCOMING
                                  </span>
                                  <div className="text-[10px] font-mono text-slate-450 mt-1">Future Month</div>
                                </div>
                              ) : (
                                <div className="flex items-center justify-around gap-1 mt-1 bg-slate-50 p-2 rounded-lg border border-slate-100 font-mono font-bold text-xs sm:text-sm shadow-2xs">
                                  <span className="text-emerald-600 flex-1 text-center" title="Total Days">{attStats.totalDays}</span>
                                  <span className="text-blue-600 flex-1 text-center border-l border-slate-200" title="Present Days">{attStats.presentDays}</span>
                                  <span className="text-rose-600 flex-1 text-center border-l border-slate-200" title="Absentees">{attStats.absentDays}</span>
                                  <span className="text-amber-500 flex-1 text-center border-l border-slate-200" title="Late Come">{attStats.lateDays}</span>
                                </div>
                              )}
                             </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-6 bg-rose-50 border border-rose-100 rounded-xl text-rose-800 font-semibold text-sm uppercase">
                  Student record could not be extracted correctly.
                </div>
              )}
            </motion.div>
            ) : activeTab === 'class_fee_management' ? (
  /* =========================================================
     WINDOW — CLASS FEE MANAGEMENT
     ========================================================= */
  <motion.div
    id="window-class-fee"
    initial={{ opacity: 0, y: 15 }}
    animate={{ opacity: 1, y: 0 }}
    className="max-w-6xl mx-auto space-y-6"
  >
    {/* Header */}
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h3 className="text-lg font-bold text-[#1B2D5B]">Class Fee Management</h3>
        <p className="text-xs text-slate-400 mt-0.5">Configure monthly fees for each class. Fees are automatically assigned during student admission.</p>
      </div>
    </div>

    {/* Class Fee Overview Table */}
    <div className="bg-white border border-slate-100 shadow-sm rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <h4 className="font-bold text-[#1B2D5B] text-sm">Class Fee Overview</h4>
        <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Default monthly fees</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b border-slate-100">
            <tr>
              <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Class</th>
              <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Current Monthly Fee</th>
              <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Last Updated</th>
              <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Updated By</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {admissionClassGrades.map(cls => {
              const feeRec = classFees.find(f => f.class_grade === cls);
              return (
                <tr key={cls} className="hover:bg-slate-50/50">
                  <td className="px-4 py-3 text-sm font-semibold text-slate-800">{cls}</td>
                  <td className="px-4 py-3 text-sm font-mono font-bold text-[#1B2D5B]">
                    {feeRec ? `Rs. ${Number(feeRec.monthly_fee).toLocaleString()}` : 'Not Set'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 font-mono">
                    {feeRec ? new Date(feeRec.updated_at).toLocaleDateString() : '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {feeRec ? feeRec.updated_by : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>

    {/* Update Class Fee Form */}
    <div className="bg-white border border-slate-100 shadow-sm rounded-xl p-6 space-y-4">
      <h4 className="font-bold text-[#1B2D5B] text-sm">Update Class Fee</h4>
      <form onSubmit={handleUpdateClassFee} className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Select Class</label>
          <select
            value={feeMgmtClass}
            onChange={(e) => setFeeMgmtClass(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold focus:border-[#1B2D5B] focus:outline-none cursor-pointer"
          >
            {admissionClassGrades.map(cls => (
              <option key={cls} value={cls}>{cls}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">New Monthly Fee (PKR)</label>
          <input
            type="number"
            value={feeMgmtAmount}
            onChange={(e) => setFeeMgmtAmount(e.target.value)}
            placeholder="e.g. 3000"
            required
            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold focus:border-[#1B2D5B] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Effective Date</label>
          <input
            type="date"
            value={feeMgmtEffectiveDate}
            onChange={(e) => setFeeMgmtEffectiveDate(e.target.value)}
            required
            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold focus:border-[#1B2D5B] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Apply To</label>
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="radio"
                name="feeApplyMode"
                value="future"
                checked={feeMgmtApplyMode === 'future'}
                onChange={() => setFeeMgmtApplyMode('future')}
              />
              New admissions and future fee records only
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="radio"
                name="feeApplyMode"
                value="all"
                checked={feeMgmtApplyMode === 'all'}
                onChange={() => setFeeMgmtApplyMode('all')}
              />
              Also update existing students from next month
            </label>
          </div>
        </div>

        <div className="md:col-span-2 flex justify-end">
          <button
            type="submit"
            disabled={isUpdatingClassFee}
            className="inline-flex items-center gap-2 px-5 py-2 bg-[#1B2D5B] hover:bg-[#142247] text-white rounded-lg text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-60"
          >
            <Check className="w-4 h-4" />
            <span>{isUpdatingClassFee ? 'Updating...' : 'Update Fee'}</span>
          </button>
        </div>
      </form>
    </div>

    {/* Fee History */}
    <div className="bg-white border border-slate-100 shadow-sm rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100">
        <h4 className="font-bold text-[#1B2D5B] text-sm">Fee History</h4>
        <p className="text-xs text-slate-400 mt-0.5">Past fee changes for this school.</p>
      </div>
      {classFeeHistory.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-400">
          No fee changes recorded yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Class</th>
                <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Previous Fee</th>
                <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">New Fee</th>
                <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Effective Date</th>
                <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Updated By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {classFeeHistory.map(h => (
                <tr key={h.id} className="hover:bg-slate-50/50">
                  <td className="px-4 py-3 text-sm font-semibold text-slate-800">{h.class_grade}</td>
                  <td className="px-4 py-3 text-sm font-mono text-slate-600">Rs. {Number(h.previous_fee).toLocaleString()}</td>
                  <td className="px-4 py-3 text-sm font-mono font-bold text-emerald-700">Rs. {Number(h.new_fee).toLocaleString()}</td>
                  <td className="px-4 py-3 text-xs font-mono text-slate-500">
                    {h.effective_date ? new Date(h.effective_date).toLocaleDateString() : '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{h.updated_by}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  </motion.div>
          ) : activeTab === 'central_admin' ? (
  /* =========================================================
     WINDOW — CENTRAL ADMIN PANEL
     ========================================================= */
  <motion.div
    id="window-central-admin"
    initial={{ opacity: 0, y: 15 }}
    animate={{ opacity: 1, y: 0 }}
    className="max-w-6xl mx-auto space-y-6"
  >
    {/* Header */}
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h3 className="text-lg font-bold text-[#1B2D5B]">Central Admin Panel</h3>
        <p className="text-xs text-slate-400 mt-0.5">Manage all registered schools and their accounts</p>
      </div>
      <button
        onClick={() => setShowCreateSchoolModal(true)}
        className="inline-flex items-center space-x-2 px-4 py-2 bg-[#1B2D5B] hover:bg-[#142247] text-white rounded-lg text-xs font-semibold shadow-sm transition-all uppercase tracking-wider cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        <span>Create New School</span>
      </button>
    </div>

    {/* Schools List */}
    <div className="bg-white border border-slate-100 shadow-sm rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b border-slate-100">
            <tr>
              <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">School</th>
              <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Plan</th>
              <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Status</th>
              <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-center">Students</th>
              <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-center">Staff</th>
              <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-center">Payments</th>
              <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {allSchools.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-400">
                  No schools found.
                </td>
              </tr>
            ) : (
              allSchools.map(school => (
                <tr key={school.id} className="hover:bg-slate-50/50">
                  <td className="px-4 py-3">
                    <div className="text-sm font-semibold text-slate-800">{school.name}</div>
                    <div className="text-[10px] text-slate-400 font-mono">{school.slug}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full text-[10px] font-semibold uppercase">
                      {school.subscription_plan || 'trial'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                      school.status === 'active'
                        ? 'bg-emerald-100 text-emerald-700'
                        : school.status === 'suspended'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-700'
                    }`}>
                      {school.status || 'active'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center text-sm font-bold text-slate-700">
                    {schoolStats[school.id]?.students ?? 0}
                  </td>
                  <td className="px-4 py-3 text-center text-sm font-bold text-slate-700">
                    {schoolStats[school.id]?.staff ?? 0}
                  </td>
                  <td className="px-4 py-3 text-center text-sm font-bold text-slate-700">
                    {schoolStats[school.id]?.payments ?? 0}
                  </td>
                  <td className="px-4 py-3">
  <div className="flex items-center gap-1.5">
    <select
      value={school.subscription_plan || 'trial'}
      onChange={async (e) => {
        const newPlan = e.target.value;
        const { error } = await supabase
          .from('schools')
          .update({ subscription_plan: newPlan })
          .eq('id', school.id);
        if (!error) {
          setToastMessage({ type: 'success', text: `Plan updated to ${newPlan}` });
          loadAllSchools();
        }
      }}
      className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[10px] font-semibold cursor-pointer"
    >
      <option value="trial">Trial</option>
      <option value="basic">Basic</option>
      <option value="pro">Pro</option>
      <option value="enterprise">Enterprise</option>
    </select>
    <button
  onClick={async () => {
    const newPassword = prompt(`Enter new password for ${school.name} admin:`);
    if (!newPassword || newPassword.length < 6) {
      alert('Password must be at least 6 characters.');
      return;
    }

    // School ke admin ka user_id nikalo
    const { data: userSchool } = await supabase
      .from('user_schools')
      .select('user_id')
      .eq('school_id', school.id)
      .maybeSingle();

    if (!userSchool) {
      alert('No admin user found for this school.');
      return;
    }

    // Edge Function se password reset karo
    const { data, error } = await supabase.functions.invoke('reset-password', {
      body: { user_id: userSchool.user_id, password: newPassword }
    });

    if (error || !data?.success) {
      alert('Error: ' + (error?.message || data?.error || 'Password reset failed'));
      return;
    }

    setToastMessage({ type: 'success', text: `Password reset for ${school.name} admin` });
  }}
  className="px-2 py-1 rounded-lg text-[10px] font-semibold uppercase cursor-pointer bg-slate-100 text-slate-700 hover:bg-slate-200"
>
  Reset Password
</button>

    <button
      onClick={async () => {
        const newStatus = school.status === 'active' ? 'suspended' : 'active';
        const { error } = await supabase
          .from('schools')
          .update({ status: newStatus })
          .eq('id', school.id);
        if (!error) {
          setToastMessage({ type: 'success', text: `School ${newStatus}` });
          loadAllSchools();
        }
      }}
      className={`px-2 py-1 rounded-lg text-[10px] font-semibold uppercase cursor-pointer ${
        school.status === 'active'
          ? 'bg-rose-100 text-rose-700 hover:bg-rose-200'
          : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
      }`}
    >
      {school.status === 'active' ? 'Suspend' : 'Activate'}
    </button>
  </div>
</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>

    {/* Create School Modal */}
    {showCreateSchoolModal && (
      <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-base font-bold text-[#1B2D5B]">Create New School</h4>
            <button
              onClick={() => setShowCreateSchoolModal(false)}
              className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setIsCreatingSchool(true);
              const result = await handleCreateSchool({
                name: newSchoolName,
                slug: newSchoolSlug,
                email: newSchoolEmail,
                password: newSchoolPassword,
                phone: newSchoolPhone,
                plan: newSchoolPlan,
              });
              setIsCreatingSchool(false);
              if (result) {
                setShowCreateSchoolModal(false);
                setNewSchoolName('');
                setNewSchoolSlug('');
                setNewSchoolEmail('');
                setNewSchoolPassword('');
                setNewSchoolPhone('');
                setNewSchoolPlan('trial');
                loadAllSchools();
              }
            }}
            className="space-y-3"
          >
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">School Name</label>
              <input
                type="text"
                value={newSchoolName}
                onChange={(e) => setNewSchoolName(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold focus:border-[#1B2D5B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Slug (unique)</label>
              <input
                type="text"
                value={newSchoolSlug}
                onChange={(e) => setNewSchoolSlug(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold focus:border-[#1B2D5B] focus:outline-none font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Admin Email</label>
              <input
                type="email"
                value={newSchoolEmail}
                onChange={(e) => setNewSchoolEmail(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold focus:border-[#1B2D5B] focus:outline-none font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Admin Password</label>
              <input
                type="password"
                value={newSchoolPassword}
                onChange={(e) => setNewSchoolPassword(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold focus:border-[#1B2D5B] focus:outline-none font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Phone (optional)</label>
              <input
                type="text"
                value={newSchoolPhone}
                onChange={(e) => setNewSchoolPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold focus:border-[#1B2D5B] focus:outline-none font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Plan</label>
              <select
                value={newSchoolPlan}
                onChange={(e) => setNewSchoolPlan(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold focus:border-[#1B2D5B] focus:outline-none cursor-pointer"
              >
                <option value="trial">Trial</option>
                <option value="basic">Basic</option>
                <option value="pro">Pro</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateSchoolModal(false)}
                className="flex-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreatingSchool}
                className="flex-1 px-4 py-2 bg-[#1B2D5B] hover:bg-[#142247] text-white rounded-lg text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-75"
              >
                {isCreatingSchool ? 'Creating...' : 'Create School'}
              </button>
            </div>
          </form>
        </div>
      </div>
    )}
  </motion.div>
          ): activeTab === 'dashboard' ? (
            /* =========================================================
               WINDOW 0 — ACCOUNTS DASHBOARD OVERVIEW
               ========================================================= */
            <motion.div
              id="window-dashboard"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-6xl mx-auto space-y-8"
            >
              {/* Summary Cards Counter */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">

                {/* 3. Students Who Paid card */}
                <div className="bg-white border border-slate-100 p-6 rounded-xl flex items-center justify-between shadow-xs">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Paid Students</span>
                    <div className="text-xl font-bold text-emerald-600 tracking-tight">
                      {paidStudentsForCurrentMonth.length} <span className="text-xs text-slate-400 font-medium">/ {students.length}</span>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-500 block mt-1">
                      {currentMonthName} Payment Cleared ({Math.round((paidStudentsForCurrentMonth.length / (students.length || 1)) * 100)}%)
                    </span>
                  </div>
                  <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
                    <CheckCircle className="w-5 h-5" />
                  </div>
                </div>

                {/* 4. Students with Pending Fees card */}
                <div className="bg-white border border-slate-100 p-6 rounded-xl flex items-center justify-between shadow-xs">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Pending Accounts</span>
                    <div className="text-xl font-bold text-amber-600 tracking-tight">
                      {unpaidStudentsForCurrentMonth.length} <span className="text-xs text-slate-400 font-medium">/ {students.length}</span>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-500 block mt-1">
                      {currentMonthName} Overdue Billings ({Math.round((unpaidStudentsForCurrentMonth.length / (students.length || 1)) * 100)}%)
                    </span>
                  </div>
                  <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
                    <User className="w-5 h-5" />
                  </div>
                </div>

              </div>

              {/* Data Visualizers Charts Grid Layout */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

                {/* Ratio Pie/Donut Chart Area */}
                <div className="lg:col-span-4 bg-white border border-slate-100 rounded-xl p-6 shadow-xs flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#1B2D5B] uppercase tracking-wider">Payment Ratio ({currentMonthName})</h3>
                    <p className="text-[11px] text-slate-400 mt-0.5 font-medium">Settled accounts vs outstanding invoices ratio</p>
                  </div>

                  {/* Circular Donut Diagram Design */}
                  <div className="my-6 flex items-center justify-center relative">
                    <svg className="w-44 h-44 transform -rotate-90" viewBox="0 0 160 160">
                      {/* Grey Background Ring */}
                      <circle
                        cx="80"
                        cy="80"
                        r="60"
                        className="stroke-slate-100 fill-none"
                        strokeWidth="14"
                      />
                      {/* Paid Segment Arc circle */}
                      <circle
                        cx="80"
                        cy="80"
                        r="60"
                        className="stroke-emerald-500 fill-none transition-all duration-500"
                        strokeWidth="14"
                        strokeDasharray={2 * Math.PI * 60}
                        strokeDashoffset={2 * Math.PI * 60 * (1 - (paidStudentsForCurrentMonth.length / (students.length || 1)))}
                        strokeLinecap="round"
                      />
                      {/* Pending Segment Arc circle */}
                      <circle
                        cx="80"
                        cy="80"
                        r="60"
                        className="stroke-rose-400 fill-none transition-all duration-500"
                        strokeWidth="14"
                        strokeDasharray={2 * Math.PI * 60}
                        strokeDashoffset={2 * Math.PI * 60 * (1 - (unpaidStudentsForCurrentMonth.length / (students.length || 1)))}
                        transform={`rotate(${(paidStudentsForCurrentMonth.length / (students.length || 1)) * 360} 80 80)`}
                        strokeLinecap="round"
                      />
                    </svg>
                    {/* Centered Percentage indicators */}
                    <div className="absolute text-center">
                      <span className="text-2xl font-extrabold text-[#1B2D5B] block leading-none">
                        {Math.round((paidStudentsForCurrentMonth.length / (students.length || 1)) * 100)}%
                      </span>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mt-1.5 leading-none">
                        {currentMonthName} Paid
                      </span>
                    </div>
                  </div>

                  {/* Legend Info details */}
                  <div className="space-y-2 border-t border-slate-50 pt-4 text-xs font-semibold">
                    <div className="flex justify-between items-center">
                      <div className="flex items-center space-x-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                        <span className="text-slate-500">{currentMonthName} Settled</span>
                      </div>
                      <span className="font-mono text-slate-700">{paidStudentsForCurrentMonth.length} Students</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <div className="flex items-center space-x-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-400 inline-block"></span>
                        <span className="text-slate-500">{currentMonthName} Outstanding</span>
                      </div>
                      <span className="font-mono text-[#1B2D5B]">{unpaidStudentsForCurrentMonth.length} Students</span>
                    </div>
                  </div>
                </div>

                {/* 4 Attendance Status Cards */}
                <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Present Today */}
                  <div className="bg-white border border-slate-100 rounded-xl p-5 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start mb-4">
                      <span className="text-[11px] font-bold text-[#1B2D5B] uppercase tracking-wider">PRESENT TODAY</span>
                      <div className="p-2 bg-emerald-50 text-emerald-500 rounded-full">
                        <UserCheck className="w-5 h-5" />
                      </div>
                    </div>
                    <div>
                      <div className="text-2xl font-black text-[#1B2D5B] mb-1">{dashboardAttendanceStats.present.toLocaleString()}</div>
                      <div className="flex items-center text-[10px] font-semibold text-emerald-500">
                        <TrendingUp className="w-3 h-3 mr-1" />
                        <span>Today's checked-in students</span>
                      </div>
                    </div>
                  </div>

                  {/* Late Today */}
                  <div className="bg-white border border-slate-100 rounded-xl p-5 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start mb-4">
                      <span className="text-[11px] font-bold text-[#1B2D5B] uppercase tracking-wider">LATE TODAY</span>
                      <div className="p-2 bg-amber-50 text-amber-500 rounded-full">
                        <Clock className="w-5 h-5" />
                      </div>
                    </div>
                    <div>
                      <div className="text-2xl font-black text-[#1B2D5B] mb-1">{dashboardAttendanceStats.late.toLocaleString()}</div>
                      <div className="flex items-center text-[10px] font-semibold text-amber-500">
                        <Info className="w-3 h-3 mr-1" />
                        <span>Arrived after grace period</span>
                      </div>
                    </div>
                  </div>

                  {/* Absent Today */}
                  <div className="bg-white border border-slate-100 rounded-xl p-5 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start mb-4">
                      <span className="text-[11px] font-bold text-[#1B2D5B] uppercase tracking-wider">ABSENT TODAY</span>
                      <div className="p-2 bg-rose-50 text-rose-500 rounded-full">
                        <UserX className="w-5 h-5" />
                      </div>
                    </div>
                    <div>
                      <div className="text-2xl font-black text-[#1B2D5B] mb-1">{dashboardAttendanceStats.absent.toLocaleString()}</div>
                      <div className="flex items-center text-[10px] font-semibold text-rose-500">
                        <TrendingDown className="w-3 h-3 mr-1" />
                        <span>Unaccounted students</span>
                      </div>
                    </div>
                  </div>

                  {/* Holidays (Month) */}
                  <div className="bg-white border border-slate-100 rounded-xl p-5 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start mb-4">
                      <span className="text-[11px] font-bold text-[#1B2D5B] uppercase tracking-wider text-left leading-tight">HOLIDAYS<br/>(MONTH)</span>
                      <div className="p-2 bg-slate-50 text-slate-500 rounded-full">
                        <Palmtree className="w-5 h-5" />
                      </div>
                    </div>
                    <div>
                      <div className="text-2xl font-black text-[#1B2D5B] mb-1">{dashboardAttendanceStats.holidaysCount}</div>
                      <div className="flex items-center text-[10px] font-semibold text-slate-500">
                        <span>Next: {dashboardAttendanceStats.nextHolidayText}</span>
                      </div>
                    </div>
                  </div>
                </div>

              </div>

              {/* Recent Submissions Accounts Table */}
              <div className="bg-white border border-slate-100 shadow-sm rounded-xl overflow-hidden">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#1B2D5B] uppercase tracking-wider">Daily Payment History</h3>
                    <p className="text-[11px] text-slate-400 mt-0.5 font-medium">Payments received today only, refreshed automatically by the current date</p>
                  </div>
                  {currentUser?.role === 'super_admin' && (
                    <button
                      onClick={() => {
                        setActiveTab('fee_submission');
                      }}
                      className="px-3.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 rounded-lg text-xs font-semibold uppercase tracking-wider cursor-pointer duration-100 transition-all shadow-xs"
                    >
                      Collect / Submit Fees
                    </button>
                  )}
                </div>

                {recentSubmissionsList.length === 0 ? (
                  <div className="p-12 text-center text-slate-450 space-y-4">
                    <FileSpreadsheet className="w-12 h-12 mx-auto text-slate-300" />
                    <p className="text-xs uppercase tracking-wider text-slate-400 font-semibold">No payments received today</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                      <thead className="bg-[#F4F6FB] border-b border-slate-100 text-slate-500 uppercase text-[10px] font-bold tracking-wider">
                        <tr>
                          <th className="px-6 py-4">Receipt No</th>
                          <th className="px-6 py-4">Student Identity</th>
                          <th className="px-6 py-4">Class Level</th>
                          <th className="px-6 py-4">Billing Month</th>
                          <th className="px-6 py-4">Mode</th>
                          <th className="px-6 py-4 text-right">Total Amount</th>
                          <th className="px-6 py-4 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium text-slate-700 text-xs">
                        {recentSubmissionsList.map(item => (
                          <tr key={item.receiptNo} className="hover:bg-slate-50/40 transition-colors duration-100">
                            <td className="px-6 py-4 font-mono font-bold text-[#1B2D5B]">{item.receiptNo}</td>
                            <td className="px-6 py-4">
                              <button
                                onClick={() => {
                                  navigateToStudentDetails(item.studentId);
                                }}
                                className="font-bold text-slate-850 hover:text-[#1B2D5B] hover:underline cursor-pointer block text-left"
                              >
                                {item.studentName}
                              </button>
                              <span className="text-[10px] text-slate-400 block font-mono font-semibold mt-0.5">{item.studentId}</span>
                            </td>
                            <td className="px-6 py-4 font-semibold text-slate-500">
                              {item.classGrade} (Sec {item.section})
                            </td>
                            <td className="px-6 py-4">
                              <span className="px-2 py-0.5 bg-blue-50 text-[#1B2D5B] font-mono rounded font-bold uppercase tracking-wider text-[10px]">
                                {item.month} {item.academicYear}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <span className="px-2 py-0.5 bg-slate-50 border border-slate-200/80 rounded font-bold tracking-tight text-[10px] text-slate-500">
                                {item.paymentMethod}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-right font-mono font-bold text-slate-800">
                              ₨ {item.totalPaid.toLocaleString()}
                            </td>
                            <td className="px-6 py-4 text-center">
                              <button
                                onClick={() => {
                                  navigateToStudentDetails(item.studentId);
                                }}
                                className="px-2.5 py-1 text-[11px] font-semibold text-[#1B2D5B] bg-[#F4F6FB] hover:bg-slate-100 rounded-lg cursor-pointer transition-all uppercase tracking-wider"
                              >
                                Profile
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="border-t border-slate-100 bg-[#F4F6FB] px-6 py-4 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
                  <span>Total Received Today</span>
                  <span className="text-[#1B2D5B] font-mono text-sm normal-case tracking-normal">₨ {todayPaymentsTotal.toLocaleString()}</span>
                </div>
              </div>

            </motion.div>
          ) : activeTab === 'fee_submission' ? (
            /* =========================================================
               WINDOW 1 — FEE SUBMISSION FORM
               ========================================================= */
            <motion.div
              id="window-1-fee-submission"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-4xl mx-auto space-y-6"
            >
              <div className="bg-white border border-slate-100 shadow-sm rounded-xl overflow-hidden">
                <form
                  onSubmit={handleFeeSubmissionSubmit}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                    }
                  }}
                  className="p-8 space-y-8"
                >

                  {/* Header containing receipt generation info */}
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-6 border-b border-slate-100 gap-4">
                    <div>
                      <h3 className="text-xl font-bold tracking-tight text-[#1B2D5B]">New Fee Collection Slip</h3>
                      <p className="text-xs text-slate-400 mt-0.5">Record a new payment for monthly student accounts.</p>
                    </div>
                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-5 py-3 text-right">
                      <span className="text-[9px] font-semibold text-slate-400 tracking-wider uppercase block">AUTO-GENERATED RECEIPT</span>
                      <span className="text-base font-bold font-mono text-[#1B2D5B]">{currentReceiptNo}</span>
                    </div>
                  </div>

                  {/* Section divided */}
                  <div className="space-y-8">
                    {/* Student Info Box Section */}
                    <div>
                      <div className="flex items-center space-x-2 border-b border-slate-50 pb-2 mb-4">
                        <span className="w-5 h-5 rounded-full bg-[#1B2D5B] text-white flex items-center justify-center text-[10px] font-bold">1</span>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#1B2D5B]">Student Lookup</h4>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
                        <div className="md:col-span-1 space-y-4">
                          <div className="space-y-2">
                            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider" htmlFor="student-id-field">
                              Student ID <span className="text-rose-500 font-bold">*</span>
                            </label>
                            <div className="relative">
                              <input
                                id="student-id-field"
                                type="text"
                                value={feeStudentId}
                                onChange={(e) => {
                                  setFeeStudentId(e.target.value);
                                  setReceiptPreview(null); // delete preview as ID has changed
                                }}
                                placeholder="e.g. 260001"
                                className="w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:border-[#1B2D5B] focus:ring-1 focus:ring-[#1B2D5B] focus:outline-none bg-slate-50 font-mono font-semibold text-sm placeholder:font-sans placeholder:text-slate-400 uppercase text-slate-800 transition-all shadow-sm"
                                required
                              />
                              {matchedSubmissionStudent && (
                                <span className="absolute right-3 top-3 text-emerald-600 select-none">
                                  <CheckCircle className="w-4 h-4 text-emerald-600 fill-emerald-50" />
                                </span>
                              )}
                            </div>
                          </div>

                        </div>

                        {/* Student Auto Fill Information Card Panel */}
                        <div className="md:col-span-2">
                          {matchedSubmissionStudent ? (
                            <div className="p-5 bg-emerald-50/50 border border-emerald-100/85 rounded-xl flex items-start space-x-4 shadow-[0_2px_8px_rgba(0,0,0,0.02)]">
                              <div className="p-3 bg-white text-[#1B2D5B] border border-slate-150 shadow-sm rounded-xl font-mono font-bold text-xs shrink-0 select-none">
                                {matchedSubmissionStudent.classGrade.substring(0, 2).toUpperCase()}
                              </div>
                              <div className="space-y-1 overflow-hidden">
                                <span className="text-[10px] font-semibold text-emerald-700 tracking-wider uppercase block">✓ Student Verified</span>
                                <div className="text-base font-bold text-slate-800 truncate">{matchedSubmissionStudent.name}</div>
                                <div className="text-xs text-slate-500 font-medium flex items-center space-x-2">
                                  <span>{matchedSubmissionStudent.classGrade} (Sec {matchedSubmissionStudent.section})</span>
                                  <span className="text-slate-300">•</span>
                                  <span>Father: {matchedSubmissionStudent.fatherName}</span>
                                </div>
                                <div className="text-xs text-slate-500 font-medium flex items-center space-x-1 mt-1 font-mono">
                                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Parent Mobile: <strong className="text-slate-700 font-semibold">{matchedSubmissionStudent.parentMobile}</strong></span>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="p-6 border border-dashed border-slate-200 bg-slate-50/30 rounded-xl h-full flex flex-col justify-center items-center text-center">
                              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Awaiting Student ID</p>
                              <p className="text-[10px] text-slate-400 font-medium max-w-sm mt-1 leading-normal">Enter a valid Student ID (e.g. 260001) to automatically retrieve record details.</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Step 2: Time and Months Calendar selector */}
                    <div>
                      <div className="flex items-center space-x-2 border-b border-slate-50 pb-2 mb-4">
                        <span className="w-5 h-5 rounded-full bg-[#1B2D5B] text-white flex items-center justify-center text-[10px] font-bold">2</span>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#1B2D5B]">Choose Billing Month & Cycle</h4>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="md:col-span-2 space-y-2">
                          <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">
                            Fee Month Selector <span className="text-rose-500 font-bold">*</span>
                          </label>
                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                            {ALL_MONTHS.map(month => {
                              const monthRecord = selectedYearPaidMonths[month];
                              const studentSpecificPaid = monthRecord?.paid === true && !monthRecord?.partiallyPaid;
                              const isPartialMonth = monthRecord?.partiallyPaid === true && !monthRecord?.paid;

                              // Auto-lock months before admission month for the matched student
                              const monthIndex = ALL_MONTHS.indexOf(month); // 0=Jan ... 11=Dec
                              let admissionMonthIndex = -1;
                              let admissionYear = -1;
                              if (matchedSubmissionStudent?.admissionDate) {
                                // admissionDate is stored as 'YYYY-MM-DD'
                                const admDate = new Date(matchedSubmissionStudent.admissionDate);
                                admissionMonthIndex = admDate.getMonth(); // 0-indexed, same as ALL_MONTHS
                                admissionYear = admDate.getFullYear();
                              }
                              const isBeforeAdmission = admissionYear > 0 && (
                                feeYear < admissionYear || 
                                (feeYear === admissionYear && monthIndex < admissionMonthIndex)
                              );

                              // Lock: fully paid OR before admission date
                              const isLockedPaid = Boolean(matchedSubmissionStudent && studentSpecificPaid);
                              const isLockedAdmission = isBeforeAdmission;
                              const isLocked = isLockedPaid || isLockedAdmission;

                              const isSelected = feeMonth === month;

                              return (
                                <button
                                  key={month}
                                  type="button"
                                  disabled={isLocked}
                                  onClick={() => {
                                    setFeeMonth(month);
                                    setReceiptPreview(null);
                                    // Auto-fill received amount with remaining balance if partial
                                    if (isPartialMonth && monthRecord?.tuitionRemaining) {
                                      setReceivedTuitionAmount(monthRecord.tuitionRemaining);
                                      setTuitionAmount(monthRecord.tuitionTotal ?? matchedSubmissionStudent?.monthlyTuitionFee ?? 3500);
                                    } else {
                                      const defaultTuition = matchedSubmissionStudent?.monthlyTuitionFee ?? 3500;
                                      setTuitionAmount(defaultTuition);
                                      setReceivedTuitionAmount(defaultTuition);
                                    }
                                  }}
                                  className={`px-3 py-2.5 rounded-full text-xs font-semibold transition-all duration-150 border uppercase tracking-wider flex items-center justify-center space-x-1 select-none ${
                                    isLockedAdmission
                                      ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed font-medium opacity-60'
                                      : isLockedPaid
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-100 cursor-not-allowed font-medium'
                                        : isPartialMonth
                                          ? isSelected
                                            ? 'bg-amber-500 border-amber-500 text-white shadow-sm cursor-pointer'
                                            : 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100 cursor-pointer'
                                          : isSelected
                                            ? 'bg-[#1B2D5B] border-[#1B2D5B] text-white shadow-sm cursor-pointer'
                                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer'
                                  }`}
                                >
                                  <span>{month.substring(0, 3)}</span>
                                  {isLockedPaid && <Check className="w-3 h-3 text-emerald-600 stroke-[3.5]" />}
                                  {isPartialMonth && !isSelected && <span className="w-2 h-2 rounded-full bg-amber-400 inline-block ml-0.5" />}
                                  {isPartialMonth && isSelected && <span className="text-[8px] font-bold">½</span>}
                                </button>
                              );
                            })}
                          </div>
                          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400 font-medium leading-normal mt-2">
                            <span className="flex items-center gap-1.5">
                              <span className="p-0.5 rounded-full bg-emerald-400 inline-block shrink-0"></span>
                              <span>Fully Paid (locked)</span>
                            </span>
                            <span className="flex items-center gap-1.5">
                              <span className="p-0.5 rounded-full bg-amber-400 inline-block shrink-0"></span>
                              <span>Partially Paid (balance due)</span>
                            </span>
                            <span className="flex items-center gap-1.5">
                              <span className="p-0.5 rounded-full bg-slate-300 inline-block shrink-0"></span>                              <span>Before admission date</span>
                            </span>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <div className="space-y-1.5">
                            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider" htmlFor="year-select">
                              Academic Year
                            </label>
                            <select
                              id="year-select"
                              value={feeYear}
                              onChange={(e) => {
                                setFeeYear(Number(e.target.value));
                                setFeeMonth(getCurrentMonthName());
                                setReceiptPreview(null);
                                const defaultTuition = matchedSubmissionStudent?.monthlyTuitionFee ?? 3500;
                                setReceivedTuitionAmount(defaultTuition);
                                setTuitionAmount(defaultTuition);
                              }}
                              className="w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:border-[#1B2D5B] focus:ring-1 focus:ring-[#1B2D5B] focus:outline-none bg-slate-50 text-sm font-semibold text-slate-700 shadow-sm"
                            >
                              {academicYearOptions.map(year => (
                                <option key={year} value={year}>
                                  {year === currentYearVal - 1
                                    ? `${year} (Previous Year)`
                                    : year === currentYearVal
                                      ? `${year} (Active Year)`
                                      : `${year} (Upcoming Year)`}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider" htmlFor="payment-date-field">
                              Payment Date
                            </label>
                            <input
                              id="payment-date-field"
                              type="date"
                              value={paymentDate}
                              onChange={(e) => {
                                setPaymentDate(e.target.value);
                                setReceiptPreview(null);
                              }}
                              className="w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:border-[#1B2D5B] focus:ring-1 focus:ring-[#1B2D5B] focus:outline-none bg-slate-50 text-sm font-mono font-semibold text-slate-700 shadow-sm"
                              required
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Step 3: Breakdown Calculations */}
                    <div>
                      <div className="flex items-center space-x-2 border-b border-slate-100 pb-2 mb-4">
                        <span className="w-5 h-5 rounded-full bg-[#1B2D5B] text-white flex items-center justify-center text-[10px] font-bold">3</span>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#1B2D5B]">Component Fee Breakdown (PKR)</h4>
                      </div>

                      {/* Partial Payment Balance Banner — shown when a partially paid month is selected */}
                      {partialPaymentInfo && tuitionChecked && (
                        <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
                          <div className="w-5 h-5 rounded-full bg-amber-400 text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">½</div>
                          <div className="flex-1 text-xs">
                            <p className="font-bold text-amber-800 uppercase tracking-wide">Partial Payment Detected</p>
                            <p className="text-amber-700 font-medium mt-0.5">
                              Previous tuition paid: <span className="font-mono font-bold">₨ {partialPaymentInfo.tuitionPaid.toLocaleString()}</span>
                              &nbsp;·&nbsp; Outstanding balance: <span className="font-mono font-bold text-amber-900">₨ {partialPaymentInfo.tuitionRemaining.toLocaleString()}</span>
                            </p>
                            <p className="text-amber-600 font-medium mt-0.5 text-[11px]">The remaining balance has been auto-filled below. You may adjust if needed.</p>
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">

                        {/* Checkboxes List left */}
                        <div className="md:col-span-8 bg-slate-50/50 border border-slate-200/70 p-5 rounded-xl space-y-4">

                          {/* Row 1 Tuition — with partial payment support */}
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-4">
                              <label className="flex items-center space-x-3 cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={tuitionChecked}
                                  onChange={(e) => {
                                    setTuitionChecked(e.target.checked);
                                    setReceiptPreview(null);
                                  }}
                                  className="w-4 h-4 rounded border-slate-300 text-[#1B2D5B] focus:ring-[#1B2D5B] cursor-pointer"
                                />
                                <div>
                                  <span className="text-sm font-semibold text-slate-700 block leading-none">Tuition Fee</span>
                                  <span className="text-[10px] text-slate-400 font-medium uppercase mt-0.5 inline-block">Standard Grade Monthly</span>
                                </div>
                              </label>
                              <div className="flex items-center space-x-2">
                                <span className="text-[10px] text-slate-400 font-medium">Full:</span>
                                <input
                                  type="number"
                                  value={tuitionChecked ? tuitionAmount : ''}
                                  disabled={!tuitionChecked}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    const numVal = val === '' ? '' : Number(val);
                                    setTuitionAmount(numVal);
                                    // Keep received in sync if user hasn't entered partial
                                    if (receivedTuitionAmount !== '' && tuitionAmount !== '' && receivedTuitionAmount >= tuitionAmount) {
                                      setReceivedTuitionAmount(numVal);
                                    }
                                    setReceiptPreview(null);
                                  }}
                                  className="w-24 px-3 py-1.5 rounded border border-slate-200 focus:border-[#1B2D5B] focus:outline-none bg-[#F4F6FB] text-xs font-semibold text-right text-slate-700 disabled:bg-slate-100/55 disabled:text-slate-400"
                                  title="Full Tuition Amount"
                                />
                              </div>
                            </div>

                            {/* Partial Payment: Received / Remaining row — only shown when tuition is checked */}
                            {tuitionChecked && (
                              <div className="ml-7 flex items-center justify-between gap-4 pt-2 border-t border-dashed border-slate-200">
                                <div>
                                  <span className="text-xs font-semibold text-slate-600 block">Received Amount</span>
                                  <span className="text-[10px] text-slate-400 font-medium">Enter amount being paid now</span>
                                </div>
                                <div className="flex items-center gap-3">
                                  <div className="flex items-center space-x-1.5">
                                    <span className="text-xs font-mono text-slate-400">₨</span>
                                    <input
                                      id="received-tuition-field"
                                      type="number"
                                      min={1}
                                      max={tuitionAmount}
                                      value={receivedTuitionAmount}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setReceivedTuitionAmount(val === '' ? '' : Number(val));
                                        setReceiptPreview(null);
                                      }}
                                      className="w-24 px-3 py-1.5 rounded border border-slate-200 focus:border-amber-400 focus:ring-1 focus:ring-amber-300 focus:outline-none bg-white text-xs font-semibold text-right text-slate-700"
                                    />
                                  </div>
                                  {/* Remaining Badge — accounts for any previously paid partial amount */}
                                  {(() => {
                                    const alreadyPaid = partialPaymentInfo?.tuitionPaid ?? 0;
                                    const currentReceivedTuition = Number(receivedTuitionAmount || 0);
                                    const effectiveRemaining = Number(tuitionAmount || 0) - (alreadyPaid + currentReceivedTuition);
                                    if (currentReceivedTuition > 0 && effectiveRemaining > 0) {
                                      return (
                                        <div className="flex flex-col items-end">
                                          <span className="text-[10px] text-amber-700 font-semibold uppercase tracking-wide">Remaining</span>
                                          <span className="font-mono font-bold text-amber-800 text-xs">₨ {effectiveRemaining.toLocaleString()}</span>
                                        </div>
                                      );
                                    } else if (currentReceivedTuition > 0 && effectiveRemaining <= 0) {
                                      return (
                                        <div className="flex flex-col items-end">
                                          <span className="text-[10px] text-emerald-700 font-semibold uppercase tracking-wide">Full Amount</span>
                                          <span className="font-mono font-bold text-emerald-800 text-xs">✓ Cleared</span>
                                        </div>
                                      );
                                    }
                                    return null;
                                  })()}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Row 2 Adm/Prom */}
                          <div className="flex items-center justify-between gap-4">
                            <label className="flex items-center space-x-3 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={transportChecked}
                                onChange={(e) => {
                                  setTransportChecked(e.target.checked);
                                  setReceiptPreview(null);
                                }}
                                className="w-4 h-4 rounded border-slate-300 text-[#1B2D5B] focus:ring-[#1B2D5B] cursor-pointer"
                              />
                              <div>
                                <span className="text-sm font-semibold text-slate-700 block leading-none">Adm/Prom Fee</span>
                                <span className="text-[10px] text-slate-400 font-medium uppercase mt-0.5 inline-block">Admission / Promotion Processing</span>
                              </div>
                            </label>
                            <div className="flex items-center space-x-2">
                              <span className="text-xs font-mono text-slate-400">₨</span>
                              <input
                                type="number"
                                value={transportChecked ? transportAmount : ''}
                                disabled={!transportChecked}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setTransportAmount(val === '' ? '' : Number(val));
                                  setReceiptPreview(null);
                                }}
                                className="w-28 px-3 py-1.5 rounded border border-slate-200 focus:border-[#1B2D5B] focus:outline-none bg-[#F4F6FB] text-xs font-semibold text-right text-slate-700 disabled:bg-slate-100/55 disabled:text-slate-400"
                              />
                            </div>
                          </div>

                          {/* Row 3 Exam Fee */}
                          <div className="flex items-center justify-between gap-4">
                            <label className="flex items-center space-x-3 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={examChecked}
                                onChange={(e) => {
                                  setExamChecked(e.target.checked);
                                  setReceiptPreview(null);
                                }}
                                className="w-4 h-4 rounded border-slate-300 text-[#1B2D5B] focus:ring-[#1B2D5B] cursor-pointer"
                              />
                              <div>
                                <span className="text-sm font-semibold text-slate-700 block leading-none">Exam Fee</span>
                                <span className="text-[10px] text-slate-400 font-medium uppercase mt-0.5 inline-block">Assessment Slip & Terminal Fees</span>
                              </div>
                            </label>
                            <div className="flex items-center space-x-2">
                              <span className="text-xs font-mono text-slate-400">₨</span>
                              <input
                                type="number"
                                value={examChecked ? examAmount : ''}
                                disabled={!examChecked}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setExamAmount(val === '' ? '' : Number(val));
                                  setReceiptPreview(null);
                                }}
                                className="w-28 px-3 py-1.5 rounded border border-slate-200 focus:border-[#1B2D5B] focus:outline-none bg-[#F4F6FB] text-xs font-semibold text-right text-slate-700 disabled:bg-slate-100/55 disabled:text-slate-400"
                              />
                            </div>
                          </div>

                          {/* Row 4 Booklet Fee */}
                          <div className="flex items-center justify-between gap-4">
                            <label className="flex items-center space-x-3 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={bookletChecked}
                                onChange={(e) => {
                                  setBookletChecked(e.target.checked);
                                  setReceiptPreview(null);
                                }}
                                className="w-4 h-4 rounded border-slate-300 text-[#1B2D5B] focus:ring-[#1B2D5B] cursor-pointer"
                              />
                              <div>
                                <span className="text-sm font-semibold text-slate-700 block leading-none">Booklet Fee</span>
                                <span className="text-[10px] text-slate-400 font-medium uppercase mt-0.5 inline-block">Registration / Printed Material</span>
                              </div>
                            </label>
                            <div className="flex items-center space-x-2">
                              <span className="text-xs font-mono text-slate-400">₨</span>
                              <input
                                type="number"
                                value={bookletChecked ? bookletAmount : ''}
                                disabled={!bookletChecked}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setBookletAmount(val === '' ? '' : Number(val));
                                  setReceiptPreview(null);
                                }}
                                className="w-28 px-3 py-1.5 rounded border border-slate-200 focus:border-[#1B2D5B] focus:outline-none bg-[#F4F6FB] text-xs font-semibold text-right text-slate-700 disabled:bg-slate-100/55 disabled:text-slate-400"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Calculations Summary Right */}
                        <div className="md:col-span-4 bg-[#F4F6FB] border border-slate-200/60 p-6 rounded-xl flex flex-col justify-between h-full min-h-[160px] shadow-sm text-slate-800">
                          <div>
                            <span className="text-[10px] font-bold text-[#1B2D5B] block uppercase tracking-wider">SECURED TOTAL FEE</span>
                            <div className="text-xs text-slate-400 mt-1">Total Calculation Portion:</div>
                          </div>

                          <div className="py-2">
                            <div className="text-3xl font-bold font-mono tracking-tight text-[#1B2D5B] flex items-baseline select-none border-b border-slate-200/60 pb-3">
                              <span className="text-lg font-bold mr-1">₨</span>
                              <span>{totalCalculatedFee.toLocaleString()}</span>
                            </div>
                          </div>

                          {/* Partial indicator in summary panel — accounts for previous partial payment */}
                          {tuitionChecked && Number(receivedTuitionAmount || 0) > 0 && (() => {
                            const alreadyPaid = partialPaymentInfo?.tuitionPaid ?? 0;
                            const effectiveRemaining = Number(tuitionAmount || 0) - (alreadyPaid + Number(receivedTuitionAmount || 0));
                            if (effectiveRemaining > 0) {
                              return (
                                <div className="mt-2 text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg">
                                  ½ Partial — ₨ {effectiveRemaining.toLocaleString()} tuition remaining
                                </div>
                              );
                            }
                            return null;
                          })()}

                          <div className="text-[10px] text-slate-400 font-mono mt-2">
                            Auto calculations live
                          </div>
                        </div>
                      </div>
                    </div>


                    {/* Step 4 Payment Remarks */}
                    <div>
                      <div className="flex items-center space-x-2 border-b border-slate-100 pb-2 mb-4 mt-6">
                        <span className="w-5 h-5 rounded-full bg-[#1B2D5B] text-white flex items-center justify-center text-[10px] font-bold">4</span>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#1B2D5B]">Additional Remarks</h4>
                      </div>

                      <div className="grid grid-cols-1 gap-6">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-500 uppercase tracking-widest" htmlFor="remarks-field">
                            Staff Payment Remarks
                          </label>
                          <input
                            id="remarks-field"
                            type="text"
                            value={remarks}
                            onChange={(e) => {
                              setRemarks(e.target.value);
                              setReceiptPreview(null);
                            }}
                            placeholder="e.g. Cleared pending balance portion"
                            className="w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:border-[#1B2D5B] focus:ring-1 focus:ring-[#1B2D5B] focus:outline-none bg-slate-50 text-sm font-semibold text-slate-700 shadow-sm placeholder:text-slate-400"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Submission buttons */}
                  <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row justify-end items-stretch sm:items-center gap-3">
                    <button
                      id="preview-receipt-btn"
                      type="button"
                      onClick={handlePreviewReceiptClick}
                      className="px-6 py-2.5 rounded-lg border border-slate-200 text-[#1B2D5B] bg-white font-semibold uppercase hover:bg-slate-50 text-xs tracking-wider transition-all duration-150 cursor-pointer shadow-sm"
                    >
                      Preview Payment Slip
                    </button>
                    <button
                      id="submit-print-btn"
                      type="submit"
                      className="px-8 py-2.5 rounded-lg bg-[#1B2D5B] hover:bg-[#142247] text-white font-semibold uppercase text-xs tracking-wider transition-all duration-150 shadow-sm flex items-center justify-center space-x-2 cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Submit & Print Slip</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Window-specific Live Receipt Preview Container below form if triggered */}
              {receiptPreview && (
                <motion.div
                  id="receipt-live-preview-box"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-6 md:p-8 shadow-sm space-y-6 mt-6"
                >
                  <div className="flex justify-between items-center pb-4 border-b border-emerald-100">
                    <div className="flex items-center space-x-2 text-emerald-800">
                      <Sparkles className="w-5 h-5 text-emerald-700" />
                      <h4 className="font-semibold text-xs uppercase tracking-wider">Unsubmitted Voucher Preview</h4>
                    </div>
                    <span className="text-[9px] bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full font-bold tracking-wider uppercase">TEMP PREVIEW</span>
                  </div>

                  <div className="bg-white border border-slate-100 rounded-xl p-6 max-w-2xl mx-auto shadow-sm relative overflow-hidden">
                    {/* Watermark paid stamp */}
                    <div className="absolute right-6 top-20 select-none pointer-events-none opacity-10 transform rotate-12 border-2 border-dashed border-emerald-600 text-emerald-800 rounded-xl px-4 py-2 font-bold text-xl tracking-widest text-center">
                      PAID<br /><span className="text-[10px] font-semibold">PREVIEW</span>
                    </div>

                    {/* School Info Receipt Title */}
                    <div className="text-center pb-4 border-b border-slate-100">
                      <h3 className="font-semibold text-slate-800 uppercase text-base tracking-wide">National School System</h3>
                      <p className="text-xs font-bold text-[#1B2D5B] mt-2 uppercase tracking-wide">FEE CHALLAN / RECEIPT VOUCHER</p>
                    </div>

                    <div className="grid grid-cols-2 gap-4 py-4 text-xs text-slate-600">
                      <div className="space-y-1">
                        <div>Student ID: <span className="font-mono font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-[11px]">{receiptPreview.student.id}</span></div>
                        <div>Student Name: <span className="font-bold text-slate-800">{receiptPreview.student.name}</span></div>
                        <div className="font-medium">Father Name: <span className="font-semibold text-slate-700">{receiptPreview.student.fatherName}</span></div>
                      </div>
                      <div className="space-y-1 text-right">
                        <div>Receipt No: <span className="font-mono font-bold text-[#1B2D5B]">{receiptPreview.receiptNo}</span></div>
                        <div>Class & Section: <span className="font-bold text-slate-800">{receiptPreview.student.classGrade} ({receiptPreview.student.section})</span></div>
                        <div>Fee Month: <span className="font-bold text-slate-800 bg-slate-50 px-2 py-0.5 rounded inline-block">{receiptPreview.month} {receiptPreview.year}</span></div>
                      </div>
                    </div>

                    {/* Payment Specs table */}
                    <div className="border-t border-b border-slate-100 my-3 py-3">
                      <div className="text-[10px] font-bold text-[#1B2D5B] uppercase tracking-wider mb-2 select-none">Fee Details</div>
                      <div className="text-xs space-y-3 font-medium text-slate-600">
                        {receiptPreview.tuitionPaid > 0 && (
                          <div className="flex justify-between">
                            <span>Monthly Tuition Fee</span>
                            <span className="font-mono font-semibold text-slate-800">₨ {receiptPreview.tuitionPaid.toLocaleString()}</span>
                          </div>
                        )}
                        {receiptPreview.transportPaid > 0 && (
                          <div className="flex justify-between">
                            <span>Adm/Prom Fee Portion</span>
                            <span className="font-mono font-semibold text-slate-800">₨ {receiptPreview.transportPaid.toLocaleString()}</span>
                          </div>
                        )}
                        {receiptPreview.examPaid > 0 && (
                          <div className="flex justify-between">
                            <span>Assessment & Terminal Exam Fee</span>
                            <span className="font-mono font-semibold text-slate-800">₨ {receiptPreview.examPaid.toLocaleString()}</span>
                          </div>
                        )}
                        {receiptPreview.bookletPaid > 0 && (
                          <div className="flex justify-between">
                            <span>Booklet Fee</span>
                            <span className="font-mono font-semibold text-slate-800">₨ {receiptPreview.bookletPaid.toLocaleString()}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Total info */}
                    <div className="border-t border-dashed border-slate-200 pt-3 mt-3 flex justify-between items-start text-xs">
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Payment Method</div>
                        <div className="text-xs font-bold text-slate-705 text-slate-700 mt-0.5">{receiptPreview.paymentMethod}</div>
                      </div>
                      <div className="space-y-1.5 text-right w-48">
                        <div className="flex justify-between text-xs font-medium">
                          <span className="text-slate-500">Total Amount:</span>
                          <span className="font-mono font-semibold text-slate-800">₨ {(receiptPreview.totalAmount ?? receiptPreview.total).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-xs font-medium">
                          <span className="text-slate-500">Received Amount:</span>
                          <span className="font-mono font-semibold text-emerald-700">₨ {(receiptPreview.receivedAmount ?? receiptPreview.total).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-xs border-t border-slate-100 pt-1.5 mt-1.5">
                          <span className="text-slate-700 font-bold">Remaining Amount:</span>
                          <span className="font-mono font-bold text-rose-700">₨ {(receiptPreview.remainingAmount ?? 0).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom notes and warnings */}
                    <div className="bg-emerald-50 text-emerald-800 rounded-lg p-3 text-xs leading-normal border border-emerald-100 flex items-start space-x-1.5 mt-4">
                      <MessageSquare className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                      <p>
                        <strong className="text-emerald-900">SMS alert scheduled:</strong> A payment receipt notice will be dispatched instantly to the parent mobile number <strong className="font-mono font-bold">{receiptPreview.student.parentMobile}</strong> upon actual submission.
                      </p>
                    </div>

                    <div className="text-center pt-2 text-[9px] text-slate-400 font-medium">
                      Developed by Apex IT Solutions, 0343-9125442
                    </div>
                  </div>
                </motion.div>
              )}
            </motion.div>
          ) : activeTab === 'student_list' ? (
            /* =========================================================
               WINDOW 2 — STUDENT LIST & DIRECTORY
               ========================================================= */
            <motion.div
              id="window-2-student-list"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-6xl mx-auto space-y-6"
            >
              {/* Header and Controls Row */}
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex-1 max-w-md relative">
                  <span className="absolute left-3.5 top-3 text-slate-400">
                    <Search className="w-4 h-4" />
                  </span>
                  <input
                    id="student-search-bar"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by student full name or ID..."
                    className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all placeholder:text-slate-400"
                  />
                </div>

                <button
                  id="print-registry-btn"
                  onClick={handlePrintRegistry}
                  className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-[#1B2D5B] transition-all flex items-center gap-2 cursor-pointer shadow-sm shrink-0 uppercase tracking-wider"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Registry</span>
                </button>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Class grade dropdown filters */}
                  <select
                    id="class-filter-select"
                    value={selectedClassFilter}
                    onChange={(e) => setSelectedClassFilter(e.target.value)}
                    className="px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-700 cursor-pointer transition-all"
                  >
                    <option value="All">All Grades (New Nursery - Grade 8)</option>
                    {classGrades.map(term => (
                      <option key={term} value={term}>{term}</option>
                    ))}
                  </select>

                  {/* Add Student CTA Link */}
                  {currentUser?.role === 'super_admin' && (
                    <button
                      id="btn-goto-admission"
                      onClick={() => {
                        clearAdmissionForm();
                        setActiveTab('new_admission');
                      }}
                      className="px-5 py-2 bg-[#1B2D5B] hover:bg-[#142247] text-white rounded-lg text-sm font-semibold transition-all flex items-center space-x-2 cursor-pointer shadow-sm"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add New Student</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Main Directory Table list card */}
              <div className="bg-white border border-slate-100 rounded-xl shadow-sm overflow-hidden">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center flex-wrap gap-4 bg-slate-50/50">
                  <div>
                    <h3 className="text-base font-semibold text-slate-800 tracking-tight">Student Enrollment Register</h3>
                    <p className="text-xs text-slate-400 mt-1">Showing {filteredStudents.length} of {students.length} students enrolled in the school database.</p>
                  </div>

                  {/* Bulk Actions Panel */}
                  <div className="flex items-center gap-3">
                    <button
                      id="bulk-delete-btn"
                      onClick={handleBulkDeleteStudents}
                      disabled={selectedStudentIds.length === 0}
                      className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-sm ${
                        selectedStudentIds.length > 0
                          ? 'bg-rose-600 hover:bg-rose-700 text-white cursor-pointer hover:shadow'
                          : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete ({selectedStudentIds.length})</span>
                    </button>
                    <button
                      id="bulk-promote-btn"
                      onClick={handleBulkPromoteStudents}
                      disabled={selectedStudentIds.length === 0}
                      className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-sm ${
                        selectedStudentIds.length > 0
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer hover:shadow'
                          : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                      }`}
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5" />
                      <span>Promote ({selectedStudentIds.length})</span>
                    </button>
                  </div>

                  <span className="text-[10px] bg-slate-100 text-[#1B2D5B] px-3 py-1 rounded-full font-bold tracking-wider uppercase">{currentMonthName} Billing Period</span>
                </div>

                {filteredStudents.length === 0 ? (
                  <div className="p-12 text-center text-slate-500 space-y-4">
                    <GraduationCap className="w-12 h-12 mx-auto text-slate-300" />
                    <p className="text-sm font-semibold text-slate-705 text-slate-600">No student records match filters</p>
                    <button
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedClassFilter('All');
                      }}
                      className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-[#1B2D5B] transition-all cursor-pointer shadow-sm"
                    >
                      Clear Filters
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm table-fixed">
                       <thead className="bg-[#F4F6FB] border-b border-slate-100 text-slate-500 uppercase text-[10px] font-bold tracking-wider">
                        <tr>
                          <th className="px-6 py-3.5 w-16 text-center">
                            <input
                              type="checkbox"
                              checked={filteredStudents.length > 0 && filteredStudents.every(s => selectedStudentIds.includes(s.id))}
                              onChange={handleToggleSelectAll}
                              className="w-4 h-4 text-[#1B2D5B] border-slate-300 rounded focus:ring-[#1B2D5B] cursor-pointer"
                            />
                          </th>
                          <th className="px-6 py-3.5 w-32">Student ID</th>
                          <th className="px-6 py-3.5 w-60">Full Name</th>
                          <th className="px-6 py-3.5 w-32">Class</th>
                          <th className="px-6 py-3.5 w-44">Parent Mobile</th>
                          <th className="px-6 py-3.5 w-36">{currentMonthName} Fee Status</th>
                          <th className="px-6 py-3.5 w-28 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {filteredStudents.map(student => {
                          return (
                            <tr
                              key={student.id}
                              onClick={() => navigateToStudentDetails(student.id)}
                              className="hover:bg-slate-50/70 cursor-pointer transition-colors group"
                            >
                              <td className="px-6 py-4 w-16 text-center" onClick={(e) => { e.stopPropagation(); }}>
                                 <input
                                   type="checkbox"
                                   checked={selectedStudentIds.includes(student.id)}
                                   onChange={() => handleToggleSelectStudent(student.id)}
                                   className="w-4 h-4 text-[#1B2D5B] border-slate-300 rounded focus:ring-[#1B2D5B] cursor-pointer"
                                 />
                               </td>
                              <td className="px-6 py-4 font-mono font-medium text-slate-800 text-[13px] group-hover:text-[#1B2D5B]">
                                {student.id}
                              </td>
                              <td className="px-6 py-4 font-semibold text-slate-800 group-hover:text-[#1B2D5B]">
                                <div className="truncate">{student.name}</div>
                              </td>
                              <td className="px-6 py-4 text-slate-600 font-medium">
                                {student.classGrade} ({student.section})
                              </td>
                              <td className="px-6 py-4 font-mono text-slate-550">
                                {student.parentMobile}
                              </td>
                              <td className="px-6 py-4">
                                {(() => {
                                  const status = getStudentMonthStatus(student, currentMonthName, currentYearVal);
                                  if (status === 'PAID') {
                                    return (
                                      <span className="px-2.5 py-0.5 bg-emerald-50 border border-emerald-100 text-emerald-700 rounded-full text-xs font-semibold inline-flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> PAID
                                      </span>
                                    );
                                  } else if (status === 'PARTIAL') {
                                    return (
                                      <span className="px-2.5 py-0.5 bg-amber-50 border border-amber-100 text-amber-700 rounded-full text-xs font-semibold inline-flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span> PARTIAL
                                      </span>
                                    );
                                  } else if (status === 'INACTIVE') {
                                    return (
                                      <span className="px-2.5 py-0.5 bg-slate-50 border border-slate-100 text-slate-400 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 animate-pulse">
                                        <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span> INACTIVE
                                      </span>
                                    );
                                  } else {
                                    return (
                                      <span className="px-2.5 py-0.5 bg-rose-50 border border-rose-100 text-rose-700 rounded-full text-xs font-semibold inline-flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span> PENDING
                                      </span>
                                    );
                                  }
                                })()}
                              </td>
                              <td className="px-6 py-4 text-right">
                                <span className="inline-flex items-center text-xs text-[#1B2D5B] font-bold tracking-wider group-hover:underline">
                                  Profile →
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </motion.div>
          ) : activeTab === 'staff_list' ? (
            /* =========================================================
               WINDOW Y — STAFF LIST & DIRECTORY
               ========================================================= */
            <motion.div
              id="window-staff-list"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-6xl mx-auto space-y-6"
            >
              {/* Header and Controls Row */}
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex-1 max-w-md relative">
                  <span className="absolute left-3.5 top-3 text-slate-400">
                    <Search className="w-4 h-4" />
                  </span>
                  <input
                    id="staff-search-bar"
                    type="text"
                    value={staffSearchQuery}
                    onChange={(e) => setStaffSearchQuery(e.target.value)}
                    placeholder="Search by staff full name or ID..."
                    className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all placeholder:text-slate-400"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Designation filter */}
                  <select
                    id="designation-filter-select"
                    value={selectedDesignationFilter}
                    onChange={(e) => setSelectedDesignationFilter(e.target.value)}
                    className="px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-700 cursor-pointer transition-all"
                  >
                    <option value="All">All Designations</option>
                    {staffDesignations.map(des => (
                      <option key={des} value={des}>{des}</option>
                    ))}
                  </select>

                  {/* Department filter */}
                  <select
                    id="department-filter-select"
                    value={selectedDepartmentFilter}
                    onChange={(e) => setSelectedDepartmentFilter(e.target.value)}
                    className="px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-700 cursor-pointer transition-all"
                  >
                    <option value="All">All Departments</option>
                    {staffDepartments.map(dept => (
                      <option key={dept} value={dept}>{dept}</option>
                    ))}
                  </select>

                  {/* Add Staff CTA Button */}
                  {currentUser?.role === 'super_admin' && (
                    <button
                      id="btn-goto-staff-registration"
                      onClick={() => {
                        clearStaffForm();
                        setActiveTab('add_staff');
                      }}
                      className="px-5 py-2 bg-[#1B2D5B] hover:bg-[#142247] text-white rounded-lg text-sm font-semibold transition-all flex items-center space-x-2 cursor-pointer shadow-sm"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add New Staff</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Main Directory Table card */}
              <div className="bg-white border border-slate-100 rounded-xl shadow-sm overflow-hidden">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center flex-wrap gap-4 bg-slate-50/50">
                  <div>
                    <h3 className="text-base font-semibold text-slate-800 tracking-tight">Staff Registry Directory</h3>
                    <p className="text-xs text-slate-400 mt-1">Showing {filteredStaff.length} of {staff.length} registered staff members in the school database.</p>
                  </div>

                  {/* Bulk Actions Panel */}
                  <div className="flex items-center gap-3">
                    <button
                      id="bulk-delete-staff-btn"
                      onClick={handleBulkDeleteStaff}
                      disabled={selectedStaffIds.length === 0}
                      className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-sm ${
                        selectedStaffIds.length > 0
                          ? 'bg-rose-600 hover:bg-rose-700 text-white cursor-pointer hover:shadow'
                          : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete ({selectedStaffIds.length})</span>
                    </button>
                  </div>
                </div>

                {filteredStaff.length === 0 ? (
                  <div className="p-12 text-center text-slate-500 space-y-4">
                    <Users className="w-12 h-12 mx-auto text-slate-300" />
                    <p className="text-sm font-semibold text-slate-600">No staff records match filters</p>
                    <button
                      onClick={() => {
                        setStaffSearchQuery('');
                        setSelectedDesignationFilter('All');
                        setSelectedDepartmentFilter('All');
                      }}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg cursor-pointer transition-colors"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                          <th className="px-6 py-4 w-12 text-center">
                            <input
                              type="checkbox"
                              aria-label="Select all staff"
                              checked={filteredStaff.length > 0 && filteredStaff.every(s => selectedStaffIds.includes(s.id))}
                              onChange={handleToggleSelectAllStaff}
                              className="rounded border-slate-300 text-[#1B2D5B] focus:ring-[#1B2D5B] cursor-pointer"
                            />
                          </th>
                          <th className="px-6 py-4">Staff ID</th>
                          <th className="px-6 py-4">Full Name</th>
                          <th className="px-6 py-4">Designation</th>
                          <th className="px-6 py-4">Department</th>
                          <th className="px-6 py-4">Contact Mobile</th>
                          <th className="px-6 py-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {filteredStaff.map(member => {
                          const isSelected = selectedStaffIds.includes(member.id);
                          return (
                            <tr
                              key={member.id}
                              onClick={() => setSelectedStaffDetailId(member.id)}
                              className={`hover:bg-slate-50/70 transition-colors cursor-pointer group ${
                                isSelected ? 'bg-slate-50/40' : ''
                              }`}
                            >
                              <td className="px-6 py-4 text-center" onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  aria-label={`Select staff ${member.name}`}
                                  checked={isSelected}
                                  onChange={() => handleToggleSelectStaff(member.id)}
                                  className="rounded border-slate-300 text-[#1B2D5B] focus:ring-[#1B2D5B] cursor-pointer"
                                />
                              </td>
                              <td className="px-6 py-4 font-mono font-bold text-slate-600">
                                {member.id}
                              </td>
                              <td className="px-6 py-4 font-bold text-slate-800">
                                {member.name}
                              </td>
                              <td className="px-6 py-4 font-semibold text-slate-600">
                                {member.designation}
                              </td>
                              <td className="px-6 py-4 text-slate-500 font-semibold">
                                {member.department}
                              </td>
                              <td className="px-6 py-4 font-mono text-slate-500">
                                {member.mobile}
                              </td>
                              <td className="px-6 py-4 text-right">
                                <span className="inline-flex items-center text-xs text-[#1B2D5B] font-bold tracking-wider group-hover:underline">
                                  Profile →
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </motion.div>
          ) : activeTab === 'add_staff' ? (
            /* =========================================================
               WINDOW Z — NEW STAFF REGISTRATION FORM
               ========================================================= */
            <motion.div
              id="window-staff-registration"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-4xl mx-auto space-y-6"
            >
              <div className="bg-white border border-slate-100 rounded-xl shadow-sm overflow-hidden">
                <form id="staff-form-element" onSubmit={handleSaveStaff} className="p-8 space-y-8">
                  <div className="pb-4 border-b border-slate-100 flex justify-between items-start flex-wrap gap-4">
                    <div>
                      <h3 className="text-base font-semibold text-slate-800 tracking-tight">Staff Registration Entry</h3>
                      <p className="text-xs text-slate-400 mt-1">Complete personal, role, and contact information to register new staff.</p>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg text-slate-600 text-xs font-semibold flex items-center gap-1.5 select-none font-mono">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      <span>Date: {admStaffJoiningDate}</span>
                    </div>
                  </div>

                  {admStaffFormError && (
                    <div className="p-4 bg-rose-50 border border-rose-100 text-rose-800 text-xs font-semibold rounded-lg flex items-center space-x-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                      <span>{admStaffFormError}</span>
                    </div>
                  )}

                  <div className="space-y-8">
                    {/* Section 1: Personal info */}
                    <div className="space-y-4">
                      <div className="flex items-center space-x-2">
                        <span className="w-6 h-6 rounded-lg bg-slate-100 text-[#1B2D5B] font-semibold text-xs inline-flex items-center justify-center">1</span>
                        <h4 className="text-xs font-semibold text-slate-800 tracking-wider uppercase">Personal Information</h4>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="staff-fullname">
                            Staff Full Name <span className="text-rose-500 font-bold">*</span>
                          </label>
                          <input
                            id="staff-fullname"
                            type="text"
                            value={admStaffFullName}
                            onChange={(e) => setAdmStaffFullName(e.target.value)}
                            placeholder="e.g. Asma Jamil"
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all placeholder:text-slate-400"
                            required
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="staff-fathername">
                            Father's / Spouse's Name <span className="text-rose-500 font-bold">*</span>
                          </label>
                          <input
                            id="staff-fathername"
                            type="text"
                            value={admStaffFatherName}
                            onChange={(e) => setAdmStaffFatherName(e.target.value)}
                            placeholder="e.g. Muhammad Jamil"
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all placeholder:text-slate-400"
                            required
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="staff-dob">
                            Date of Birth <span className="text-rose-500 font-bold">*</span>
                          </label>
                          <input
                            id="staff-dob"
                            type="date"
                            value={admStaffDob}
                            onChange={(e) => setAdmStaffDob(e.target.value)}
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                            required
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="staff-gender">
                            Gender
                          </label>
                          <select
                            id="staff-gender"
                            value={admStaffGender}
                            onChange={(e) => setAdmStaffGender(e.target.value as any)}
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-700 cursor-pointer transition-all"
                          >
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                            <option value="Other">Other</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Section 2: Role & Department */}
                    <div className="space-y-4">
                      <div className="flex items-center space-x-2">
                        <span className="w-6 h-6 rounded-lg bg-slate-100 text-[#1B2D5B] font-semibold text-xs inline-flex items-center justify-center">2</span>
                        <h4 className="text-xs font-semibold text-slate-800 tracking-wider uppercase">Role & Employment Details</h4>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="staff-designation">
                            Designation
                          </label>
                          <select
                            id="staff-designation"
                            value={admStaffDesignation}
                            onChange={(e) => setAdmStaffDesignation(e.target.value)}
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-700 cursor-pointer transition-all"
                          >
                            {staffDesignations.map(des => (
                              <option key={des} value={des}>{des}</option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="staff-department">
                            Department
                          </label>
                          <select
                            id="staff-department"
                            value={admStaffDepartment}
                            onChange={(e) => setAdmStaffDepartment(e.target.value)}
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-700 cursor-pointer transition-all"
                          >
                            {staffDepartments.map(dept => (
                              <option key={dept} value={dept}>{dept}</option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="staff-joining-date-picker">
                            Joining / Reg Date
                          </label>
                          <input
                            id="staff-joining-date-picker"
                            type="date"
                            value={admStaffJoiningDate}
                            onChange={(e) => setAdmStaffJoiningDate(e.target.value)}
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                            required
                          />
                        </div>
                      </div>
                    </div>

                    {/* Section 3: Contacts */}
                    <div className="space-y-4">
                      <div className="flex items-center space-x-2">
                        <span className="w-6 h-6 rounded-lg bg-slate-100 text-[#1B2D5B] font-semibold text-xs inline-flex items-center justify-center">3</span>
                        <h4 className="text-xs font-semibold text-slate-800 tracking-wider uppercase">Contact & Emergency Details</h4>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="staff-mobile">
                            Contact Mobile <span className="text-rose-500 font-bold">*</span>
                          </label>
                          <input
                            id="staff-mobile"
                            type="text"
                            value={admStaffMobile}
                            onChange={(e) => setAdmStaffMobile(formatPhoneNumber(e.target.value))}
                            placeholder="e.g. 03001234567"
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                            required
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="staff-emergency-name">
                            Emergency Contact Name
                          </label>
                          <input
                            id="staff-emergency-name"
                            type="text"
                            value={admStaffEmergencyName}
                            onChange={(e) => setAdmStaffEmergencyName(e.target.value)}
                            placeholder="e.g. Muhammad Jamil"
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all placeholder:text-slate-400"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="staff-emergency-mobile">
                            Emergency Contact Mobile
                          </label>
                          <input
                            id="staff-emergency-mobile"
                            type="text"
                            value={admStaffEmergencyMobile}
                            onChange={(e) => setAdmStaffEmergencyMobile(formatPhoneNumber(e.target.value))}
                            placeholder="e.g. 03451122334"
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="staff-email">
                            Email Address
                          </label>
                          <input
                            id="staff-email"
                            type="email"
                            value={admStaffEmail}
                            onChange={(e) => setAdmStaffEmail(e.target.value)}
                            placeholder="e.g. staff@national.edu (Optional)"
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all placeholder:text-slate-400"
                          />
                        </div>

                        <div className="sm:col-span-2 space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="staff-address">
                            Residential Address <span className="text-rose-500 font-bold">*</span>
                          </label>
                          <textarea
                            id="staff-address"
                            value={admStaffAddress}
                            onChange={(e) => setAdmStaffAddress(e.target.value)}
                            placeholder="Please provide full domestic/mailing address..."
                            rows={1.5}
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all placeholder:text-slate-400"
                            required
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Form bottom action row */}
                  <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row justify-end items-stretch sm:items-center gap-3">
                    <button
                      id="cancel-staff-btn"
                      type="button"
                      onClick={() => {
                        clearStaffForm();
                        setActiveTab('staff_list');
                      }}
                      className="px-6 py-2 rounded-lg border border-slate-200 text-slate-600 bg-white font-semibold hover:bg-slate-50 text-xs tracking-wider transition-all shadow-sm cursor-pointer"
                    >
                      Cancel Registration
                    </button>
                    <button
                      id="save-staff-btn"
                      type="submit"
                      className="px-8 py-2 rounded-lg bg-[#1B2D5B] hover:bg-[#142247] text-white font-semibold uppercase text-xs tracking-wider transition-all shadow-sm cursor-pointer"
                    >
                      Save & Register Staff
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          ) : activeTab === 'attendance' ? (
            /* =========================================================
               WINDOW A — ATTENDANCE MODULE
               ========================================================= */
            <motion.div
              id="window-attendance"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-7xl mx-auto"
            >
              <AttendanceModule students={students} staff={staff} />
            </motion.div>
          ) : activeTab === 'attendance_report' ? (
            /* =========================================================
               WINDOW B — ATTENDANCE REPORT MODULE
               ========================================================= */
            <motion.div
              id="window-attendance-report"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-7xl mx-auto"
            >
              <AttendanceReportModule students={students} staff={staff} />
            </motion.div>
          ) : (
            /* =========================================================
               WINDOW 4 — NEW STUDENT ADMISSION FORM
               ========================================================= */
            <motion.div
              id="window-4-admission"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-4xl mx-auto space-y-6"
            >
              <div className="bg-white border border-slate-100 rounded-xl shadow-sm overflow-hidden">
                <form id="admission-form-element" onSubmit={handleSaveAdmission} className="p-8 space-y-8">

                  <div className="pb-4 border-b border-slate-100 flex justify-between items-start flex-wrap gap-4">
                    <div>
                      <h3 className="text-base font-semibold text-slate-800 tracking-tight">Student Admission Entry</h3>
                      <p className="text-xs text-slate-400 mt-1">Complete personal, class, and guardian information to register.</p>
                    </div>
                    {/* Auto-fill indicator tag */}
                    <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg text-slate-600 text-xs font-semibold flex items-center gap-1.5 select-none font-mono">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      <span>Date: {admAdmissionDate}</span>
                    </div>
                  </div>

                  {admFormError && (
                    <div className="p-4 bg-rose-50 border border-rose-100 text-rose-800 text-xs font-semibold rounded-lg flex items-center space-x-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                      <span>{admFormError}</span>
                    </div>
                  )}

                  <div className="space-y-8">

                    {/* Section 1: Personal info */}
                    <div className="space-y-4">
                      <div className="flex items-center space-x-2">
                        <span className="w-6 h-6 rounded-lg bg-slate-100 text-[#1B2D5B] font-semibold text-xs inline-flex items-center justify-center">1</span>
                        <h4 className="text-xs font-semibold text-slate-800 tracking-wider uppercase">Personal Information</h4>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">

                        {/* Fields */}
                        <div className="md:col-span-12 grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="student-fullname">
                              Student Full Name <span className="text-rose-500 font-bold">*</span>
                            </label>
                            <input
                              id="student-fullname"
                              type="text"
                              value={admFullName}
                              onChange={(e) => setAdmFullName(e.target.value)}
                              placeholder="e.g. Zain-ul-Abideen"
                              className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all placeholder:text-slate-400"
                              required
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="student-fathername">
                              Father's Name <span className="text-rose-500 font-bold">*</span>
                            </label>
                            <input
                              id="student-fathername"
                              type="text"
                              value={admFatherName}
                              onChange={(e) => setAdmFatherName(e.target.value)}
                              placeholder="e.g. Muhammad Jamil"
                              className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all placeholder:text-slate-400"
                              required
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="student-dob">
                              Date of Birth <span className="text-rose-500 font-bold">*</span>
                            </label>
                            <input
                              id="student-dob"
                              type="date"
                              value={admDob}
                              onChange={(e) => setAdmDob(e.target.value)}
                              className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                              required
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="student-gender">
                              Gender
                            </label>
                            <select
                              id="student-gender"
                              value={admGender}
                              onChange={(e) => setAdmGender(e.target.value as any)}
                              className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-750 text-slate-700 cursor-pointer transition-all"
                            >
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Section 2: Class specs */}
                    <div className="space-y-4">
                      <div className="flex items-center space-x-2">
                        <span className="w-6 h-6 rounded-lg bg-slate-100 text-[#1B2D5B] font-semibold text-xs inline-flex items-center justify-center">2</span>
                        <h4 className="text-xs font-semibold text-slate-800 tracking-wider uppercase">Class Information</h4>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="admission-class-grade">
                            Admission Class Grade
                          </label>
                          <select
                            id="admission-class-grade"
                            value={admClass}
                            onChange={(e) => setAdmClass(e.target.value)}
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-700 cursor-pointer transition-all"
                          >
                            {admissionClassGrades.map(grade => (
                              <option key={grade} value={grade}>{grade}</option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="admission-section">
                            Assigned Section
                          </label>
                          <select
                            id="admission-section"
                            value={admSection}
                            onChange={(e) => setAdmSection(e.target.value as 'A' | 'B')}
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-700 cursor-pointer transition-all"
                          >
                            <option value="A">Section A</option>
                            <option value="B">Section B</option>
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="admission-date-picker">
                            Admission Reg Date
                          </label>
                          <input
                            id="admission-date-picker"
                            type="date"
                            value={admAdmissionDate}
                            onChange={(e) => setAdmAdmissionDate(e.target.value)}
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                            required
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="admission-tuition-fee">
                            Monthly Tuition (PKR)
                          </label>
                          <input
                            id="admission-tuition-fee"
                            type="number"
                            value={admTuitionFee}
                            readOnly                    
                            placeholder="3500"
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Section 3: Parent details */}
                    <div className="space-y-4">
                      <div className="flex items-center space-x-2">
                        <span className="w-6 h-6 rounded-lg bg-slate-100 text-[#1B2D5B] font-semibold text-xs inline-flex items-center justify-center">3</span>
                        <h4 className="text-xs font-semibold text-slate-800 tracking-wider uppercase">Parent or Guardian Information</h4>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="parent-guardian-name">
                            Father / Guardian Full Name <span className="text-rose-500 font-bold">*</span>
                          </label>
                          <input
                            id="parent-guardian-name"
                            type="text"
                            value={admGuardianName}
                            onChange={(e) => setAdmGuardianName(e.target.value)}
                            placeholder="e.g. Muhammad Jamil"
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all placeholder:text-slate-400"
                            required
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="parent-guardian-mobile">
                            Parent Contact Mobile <span className="text-rose-500 font-bold">*</span>
                          </label>
                          <input
                            id="parent-guardian-mobile"
                            type="text"
                            value={admParentMobile}
                            onChange={(e) => setAdmParentMobile(formatPhoneNumber(e.target.value))}
                            placeholder="e.g. 03001234567"
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                            required
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="parent-guardian-email">
                            Guardian Email Address
                          </label>
                          <input
                            id="parent-guardian-email"
                            type="email"
                            value={admParentEmail}
                            onChange={(e) => setAdmParentEmail(e.target.value)}
                            placeholder="e.g. parent@gmail.com (Optional)"
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all placeholder:text-slate-400"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="student-personal-mobile">
                            Student Own Mobile
                          </label>
                          <input
                            id="student-personal-mobile"
                            type="text"
                            value={admStudentMobile}
                            onChange={(e) => setAdmStudentMobile(formatPhoneNumber(e.target.value))}
                            placeholder="e.g. 03451122334 (Optional)"
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                          />
                        </div>

                        <div className="sm:col-span-2 space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="guardian-address">
                            Residency Address <span className="text-rose-500 font-bold">*</span>
                          </label>
                          <textarea
                            id="guardian-address"
                            value={admAddress}
                            onChange={(e) => setAdmAddress(e.target.value)}
                            placeholder="Please provide full domestic/mailing address..."
                            rows={1.5}
                            className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all placeholder:text-slate-400"
                            required
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Admission Form bottom action row */}
                  <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row justify-end items-stretch sm:items-center gap-3">
                    <button
                      id="cancel-admission-btn"
                      type="button"
                      onClick={() => {
                        clearAdmissionForm();
                        setActiveTab('student_list');
                      }}
                      className="px-6 py-2 rounded-lg border border-slate-200 text-slate-600 bg-white font-semibold hover:bg-slate-50 text-xs tracking-wider transition-all shadow-sm cursor-pointer"
                    >
                      Cancel Admission
                    </button>
                    <button
                      id="save-admission-btn"
                      type="submit"
                      className="px-8 py-2 rounded-lg bg-[#1B2D5B] hover:bg-[#142247] text-white font-semibold uppercase text-xs tracking-wider transition-all shadow-sm cursor-pointer"
                    >
                      Save & Enroll Student
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}
        </section>
      </main>

      {/* PRINT OVERLAY DIALOG MODAL (Simulates Physical Slip) */}
      {showPrintOverlay && printReceiptData && (
        <div id="print-overlay" className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 md:p-8 max-w-lg w-full shadow-xl relative border border-slate-100 space-y-6">

            <div className="flex justify-between items-center pb-4 border-b border-slate-100">
              <div className="flex items-center space-x-2 text-[#1B2D5B]">
                <Printer className="w-5 h-5 shrink-0" />
                <h3 className="font-semibold text-xs uppercase tracking-wide text-slate-800 text-left">
                  {printReceiptData.historyOnly ? "Print Fee Statement Slips" : "Voucher Generated Successfully"}
                </h3>
              </div>
              <button
                id="close-print-overlay"
                onClick={() => {
                  setShowPrintOverlay(false);
                  setPrintReceiptData(null);
                }}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-semibold uppercase tracking-wider rounded-lg cursor-pointer duration-100"
              >
                Close (Esc)
              </button>
            </div>

            {/* Simulated Receipt printable block targeting physical window print */}
            <div id="printable-receipt-card" className="border border-slate-200 rounded-xl p-5 md:p-6 bg-slate-50/50 relative overflow-hidden text-xs">

              {/* STAMP */}
              {!printReceiptData.historyOnly && (
                <div className="absolute right-1 top-6 transform rotate-12 bg-white/95 text-emerald-700 border border-emerald-300 rounded-lg px-4 py-1.5 font-mono font-bold text-lg tracking-widest text-center pointer-events-none select-none shadow-sm">
                  PAID
                </div>
              )}

              {/* Title Section */}
              <div className="text-center pb-3.5 border-b border-dashed border-slate-200">
                <h4 className="font-mono font-bold text-[#1B2D5B] uppercase text-sm tracking-tight leading-none">National School System</h4>
                <p className="text-[10px] font-bold text-slate-650 mt-2 tracking-wider font-mono">
                  {printReceiptData.historyOnly ? "ACADEMIC FEE HISTORY BILL" : "OFFICIAL TRANSACTION RECEIPT"}
                </p>
              </div>

              {printReceiptData.historyOnly ? (
                /* History print spec layout */
                <div className="space-y-4 pt-3.5">
                  <div className="grid grid-cols-2 gap-2 text-slate-500 font-medium text-[11px]">
                    <div>StudentID: <strong className="text-slate-800 uppercase font-mono font-semibold">{printReceiptData.student.id}</strong></div>
                    <div>Student Name: <strong className="text-slate-800 font-semibold">{printReceiptData.student.name}</strong></div>
                    <div>Grade: <strong className="text-slate-800 font-semibold">{printReceiptData.student.classGrade}</strong></div>
                    <div>Parent Number: <strong className="text-slate-800 font-mono font-semibold">{printReceiptData.student.parentMobile}</strong></div>
                  </div>

                  <div className="border-t border-b border-dashed border-slate-200 py-3">
                    <div className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block mb-2">History Records ({printReceiptData.academicYear ?? visibleAcademicYear})</div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[11px]">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[9px] font-mono">
                            <th className="py-1">Receipt No</th>
                            <th className="py-1">Fee Month</th>
                            <th className="py-1">Pay Date</th>
                            <th className="py-1 text-right">Amount Paid</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          {printReceiptData.payments.map((log: any) => (
                            <tr key={log.receiptNo}>
                              <td className="py-1.5 font-mono text-[#1B2D5B] font-semibold">{log.receiptNo}</td>
                              <td className="py-1.5 font-semibold text-slate-800">{log.month} {log.academicYear ?? printReceiptData.academicYear ?? visibleAcademicYear}</td>
                              <td className="py-1.5 text-slate-500 font-mono">{log.paymentDate}</td>
                              <td className="py-1.5 text-right font-semibold font-mono text-slate-800">₨ {log.totalPaid.toLocaleString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-dashed border-slate-200 text-center text-[10px] text-slate-500 space-y-1">
                    <p className="text-[9px] text-slate-400">© 2026 National School System. All rights reserved.</p>
                    <p className="text-[8.5px] text-slate-400 font-medium">Developed by Apex IT Solutions, 0343-9125442</p>
                  </div>
                </div>
              ) : (
                /* Single Slip receipt layout */
                <div className="space-y-4 pt-3.5">
                  <div className="grid grid-cols-2 gap-2 text-slate-500 font-medium text-[11px]">
                    <div>StudentID: <strong className="text-slate-800 font-semibold font-mono">{printReceiptData.studentId}</strong></div>
                    <div>Receipt No: <strong className="text-[#1B2D5B] font-semibold font-mono">{printReceiptData.receiptNo}</strong></div>
                    <div>Student Name: <strong className="text-slate-800 font-semibold">{printReceiptData.studentName}</strong></div>
                    <div>Deposit Date: <strong className="text-slate-800 font-semibold font-mono">{printReceiptData.paymentDate}</strong></div>
                    <div>Class Details: <strong className="text-slate-800 font-semibold">{printReceiptData.classGrade} (Sec {printReceiptData.section})</strong></div>
                    <div>Fee Month: <strong className="text-[#1B2D5B] font-semibold uppercase font-mono">{printReceiptData.month} {printReceiptData.year}</strong></div>
                  </div>

                  {/* Components detailed table list */}
                  <div className="border-t border-b border-dashed border-slate-300 py-3">
                    <div className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider block mb-1.5">Fee Details</div>
                    <div className="space-y-1.5 font-medium leading-relaxed text-[11px]">
                      {printReceiptData.tuitionPaid > 0 && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Monthly Tuition Portion</span>
                          <span className="font-mono font-semibold text-slate-800">₨ {printReceiptData.tuitionPaid.toLocaleString()}</span>
                        </div>
                      )}
                      {printReceiptData.transportPaid > 0 && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Adm/Prom Fee Portion</span>
                          <span className="font-mono font-semibold text-slate-800">₨ {printReceiptData.transportPaid.toLocaleString()}</span>
                        </div>
                      )}
                      {printReceiptData.examPaid > 0 && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Assessment & Terminal Exam Fee Portion</span>
                          <span className="font-mono font-semibold text-slate-800">₨ {printReceiptData.examPaid.toLocaleString()}</span>
                        </div>
                      )}
                      {printReceiptData.bookletPaid > 0 && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Booklet Fee Portion</span>
                          <span className="font-mono font-semibold text-slate-800">₨ {printReceiptData.bookletPaid.toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-dashed border-slate-300 pt-3 mt-3 flex justify-between items-start">
                    <div>
                      <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">PAID VIA</div>
                      <div className="text-xs font-bold text-slate-700 uppercase mt-0.5">{printReceiptData.paymentMethod}</div>
                    </div>
                    <div className="space-y-1.5 text-right w-44">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-500 font-medium">Total Amount:</span>
                        <span className="font-mono font-semibold text-slate-800">₨ {(printReceiptData.totalAmount ?? printReceiptData.totalPaid).toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-500 font-medium">Received Amount:</span>
                        <span className="font-mono font-semibold text-emerald-700">₨ {printReceiptData.totalPaid.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-[11px] border-t border-slate-200 pt-1.5 mt-1.5">
                        <span className="text-slate-700 font-bold">Remaining Amount:</span>
                        <span className="font-mono font-bold text-rose-700">₨ {(printReceiptData.remainingAmount ?? 0).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Bottom legal notice */}
              {!printReceiptData.historyOnly && (
                <div className="mt-5 pt-3 border-t border-dashed border-slate-200 text-center text-[10px] text-slate-450 text-slate-500 space-y-1 leading-normal">
                  <p className="font-semibold text-emerald-700 uppercase tracking-tight">✓ SMS Receipt dispatched to mobile No: {printReceiptData.historyOnly ? printReceiptData.student.parentMobile : printReceiptData.parentMobile}</p>
                  <p>This is an electronically generated secured receipt statement and does not require signatures.</p>
                  <p className="text-[9px] text-slate-400">© 2026 National School System. All rights reserved.</p>
                  <p className="text-[8.5px] text-slate-400 font-medium">Developed by Apex IT Solutions, 0343-9125442</p>
                </div>
              )}

            </div>

            {/* Trigger real window print action */}
            <div className="flex space-x-3">
              <button
                id="print-window-action"
                onClick={() => {
                  window.print();
                }}
                className="flex-1 px-6 py-2.5 bg-[#1B2D5B] hover:bg-[#142247] text-white rounded-lg text-xs font-semibold uppercase tracking-wider transition-all flex items-center justify-center space-x-2 cursor-pointer duration-150 shadow-sm"
              >
                <Printer className="w-4 h-4" />
                <span>Print Physical Paper</span>
              </button>
              <button
                id="cancel-print-overlay"
                onClick={() => {
                  setShowPrintOverlay(false);
                  setPrintReceiptData(null);
                }}
                className="px-5 py-2.5 bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer duration-150 shadow-sm"
              >
                Done / Back
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULL-SCREEN SUBMISSION LOADER OVERLAY */}
      {isSubmittingFee && (
        <div id="submitting-loader" className="fixed inset-0 z-50 bg-[#1B2D5B]/20 backdrop-blur-xs flex flex-col items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-8 max-w-xs w-full shadow-2xl border border-slate-105 border-slate-100 flex flex-col items-center space-y-4 text-center animate-pulse duration-[3000ms]">
            {/* Spinning Indicator */}
            <div className="relative w-16 h-16">
              <div className="absolute inset-0 rounded-full border-4 border-slate-100"></div>
              <div className="absolute inset-0 rounded-full border-4 border-t-transparent border-[#1B2D5B] animate-spin"></div>
            </div>
            <div>
              <h4 className="font-bold text-slate-800 text-sm">{loaderTitle}</h4>
              <p className="text-[11px] text-slate-400 mt-1 font-medium">{loaderSubtitle}</p>
            </div>
          </div>
        </div>
      )}
        {isEditingStaff && (
          <div className="fixed inset-0 z-50 bg-[#1B2D5B]/30 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl border border-slate-100 shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto"
            >
              <form onSubmit={handleUpdateStaff} className="p-8 space-y-8">
                <div className="pb-4 border-b border-slate-100 flex justify-between items-start flex-wrap gap-4">
                  <div>
                    <h3 className="text-base font-semibold text-slate-800 tracking-tight">Edit Staff Profile</h3>
                    <p className="text-xs text-slate-400 mt-1">Modify personal, role, and contact information for this staff member.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditingStaff(false)}
                    className="text-slate-400 hover:text-slate-600 font-semibold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                {editStaffFormError && (
                  <div className="p-4 bg-rose-50 border border-rose-100 text-rose-800 text-xs font-semibold rounded-lg flex items-center space-x-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{editStaffFormError}</span>
                  </div>
                )}

                <div className="space-y-8">
                  {/* Section 1: Personal info */}
                  <div className="space-y-4">
                    <div className="flex items-center space-x-2">
                      <span className="w-6 h-6 rounded-lg bg-slate-100 text-[#1B2D5B] font-semibold text-xs inline-flex items-center justify-center">1</span>
                      <h4 className="text-xs font-semibold text-slate-800 tracking-wider uppercase">Personal Information</h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="edit-staff-fullname">
                          Staff Full Name <span className="text-rose-500 font-bold">*</span>
                        </label>
                        <input
                          id="edit-staff-fullname"
                          type="text"
                          value={editStaffFullName}
                          onChange={(e) => setEditStaffFullName(e.target.value)}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all"
                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="edit-staff-fathername">
                          Father's / Spouse's Name <span className="text-rose-500 font-bold">*</span>
                        </label>
                        <input
                          id="edit-staff-fathername"
                          type="text"
                          value={editStaffFatherName}
                          onChange={(e) => setEditStaffFatherName(e.target.value)}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all"
                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="edit-staff-dob">
                          Date of Birth <span className="text-rose-500 font-bold">*</span>
                        </label>
                        <input
                          id="edit-staff-dob"
                          type="date"
                          value={editStaffDob}
                          onChange={(e) => setEditStaffDob(e.target.value)}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="edit-staff-gender">
                          Gender
                        </label>
                        <select
                          id="edit-staff-gender"
                          value={editStaffGender}
                          onChange={(e) => setEditStaffGender(e.target.value as any)}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-700 cursor-pointer transition-all"
                        >
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Section 2: Role & Department */}
                  <div className="space-y-4">
                    <div className="flex items-center space-x-2">
                      <span className="w-6 h-6 rounded-lg bg-slate-100 text-[#1B2D5B] font-semibold text-xs inline-flex items-center justify-center">2</span>
                      <h4 className="text-xs font-semibold text-slate-800 tracking-wider uppercase">Role & Employment Details</h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="edit-staff-designation">
                          Designation
                        </label>
                        <select
                          id="edit-staff-designation"
                          value={editStaffDesignation}
                          onChange={(e) => setEditStaffDesignation(e.target.value)}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-700 cursor-pointer transition-all"
                        >
                          {staffDesignations.map(des => (
                            <option key={des} value={des}>{des}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="edit-staff-department">
                          Department
                        </label>
                        <select
                          id="edit-staff-department"
                          value={editStaffDepartment}
                          onChange={(e) => setEditStaffDepartment(e.target.value)}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-700 cursor-pointer transition-all"
                        >
                          {staffDepartments.map(dept => (
                            <option key={dept} value={dept}>{dept}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="edit-staff-joining-date-picker">
                          Joining / Reg Date
                        </label>
                        <input
                          id="edit-staff-joining-date-picker"
                          type="date"
                          value={editStaffJoiningDate}
                          onChange={(e) => setEditStaffJoiningDate(e.target.value)}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 3: Contacts */}
                  <div className="space-y-4">
                    <div className="flex items-center space-x-2">
                      <span className="w-6 h-6 rounded-lg bg-slate-100 text-[#1B2D5B] font-semibold text-xs inline-flex items-center justify-center">3</span>
                      <h4 className="text-xs font-semibold text-slate-800 tracking-wider uppercase">Contact & Emergency Details</h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="edit-staff-mobile">
                          Contact Mobile <span className="text-rose-500 font-bold">*</span>
                        </label>
                        <input
                          id="edit-staff-mobile"
                          type="text"
                          value={editStaffMobile}
                          onChange={(e) => setEditStaffMobile(formatPhoneNumber(e.target.value))}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="edit-staff-emergency-name">
                          Emergency Contact Name
                        </label>
                        <input
                          id="edit-staff-emergency-name"
                          type="text"
                          value={editStaffEmergencyName}
                          onChange={(e) => setEditStaffEmergencyName(e.target.value)}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="edit-staff-emergency-mobile">
                          Emergency Contact Mobile
                        </label>
                        <input
                          id="edit-staff-emergency-mobile"
                          type="text"
                          value={editStaffEmergencyMobile}
                          onChange={(e) => setEditStaffEmergencyMobile(formatPhoneNumber(e.target.value))}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="edit-staff-email">
                          Email Address
                        </label>
                        <input
                          id="edit-staff-email"
                          type="email"
                          value={editStaffEmail}
                          onChange={(e) => setEditStaffEmail(e.target.value)}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all"
                        />
                      </div>

                      <div className="sm:col-span-2 space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase" htmlFor="edit-staff-address">
                          Residential Address <span className="text-rose-500 font-bold">*</span>
                        </label>
                        <textarea
                          id="edit-staff-address"
                          value={editStaffAddress}
                          onChange={(e) => setEditStaffAddress(e.target.value)}
                          rows={2}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all"
                          required
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-100 flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={() => setIsEditingStaff(false)}
                    className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold uppercase tracking-wider duration-150 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold uppercase tracking-wider duration-150 transition-all shadow-md cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        <AnimatePresence>
          {isEditingStudent && (
          <div className="fixed inset-0 z-50 bg-[#1B2D5B]/30 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl border border-slate-100 shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto"
            >
              <form onSubmit={handleUpdateStudent} className="p-8 space-y-8">
                <div className="pb-4 border-b border-slate-100 flex justify-between items-start flex-wrap gap-4">
                  <div>
                    <h3 className="text-base font-semibold text-slate-800 tracking-tight">Edit Student Profile</h3>
                    <p className="text-xs text-slate-400 mt-1">Modify personal, class, and guardian information for this student.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditingStudent(false)}
                    className="text-slate-400 hover:text-slate-600 font-semibold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                {editFormError && (
                  <div className="p-4 bg-rose-50 border border-rose-100 text-rose-800 text-xs font-semibold rounded-lg flex items-center space-x-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{editFormError}</span>
                  </div>
                )}

                <div className="space-y-8">
                  {/* Section 1: Personal info */}
                  <div className="space-y-4">
                    <div className="flex items-center space-x-2">
                      <span className="w-6 h-6 rounded-lg bg-slate-100 text-[#1B2D5B] font-semibold text-xs inline-flex items-center justify-center">1</span>
                      <h4 className="text-xs font-semibold text-slate-800 tracking-wider uppercase">Personal Information</h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase">Student ID (Read-only)</label>
                        <input
                          type="text"
                          value={editStudentId}
                          disabled
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-100 text-sm text-slate-500 font-mono cursor-not-allowed"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase">Student Full Name *</label>
                        <input
                          type="text"
                          value={editFullName}
                          onChange={(e) => setEditFullName(e.target.value)}
                          placeholder="Full Name"
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all"
                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase">Father's Name *</label>
                        <input
                          type="text"
                          value={editFatherName}
                          onChange={(e) => setEditFatherName(e.target.value)}
                          placeholder="Father's Name"
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all"
                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase">Date of Birth *</label>
                        <input
                          type="date"
                          value={editDob}
                          onChange={(e) => setEditDob(e.target.value)}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase">Gender *</label>
                        <select
                          value={editGender}
                          onChange={(e) => setEditGender(e.target.value as 'Male' | 'Female' | 'Other')}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all cursor-pointer font-medium"
                        >
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase">Admission Date *</label>
                        <input
                          type="date"
                          value={editAdmissionDate}
                          onChange={(e) => setEditAdmissionDate(e.target.value)}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 2: Class assignment */}
                  <div className="space-y-4">
                    <div className="flex items-center space-x-2">
                      <span className="w-6 h-6 rounded-lg bg-slate-100 text-[#1B2D5B] font-semibold text-xs inline-flex items-center justify-center">2</span>
                      <h4 className="text-xs font-semibold text-slate-800 tracking-wider uppercase">Class Assignment</h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase">Target Class *</label>
                        <select
                          value={editClass}
                          onChange={(e) => setEditClass(e.target.value)}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all cursor-pointer font-medium"
                        >
                          <option value="New Nursery">New Nursery</option>
                          <option value="Nursery">Nursery</option>
                          <option value="Prep">Prep</option>
                          <option value="Grade 1">Grade 1</option>
                          <option value="Grade 2">Grade 2</option>
                          <option value="Grade 3">Grade 3</option>
                          <option value="Grade 4">Grade 4</option>
                          <option value="Grade 5">Grade 5</option>
                          <option value="Grade 6">Grade 6</option>
                          <option value="Grade 7">Grade 7</option>
                          <option value="Grade 8">Grade 8</option>
                          <option value="Grade 9">Grade 9</option>
                          <option value="Grade 10">Grade 10</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase">Section *</label>
                        <select
                          value={editSection}
                          onChange={(e) => setEditSection(e.target.value as 'A' | 'B' | 'C')}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all cursor-pointer font-medium"
                        >
                          <option value="A">A</option>
                          <option value="B">B</option>
                          <option value="C">C</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase">Monthly Tuition (PKR)</label>
                        <input
                          type="number"
                          value={editTuitionFee}
                          onChange={(e) => setEditTuitionFee(e.target.value === '' ? '' : Number(e.target.value))}
                          placeholder="3500"
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 3: Guardian Details */}
                  <div className="space-y-4">
                    <div className="flex items-center space-x-2">
                      <span className="w-6 h-6 rounded-lg bg-slate-100 text-[#1B2D5B] font-semibold text-xs inline-flex items-center justify-center">3</span>
                      <h4 className="text-xs font-semibold text-slate-800 tracking-wider uppercase">Guardian & Contact Information</h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase">Father / Guardian Full Name *</label>
                        <input
                          type="text"
                          value={editGuardianName}
                          onChange={(e) => setEditGuardianName(e.target.value)}
                          placeholder="Father or Guardian Name"
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all"
                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase">Parent Contact Mobile *</label>
                        <input
                          type="text"
                          value={editParentMobile}
                          onChange={(e) => setEditParentMobile(formatPhoneNumber(e.target.value))}
                          placeholder="e.g. 03001234567"
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase">Guardian Email Address</label>
                        <input
                          type="email"
                          value={editParentEmail}
                          onChange={(e) => setEditParentEmail(e.target.value)}
                          placeholder="e.g. parent@gmail.com (Optional)"
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase">Student Own Mobile</label>
                        <input
                          type="text"
                          value={editStudentMobile}
                          onChange={(e) => setEditStudentMobile(formatPhoneNumber(e.target.value))}
                          placeholder="e.g. 03451122334 (Optional)"
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all font-mono"
                        />
                      </div>

                      <div className="space-y-1.5 sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-600 uppercase">Student Photo URL (Optional)</label>
                        <input
                          type="text"
                          value={editPhotoUrl}
                          onChange={(e) => setEditPhotoUrl(e.target.value)}
                          placeholder="https://example.com/photo.jpg"
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all"
                        />
                      </div>

                      <div className="sm:col-span-3 space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase">Residency Address *</label>
                        <textarea
                          value={editAddress}
                          onChange={(e) => setEditAddress(e.target.value)}
                          placeholder="Please provide full domestic/mailing address..."
                          rows={2}
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1B2D5B] focus:outline-none text-sm text-slate-800 transition-all"
                          required
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-100 flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={() => setIsEditingStudent(false)}
                    className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold uppercase tracking-wider duration-150 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold uppercase tracking-wider duration-150 transition-all shadow-md cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DYNAMIC STYLE INJECTION FOR PAGE SIZES */}
      {showPrintOverlay && printReceiptData?.historyOnly ? (
        <style>{`
          @media print {
            @page {
              size: A4 portrait !important;
              margin: 0 !important;
            }
          }
        `}</style>
      ) : printTarget === 'receipt' || (showPrintOverlay && printReceiptData) ? (
        <style>{`
          @media print {
            @page {
              size: A6 portrait !important;
              margin: 0 !important;
            }
          }
        `}</style>
      ) : printTarget === 'registry' ? (
        <style>{`
          @media print {
            @page {
              size: A4 portrait !important;
              margin: 0 !important;
            }
          }
        `}</style>
      ) : null}

      {/* PRINTABLE STUDENT REGISTRY TABLE DIRECTORY */}
      {printTarget === 'registry' && (
        <div id="printable-student-registry" className="p-8 bg-white text-slate-800">
          <div className="text-center pb-6 border-b border-slate-300 mb-6 font-sans">
            <h2 className="font-sans font-extrabold text-slate-800 uppercase text-lg tracking-tight">National School System</h2>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Official Student Registry Directory</p>
            <div className="flex justify-center gap-4 text-[10px] font-mono font-bold text-slate-500 mt-3.5">
              <span>DATE: {getTodayDateString()}</span>
              <span>•</span>
              <span>GRADE FILTER: {selectedClassFilter.toUpperCase()}</span>
              <span>•</span>
              <span>RECORD COUNT: {filteredStudents.length} STUDENTS</span>
            </div>
          </div>

          <table className="w-full text-left text-xs border-collapse border border-slate-300 font-sans">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-slate-705 text-slate-700 text-[10px] font-bold uppercase">
                <th className="px-4 py-2 border-r border-slate-300 w-24">Student ID</th>
                <th className="px-4 py-2 border-r border-slate-300 w-48">Full Name</th>
                <th className="px-4 py-2 border-r border-slate-300 w-36">Class</th>
                <th className="px-4 py-2 border-r border-slate-300 w-36">Parent Mobile</th>
                <th className="px-4 py-2 w-36">{currentMonthName.toUpperCase()} FEE STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700 text-[11px]">
              {(() => {
                const studentsToPrint = selectedClassFilter === 'All'
                  ? [...filteredStudents].sort((a, b) => {
                      const idxA = classGrades.indexOf(a.classGrade);
                      const idxB = classGrades.indexOf(b.classGrade);
                      if (idxA !== idxB) return idxA - idxB;
                      if (a.section !== b.section) return a.section.localeCompare(b.section);
                      return a.name.localeCompare(b.name);
                    })
                  : filteredStudents;

                return studentsToPrint.map(student => {
                  const status = getStudentMonthStatus(student, currentMonthName, currentYearVal);
                  return (
                    <tr key={student.id} className="border-b border-slate-250 border-slate-200">
                      <td className="px-4 py-2 border-r border-slate-300 font-mono font-semibold">
                        {student.id}
                      </td>
                      <td className="px-4 py-2 border-r border-slate-300 font-bold text-slate-850 text-slate-800">
                        {student.name}
                      </td>
                      <td className="px-4 py-2 border-r border-slate-300 font-semibold text-slate-650">
                        {student.classGrade} ({student.section})
                      </td>
                      <td className="px-4 py-2 border-r border-slate-300 font-mono text-slate-600">
                        {student.parentMobile}
                      </td>
                      <td className="px-4 py-2">
                        <span className={`font-bold uppercase ${
                          status === 'PAID' ? 'text-emerald-700' :
                          status === 'PARTIAL' ? 'text-amber-700' :
                          status === 'INACTIVE' ? 'text-slate-400' : 'text-rose-700'
                        }`}>
                          {status}
                        </span>
                      </td>
                    </tr>
                  );
                });
              })()}
            </tbody>
          </table>

          <div className="mt-8 pt-4 border-t border-slate-200 text-center text-[9px] text-slate-400 font-mono">
            <p>© 2026 National School System. All rights reserved. Generated securely on {getTodayDisplayString()}</p>
            <p className="mt-1 text-[8.5px] font-sans font-medium text-slate-500">Developed by Apex IT Solutions, 0343-9125442</p>
          </div>
        </div>
      )}

      {/* Monthly Attendance Log Detailed View Modal (Global View) */}
      <AnimatePresence>
        {selectedAttendanceMonthModal && (
          (selectedAttendanceMonthModal.personType === 'student' && selectedStudentDetailed) ||
          (selectedAttendanceMonthModal.personType === 'teacher' && selectedStaffDetailed)
        ) && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full flex flex-col max-h-[85vh] overflow-hidden"
            >
              {/* Modal Header */}
              <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-[#1B2D5B]/10 text-[#1B2D5B] flex items-center justify-center font-bold">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-[#1B2D5B] text-base">
                      {selectedAttendanceMonthModal.monthName} {selectedAttendanceMonthModal.year} Attendance Log
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">
                      {selectedAttendanceMonthModal.personType === 'student' ? (
                        <>Student: <strong className="text-slate-700">{selectedStudentDetailed?.name}</strong> ({selectedStudentDetailed?.id}) • Class: {selectedStudentDetailed?.classGrade}</>
                      ) : (
                        <>Staff: <strong className="text-slate-700">{selectedStaffDetailed?.name}</strong> ({selectedStaffDetailed?.id}) • Designation: {selectedStaffDetailed?.designation}</>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedAttendanceMonthModal(null)}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                  title="Close Modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-5 space-y-4 overflow-y-auto flex-1">
                {(() => {
                  const isStudent = selectedAttendanceMonthModal.personType === 'student';
                  const person = isStudent ? selectedStudentDetailed! : selectedStaffDetailed!;
                  const personId = person.id;
                  const personName = person.name;
                  const startDateStr = isStudent ? selectedStudentDetailed!.admissionDate : selectedStaffDetailed!.joiningDate;

                  const logs = getMonthlyDetailedLog(
                    personId,
                    selectedAttendanceMonthModal.year,
                    selectedAttendanceMonthModal.monthIndex,
                    startDateStr,
                    selectedAttendanceMonthModal.personType
                  );
                  const pCount = logs.filter(l => l.status === 'PRESENT').length;
                  const lCount = logs.filter(l => l.status === 'LATE').length;
                  const aCount = logs.filter(l => l.status === 'ABSENT').length;
                  const daysInMonth = logs.length;

                  const handleUpdateDayStatus = (dateStr: string, status: 'PRESENT' | 'LATE' | 'ABSENT' | 'CLEAR') => {
                    let records: Record<string, any> = {};
                    try {
                      const raw = localStorage.getItem('attendance_records_v1');
                      if (raw) records = JSON.parse(raw);
                    } catch {}

                    const key = `${personId}|${dateStr}|${selectedAttendanceMonthModal.personType}`;
                    if (!records[dateStr]) records[dateStr] = {};

                    if (status === 'CLEAR') {
                      delete records[dateStr][key];
                      delete records[dateStr][`${key}_name`];
                      if (Object.keys(records[dateStr]).length === 0) delete records[dateStr];
                    } else {
                      records[dateStr][key] = {
                        status,
                        time: status === 'LATE' ? (isStudent ? '08:45 AM' : '08:20 AM') : (status === 'ABSENT' ? '-' : '08:00 AM')
                      };
                      records[dateStr][`${key}_name`] = personName;
                    }

                    localStorage.setItem('attendance_records_v1', JSON.stringify(records));
                    window.dispatchEvent(new CustomEvent('attendance_updated', { detail: { records } }));
                    setAttendanceSyncVersion(v => v + 1);
                    setToastMessage({
                      type: 'success',
                      text: `Updated attendance for Day ${dateStr.split('-')[2]} to ${status === 'CLEAR' ? 'Unmarked' : status}`
                    });
                  };

                  return (
                    <>
                      {/* Summary Cards */}
                      <div className="grid grid-cols-4 gap-2.5 p-3 bg-slate-50 rounded-xl border border-slate-100 text-center font-mono">
                        <div className="p-2 bg-white rounded-lg border border-emerald-100 shadow-2xs">
                          <div className="text-[10px] text-emerald-700 font-bold uppercase tracking-wider font-sans">Total Days</div>
                          <div className="text-lg font-bold text-emerald-600">{daysInMonth}</div>
                        </div>
                        <div className="p-2 bg-white rounded-lg border border-blue-100 shadow-2xs">
                          <div className="text-[10px] text-blue-700 font-bold uppercase tracking-wider font-sans">Present</div>
                          <div className="text-lg font-bold text-blue-600">{pCount}</div>
                        </div>
                        <div className="p-2 bg-white rounded-lg border border-rose-100 shadow-2xs">
                          <div className="text-[10px] text-rose-700 font-bold uppercase tracking-wider font-sans">Absentees</div>
                          <div className="text-lg font-bold text-rose-600">{aCount}</div>
                        </div>
                        <div className="p-2 bg-white rounded-lg border border-amber-100 shadow-2xs">
                          <div className="text-[10px] text-amber-700 font-bold uppercase tracking-wider font-sans">Late Come</div>
                          <div className="text-lg font-bold text-amber-500">{lCount}</div>
                        </div>
                      </div>

                      {/* Daily Log Table */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-[#1B2D5B] uppercase tracking-wider">
                            Daily Attendance Breakdown & Interactive Controls
                          </h4>
                          <span className="text-[10px] text-slate-400 font-semibold">Click buttons to change status</span>
                        </div>

                        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white max-h-96 overflow-y-auto">
                          {logs.map((log) => {
                            const isSpecial = log.status === 'SUNDAY' || log.status === 'HOLIDAY' || log.status === 'PRE_ADMISSION' || log.status === 'FUTURE';
                            return (
                              <div key={log.day} className={`p-3 flex items-center justify-between hover:bg-slate-50 transition-colors text-xs ${isSpecial ? 'bg-slate-50/50 opacity-75' : ''}`}>
                                <div className="flex items-center space-x-3">
                                  <span className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold font-mono text-xs ${
                                    isSpecial ? 'bg-slate-200 text-slate-500' : 'bg-slate-100 text-slate-700'
                                  }`}>
                                    {String(log.day).padStart(2, '0')}
                                  </span>
                                  <div>
                                    <div className="font-semibold text-slate-800">{log.dayName}, {log.dateStr}</div>
                                    <div className="text-[10px] text-slate-400">
                                      {log.status === 'SUNDAY' ? 'Sunday Weekend' :
                                       log.status === 'HOLIDAY' ? 'Official Holiday' :
                                       log.status === 'PRE_ADMISSION' ? 'Pre-Admission Period' :
                                       log.status === 'FUTURE' ? 'Upcoming Date' :
                                       log.time ? `Marked at ${log.time}` : 'Standard School Day'}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2">
                                  <div>
                                    {log.status === 'PRESENT' && (
                                      <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full font-bold text-[11px] inline-flex items-center gap-1 shadow-2xs">
                                        <Check className="w-3 h-3 text-emerald-600" /> Present
                                      </span>
                                    )}
                                    {log.status === 'LATE' && (
                                      <span className="px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-300 rounded-full font-bold text-[11px] inline-flex items-center gap-1 shadow-2xs">
                                        <Clock className="w-3 h-3 text-amber-600" /> Late
                                      </span>
                                    )}
                                    {log.status === 'ABSENT' && (
                                      <span className="px-2.5 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-full font-bold text-[11px] inline-flex items-center gap-1 shadow-2xs">
                                        <XCircle className="w-3 h-3 text-rose-600" /> Absent
                                      </span>
                                    )}
                                    {log.status === 'LEAVE' && (
                                      <span className="px-2.5 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded-full font-bold text-[11px] inline-flex items-center gap-1 shadow-2xs">
                                        Leave
                                      </span>
                                    )}
                                    {isSpecial && (
                                      <span className="px-2.5 py-1 bg-slate-100 text-slate-500 border border-slate-200 rounded-full font-bold text-[10px]">
                                        {log.status}
                                      </span>
                                    )}
                                  </div>

                                  {!isSpecial && (
                                    <div className="flex items-center gap-1 pl-2 border-l border-slate-100">
                                      <button
                                        type="button"
                                        onClick={() => handleUpdateDayStatus(log.dateStr, 'PRESENT')}
                                        className={`w-6 h-6 rounded text-[10px] font-black transition-all cursor-pointer ${
                                          log.status === 'PRESENT'
                                            ? 'bg-emerald-600 text-white'
                                            : 'bg-slate-100 text-slate-500 hover:bg-emerald-100 hover:text-emerald-800'
                                        }`}
                                        title="Mark Present"
                                      >
                                        P
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleUpdateDayStatus(log.dateStr, 'LATE')}
                                        className={`w-6 h-6 rounded text-[10px] font-black transition-all cursor-pointer ${
                                          log.status === 'LATE'
                                            ? 'bg-amber-500 text-white'
                                            : 'bg-slate-100 text-slate-500 hover:bg-amber-100 hover:text-amber-800'
                                        }`}
                                        title="Mark Late"
                                      >
                                        L
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleUpdateDayStatus(log.dateStr, 'ABSENT')}
                                        className={`w-6 h-6 rounded text-[10px] font-black transition-all cursor-pointer ${
                                          log.status === 'ABSENT'
                                            ? 'bg-rose-600 text-white'
                                            : 'bg-slate-100 text-slate-500 hover:bg-rose-100 hover:text-rose-800'
                                        }`}
                                        title="Mark Absent"
                                      >
                                        A
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleUpdateDayStatus(log.dateStr, 'CLEAR')}
                                        className="w-6 h-6 rounded text-[10px] font-black bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-all cursor-pointer"
                                        title="Reset / Clear"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Modal Footer */}
              <div className="p-4 border-t border-slate-100 flex justify-end bg-slate-50/50">
                <button
                  onClick={() => setSelectedAttendanceMonthModal(null)}
                  className="px-4 py-2 bg-[#1B2D5B] hover:bg-[#142247] text-white rounded-lg text-xs font-semibold shadow-sm transition-all cursor-pointer"
                >
                  Close Details
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}

