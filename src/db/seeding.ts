import { db } from './EMSDatabase';
import { getDaysInMonth } from '../utils/salaryCalculator';

export const seedDatabase = async () => {
  // Clear existing databases
  await db.transaction('rw', [db.agencies, db.companies, db.employees, db.attendance, db.transactions], async () => {
    await db.agencies.clear();
    await db.companies.clear();
    await db.employees.clear();
    await db.attendance.clear();
    await db.transactions.clear();

    // 1. Add Agencies
    await db.agencies.add({ name: 'Apex Elite Agency Group' });

    // 2. Add Companies
    const company1Id = await db.companies.add({
      name: 'Vortex Software Lab',
      details: 'Enterprise software consulting and AI agent deployments.'
    });

    const company2Id = await db.companies.add({
      name: 'Atlas Cargo & Logistics',
      details: 'Supply chain management and local delivery operations.'
    });

    // 3. Add Employees
    // Vortex Software Lab Employees
    const emp1Id = await db.employees.add({
      companyId: company1Id,
      name: 'Ansh Patel',
      address: '102 Silicon Valley Heights, Bangalore',
      aadharCard: '876543210987',
      photoUri: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=120',
      baseSalary: 6000 // Monthly
    });

    const emp2Id = await db.employees.add({
      companyId: company1Id,
      name: 'Rohan Sharma',
      address: '405 Tech Meadows, Hyderabad',
      aadharCard: '987654321012',
      photoUri: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=120',
      baseSalary: 4500
    });

    const emp3Id = await db.employees.add({
      companyId: company1Id,
      name: 'Priya Iyer',
      address: '708 Cybercity Residency, Pune',
      aadharCard: '456789123045',
      photoUri: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=120',
      baseSalary: 5200
    });

    // Atlas Cargo Employees
    const emp4Id = await db.employees.add({
      companyId: company2Id,
      name: 'Kabir Singh',
      address: '12 Freight Lane, Mumbai Port Area',
      aadharCard: '123456789012',
      photoUri: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&q=80&w=120',
      baseSalary: 3000
    });

    const emp5Id = await db.employees.add({
      companyId: company2Id,
      name: 'Vikram Malhotra',
      address: '54 Warehouse Road, Chennai',
      aadharCard: '234567890123',
      photoUri: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=120',
      baseSalary: 3500
    });

    // 4. Add Attendance for the current and previous months
    const date = new Date();
    const currentYear = date.getFullYear();
    const currentMonth = String(date.getMonth() + 1).padStart(2, '0');
    const monthStr = `${currentYear}-${currentMonth}`; // e.g. "2026-06"
    const totalDays = getDaysInMonth(monthStr);

    const employeeIds = [emp1Id, emp2Id, emp3Id, emp4Id, emp5Id];

    for (const empId of employeeIds) {
      // Simulate monthly attendance
      for (let day = 1; day <= totalDays; day++) {
        const dateStr = `${monthStr}-${String(day).padStart(2, '0')}`;
        
        // Random status distribution: 85% Present, 10% Half Day, 5% Absent
        const rand = Math.random();
        let status: 'Present' | 'Absent' | 'Half Day' = 'Present';
        if (rand > 0.95) {
          status = 'Absent';
        } else if (rand > 0.85) {
          status = 'Half Day';
        }

        await db.attendance.add({
          employeeId: empId,
          date: dateStr,
          status
        });
      }
    }

    // 5. Add Advance Transactions (Pay-offs)
    // Ansh Patel took $400 advance for June
    await db.transactions.add({
      employeeId: emp1Id,
      date: `${monthStr}-05`,
      advanceAmount: 400,
      monthPaid: monthStr
    });

    // Rohan Sharma took $150 advance for June
    await db.transactions.add({
      employeeId: emp2Id,
      date: `${monthStr}-12`,
      advanceAmount: 150,
      monthPaid: monthStr
    });

    // Vikram Malhotra took $300 advance for June
    await db.transactions.add({
      employeeId: emp5Id,
      date: `${monthStr}-08`,
      advanceAmount: 300,
      monthPaid: monthStr
    });
  });
};
