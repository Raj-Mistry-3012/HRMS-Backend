const mongoose = require("mongoose");
const User = require("../models/users.model");
const Leave = require("../models/leaves.model");
const Attendance = require("../models/attendances.model");
const Payroll = require("../models/payroll.model");
const Employee = require("../models/employees.model");
const Job = require("../models/jobs.model");
const { serviceHandler } = require("../utils/asyncHandler");
const { monthNames } = require("../utils/constants");
const Holiday = require("../models/holidays.model");
const { DateTime } = require("luxon");

// Get User Dashboard Data
exports.getUserDashboard = serviceHandler(async (userId) => {
  if (!userId) {
    return {
      success: false,
      statusCode: 400,
      message: "User ID is required",
    };
  }

  // Get user and employee info
  const user = await User.findById(userId);
  if (!user) {
    return {
      success: false,
      statusCode: 404,
      message: "User not found",
    };
  }

  const employee = await Employee.findOne({ userId,status:true });
  if (!employee) {
    return {
      success: false,
      statusCode: 404,
      message: "Employee record not found",
    };
  }

  // Get today's attendance status
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const todayEndDate = new Date(today);
  todayEndDate.setUTCHours(23, 59, 59, 999);

  // 1 - Check if today is a holiday
  const todayHoliday = await Holiday.findOne({
    date: {
      $gte: today,
      $lte: todayEndDate,
    },
    isActive: true,
  });

  let todayStatus = "Absent";
  if (todayHoliday) {
    todayStatus = "Holiday";
  } else {
    const todayAttendance = await Attendance.findOne({
      userId,
      date: {
        $gte: today,
        $lte: todayEndDate,
      },
    });

    if (todayAttendance) {
      todayStatus = todayAttendance.status;
    }
  }

  // 2 - Get leave balance (match logic from getAvailableLeaves)
  const leaveBalanceCurrentMonth = today.getMonth() + 1;
  const leaveBalanceCurrentYear = today.getFullYear();

  // Get current month unpaid leaves
  const unpaidLeaves = (employee.unpaidLeaves || []).filter((leave) => {
    return (
      leave.month === leaveBalanceCurrentMonth &&
      leave.year === leaveBalanceCurrentYear
    );
  });

  // Calculate current month available leaves count
  let currentMonthAvailableLeaves = employee.availableLeaves || 0;

  // Get all approved/pending leaves for future months to calculate what's actually available for current month
  const futureLeaves = await Leave.find({
    userId,
    status: { $nin: ["Rejected", "Cancelled"] },
    fromDate: {
      $gt: new Date(leaveBalanceCurrentYear, leaveBalanceCurrentMonth, 0),
    }, // Future months only
  });

  // Calculate how many available leaves are already used by future month applications
  let futureUsedFromAvailable = 0;
  futureLeaves.forEach((leave) => {
    // Only count the portion that came from available leaves (not future credits)
    futureUsedFromAvailable += Math.max(
      0,
      leave.paidLeave - (leave.futureLeaveUsed || 0)
    );
  });

  // The actual available leaves for current month = total available - used by future months
  currentMonthAvailableLeaves = Math.max(
    0,
    (employee.availableLeaves || 0) + futureUsedFromAvailable
  );

  const leaveBalance = `${currentMonthAvailableLeaves} Days`;

  //  3 - Get Current Month Payslip
  const lastPayslip = await Payroll.findOne(
    { userId },
    {},
    { sort: { year: -1, month: -1 } }
  );

  let lastPayslipInfo = "N/A";
  if (lastPayslip) {
    const monthName = monthNames[lastPayslip.month - 1];
    lastPayslipInfo = `${monthName} ${lastPayslip.year}`;
  }

  // 4 -  Get current year leave data for pie chart
  const currentYear = today.getFullYear();
  
  // Get all leaves for the current year
  const yearStart = new Date(currentYear, 0, 1); // January 1st of current year
  const yearEnd = new Date(currentYear, 11, 31, 23, 59, 59); // December 31st of current year
  
  const currentYearLeaves = await Leave.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        $or: [
          {
            fromDate: {
              $gte: yearStart,
              $lte: yearEnd,
            },
          },
          {
            toDate: {
              $gte: yearStart,
              $lte: yearEnd,
            },
          },
        ],
      },
    },
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
        totalDays: { $sum: "$days" },
      },
    },
  ]);

  // Calculate total leaves for percentage
  const totalLeavesCount = currentYearLeaves.reduce(
    (sum, item) => sum + item.count,
    0
  );

  const leaveData = currentYearLeaves.map((item) => ({
    name: item._id,
    value: item.count,
    totalDays: item.totalDays,
    percentage: totalLeavesCount > 0 ? parseFloat(((item.count / totalLeavesCount) * 100).toFixed(2)) : 0,
  }));

  // If no leaves found, return empty array
  if (totalLeavesCount === 0) {
    leaveData.push({
      name: "No Leaves",
      value: 0,
      totalDays: 0,
      percentage: 0,
    });
  }

  // 5 - Get current month attendance data for bar chart
  const currentMonth = new Date().getMonth();
  const monthStart = new Date(currentYear, currentMonth, 1);
  const monthEnd = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59);

  const monthlyAttendance = await Attendance.find({
    userId,
    date: {
      $gte: monthStart,
      $lte: monthEnd,
    },
  });

  // Count different attendance statuses
  let presentCount = 0;
  let absentCount = 0;
  let leaveCount = 0;
  let holidayCount = 0;
  let weekendCount = 0;
  let halfDayCount = 0;

  // Get all dates in current month up to today or end of month (whichever is earlier)
  const daysInMonth = monthEnd.getDate();
  const currentDate = new Date();
  const lastDayToCount =
    currentDate.getMonth() === currentMonth &&
    currentDate.getFullYear() === currentYear
      ? currentDate.getDate()
      : daysInMonth;

  // Get all holidays in the current month (including past holidays)
  const holidaysInMonth = await Holiday.find({
    date: { $gte: monthStart, $lte: monthEnd },
  });

  // Create a Set of holiday day numbers for faster lookup
  const holidayDays = new Set();
  holidaysInMonth.forEach((holiday) => {
    const holidayDate = new Date(holiday.date);
    // Check if holiday is in the same month/year
    if (
      holidayDate.getFullYear() === currentYear &&
      holidayDate.getMonth() === currentMonth
    ) {
      holidayDays.add(holidayDate.getDate());
    }
  });

  for (let day = 1; day <= lastDayToCount; day++) {
    const checkDate = new Date(currentYear, currentMonth, day);
    const dayOfWeek = checkDate.getDay();

    // Check if employee had joined by this date
    if (checkDate < employee.dateOfJoining) {
      continue;
    }

    // Check if it's weekend
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      weekendCount++;
      continue;
    }

    // Check if it's a holiday
    if (holidayDays.has(day)) {
      holidayCount++;
      continue;
    }

    // Find attendance record for this date
    const attendanceRecord = monthlyAttendance.find(
      (att) => att.date.getDate() === day
    );

    if (attendanceRecord) {
      switch (attendanceRecord.status) {
        case "Present":
          presentCount++;
          break;
        case "Leave":
          leaveCount++;
          break;
        case "Holiday":
          holidayCount++;
          break;
        case "Half-Day":
          halfDayCount++;
          break;
        case "Absent":
        default:
          absentCount++;
          break;
      }
    } else {
      absentCount++;
    }
  }

  const attendanceData = [
    {
      month: monthNames[currentMonth],
      present: presentCount,
      absent: absentCount,
      leave: leaveCount,
      holiday: holidayCount,
      weekend: weekendCount,
      halfDay: halfDayCount,
    },
  ];

  return {
    success: true,
    statusCode: 200,
    data: {
      user: {
        fullName: user.fullName,
        email: user.email,
      },
      todayStatus,
      leaveBalance,
      lastPayslip: lastPayslipInfo,
      leaveData,
      attendanceData,
    },
  };
});

// Get Admin Dashboard Data
exports.getAdminDashboard = serviceHandler(async () => {
  // 1 - Get total active employees count
  const totalEmployees = await Employee.aggregate([
    {
      $lookup: {
        from: "users",
        localField: "userId",
        foreignField: "_id",
        as: "user",
      },
    },
    {
      $unwind: "$user",
    },
    {
      $match: {
        "user.status": true,
      },
    },
    {
      $count: "totalActiveEmployees",
    },
  ]);

  const totalActiveEmployees =
    totalEmployees.length > 0 ? totalEmployees[0].totalActiveEmployees : 0;

  // Get today's attendance data with proper calculation
  const today = new Date();
  const targetDateUTC = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  );
  targetDateUTC.setUTCHours(0, 0, 0, 0);

  const endDateUTC = new Date(targetDateUTC);
  endDateUTC.setUTCHours(23, 59, 59, 999);

  const localTimeZone = "Asia/Calcutta";
  const localTargetDate = DateTime.fromJSDate(targetDateUTC, {
    zone: "UTC",
  })
    .setZone(localTimeZone)
    .startOf("day");

  // Check if today is holiday
  const holiday = await Holiday.findOne({
    date: {
      $gte: targetDateUTC,
      $lte: endDateUTC,
    },
  });
  const isHoliday = holiday ? true : false;

  // Check if today is weekend
  const dayOfWeek = localTargetDate.weekday;
  const isWeekend = dayOfWeek === 6 || dayOfWeek === 7;

  // Get total employees count who joined by today (excluding HR and Admin)
  const totalEmployeesForAttendance = await Employee.aggregate([
    {
      $lookup: {
        from: "users",
        localField: "userId",
        foreignField: "_id",
        as: "user",
      },
    },
    {
      $unwind: "$user",
    },
    {
      $match: {
        dateOfJoining: { $lte: today },
        "user.role": { $nin: ["hr", "admin"] },
        "user.status": true,
      },
    },
    {
      $count: "totalEmployeesForAttendance",
    },
  ]);

  const totalEmployeesForAttendanceCount =
    totalEmployeesForAttendance.length > 0
      ? totalEmployeesForAttendance[0].totalEmployeesForAttendance
      : 0;

  // Get today's attendance records
  const attendanceRecords = await Attendance.aggregate([
    {
      $match: {
        date: {
          $gte: targetDateUTC,
          $lte: endDateUTC,
        },
        status: {
          $in: ["Present", "Leave", "Absent", "Half-Day"],
        },
      },
    },
    {
      $project: {
        status: 1,
        userId: 1,
      },
    },
  ]);

  // Count attendance statuses
  let presentCount = 0;
  let absentCount = 0;
  let leaveCount = 0;

  attendanceRecords.forEach((record) => {
    switch (record.status) {
      case "Present":
        presentCount++;
        break;
      case "Absent":
        absentCount++;
        break;
      case "Leave":
        leaveCount++;
        break;
      case "Half-Day":
        presentCount++; // Count half-day as present
        break;
    }
  });

  const recordedEmployeeCount = attendanceRecords.length;
  const missingRecords =
    totalEmployeesForAttendanceCount - recordedEmployeeCount;

  // On weekends, don't count missing records as absent
  if (!isWeekend) {
    absentCount += missingRecords;
  }

  // 2 - Calculate today's present percentage
  let attendancePercentage;
  if (isWeekend || isHoliday) {
    const totalRecorded = recordedEmployeeCount || 1;
    attendancePercentage =
      recordedEmployeeCount > 0
        ? Math.round((presentCount / totalRecorded) * 100)
        : 0;
  } else {
    attendancePercentage =
      totalEmployeesForAttendanceCount > 0
        ? Math.round((presentCount / totalEmployeesForAttendanceCount) * 100)
        : 0;
  }

  // 3 - Calculate today's absent percentage
  let absentPercentage;
  if (isWeekend || isHoliday) {
    absentPercentage = 0;
  } else {
    absentPercentage =
      totalEmployeesForAttendanceCount > 0
        ? Math.round((absentCount / totalEmployeesForAttendanceCount) * 100)
        : 0;
  }

  // 4 - Calculate today's leave percentage
  let LeavePercentage;
  if (isWeekend || isHoliday) {
    const totalRecorded = recordedEmployeeCount || 1;
    LeavePercentage =
      recordedEmployeeCount > 0
        ? Math.round((leaveCount / totalRecorded) * 100)
        : 0;
  } else {
    LeavePercentage =
      totalEmployeesForAttendanceCount > 0
        ? Math.round((leaveCount / totalEmployeesForAttendanceCount) * 100)
        : 0;
  }

  // 5 - Get pending leaves count
  const pendingLeaves = await Leave.countDocuments({
    status: "Pending",
  });

  // 6 - Get active job count
  const activeJobCount = await Job.countDocuments({
    status: "Active",
  });

  // 7 - Get department-wise employee distribution
  const departmentData = await Employee.aggregate([
    {
      $lookup: {
        from: "users",
        localField: "userId",
        foreignField: "_id",
        as: "user",
      },
    },
    {
      $unwind: "$user",
    },
    {
      $match: {
        "user.status": true,
      },
    },
    {
      $lookup: {
        from: "departments",
        localField: "departmentId",
        foreignField: "_id",
        as: "department",
      },
    },
    {
      $unwind: "$department",
    },
    {
      $group: {
        _id: "$department._id",
        name: { $first: "$department.name" },
        count: { $sum: 1 },
      },
    },
    {
      $project: {
        _id: 0,
        name: 1,
        count: 1,
      },
    },
    {
      $sort: { count: -1 },
    },
  ]);

  // 8 - Get leave status data for pie chart
  const leaveStatusData = await Leave.aggregate([
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
      },
    },
  ]);

  // Calculate total leaves for percentage
  const totalLeaves = leaveStatusData.reduce(
    (sum, item) => sum + item.count,
    0
  );

  const leaveData = leaveStatusData.map((item) => ({
    name: item._id,
    value: item.count,
    percentage: totalLeaves > 0 ? parseFloat(((item.count / totalLeaves) * 100).toFixed(2)) : 0,
  }));

  // 9 - Get count of unpaid bonuses (status: false, current or past months)
  const currentDate = new Date();
  const currentMonth = currentDate.getMonth() + 1;
  const currentYear = currentDate.getFullYear();

  const unpaidBonusCount = await Employee.aggregate([
    {
      $lookup: {
        from: "users",
        localField: "userId",
        foreignField: "_id",
        as: "user",
      },
    },
    {
      $unwind: "$user",
    },
    {
      $match: {
        "user.status": true,
      },
    },
    {
      $unwind: "$bonusHistory",
    },
    {
      $match: {
        "bonusHistory.status": false,
        $or: [
          { "bonusHistory.year": { $lt: currentYear } },
          {
            "bonusHistory.year": currentYear,
            "bonusHistory.month": { $lte: currentMonth },
          },
        ],
      },
    },
    {
      $group: {
        _id: null,
        totalUnpaidBonusCount: { $sum: 1 },
      },
    },
  ]);

  const totalUnpaidBonusCount =
    unpaidBonusCount.length > 0 ? unpaidBonusCount[0].totalUnpaidBonusCount : 0;

  return {
    success: true,
    statusCode: 200,
    data: {
      totalActiveEmployees,
      attendancePercentage,
      absentPercentage,
      LeavePercentage,
      pendingLeaves,
      activeJobCount,
      departmentData,
      leaveData,
      totalUnpaidBonusCount,
    },
  };
});
