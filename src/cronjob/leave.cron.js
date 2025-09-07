const cron = require("node-cron");
const moment = require("moment");
const Leave = require("../models/leaves.model");
const Employee = require("../models/employees.model");
const { serviceHandler } = require("../utils/asyncHandler");

// Function to expire old pending leaves
const expireOldPendingLeaves = serviceHandler(async () => {
  const today = moment().startOf("day");

  console.log(`Running leave expiry cron job at ${new Date()}`);

  const leavesToExpire = await Leave.find({
    status: "Pending",
    fromDate: { $lt: today.toDate() },
  });

  if (leavesToExpire.length === 0) {
    return {
      message: "No pending leaves to expire",
      expiredCount: 0,
    };
  }

  for (const leave of leavesToExpire) {
    const employee = await Employee.findOne({ userId: leave.userId });
    const end = moment(leave.toDate);

    // Undo unpaid leave
    const existingUnpaidLeave = employee.unpaidLeaves.find((unpaid) => {
      return (
        unpaid.month === end.get("month") + 1 && unpaid.year === end.get("year")
      );
    });

    if (existingUnpaidLeave) {
      existingUnpaidLeave.totalLeave -= leave.unpaidLeave;
      if (existingUnpaidLeave.totalLeave <= 0) {
        // Remove if unpaid leaves become 0 or negative
        employee.unpaidLeaves = employee.unpaidLeaves.filter(
          (unpaid) =>
            !(
              unpaid.month === end.get("month") + 1 &&
              unpaid.year === end.get("year")
            )
        );
      }
    }

    // Undo future leaves
    employee.futureLeaves -= leave.futureLeaveUsed;
    if (employee.futureLeaves < 0) {
      employee.futureLeaves = 0;
    }

    // Undo paid leaves (paidLeave - futureLeaveUsed)
    employee.availableLeaves += leave.paidLeave - leave.futureLeaveUsed;

    await employee.save();

    // Finally mark the leave as expired
    leave.status = "Expired";
    await leave.save();
  }

  return {
    message: `Expired ${leavesToExpire.length} pending leaves and updated employee balances`,
    expiredCount: leavesToExpire.length,
  };
});

// Function to add monthly earned leave
const addMonthlyEarnedLeave = serviceHandler(async () => {
  const today = moment().startOf("day");
  const currentMonth = today.format("MMMM YYYY");

  console.log(`Running monthly earned leave addition cron job at ${new Date()}`);
  console.log(`Processing for month: ${currentMonth}`);

  const fourteenthOfLastMonth = moment().subtract(1, "month").date(15).startOf("day").toDate();

  const employees = await Employee.aggregate([
    {
      $match: {
        dateOfJoining: { $lte: fourteenthOfLastMonth }
      }
    },
    {
      $lookup: {
        from: 'users',
        localField: 'userId',
        foreignField: '_id',
        as: 'userId'
      }
    },
    {
      $unwind: '$userId'
    },
    {
      $match: {
        'userId.role': 'employee',
        'userId.status': true
      }
    }
  ]);

  if (employees.length === 0) {
    return {
      message: "No employees found to process",
      processedCount: 0,
    };
  }

  let successCount = 0;
  let errorCount = 0;

  for (const employee of employees) {
    try {
      const updatedAvailable = employee.availableLeaves + employee.earnLeave;
      let updatedFuture = employee.futureLeaves
      if (employee.futureLeaves > 0) {
        updatedFuture = employee.futureLeaves - employee.earnLeave;
      }
      await Employee.updateOne(
        { _id: employee._id },
        {
          $set: {
            availableLeaves: updatedAvailable,
            futureLeaves: updatedFuture
          }
        }
      );

      console.log(
        `Added ${employee.earnLeave} leave(s) to employee ${employee.employeeId}. New balance: ${employee.availableLeaves}`
      );
      successCount++;
    } catch (error) {
      console.error(`Error processing employee ${employee.employeeId}:`, error);
      errorCount++;
    }
  }

  return {
    message: `Processed ${employees.length} employees. Success: ${successCount}, Errors: ${errorCount}`,
    processedCount: employees.length,
    successCount,
    errorCount,
    month: currentMonth,
  };
});

// Schedule the cron job to run daily at midnight
exports.startLeaveExpiryCron = () => {
  cron.schedule("0 0 * * *", async () => {
    try {
      const result = await expireOldPendingLeaves();
      console.log(result.message);
    } catch (error) {
      console.error("Error in leave expiry cron job:", error);
    }
  });
};

// Schedule the cron job to run 1st day of every month
exports.startMonthlyLeaveAdditionCron = () => {
  cron.schedule("0 1 1 * *", async () => {
    try {
      const result = await addMonthlyEarnedLeave();
      console.log(result.message);
    } catch (error) {
      console.error("Error in monthly leave addition cron job:", error);
    }
  });
};