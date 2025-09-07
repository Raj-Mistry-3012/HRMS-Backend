const cron = require("node-cron");
const moment = require("moment");
const Attendance = require("../models/attendances.model");
const { serviceHandler } = require("../utils/asyncHandler");
const Employee = require("../models/employees.model");
const Leave = require("../models/leaves.model");
const Holiday = require("../models/holidays.model");
const {
  calculateHoursWorked,
  calculateTotalBreakTime,
  formatHours,
} = require("../utils/common");

const autoClockOutUsers = async () => {
  try {
    console.log(
      "Auto clock-out cron job started at:",
      new Date().toISOString()
    );

    const today = new Date();
    // today.setDate(14); // for Manual ClockOut
    today.setUTCHours(0, 0, 0, 0);
    const now = new Date();
    // now.setDate(14); // for Manual ClockOut
    // now.setUTCHours(18, 0, 0, 0); // for Manual ClockOut

    console.log(`Today's date: ${today.toISOString()}`);
    console.log(`Current time: ${now.toISOString()}`);

    const attendancesToClockOut = await Attendance.find({
      date: today,
      clockIn: { $exists: true, $ne: [] },
    });

    console.log(
      `Found ${attendancesToClockOut.length} users to auto clock-out`
    );

    let successCount = 0;
    let errorCount = 0;

    for (const attendance of attendancesToClockOut) {
      try {
        if (attendance.clockIn.length > attendance.clockOut.length) {
          if (attendance.currentBreakStatus === "on_break") {
            const currentBreak =
              attendance.breaks[attendance.breaks.length - 1];
            if (currentBreak && !currentBreak.breakEnd) {
              currentBreak.breakEnd = now;
              console.log(`Auto-ended break for user: ${attendance.userId}`);
            }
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

          successCount++;
          console.log(
            `Successfully auto clocked-out user: ${attendance.userId}`
          );
        }
      } catch (error) {
        errorCount++;
        console.error(
          `Error auto clocking-out user ${attendance.userId}:`,
          error.message
        );
      }
    }

    if (successCount > 0) {
      console.log(
        `Auto clock-out summary: ${successCount} users automatically clocked out at ${now.toISOString()}`
      );
    }
    return {
      message: `Auto clock-out completed. Success: ${successCount}, Errors: ${errorCount}`,
      successCount,
      errorCount,
    };
  } catch (error) {
    console.error("Auto clock-out cron job failed:", error.message);
    return {
      message: `Auto clock-out failed: ${error.message}`,
      successCount: 0,
      errorCount: 1,
    };
  }
};

const markAbsentEmployees = serviceHandler(async () => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const dayOfWeek = today.getUTCDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

  const holiday = await Holiday.findOne({
    date: today,
  });

  if (isWeekend || holiday) {
    return {
      message: `No attendance processing - ${
        isWeekend ? "Weekend" : "Holiday"
      }`,
      count: 0,
    };
  }

  const employees = await Employee.aggregate([
    {
      $match: {
        dateOfJoining: { $lte: today },
      },
    },
    {
      $lookup: {
        from: "users", // collection name for User model
        localField: "userId",
        foreignField: "_id",
        as: "userId",
      },
    },
    {
      $unwind: "$userId",
    },
    {
      $match: {
        "userId.role": "employee",
        "userId.status": true,
      },
    },
  ]);

  if (employees.length === 0) {
    return {
      message: "No active employees found",
      count: 0,
    };
  }

  let absentCount = 0;

  for (const employee of employees) {
    const existingAttendance = await Attendance.findOne({
      userId: employee.userId._id,
      date: today,
    });

    if (!existingAttendance) {
      const employeeOnLeave = await Leave.findOne({
        userId: employee.userId._id,
        status: "Approved",
        fromDate: { $lte: today },
        toDate: { $gte: today },
      });

      let status = "Absent";
      if (employeeOnLeave) {
        const isSameDate =
          employeeOnLeave.fromDate.getTime() ===
          employeeOnLeave.toDate.getTime();
        if (
          isSameDate &&
          employeeOnLeave.fromPeriod === employeeOnLeave.toPeriod
        ) {
          status = "Half-Day";
        } else {
          status = "Leave";
        }
      }

      const newAttendance = new Attendance({
        userId: employee.userId._id,
        date: today,
        status: status,
        clockIn: [],
        clockOut: [],
      });

      await newAttendance.save();
      absentCount++;

      // Debugging: Log created attendance
      console.log(
        `Created Attendance: userId=${
          employee.userId._id
        }, date=${today.toISOString()}, status=${status}`
      );
    }
  }

  return {
    message: `Marked ${absentCount} employees as absent for today`,
    count: absentCount,
  };
});

exports.startAttendanceCron = () => {
  cron.schedule("55 23 * * *", async () => {
    try {
      const result = await autoClockOutUsers();
      console.log(result.message);
    } catch (error) {
      console.error("Error in auto clock-out cron job:", error);
    }
  });
  cron.schedule("5 0 * * *", async () => {
    try {
      const result = await markAbsentEmployees();
      console.log(result.message);
    } catch (error) {
      console.error("Error in marking absent employees cron job:", error);
    }
  });
};
