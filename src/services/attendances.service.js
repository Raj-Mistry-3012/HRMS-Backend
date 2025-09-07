const Attendance = require("../models/attendances.model");
const { serviceHandler } = require("../utils/asyncHandler");
const User = require("../models/users.model");
const Employee = require("../models/employees.model");
const { DateTime } = require("luxon");
const Holiday = require("../models/holidays.model");
const PDFDocument = require("pdfkit");
const {
  calculateTotalBreakTime,
  calculateHoursWorked,
  formatHours,
  calculateMonthlyStats,
  formatDate,
  getDayName,
} = require("../utils/common");
const { sendNotification } = require("../utils/notification");

exports.clockInService = serviceHandler(async (userId) => {
  if (!userId) {
    return {
      success: false,
      statusCode: 400,
      message: "User ID is required",
    };
  }

  const user = await User.findById(userId);
  if (!user) {
    return { success: false, statusCode: 404, message: "User not found" };
  }

  // Use UTC for all date operations
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const now = new Date(); // Current time for clockIn

  // Query for attendance in UTC
  let attendance = await Attendance.findOne({
    userId,
    date: {
      $gte: new Date(
        Date.UTC(
          today.getUTCFullYear(),
          today.getUTCMonth(),
          today.getUTCDate()
        )
      ),
      $lt: new Date(
        Date.UTC(
          today.getUTCFullYear(),
          today.getUTCMonth(),
          today.getUTCDate() + 1
        )
      ),
    },
  });

  if (attendance) {
    if (
      (attendance.clockIn && attendance.clockIn.length === 0) ||
      (attendance.clockIn &&
        attendance.clockOut &&
        attendance.clockIn.length === attendance.clockOut.length)
    ) {
      attendance.clockIn.push(now);
      attendance.status = attendance.status === "Absent" ? "Present" : attendance.status;
    } else {
      return {
        success: false,
        statusCode: 400,
        message: "User has already clocked in today",
      };
    }
  } else {
    attendance = new Attendance({
      userId,
      date: today, // Store date as start of day in UTC
      clockIn: [now],
      status: "Present",
      breaks: [],
      currentBreakStatus: "working",
    });
  }

  await attendance.save();

  const users = await User.find({
    role: { $in: ["hr", "admin"] },
    status: true,
  });
  const userIds = users.map((user) => user._id.toString());

  sendNotification(userIds, {
    type: "attendance",
    message: "User has clocked in",
  });

  return {
    success: true,
    statusCode: 200,
    data: attendance,
  };
});

exports.startBreakService = serviceHandler(async (userId) => {
  if (!userId) {
    return {
      success: false,
      statusCode: 400,
      message: "User ID is required",
    };
  }

  const user = await User.findById(userId);
  if (!user) {
    return { success: false, statusCode: 404, message: "User not found" };
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const now = new Date();

  const attendance = await Attendance.findOne({
    userId,
    date: today,
  });

  if (!attendance) {
    return {
      success: false,
      statusCode: 400,
      message: "User has not clocked in today",
    };
  }

  if (attendance.clockIn.length === 0) {
    return {
      success: false,
      statusCode: 400,
      message: "User has not clocked in today",
    };
  }

  if (attendance.clockIn.length === attendance.clockOut.length) {
    return {
      success: false,
      statusCode: 400,
      message: "User has already clocked out today",
    };
  }

  if (attendance.currentBreakStatus === "on_break") {
    return {
      success: false,
      statusCode: 400,
      message: "User is already on break",
    };
  }

  attendance.breaks.push({
    breakStart: now,
  });
  attendance.currentBreakStatus = "on_break";

  await attendance.save();

  return {
    success: true,
    statusCode: 200,
    message: "Break started successfully",
    data: attendance,
  };
});

exports.endBreakService = serviceHandler(async (userId) => {
  if (!userId) {
    return {
      success: false,
      statusCode: 400,
      message: "User ID is required",
    };
  }

  const user = await User.findById(userId);
  if (!user) {
    return { success: false, statusCode: 404, message: "User not found" };
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const now = new Date();

  const attendance = await Attendance.findOne({
    userId,
    date: today,
  });

  if (!attendance) {
    return {
      success: false,
      statusCode: 400,
      message: "User has not clocked in today",
    };
  }

  if (attendance.clockIn.length === 0) {
    return {
      success: false,
      statusCode: 400,
      message: "User has not clocked in today",
    };
  }

  if (attendance.clockIn.length === attendance.clockOut.length) {
    return {
      success: false,
      statusCode: 400,
      message: "User has already clocked out today",
    };
  }

  if (attendance.currentBreakStatus !== "on_break") {
    return {
      success: false,
      statusCode: 400,
      message: "User is not currently on break",
    };
  }

  // Find the latest break without an end time and end it
  const currentBreak = attendance.breaks[attendance.breaks.length - 1];
  if (currentBreak && !currentBreak.breakEnd) {
    currentBreak.breakEnd = now;
  }

  // Calculate total break time
  attendance.totalBreakTime = formatHours(calculateTotalBreakTime(attendance.breaks));
  attendance.currentBreakStatus = "working";

  await attendance.save();

  return {
    success: true,
    statusCode: 200,
    message: "Break ended successfully",
    data: attendance,
  };
});

exports.clockOutService = serviceHandler(async (userId, logs) => {
  if (!userId) {
    return {
      success: false,
      statusCode: 400,
      message: "User ID is required",
    };
  }

  const user = await User.findById(userId);
  if (!user) {
    return { success: false, statusCode: 404, message: "User not found" };
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const now = new Date();

  const attendance = await Attendance.findOne({
    userId,
    date: today,
  });

  if (!attendance) {
    return {
      success: false,
      statusCode: 400,
      message: "User has not clocked in today",
    };
  }

  if (attendance.clockIn.length === 0) {
    return {
      success: false,
      statusCode: 400,
      message: "User has not clocked in today",
    };
  }

  if (attendance.clockIn.length <= attendance.clockOut.length) {
    return {
      success: false,
      statusCode: 400,
      message: "User has already clocked out today",
    };
  }
  if (attendance.currentBreakStatus === "on_break") {
    const currentBreak = attendance.breaks[attendance.breaks.length - 1];
    if (currentBreak && !currentBreak.breakEnd) {
      currentBreak.breakEnd = now;
    }
  }

  if (logs) {
    attendance.dailyLogs = logs;
  }

  attendance.clockOut.push(now);

  const totalBreakMinutes = calculateTotalBreakTime(attendance.breaks);
  const totalHours = calculateHoursWorked(
    attendance.clockIn,
    attendance.clockOut
  );

  const actualWorkingMinutes = totalHours * 60 - totalBreakMinutes;
  attendance.hoursWorked = formatHours(actualWorkingMinutes);
  attendance.totalBreakTime = formatHours(totalBreakMinutes);

  attendance.currentBreakStatus = "working";

  await attendance.save();

  const users = await User.find({
    role: { $in: ["hr", "admin"] },
    status: true,
  });
  const userIds = users.map((user) => user._id.toString());

  sendNotification(userIds, {
    type: "attendance",
    message: "User has clocked in",
  });

  return {
    success: true,
    statusCode: 200,
    data: attendance,
  };
});

exports.getAttendanceService = serviceHandler(async (req) => {
  const { userId } = req.params;
  const { month, year } = req.query;
  if (!userId) {
    return {
      success: false,
      statusCode: 400,
      message: "User ID is required",
    };
  }

  // Use UTC for all date operations
  const currentDate = new Date();
  currentDate.setUTCHours(0, 0, 0, 0);

  const targetMonth = month ? parseInt(month) - 1 : currentDate.getUTCMonth(); // 0-indexed
  const targetYear = year ? parseInt(year) : currentDate.getUTCFullYear();

  if (isNaN(targetMonth) || targetMonth < 0 || targetMonth > 11) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid month",
    };
  }

  if (isNaN(targetYear)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid year",
    };
  }

  const startDate = new Date(Date.UTC(targetYear, targetMonth, 1));
  startDate.setUTCHours(0, 0, 0, 0);

  const endDate = new Date(Date.UTC(targetYear, targetMonth + 1, 0));
  endDate.setUTCHours(23, 59, 59, 999);

  const limitDate = new Date(
    Math.min(endDate.getTime(), currentDate.getTime())
  );
  limitDate.setUTCHours(23, 59, 59, 999);

  const user = await User.findById(userId);
  if (!user) {
    return { success: false, statusCode: 404, message: "User not found" };
  }

  const employee = await Employee.findOne({ userId });
  if (!employee) {
    return {
      success: false,
      statusCode: 404,
      message: "Employee not found",
    };
  }

  let joiningDate = null;
  if (employee.dateOfJoining) {
    joiningDate = new Date(employee.dateOfJoining);
    joiningDate.setUTCHours(0, 0, 0, 0);

    if (joiningDate > endDate) {
      return {
        success: false,
        statusCode: 404,
        message:
          "No attendance data found. Selected month is before date of joining.",
      };
    }
  }

  const holidays = await Holiday.find({
    date: { $gte: startDate, $lte: limitDate },
  });

  const holidayDates = holidays.map((holiday) => holiday.date.getUTCDate());

  const attendanceRecords = await Attendance.find({
    userId,
    date: { $gte: startDate, $lte: limitDate },
  }).sort({ date: 1 });

  const daysInMonth = limitDate.getUTCDate();
  const allDates = [];

  let startDay = 1;
  if (joiningDate && joiningDate > startDate) {
    startDay = joiningDate.getUTCDate();
  }

  for (let i = startDay; i <= daysInMonth; i++) {
    const currentDate = new Date(Date.UTC(targetYear, targetMonth, i));
    const dayOfWeek = currentDate.getUTCDay();
    const isWeekendDay = dayOfWeek === 0 || dayOfWeek === 6;
    const isHoliday = holidayDates.includes(i);

    if (!isWeekendDay && !isHoliday) {
      allDates.push({
        date: currentDate,
        formattedDate: formatDate(currentDate),
        day: getDayName(currentDate),
        status: "Absent",
        clockIn: null,
        clockOut: null,
        workingHours: null,
        totalBreak: null,
        dailyLogs: null,
      });
    }
  }

  const monthlyRecord = allDates.map((dateInfo) => {
    const record = attendanceRecords.find(
      (record) => record.date.getUTCDate() === dateInfo.date.getUTCDate()
    );
    if (record) {
      return {
        _id: record._id,
        date: dateInfo.formattedDate,
        day: dateInfo.day,
        status: dateInfo.isWeekend ? "Weekend" : record.status,
        clockIn: record.clockIn,
        clockOut: record.clockOut,
        breaks: record.breaks,
        workingHours: record.hoursWorked,
        totalBreak: record.totalBreakTime,
        dailyLogs: record.dailyLogs,
      };
    } else {
      return {
        date: dateInfo.formattedDate,
        day: dateInfo.day,
        status: dateInfo.isWeekend ? "Weekend" : "Absent",
        clockIn: [],
        clockOut: [],
        breaks: [],
        workingHours: null,
        totalBreak: null,
        dailyLogs: null,
      };
    }
  });

  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  const summary = calculateMonthlyStats(monthlyRecord);
  monthlyRecord.sort((a, b) => {
    const dateA = new Date(a.date);
    const dateB = new Date(b.date);
    return dateB - dateA;
  });

  return {
    success: true,
    statusCode: 200,
    data: {
      monthlyRecord,
      summary,
      month: monthNames[targetMonth],
      year: targetYear,
    },
  };
});

exports.getTodayClockInDataService = serviceHandler(async (req) => {
  const { userId } = req.params;

  // Use UTC for today
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const startOfDay = new Date(today);
  startOfDay.setUTCHours(0, 0, 0, 0);

  const endOfDay = new Date(today);
  endOfDay.setUTCHours(23, 59, 59, 999);

  const holiday = await Holiday.findOne({
    date: {
      $gte: startOfDay,
      $lte: endOfDay,
    },
  });

  if (holiday) {
    return {
      success: false,
      statusCode: 400,
      message: "Today is a holiday",
    };
  }

  const attendance = await Attendance.findOne({
    userId,
    date: {
      $gte: startOfDay,
      $lte: endOfDay,
    },
  });

  const employee = await Employee.findOne({ userId, status: true }).select(
    "isTaskMandatory"
  );
  if (!employee) {
    return {
      success: false,
      statusCode: 404,
      message: "Employee not found",
    };
  }

  const data = {
    ...attendance.toObject(),
    ...employee?.toObject(),
  };

  if (!attendance) {
    return {
      success: false,
      statusCode: 404,
      message: "Attendance not found for today",
    };
  }

  return {
    success: true,
    statusCode: 200,
    data: data,
  };
});

exports.getMonthlyAttendanceService = serviceHandler(async (req) => {
  const month = req.query.month;
  const year = req.query.year;
  const targetMonth = month ? parseInt(month) - 1 : new Date().getUTCMonth();
  const targetYear = year ? parseInt(year) : new Date().getUTCFullYear();

  const startDate = new Date(Date.UTC(targetYear, targetMonth, 1));
  startDate.setUTCHours(0, 0, 0, 0);

  const endDate = new Date(Date.UTC(targetYear, targetMonth + 1, 0));
  endDate.setUTCHours(23, 59, 59, 999);

  let totalWorkingDays = 0;
  for (
    let d = new Date(startDate);
    d <= endDate;
    d.setUTCDate(d.getUTCDate() + 1)
  ) {
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) {
      totalWorkingDays++;
    }
  }

  const attendance = await Attendance.aggregate([
    {
      $match: {
        date: {
          $gte: startDate,
          $lte: endDate,
        },
      },
    },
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
      $group: {
        _id: "$userId",
        employeeName: { $first: "$user.fullName" },
        presentDays: {
          $sum: { $cond: [{ $eq: ["$status", "Present"] }, 1, 0] },
        },
        absentDays: {
          $sum: { $cond: [{ $eq: ["$status", "Absent"] }, 1, 0] },
        },
        leaveDays: {
          $sum: { $cond: [{ $eq: ["$status", "Leave"] }, 1, 0] },
        },
        workingHours: {
          $sum: {
            $cond: {
              if: {
                $and: [
                  { $gt: [{ $size: "$clockIn" }, 0] },
                  { $gt: [{ $size: "$clockOut" }, 0] },
                  { $eq: [{ $size: "$clockIn" }, { $size: "$clockOut" }] },
                ],
              },
              then: {
                $divide: [
                  {
                    $sum: {
                      $map: {
                        input: { $range: [0, { $size: "$clockIn" }] },
                        as: "index",
                        in: {
                          $subtract: [
                            { $arrayElemAt: ["$clockOut", "$$index"] },
                            { $arrayElemAt: ["$clockIn", "$$index"] },
                          ],
                        },
                      },
                    },
                  },
                  1000 * 60 * 60,
                ],
              },
              else: 0,
            },
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        employeeName: 1,
        presentDays: 1,
        absentDays: 1,
        leaveDays: 1,
        workingHours: 1,
        attendancePercentage: {
          $multiply: [{ $divide: ["$presentDays", totalWorkingDays] }, 100],
        },
      },
    },
    {
      $sort: {
        workingHours: -1,
      },
    },
  ]);

  if (!attendance || attendance.length === 0) {
    return {
      success: false,
      statusCode: 404,
      message: "No attendance records found for the specified month",
    };
  }

  const formattedAttendance = attendance.map((record) => {
    const hours = Math.floor(record.workingHours);
    const minutes = Math.floor((record.workingHours - hours) * 60);

    return {
      ...record,
      workingHours: `${hours}h ${minutes}m`,
      attendancePercentage: `${Math.round(record.attendancePercentage)}%`, // Round to nearest integer
    };
  });

  return {
    success: true,
    statusCode: 200,
    data: formattedAttendance,
  };
});

exports.getDailyAttendanceService = serviceHandler(async (req) => {
  const isAdminHR = req.user?.role === "admin" || req.user?.role === "hr";
  let isManager = false;
  let userId = []
  if (!isAdminHR) {
    const employeeUnderMe = await Employee.find({
      managerId: req.user?._id,
      status: true
    }).select("userId");
    isManager = employeeUnderMe ? true : false;
    if (!isManager) {
      return {
        success: false,
        statusCode: 403,
        message: "You are not authorized to access this resource",
      };
    } else {
      employeeUnderMe.map((emp) => {
        userId.push(emp.userId)
      })
    }
  }
  const queryDate = req?.query?.date ? new Date(req.query.date) : new Date();
  const today = new Date();
  const targetDateUTC = new Date(
    Date.UTC(
      queryDate.getUTCFullYear(),
      queryDate.getUTCMonth(),
      queryDate.getUTCDate()
    )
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
  const formattedDate = localTargetDate.toISO();

  const holiday = await Holiday.findOne({
    date: {
      $gte: targetDateUTC,
      $lte: endDateUTC,
    },
  });

  const isHoliday = holiday ? true : false;

  const dayOfWeek = localTargetDate.weekday;
  const isWeekend = dayOfWeek === 6 || dayOfWeek === 7;

  const isFutureDate = targetDateUTC > new Date();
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
        dateOfJoining: { $lte: today },
        "user.role": { $nin: ["hr", "admin"] },
        "user.status": true,
      },
    },
    {
      $count: "totalEmployeesForAttendance",
    },
  ]);

  const totalEmployeesForAttendance =
    totalEmployees.length > 0
      ? totalEmployees[0].totalEmployeesForAttendance
      : 0;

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
      $lookup: {
        from: "users",
        localField: "userId",
        foreignField: "_id",
        as: "user",
      },
    },
    // Only filter by userId array if not admin/hr
    ...(!isAdminHR
      ? [
        {
          $match: {
            "user._id": { $in: userId },
          },
        },
      ]
      : []),
    {
      $unwind: "$user",
    },
    {
      $project: {
        _id: 0,
        employeeName: "$user.fullName",
        status: 1,
        clockIn: 1,
        clockOut: 1,
        workingHours: "$hoursWorked",
        totalBreakTime: 1,
        breaks: 1,
        dailyLogs: 1,
        date: 1,
      },
    },
    {
      $addFields: {
        sortOrder: {
          $switch: {
            branches: [
              {
                case: { $eq: ["$status", "Present"] },
                then: 1,
              },
              {
                case: { $eq: ["$status", "Half-Day"] },
                then: 2,
              },
              {
                case: { $eq: ["$status", "Leave"] },
                then: 3,
              },
            ],
            default: 4,
          },
        },
      },
    },
    {
      $sort: {
        sortOrder: 1,
        clockIn: -1,
      },
    },
  ]);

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
    }
  });

  const recordedEmployeeCount = attendanceRecords.length;
  const missingRecords = totalEmployeesForAttendance - recordedEmployeeCount;

  // On weekends, don't count missing records as absent
  if (!isWeekend) {
    absentCount += missingRecords;
  }

  // Calculate percentages
  let presentPercentage, absentPercentage, leavePercentage;

  if (isWeekend || isFutureDate || isHoliday) {
    const totalRecorded = recordedEmployeeCount || 1;
    presentPercentage =
      recordedEmployeeCount > 0
        ? Math.round((presentCount / totalRecorded) * 100)
        : 0;
    absentPercentage = 0;
    leavePercentage =
      recordedEmployeeCount > 0
        ? Math.round((leaveCount / totalRecorded) * 100)
        : 0;
  } else {
    presentPercentage = Math.round(
      (presentCount / totalEmployeesForAttendance) * 100
    );
    absentPercentage = Math.round(
      (absentCount / totalEmployeesForAttendance) * 100
    );
    leavePercentage = Math.round(
      (leaveCount / totalEmployeesForAttendance) * 100
    );
  }

  return {
    success: true,
    statusCode: 200,
    data: {
      date: formattedDate,
      totalEmployeesForAttendance,
      isWeekend,
      isHoliday,
      stats: {
        present: {
          count: presentCount,
          percentage: presentPercentage,
        },
        absent: {
          count: absentCount,
          percentage: absentPercentage,
        },
        leave: {
          count: leaveCount,
          percentage: leavePercentage,
        },
      },
      employeeRecords: attendanceRecords,
    },
  };
});

// exports.getDailyAttendancePDFService = serviceHandler(async (req) => {
//   // Parse query date, default to today if not provided
//   const queryDate = req?.query?.date ? new Date(req.query.date) : new Date();

//   // Validate queryDate
//   if (isNaN(queryDate.getTime())) {
//     return {
//       success: false,
//       statusCode: 400,
//       message: 'Invalid date format provided in query',
//     };
//   }

//   // Use local date for targetDate
//   const targetDate = new Date(
//     queryDate.getFullYear(),
//     queryDate.getMonth(),
//     queryDate.getDate(),
//     0, 0, 0, 0
//   );

//   const endDate = new Date(targetDate);
//   endDate.setHours(23, 59, 59, 999);

//   // Call through exports object
//   const dailyAttendanceResponse = await exports.getDailyAttendanceService({
//     params: req.params,
//     query: req.query,
//   });

//   if (!dailyAttendanceResponse.success) {
//     return dailyAttendanceResponse;
//   }

//   const { date, totalEmployees, stats, employeeRecords } = dailyAttendanceResponse.data;

//   const doc = new PDFDocument({ size: 'A4', margin: 50 });
//   let buffers = [];
//   doc.on('data', buffers.push.bind(buffers));
//   doc.on('end', () => {});

//   // Header
//   doc.fontSize(20).text('Daily Attendance Report', { align: 'center' });

//   // Format the date for display using targetDate to ensure local timezone
//   const formattedDate = targetDate.toLocaleDateString('en-CA', {
//     year: 'numeric',
//     month: '2-digit',
//     day: '2-digit',
//     timeZone: 'UTC' // Force UTC to match input date exactly
//   }); // Outputs YYYY-MM-DD (e.g., 2025-05-07)
//   doc.fontSize(12).text(`Date: ${formattedDate}`, { align: 'center' });
//   doc.moveDown();

//   // Stats
//   doc.fontSize(14).text('Summary', { underline: true });
//   doc.fontSize(12);
//   doc.text(`Total Employees: ${totalEmployees}`);
//   doc.text(`Present: ${stats.present.count} (${stats.present.percentage}%)`);
//   doc.text(`Absent: ${stats.absent.count} (${stats.absent.percentage}%)`);
//   doc.text(`Leave: ${stats.leave.count} (${stats.leave.percentage}%)`);
//   doc.moveDown();

//   // Table Header
//   doc.fontSize(12).text('Employee Records', { underline: true });
//   const tableTop = doc.y + 10;
//   const col1 = 50, col2 = 200, col3 = 300, col4 = 400, col5 = 500;
//   doc.fontSize(10);
//   doc.text('Employee', col1, tableTop);
//   doc.text('Status', col2, tableTop);
//   doc.text('Clock In', col3, tableTop);
//   doc.text('Clock Out', col4, tableTop);
//   doc.text('Hours Worked', col5, tableTop);
//   doc.moveTo(col1, tableTop + 15).lineTo(550, tableTop + 15).stroke();

//   // Table Rows
//   let y = tableTop + 25;
//   employeeRecords.forEach((record) => {
//     doc.text(record.employeeName, col1, y);
//     doc.text(record.status, col2, y);
//     doc.text(record.clockIn ? new Date(record.clockIn).toLocaleTimeString() : '--:--', col3, y);
//     doc.text(record.clockOut ? new Date(record.clockOut).toLocaleTimeString() : '--:--', col4, y);
//     doc.text(record.hoursWorked || '--', col5, y);
//     y += 20;
//   });

//   doc.end();

//   return new Promise((resolve) => {
//     doc.on('end', () => {
//       resolve({
//         success: true,
//         statusCode: 200,
//         data: Buffer.concat(buffers),
//         message: 'Daily attendance PDF generated successfully',
//       });
//     });
//   });
// });

exports.getDailyAttendancePDFService = serviceHandler(async (req) => {
  // Parse query date, default to today if not provided
  let queryDate;
  if (req?.query?.date) {
    // Parse the date string in YYYY-MM-DD format
    const dateParts = req.query.date
      .split("-")
      .map((part) => parseInt(part, 10));
    if (dateParts.length !== 3) {
      return {
        success: false,
        statusCode: 400,
        message: "Invalid date format. Use YYYY-MM-DD",
      };
    }
    // Create date in UTC to avoid timezone issues (month is 0-indexed)
    queryDate = new Date(
      Date.UTC(dateParts[0], dateParts[1] - 1, dateParts[2])
    );
  } else {
    // For current date, get UTC date components
    const now = new Date();
    queryDate = new Date(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
    );
  }

  // Validate queryDate
  if (isNaN(queryDate.getTime())) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid date provided in query",
    };
  }

  // Get date string in YYYY-MM-DD format for consistency
  const dateString = queryDate.toISOString().split("T")[0];

  // Call through exports object with the properly formatted date
  const dailyAttendanceResponse = await exports.getDailyAttendanceService({
    params: req.params,
    query: {
      ...req.query,
      date: dateString, // Ensure consistent date format
    },
  });

  if (!dailyAttendanceResponse.success) {
    return dailyAttendanceResponse;
  }

  const { totalEmployees, stats, employeeRecords } =
    dailyAttendanceResponse.data;

  const doc = new PDFDocument({ size: "A4", margin: 50 });
  let buffers = [];
  doc.on("data", buffers.push.bind(buffers));

  // Header
  doc.fontSize(20).text("Daily Attendance Report", { align: "center" });
  doc.fontSize(12).text(`Date: ${dateString}`, { align: "center" });
  doc.moveDown();

  // Rest of your PDF generation code...
  // Stats
  doc.fontSize(14).text("Summary", { underline: true });
  doc.fontSize(12);
  doc.text(`Total Employees: ${totalEmployees}`);
  doc.text(`Present: ${stats.present.count} (${stats.present.percentage}%)`);
  doc.text(`Absent: ${stats.absent.count} (${stats.absent.percentage}%)`);
  doc.text(`Leave: ${stats.leave.count} (${stats.leave.percentage}%)`);
  doc.moveDown();

  // Table Header
  doc.fontSize(12).text("Employee Records", { underline: true });
  const tableTop = doc.y + 10;
  const col1 = 50,
    col2 = 200,
    col3 = 300,
    col4 = 400,
    col5 = 500;
  doc.fontSize(10);
  doc.text("Employee", col1, tableTop);
  doc.text("Status", col2, tableTop);
  doc.text("Clock In", col3, tableTop);
  doc.text("Clock Out", col4, tableTop);
  doc.text("Hours Worked", col5, tableTop);
  doc
    .moveTo(col1, tableTop + 15)
    .lineTo(550, tableTop + 15)
    .stroke();

  // Table Rows
  let y = tableTop + 25;
  employeeRecords.forEach((record) => {
    doc.text(record.employeeName, col1, y);
    doc.text(record.status, col2, y);
    doc.text(record.clockIn ? formatTimeUTC(record.clockIn) : "--:--", col3, y);
    doc.text(
      record.clockOut ? formatTimeUTC(record.clockOut) : "--:--",
      col4,
      y
    );
    doc.text(record.workingHours || "--", col5, y);
    y += 20;
  });

  doc.end();

  return new Promise((resolve) => {
    doc.on("end", () => {
      resolve({
        success: true,
        statusCode: 200,
        data: Buffer.concat(buffers),
        message: "Daily attendance PDF generated successfully",
      });
    });
  });
});

// Helper function to format time in UTC
function formatTimeUTC(dateString) {
  const date = new Date(dateString);
  return date.toISOString().substr(11, 5);
}

exports.getMonthlyAttendancePDFService = serviceHandler(async (req) => {
  const month = req.query.month;
  const year = req.query.year;
  const targetMonth = month ? parseInt(month) - 1 : new Date().getUTCMonth();
  const targetYear = year ? parseInt(year) : new Date().getUTCFullYear();

  // Call through exports object
  const monthlyAttendanceResponse = await exports.getMonthlyAttendanceService({
    params: req.params,
    query: req.query,
  });

  if (!monthlyAttendanceResponse.success) {
    return monthlyAttendanceResponse;
  }

  const attendanceRecords = monthlyAttendanceResponse.data;
  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  const doc = new PDFDocument({ size: "A4", margin: 50 });
  let buffers = [];
  doc.on("data", buffers.push.bind(buffers));
  doc.on("end", () => { });

  // Header
  doc.fontSize(20).text("Monthly Attendance Report", { align: "center" });
  doc.fontSize(12).text(`Month: ${monthNames[targetMonth]} ${targetYear}`, {
    align: "center",
  });
  doc.moveDown();

  // Table Header
  doc.fontSize(12).text("Attendance Records", { underline: true });
  const tableTop = doc.y + 10;
  const col1 = 50,
    col2 = 200,
    col3 = 280,
    col4 = 360,
    col5 = 440,
    col6 = 520;
  doc.fontSize(10);
  doc.text("Employee", col1, tableTop);
  doc.text("Present Days", col2, tableTop);
  doc.text("Absent Days", col3, tableTop);
  doc.text("Leave Days", col4, tableTop);
  doc.text("Working Hours", col5, tableTop);
  doc.text("Attendance %", col6, tableTop);
  doc
    .moveTo(col1, tableTop + 15)
    .lineTo(550, tableTop + 15)
    .stroke();

  // Table Rows
  let y = tableTop + 25;
  attendanceRecords.forEach((record) => {
    doc.text(record.employeeName, col1, y);
    doc.text(record.presentDays.toString(), col2, y);
    doc.text(record.absentDays.toString(), col3, y);
    doc.text(record.leaveDays.toString(), col4, y);
    doc.text(record.workingHours, col5, y);
    doc.text(record.attendancePercentage, col6, y);
    y += 20;
  });

  doc.end();

  return new Promise((resolve) => {
    doc.on("end", () => {
      resolve({
        success: true,
        statusCode: 200,
        data: Buffer.concat(buffers),
        message: "Monthly attendance PDF generated successfully",
      });
    });
  });
});

exports.updateDailylogsService = serviceHandler(
  async (attendanceId, userId, log) => {
    const attendance = await Attendance.findById(attendanceId);
    if (!attendance) {
      return {
        success: false,
        statusCode: 404,
        message: "Attendance not found",
      };
    }
    if (attendance.userId.toString() !== userId.toString()) {
      return {
        success: false,
        statusCode: 403,
        message: "You are not authorized to update this attendance",
      };
    }
    if (log || log === "") {
      attendance.dailyLogs = log;
    }
    await attendance.save();
    return {
      success: true,
      statusCode: 200,
      data: attendance,
      message: "Daily logs updated successfully",
    };
  }
);
