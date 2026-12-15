/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Student, FeePayment } from './types';

export const ALL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];

export const INITIAL_STUDENTS: Student[] = [
  
];

export const INITIAL_ALL_PAYMENTS: FeePayment[] = [];

// Initialize starting payments for default paid months
INITIAL_STUDENTS.forEach(student => {
  Object.keys(student.paidMonths).forEach(month => {
    const record = student.paidMonths[month];
    
    // De-construct total paid into tuition, transport, exam (approximate)
    let tuition = 3500;
    let transport = 0;
    let exam = 0;
    
    if (record.amountPaid === 4700) {
      transport = 1200;
    } else if (record.amountPaid === 5500) {
      transport = 1200;
      exam = 800;
    } else if (record.amountPaid === 4300) {
      exam = 800;
    }
    
    INITIAL_ALL_PAYMENTS.push({
      receiptNo: record.receiptNo,
      studentId: student.id,
      academicYear: 2026,
      month: month,
      tuitionFee: tuition,
      transportFee: transport,
      examFee: exam,
      totalPaid: record.amountPaid,
      paymentMethod: record.paymentMethod as any,
      paymentDate: record.paymentDate
    });
  });
});
