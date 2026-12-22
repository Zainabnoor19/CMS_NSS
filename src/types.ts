// /**
//  * @license
//  * SPDX-License-Identifier: Apache-2.0
//  */

// export interface FeePayment {
//   receiptNo: string;
//   studentId: string;
//   academicYear: number;
//   month: string;
//   tuitionFee: number;
//   tuitionTotal?: number;
//   transportFee: number;
//   examFee: number;
//   bookletFee?: number;
//   totalPaid: number;
//   paymentMethod: 'Cash' | 'Bank Transfer' | 'Cheque' | 'Online';
//   paymentDate: string;
//   remarks?: string;
// }

// export interface Student {
//   id: string;
//   name: string;
//   fatherName: string;
//   dateOfBirth: string;
//   gender: 'Male' | 'Female' | 'Other';
//   classGrade: string; // e.g. "Grade 1" to "Grade 10"
//   section: 'A' | 'B' | 'C';
//   studentMobile?: string;
//   guardianName: string;
//   parentMobile: string;
//   parentEmail?: string;
//   address: string;
//   admissionDate: string;
//   photoUrl?: string;
//   monthlyTuitionFee?: number;
  
//   // Legacy paid months lookup table, retained for seeded demo records
//   paidMonths: {
//     [key: string]: {
//       paid: boolean;
//       amountPaid: number;
//       receiptNo: string;
//       paymentDate: string;
//       paymentMethod: string;
//       // Partial payment fields (Tuition Fee only) — optional for backward compatibility
//       partiallyPaid?: boolean;      // true if tuition fee not fully settled
//       tuitionTotal?: number;         // full tuition fee expected for the month
//       tuitionPaid?: number;          // tuition amount received so far
//       tuitionRemaining?: number;     // tuitionTotal - tuitionPaid (outstanding balance)
//       transportPaid?: number;        // admission/promotion fee paid for the month
//       examPaid?: number;             // exam fee paid for the month
//       bookletPaid?: number;          // booklet/material fee paid for the month
//     };
//   };
// }

// export interface Staff {
//   id: string;
//   name: string;
//   fatherName: string;
//   dateOfBirth: string;
//   gender: 'Male' | 'Female' | 'Other';
//   designation: string;
//   department: string;
//   mobile: string;
//   emergencyName: string;
//   emergencyMobile: string;
//   email?: string;
//   address: string;
//   joiningDate: string;
//   photoUrl?: string;
// }

export interface Student {
  id: string;
  name: string;
  fatherName: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other';
  classGrade: string;
  section: 'A' | 'B' | 'C';
  studentMobile?: string;
  guardianName: string;
  parentMobile: string;
  parentEmail?: string;
  address: string;
  admissionDate: string;
  monthlyTuitionFee: number;
  photoUrl?: string;
  paidMonths: Record<string, any>;
  school_id?: string;
  pendingFeeUpdate?: {
    newFee: number;
    effectiveMonth: string;
    effectiveYear: number;
    setAt: string;
  }
}

export interface Staff {
  id: string;
  name: string;
  fatherName: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other';
  designation: string;
  department: string;
  mobile: string;
  emergencyName: string;
  emergencyMobile: string;
  email?: string;
  address: string;
  joiningDate: string;
  photoUrl?: string;
  school_id?: string;
}

export interface FeePayment {
  receiptNo: string;
  studentId: string;
  academicYear: number;
  month: string;
  tuitionFee: number;
  tuitionTotal: number;
  transportFee: number;
  examFee: number;
  bookletFee: number;
  totalPaid: number;
  paymentMethod: string;
  paymentDate: string;
  remarks?: string;
  school_id?: string;
}