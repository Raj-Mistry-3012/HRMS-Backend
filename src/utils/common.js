const Holiday = require("../models/holidays.model");
const Employee = require("../models/employees.model");
const Leave = require("../models/leaves.model");
const WorkingWeekend = require("../models/workingWeekend.model");
const moment = require("moment");

const calculateCreditLeaves = (earnLeave, endDateStr, joiningDate = null) => {
  const today = new Date();
  const endDate = new Date(endDateStr);

  if (endDate < today) {
    return 0;
  }

  let count = 0;
  let current = new Date(today.getFullYear(), today.getMonth(), 1);

  // If the credit day this month has already passed, move to next month
  if (current < today) {
    current.setMonth(current.getMonth() + 1);
  }

  // Handle joining date logic if provided
  let excludeMonths = new Set();
  if (joiningDate) {
    const joining = new Date(joiningDate);
    const joiningMonth = joining.getMonth();
    const joiningYear = joining.getFullYear();

    // Always exclude joining month
    const joiningKey = `${joiningYear}-${joiningMonth}`;
    excludeMonths.add(joiningKey);

    // If joined after 14th, also exclude next month
    if (joining.getDate() > 14) {
      let nextMonth = joiningMonth + 1;
      let nextYear = joiningYear;

      // Handle year rollover
      if (nextMonth > 11) {
        nextMonth = 0;
        nextYear++;
      }

      const nextKey = `${nextYear}-${nextMonth}`;
      excludeMonths.add(nextKey);
    }
  }
  // Loop until we reach the end date month (inclusive)
  while (current <= endDate) {
    const currentMonthKey = `${current.getFullYear()}-${current.getMonth()}`;

    // Only add credit if this month is not excluded by joining date policy
    if (!excludeMonths.has(currentMonthKey)) {
      count += earnLeave;
    }

    // Break if we've reached the end date month
    if (
      current.getMonth() === endDate.getMonth() &&
      current.getFullYear() === endDate.getFullYear()
    ) {
      break;
    }

    current.setMonth(current.getMonth() + 1);
  }
  return count;
};

// Count holiday days in the leave period
exports.countHolidaysInLeavePeriod = async (fromDate, toDate) => {
  // Convert string dates to Date objects if needed
  const leaveStartDate =
    fromDate instanceof Date ? fromDate : new Date(fromDate);
  const leaveEndDate = toDate instanceof Date ? toDate : new Date(toDate);

  // Reset time part to compare only dates
  leaveStartDate.setHours(0, 0, 0, 0);
  leaveEndDate.setHours(23, 59, 59, 999);

  // Validate dates
  if (isNaN(leaveStartDate.getTime()) || isNaN(leaveEndDate.getTime())) {
    throw new Error("Invalid date format provided");
  }

  let holidayCount = 0;
  const holidayDates = new Set(); // To avoid counting the same date multiple times

  try {
    // Query non-recurring active holidays that fall within the leave period
    const nonRecurringHolidays = await Holiday.find({
      recurring: false,
      isActive: true,
      date: {
        $gte: leaveStartDate,
        $lte: leaveEndDate,
      },
    }).lean();

    // Add non-recurring holidays to the set
    nonRecurringHolidays.forEach((holiday) => {
      const holidayDateStr = new Date(holiday.date).toDateString();
      holidayDates.add(holidayDateStr);
    });

    // Get all recurring active holidays
    const recurringHolidays = await Holiday.find({
      recurring: true,
      isActive: true,
    }).lean();

    // Check each recurring holiday
    for (const holiday of recurringHolidays) {
      const holidayDate = new Date(holiday.date);

      // For each day in the leave period
      for (
        let currentDate = new Date(leaveStartDate);
        currentDate <= leaveEndDate;
        currentDate.setDate(currentDate.getDate() + 1)
      ) {
        // Compare month and day for recurring holidays
        if (
          currentDate.getMonth() === holidayDate.getMonth() &&
          currentDate.getDate() === holidayDate.getDate()
        ) {
          const currentDateStr = currentDate.toDateString();
          holidayDates.add(currentDateStr);
        }
      }
    }

    return holidayDates.size;
  } catch (error) {
    console.error("Error counting holidays:", error);
    throw error;
  }
};

exports.isWorkingWeekend = async (date) => {
  const startOfDay = new Date(date);
  // startOfDay.setHours(0, 0, 0, 0);

  const workingWeekend = await WorkingWeekend.findOne({
    date: startOfDay,
    status: true,
  }).lean();
  return !!workingWeekend;
};

// Calculate working days excluding weekends and holidays
exports.calculateWorkingDays = async (
  fromDate,
  toDate,
  fromPeriod,
  toPeriod
) => {
  const moment = require("moment"); // Assuming moment is available

  const start = moment(fromDate);
  const end = moment(toDate);

  if (!start.isValid() || !end.isValid()) {
    throw new Error("Invalid date format provided");
  }

  const dayDiff = end.diff(start, "days");

  // Handle single day leave
  if (dayDiff === 0) {
    const leaveDate = new Date(fromDate);
    const dayOfWeek = leaveDate.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    // Check if it's a holiday
    const holidayCount = await exports.countHolidaysInLeavePeriod(
      fromDate,
      toDate
    );
    const isHoliday = holidayCount > 0;

    if (isWeekend || isHoliday) {
      return {
        totalDays: fromPeriod === "AM" && toPeriod === "PM" ? 1 : 0.5,
        weekendDays: isWeekend
          ? fromPeriod === "AM" && toPeriod === "PM"
            ? 1
            : 0.5
          : 0,
        holidayDays: isHoliday
          ? fromPeriod === "AM" && toPeriod === "PM"
            ? 1
            : 0.5
          : 0,
        workingDays: 0,
      };
    } else {
      const totalDays = fromPeriod === "AM" && toPeriod === "PM" ? 1 : 0.5;
      return {
        totalDays: totalDays,
        weekendDays: 0,
        holidayDays: 0,
        workingDays: totalDays,
      };
    }
  }

  // Handle multi-day leave by counting day by day
  let workingDays = 0;
  let weekendDays = 0;
  let holidayDays = 0;
  let totalDays = 0;

  // Iterate through each day in the range
  let currentDate = new Date(fromDate);
  const endDate = new Date(toDate);

  while (currentDate <= endDate) {
    const dayOfWeek = currentDate.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    const currentDateStr = currentDate.toISOString().split("T")[0];

    const holidayCount = await exports.countHolidaysInLeavePeriod(
      currentDateStr,
      currentDateStr
    );
    const isHoliday = holidayCount > 0;

    const isFirstDay = currentDate.getTime() === new Date(fromDate).getTime();
    const isLastDay = currentDate.getTime() === endDate.getTime();

    let dayValue = 1;
    if (isFirstDay && isLastDay) {
      dayValue = fromPeriod === "AM" && toPeriod === "PM" ? 1 : 0.5;
    } else if (isFirstDay) {
      dayValue = fromPeriod === "PM" ? 0.5 : 1;
    } else if (isLastDay) {
      dayValue = toPeriod === "AM" ? 0.5 : 1;
    }
    const weekendOverride = isWeekend
      ? await exports.isWorkingWeekend(currentDate)
      : false;

    totalDays += dayValue;

    if (isHoliday) {
      holidayDays += dayValue;
    } else if (isWeekend && !weekendOverride) {
      weekendDays += dayValue;
    } else {
      workingDays += dayValue;
    }

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return {
    totalDays: totalDays,
    weekendDays: weekendDays,
    holidayDays: holidayDays,
    workingDays: workingDays,
  };
};

exports.calculateHoursWorked = (clockIn, clockOut) => {
  if (
    !clockIn ||
    !clockOut ||
    !Array.isArray(clockIn) ||
    !Array.isArray(clockOut)
  )
    return 0;
  if (clockIn.length === 0 || clockOut.length === 0) return 0;

  let totalHours = 0;
  const minLength = Math.min(clockIn.length, clockOut.length);

  for (let i = 0; i < minLength; i++) {
    if (clockIn[i] && clockOut[i]) {
      const diffMs = clockOut[i] - clockIn[i];
      const diffHrs = diffMs / (1000 * 60 * 60);
      totalHours += diffHrs;
    }
  }

  return totalHours;
};

exports.calculateTotalBreakTime = (breaks) => {
  let totalBreakMinutes = 0;

  breaks.forEach((breakItem) => {
    if (breakItem.breakStart && breakItem.breakEnd) {
      const breakDuration = breakItem.breakEnd - breakItem.breakStart;
      totalBreakMinutes += breakDuration / (1000 * 60);
    }
  });

  return Math.round(totalBreakMinutes);
};

exports.calculateMonthlyStats = (monthlyRecord) => {
  const workdays = monthlyRecord.filter(
    (record) => record.status !== "Weekend"
  ).length;
  const present = monthlyRecord.filter(
    (record) => record.status === "Present"
  ).length;
  const absent = monthlyRecord.filter(
    (record) => record.status === "Absent"
  ).length;
  const leave = monthlyRecord.filter(
    (record) => record.status === "Leave"
  ).length;

  return {
    totalWorkdays: workdays,
    present,
    absent,
    leave,
    presentPercentage:
      workdays > 0 ? Math.round((present / workdays) * 100) : 0,
  };
};

exports.formatHours = (totalMinutes) => {
  const totalHours = totalMinutes / 60;
  const hours = Math.floor(totalHours);
  const minutes = Math.floor((totalHours - hours) * 60);
  return `${hours}h ${minutes}m`;
};

exports.formatDate = (date) => {
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  return `${months[date.getMonth()]} ${String(date.getDate()).padStart(
    2,
    "0"
  )}, ${date.getFullYear()}`;
};

exports.getDayName = (date) => {
  const days = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];

  return days[date.getDay()];
};

exports.recalculateAllUserLeaves = async (userId) => {
  const employee = await Employee.findOne({ userId });
  if (!employee) {
    throw new Error("Employee not found");
  }

  // Helper function to add unpaid leaves to employee record
  const addUnpaidLeave = (leave, unpaidDays) => {
    if (unpaidDays > 0) {
      const end = moment(leave.toDate);
      const existingUnpaidLeave = employee.unpaidLeaves.find(
        (ul) => ul.month === end.month() + 1 && ul.year === end.year()
      );
      if (existingUnpaidLeave) {
        existingUnpaidLeave.totalLeave += unpaidDays;
      } else {
        employee.unpaidLeaves.push({
          month: end.month() + 1,
          year: end.year(),
          totalLeave: unpaidDays,
        });
      }
    }
  };
  // Get all approved/pending leaves for this user from current month onwards
  const currentDate = new Date();
  currentDate.setUTCHours(0, 0, 0, 0);

  const allLeaves = await Leave.find({
    userId,
    status: { $in: ["Pending", "Approved"] },
    fromDate: { $gte: currentDate },
  }).sort({ fromDate: 1 }); // Sort by date ascending

  // Reset employee leave balances to original state
  const originalAvailableLeaves =
    employee.availableLeaves +
    allLeaves.reduce(
      (sum, leave) => sum + (leave.paidLeave - leave.futureLeaveUsed),
      0
    );

  employee.availableLeaves = originalAvailableLeaves;
  employee.futureLeaves = 0;
  employee.unpaidLeaves = [];

  let remainingAvailableLeaves = originalAvailableLeaves;
  let currentMonth = currentDate.getMonth();
  let currentYear = currentDate.getFullYear();

  // NEW LOGIC: Handle joining month policy and mark leaves for processing
  const joiningDate = employee.dateOfJoining;
  const processedByJoiningPolicy = new Set(); // Track leaves processed by joining policy

  if (joiningDate) {
    const joining = moment(joiningDate);

    // Process leaves that fall under joining month policy
    for (let leave of allLeaves) {
      const leaveFrom = moment(leave.fromDate);
      const { workingDays } = await exports.calculateWorkingDays(
        leave.fromDate,
        leave.toDate,
        leave.fromPeriod,
        leave.toPeriod
      );
      leave.days = workingDays;

      // Check if leave is in joining month and year
      const isJoiningMonth =
        leaveFrom.month() === joining.month() &&
        leaveFrom.year() === joining.year();

      if (isJoiningMonth) {
        // All leaves in joining month are unpaid
        leave.paidLeave = 0;
        leave.unpaidLeave = workingDays;
        leave.futureLeaveUsed = 0;

        // Add to unpaid leaves tracking
        addUnpaidLeave(leave, workingDays);
        await leave.save();
        processedByJoiningPolicy.add(leave._id.toString());
        continue; // Skip normal processing for this leave
      }

      // If joining date is after 14th, then both joining and next month leaves are unpaid
      if (joining.date() > 14) {
        const leaveMonth = leaveFrom.month();
        const leaveYear = leaveFrom.year();
        const joiningMonth = joining.month();
        const joiningYear = joining.year();

        // Check if leave is in joining month or next month
        const isNextMonth =
          (leaveMonth === joiningMonth + 1 && leaveYear === joiningYear) ||
          (joiningMonth === 11 &&
            leaveMonth === 0 &&
            leaveYear === joiningYear + 1);

        if (isNextMonth) {
          // All leaves in next month after joining (when joined after 14th) are unpaid
          leave.paidLeave = 0;
          leave.unpaidLeave = workingDays;
          leave.futureLeaveUsed = 0;

          // Add to unpaid leaves tracking
          addUnpaidLeave(leave, workingDays);
          await leave.save();
          processedByJoiningPolicy.add(leave._id.toString());
          continue; // Skip normal processing for this leave
        }
      }
    }
  }

  // Get leaves that weren't processed by joining month policy
  const leavesToProcess = allLeaves.filter(
    (leave) => !processedByJoiningPolicy.has(leave._id.toString())
  );

  // Separate current/past month leaves from future month leaves for prioritization
  const currentPastLeaves = [];
  const futureLeaves = [];

  leavesToProcess.forEach((leave) => {
    const leaveMonth = new Date(leave.toDate).getMonth();
    const leaveYear = new Date(leave.toDate).getFullYear();

    const isCurrentOrPastMonth =
      leaveYear < currentYear ||
      (leaveYear === currentYear && leaveMonth <= currentMonth);

    if (isCurrentOrPastMonth) {
      currentPastLeaves.push(leave);
    } else {
      futureLeaves.push(leave);
    }
  });

  // Process current/past month leaves first (PRIORITY)
  for (let leave of currentPastLeaves) {
    const { workingDays } = await exports.calculateWorkingDays(
      leave.fromDate,
      leave.toDate,
      leave.fromPeriod,
      leave.toPeriod
    );
    leave.days = workingDays;
    let days = leave.days;
    let paidLeave = 0;
    let unpaidLeave = 0;
    let futureLeaveUsed = 0;

    if (remainingAvailableLeaves >= days) {
      // All days can be paid from available leaves
      paidLeave = days;
      remainingAvailableLeaves -= days; // e.g., 5-2=3 available remaining
    } else {
      // Use all remaining available leaves
      paidLeave = remainingAvailableLeaves;
      unpaidLeave = days - remainingAvailableLeaves; // remaining days become unpaid
      remainingAvailableLeaves = 0;

      // Add unpaid leaves using helper function
      addUnpaidLeave(leave, unpaidLeave);
    }

    // Update leave record
    leave.paidLeave = paidLeave;
    leave.unpaidLeave = unpaidLeave;
    leave.futureLeaveUsed = futureLeaveUsed;
    await leave.save();
  }

  // Process future month leaves (AFTER current/past months)
  for (let leave of futureLeaves) {
    const end = moment(leave.toDate);
    const { workingDays } = await exports.calculateWorkingDays(
      leave.fromDate,
      leave.toDate,
      leave.fromPeriod,
      leave.toPeriod
    );
    leave.days = workingDays;
    let days = leave.days;
    let paidLeave = 0;
    let unpaidLeave = 0;
    let futureLeaveUsed = 0;
    let remainingDays = days;

    // Use remaining available leaves first
    if (remainingAvailableLeaves >= remainingDays) {
      // All days can be paid from available leaves
      paidLeave = remainingDays;
      remainingAvailableLeaves -= remainingDays;
      remainingDays = 0;
    } else {
      // Use all remaining available leaves
      paidLeave = remainingAvailableLeaves;
      remainingDays -= remainingAvailableLeaves;
      remainingAvailableLeaves = 0;

      // Calculate future leave credits for remaining days
      const endDateStr = end.format("YYYY-MM-DD");
      const earnLeave = employee.earnLeave || 1.25;
      // const earnLeave = 1; // Default to 1 if not set
      const monthDiff = calculateCreditLeaves(
        earnLeave,
        endDateStr,
        employee.dateOfJoining
      );

      if (monthDiff > 0 && monthDiff > employee.futureLeaves) {
        let creditDays = monthDiff - employee.futureLeaves;
        if (creditDays >= remainingDays) {
          // All remaining days can be covered by future credits
          employee.futureLeaves += remainingDays;
          futureLeaveUsed = remainingDays;
          paidLeave += remainingDays; // e.g., 3 remaining available + 2 future = 5 paid
          remainingDays = 0;
        } else {
          // Use all available future credits
          employee.futureLeaves += creditDays;
          futureLeaveUsed = creditDays;
          paidLeave += creditDays;
          remainingDays -= creditDays; // e.g., 7-5 = 2 unpaid
        }
      }

      // Any remaining days are unpaid - use helper function
      if (remainingDays > 0) {
        unpaidLeave = remainingDays;
        addUnpaidLeave(leave, unpaidLeave);
      }
    }

    // Update leave record
    leave.paidLeave = paidLeave;
    leave.unpaidLeave = unpaidLeave;
    leave.futureLeaveUsed = futureLeaveUsed;
    await leave.save();
  }

  // Update employee with final calculations - THIS IS CRUCIAL
  employee.availableLeaves = remainingAvailableLeaves;
  await employee.save(); // This saves all the unpaid leaves accumulated above

  return { success: true, message: "Leaves recalculated successfully" };
};
