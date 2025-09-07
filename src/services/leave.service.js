const { default: mongoose, isValidObjectId } = require("mongoose");
const Leave = require("../models/leaves.model");
const { serviceHandler } = require("../utils/asyncHandler");
const {
  leaveValidationSchema,
  leaveUpdateValidationSchema,
  cancelLeaveSchema,
} = require("../validations/leave.validation");
const moment = require("moment");
const Employee = require("../models/employees.model");
const {
  calculateWorkingDays,
  recalculateAllUserLeaves,
} = require("../utils/common");
const { createNotification } = require("./notification.service");
const User = require("../models/users.model");
const Attendance = require("../models/attendances.model");
const { sendNotification } = require("../utils/notification");

exports.applyLeave = serviceHandler(async (userId, leaveData) => {
  const { error } = leaveValidationSchema.validate(leaveData);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }
  const today = new Date();
  if (leaveData.fromDate < today || leaveData.toDate < today) {
    return {
      success: false,
      statusCode: 400,
      message: "Leave dates cannot be in the past",
    };
  }
  if (leaveData.fromDate > leaveData.toDate) {
    return {
      success: false,
      statusCode: 400,
      message: "From date cannot be after To date",
    };
  }
  const existingLeave = await Leave.findOne({
    userId,
    status: { $nin: ["Rejected", "Cancelled", "Expired"] },
    $or: [
      {
        fromDate: { $lte: leaveData.toDate },
        toDate: { $gte: leaveData.fromDate },
      },
    ],
  });

  if (existingLeave) {
    return {
      success: false,
      statusCode: 400,
      message: "You have already applied for leave on the selected dates.",
    };
  }
  const { totalDays, weekendDays, holidayDays, workingDays } =
    await calculateWorkingDays(
      leaveData.fromDate,
      leaveData.toDate,
      leaveData.fromPeriod,
      leaveData.toPeriod
    );

  if (workingDays === 0) {
    let message = "No working days selected";
    const details = [];

    if (weekendDays > 0) {
      details.push(`${weekendDays} weekend day${weekendDays > 1 ? "s" : ""}`);
    }

    if (holidayDays > 0) {
      details.push(`${holidayDays} holiday${holidayDays > 1 ? "s" : ""}`);
    }

    if (details.length > 0) {
      message += ` (includes ${details.join(" and ")})`;
    }

    return {
      success: false,
      statusCode: 400,
      message: message,
    };
  }

  const employee = await Employee.findOne({ userId, status: true });
  if (!employee) {
    return { success: false, statusCode: 404, message: "Employee not found" };
  }

  // const payroll = await Payroll.findOne({ userId });
  // if (!payroll) {
  //   const newLeave = await Leave.create({
  //     userId,
  //     ...leaveData,
  //     days: workingDays,
  //     paidLeave: 0,
  //     unpaidLeave: workingDays, // If no payroll, all working days are considered unpaid
  //     futureLeaveUsed: 0,
  //   });
  //   if (!newLeave) {
  //     return { success: false, statusCode: 400, message: "Leave not created" };
  //   }
  //   return {
  //     success: true,
  //     statusCode: 200,
  //     message: "Leave applied successfully",
  //     data: newLeave,
  //   };
  // }

  // Create the leave first with temporary values
  const newLeave = await Leave.create({
    userId,
    ...leaveData,
    days: workingDays,
    paidLeave: 0, // Will be calculated in recalculation
    unpaidLeave: 0, // Will be calculated in recalculation
    futureLeaveUsed: 0, // Will be calculated in recalculation
  });

  if (!newLeave) {
    return { success: false, statusCode: 400, message: "Leave not created" };
  }

  // Recalculate all leaves for proper prioritization
  await recalculateAllUserLeaves(userId);

  // Get the updated leave data
  const updatedLeave = await Leave.findById(newLeave._id);

  const users = await User.find({
    role: { $in: ["hr", "admin"] },
    status: true,
  });
  const userIds = users.map((user) => user._id.toString());
  const user = await User.findOne({ _id: userId, status: true });
  if (updatedLeave.days === 0.5) {
    const half = leaveData.fromPeriod === "AM" ? "First Half" : "Second Half";
    await createNotification({
      userId: userIds,
      title: "Leave Application",
      message: `${user.fullName} has applied for ${half} leave on ${moment(
        leaveData.fromDate
      ).format("DD MMM YYYY")}. Please review the request.`,
      type: "leave",
    });
  } else {
    await createNotification({
      userId: userIds,
      title: "Leave Application",
      message: `${user.fullName} has applied for leave from ${moment(
        leaveData.fromDate
      ).format("DD MMM YYYY")} to ${moment(leaveData.toDate).format(
        "DD MMM YYYY"
      )}. Please review the request.`,
      type: "leave",
    });
  }

  if (updatedLeave.unpaidLeave > 0) {
    return {
      success: true,
      statusCode: 200,
      message: `Leave applied successfully. Paid Leaves: ${updatedLeave.paidLeave} and unpaid leaves: ${updatedLeave.unpaidLeave}`,
      data: updatedLeave,
    };
  } else {
    return {
      success: true,
      statusCode: 200,
      message: "Leave applied successfully",
      data: updatedLeave,
    };
  }
});

exports.deleteLeave = serviceHandler(async (leaveId) => {
  const leave = await Leave.findById(leaveId);
  if (!leave) {
    return { success: false, statusCode: 404, message: "Leave not found" };
  }
  if (leave.status !== "Pending") {
    return {
      success: false,
      statusCode: 400,
      message: "Leave already Approved or Rejected",
    };
  }

  const employee = await Employee.findOne({
    userId: leave.userId,
    status: true,
  });
  if (!employee) {
    return { success: false, statusCode: 404, message: "Employee not found" };
  }

  // Step 1: Restore the leave effects (undo what was applied)
  const end = moment(leave.toDate);

  // Remove unpaid leave entry for this leave
  const existingUnpaidLeave = employee.unpaidLeaves.find((unpaidLeave) => {
    return (
      unpaidLeave.month === end.get("month") + 1 &&
      unpaidLeave.year === end.get("year")
    );
  });

  if (existingUnpaidLeave) {
    existingUnpaidLeave.totalLeave -= leave.unpaidLeave;
    if (existingUnpaidLeave.totalLeave <= 0) {
      employee.unpaidLeaves = employee.unpaidLeaves.filter(
        (unpaidLeave) =>
          !(
            unpaidLeave.month === end.get("month") + 1 &&
            unpaidLeave.year === end.get("year")
          )
      );
    }
  }

  // Restore future leaves and available leaves
  employee.futureLeaves -= leave.futureLeaveUsed;
  employee.availableLeaves += leave.paidLeave - leave.futureLeaveUsed;

  await employee.save();

  // Step 2: Delete the leave record
  const deletedLeave = await Leave.findByIdAndDelete(leaveId);

  // Step 3: Recalculate all remaining leaves for proper prioritization
  await recalculateAllUserLeaves(leave.userId);

  const users = await User.find({
    role: { $in: ["hr", "admin"] },
    status: true,
  });
  const userIds = users.map((user) => user._id.toString());

  sendNotification(userIds, {
    type: "refetch_notification",
    message: "New notification available",
  });

  return {
    success: true,
    statusCode: 200,
    message: "Leave deleted successfully",
    data: deletedLeave,
  };
});

exports.updateLeave = serviceHandler(async (leaveId, updatedLeaveData) => {
  // Find existing leave
  const existingLeave = await Leave.findById(leaveId);
  if (!existingLeave) {
    return { success: false, statusCode: 404, message: "Leave not found" };
  }
  if (existingLeave.status !== "Pending") {
    return {
      success: false,
      statusCode: 400,
      message: "Only pending leaves can be updated",
    };
  }
  const existingSameLeave = await Leave.findOne({
    userId: existingLeave.userId,
    _id: { $ne: leaveId },
    status: { $nin: ["Rejected", "Cancelled"] },
    $or: [
      {
        fromDate: { $lte: updatedLeaveData.toDate },
        toDate: { $gte: updatedLeaveData.fromDate },
      },
    ],
  });
  if (existingSameLeave) {
    return {
      success: false,
      statusCode: 400,
      message: "You have already applied for leave on the selected dates.",
    };
  }

  const employee = await Employee.findOne({
    userId: existingLeave.userId,
    status: true,
  });
  if (!employee) {
    return { success: false, statusCode: 404, message: "Employee not found" };
  }

  // Step 1: UNDO previous leave impact (similar to deleteLeave restoration)
  const existingEnd = moment(existingLeave.toDate);

  // Remove unpaid leave entry for the existing leave
  const existingUnpaidLeave = employee.unpaidLeaves.find((leave) => {
    return (
      leave.month === existingEnd.get("month") + 1 &&
      leave.year === existingEnd.get("year")
    );
  });

  if (existingUnpaidLeave) {
    existingUnpaidLeave.totalLeave -= existingLeave.unpaidLeave;
    if (existingUnpaidLeave.totalLeave <= 0) {
      employee.unpaidLeaves = employee.unpaidLeaves.filter(
        (leave) =>
          !(
            leave.month === existingEnd.get("month") + 1 &&
            leave.year === existingEnd.get("year")
          )
      );
    }
  }

  // Restore future leaves and available leaves
  employee.futureLeaves -= existingLeave.futureLeaveUsed;
  employee.availableLeaves +=
    existingLeave.paidLeave - existingLeave.futureLeaveUsed;

  await employee.save();

  // Step 2: Validate and calculate new leave data
  const { error } = leaveUpdateValidationSchema.validate(updatedLeaveData);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  const { weekendDays, holidayDays, workingDays } = await calculateWorkingDays(
    updatedLeaveData.fromDate,
    updatedLeaveData.toDate,
    updatedLeaveData.fromPeriod,
    updatedLeaveData.toPeriod
  );

  if (workingDays === 0) {
    let message = "No working days selected";
    const details = [];

    if (weekendDays > 0) {
      details.push(`${weekendDays} weekend day${weekendDays > 1 ? "s" : ""}`);
    }

    if (holidayDays > 0) {
      details.push(`${holidayDays} holiday${holidayDays > 1 ? "s" : ""}`);
    }

    if (details.length > 0) {
      message += ` (includes ${details.join(" and ")})`;
    }

    return {
      success: false,
      statusCode: 400,
      message: message,
    };
  }

  // Step 3: Update the leave record with new data and temporary values
  const updatedSetLeaveData = {
    ...updatedLeaveData,
    days: workingDays,
    paidLeave: 0, // Will be calculated in recalculation
    unpaidLeave: 0, // Will be calculated in recalculation
    futureLeaveUsed: 0, // Will be calculated in recalculation
  };

  existingLeave.set(updatedSetLeaveData);
  await existingLeave.save();

  // Step 4: Recalculate all leaves for proper prioritization
  await recalculateAllUserLeaves(existingLeave.userId);

  // Step 5: Get the updated leave data after recalculation
  const finalUpdatedLeave = await Leave.findById(leaveId);

  const users = await User.find({
    role: { $in: ["hr", "admin"] },
    status: true,
  });
  const userIds = users.map((user) => user._id.toString());

  sendNotification(userIds, {
    type: "refetch_notification",
    message: "New notification available",
  });

  return {
    success: true,
    statusCode: 200,
    message: "Leave updated successfully",
    data: finalUpdatedLeave,
  };
});

exports.getLeavesByUserId = serviceHandler(async (userId, req) => {
  const pageNumber = parseInt(req.query.page) || 1;
  const limitNumber = parseInt(req.query.limit) || 5;
  const skip = (pageNumber - 1) * limitNumber;
  const status = req.query.status || "Pending";

  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return { success: false, statusCode: 400, message: "Invalid user ID" };
  }

  const filter = { userId };

  const today = new Date();

  if (status === "Pending") {
    filter.$or = [{ fromDate: { $gte: today } }, { status: "Pending" }];
  } else if (status === "Past") {
    filter.fromDate = { $lt: today };
    filter.status = { $ne: "Pending" };
  }

  const totalLeaves = await Leave.countDocuments(filter);
  const leaves = await Leave.find(filter)
    .sort("-createdAt")
    .skip(skip)
    .limit(limitNumber);

  const totalPages = Math.ceil(totalLeaves / limitNumber);
  const hasNextPage = pageNumber < totalPages;
  const hasPrevPage = pageNumber > 1;

  const pagination = {
    totalItems: totalLeaves,
    totalPages,
    currentPage: pageNumber,
    limit: limitNumber,
    hasNextPage,
    hasPrevPage,
  };

  return { success: true, statusCode: 200, data: { leaves, pagination } };
});

exports.getAllLeaves = serviceHandler(async (req) => {
  const isAdminHR = req.user?.role === "admin" || req.user?.role === "hr";
  let isManager = false;
  let userId = [];
  if (!isAdminHR) {
    const employeeUnderMe = await Employee.find({
      managerId: req.user?._id,
      status: true,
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
        userId.push(emp.userId);
      });
    }
  }
  const pageNumber = parseInt(req.query.page) || 1;
  const limitNumber = parseInt(req.query.limit) || 10;
  const skip = (pageNumber - 1) * limitNumber;
  const status = req.query.status || null;
  const search = req.query.search || null;
  const cancelStatus = req.query.cancelStatus || null;

  // Simplified sorting parameters - default to appliedOn desc, no "none" option
  const sortBy = req.query.sortby || "appliedOn";
  const sortOrder = req.query.sortorder === "asc" ? 1 : -1; // Default to desc (-1)

  const query = {};
  if (status) {
    query.status = status;
  }
  if (cancelStatus) {
    query.cancelStatus = cancelStatus === "true";
    query.status = "Approved"; // Only show approved leaves with cancel status
  }
  if (!isAdminHR && isManager) {
    query.userId = { $in: userId };
  }

  const pipeline = [
    {
      $lookup: {
        from: "users",
        localField: "userId",
        foreignField: "_id",
        as: "user",
      },
    },
    { $unwind: "$user" },
    {
      $lookup: {
        from: "users",
        localField: "actionedBy",
        foreignField: "_id",
        as: "actionedByUser",
      },
    },
    {
      $unwind: {
        path: "$actionedByUser",
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $match: {
        ...query,
        ...(search && {
          "user.fullName": { $regex: search, $options: "i" },
        }),
      },
    },
    {
      $project: {
        name: "$user.fullName",
        actionedBy: "$actionedByUser.fullName",
        fromDate: 1,
        toDate: 1,
        days: 1,
        paidLeave: 1,
        unpaidLeave: 1,
        reason: 1,
        status: 1,
        appliedOn: 1,
        createdAt: 1,
        updatedAt: 1,
        cancelStatus: 1,
        cancelReason: 1,
        fromPeriod: 1,
        toPeriod: 1,
      },
    },
  ];

  // Apply sorting - always sort (no null check needed since we removed "none" option)
  const sortField = sortBy;
  pipeline.push({ $sort: { [sortField]: sortOrder } });

  // Pagination
  pipeline.push({ $skip: skip }, { $limit: limitNumber });

  // Count pipeline (same structure, just with count)
  const countPipeline = pipeline.slice(0, -2).concat([{ $count: "total" }]);

  // Enhanced collation for better text sorting
  const aggregateOptions = {
    collation: {
      locale: "en",
      numericOrdering: true,
      caseLevel: false,
      strength: 2, // Case insensitive
    },
  };

  const [countResult, leaves] = await Promise.all([
    Leave.aggregate(countPipeline, aggregateOptions),
    Leave.aggregate(pipeline, aggregateOptions),
  ]);

  const totalLeaves = countResult[0]?.total || 0;

  const totalPages = Math.ceil(totalLeaves / limitNumber);
  const hasNextPage = pageNumber < totalPages;
  const hasPrevPage = pageNumber > 1;

  const pagination = {
    totalItems: totalLeaves,
    totalPages,
    currentPage: pageNumber,
    limit: limitNumber,
    hasNextPage,
    hasPrevPage,
  };

  const data = {
    data: leaves,
    pagination,
  };

  return { success: true, statusCode: 200, data };
});

exports.approveOrRejectLeave = serviceHandler(
  async (userData, leaveId, body) => {
    const userId = userData._id;
    const isAdminHR = userData?.role === "admin" || userData?.role === "hr";
    let isManager = false;
    if (!isAdminHR) {
      const employeeUnderMe = await Employee.find({
        managerId: userData?._id,
        status: true,
      }).select("userId");
      isManager = employeeUnderMe ? true : false;
      if (!isManager) {
        return {
          success: false,
          statusCode: 403,
          message: "You are not authorized",
        };
      }
    }
    const { status } = body;
    const leave = await Leave.findById(leaveId);
    if (!leave) {
      return { success: false, statusCode: 404, message: "Leave not found" };
    }
    if (
      leave.status === "Expired" ||
      leave.status === "Rejected" ||
      leave.status === "Cancelled"
    ) {
      return {
        success: false,
        statusCode: 400,
        message: `Leave cannot be ${leave.status} as it is already expired, rejected, or cancelled`,
      };
    }

    // If rejecting or cancelling the leave, undo all the effects that were applied
    if (status === "Rejected" || status === "Cancelled") {
      const employee = await Employee.findOne({
        userId: leave.userId,
        status: true,
      });
      if (!employee) {
        return {
          success: false,
          statusCode: 404,
          message: "Employee not found",
        };
      }

      // Step 1: Restore the leave effects (similar to deleteLeave restoration)
      const end = moment(leave.toDate);

      // Remove unpaid leave entry for this leave
      const existingUnpaidLeave = employee.unpaidLeaves.find((unpaidLeave) => {
        return (
          unpaidLeave.month === end.get("month") + 1 &&
          unpaidLeave.year === end.get("year")
        );
      });

      if (existingUnpaidLeave) {
        existingUnpaidLeave.totalLeave -= leave.unpaidLeave;
        if (existingUnpaidLeave.totalLeave <= 0) {
          employee.unpaidLeaves = employee.unpaidLeaves.filter(
            (unpaidLeave) =>
              !(
                unpaidLeave.month === end.get("month") + 1 &&
                unpaidLeave.year === end.get("year")
              )
          );
        }
      }

      // Restore future leaves and available leaves
      employee.futureLeaves -= leave.futureLeaveUsed;
      employee.availableLeaves += leave.paidLeave - leave.futureLeaveUsed;

      await employee.save();

      // Update leave status and actioned by
      if (body.cancelReason && status === "Cancelled") {
        const { error } = cancelLeaveSchema.validate({
          cancelReason: body.cancelReason,
        });
        if (error) {
          return {
            success: false,
            statusCode: 400,
            message: error.message,
          };
        }
        leave.cancelReason = body.cancelReason;
      }
      leave.status = status;
      leave.actionedBy = userId.toString();

      if (status === "Rejected") {
        await createNotification({
          userId: [leave.userId.toString()],
          title: `Leave Rejected`,
          message: `Your leave request from ${moment(leave.fromDate).format(
            "DD MMM YYYY"
          )} to ${moment(leave.toDate).format(
            "DD MMM YYYY"
          )} has been rejected.`,
          type: "leave",
        });
      } else if (status === "Cancelled") {
        if (leave.cancelStatus) {
          await createNotification({
            userId: [leave.userId.toString()],
            title: `Leave Cancelled`,
            message: `Your leave cancellation request for the period ${moment(
              leave.fromDate
            ).format("DD MMM YYYY")} to ${moment(leave.toDate).format(
              "DD MMM YYYY"
            )} has been Accepted.`,
            type: "leave",
          });
        } else {
          await createNotification({
            userId: [leave.userId.toString()],
            title: `Leave Cancelled`,
            message: `Your leave request from ${moment(leave.fromDate).format(
              "DD MMM YYYY"
            )} to ${moment(leave.toDate).format(
              "DD MMM YYYY"
            )} has been cancelled because of ${leave.cancelReason}.`,
            type: "leave",
          });
        }
      }

      await leave.save();

      // Step 3: Recalculate all remaining approved/pending leaves for proper prioritization
      await recalculateAllUserLeaves(leave.userId);

      return {
        success: true,
        statusCode: 200,
        data: leave,
        message: `Leave ${status.toLowerCase()} and effects undone successfully`,
      };
    } else {
      // If approving the leave, just update the status (leave calculations already applied)
      leave.status = status;
      leave.actionedBy = userId.toString();

      const today = moment().startOf("day");
      const leaveFromDate = moment(leave.fromDate).startOf("day");
      const leaveToDate = moment(leave.toDate).startOf("day");

      // If today falls within the leave period, update attendance
      if (
        today.isSameOrAfter(leaveFromDate) &&
        today.isSameOrBefore(leaveToDate)
      ) {
        try {
          // Update or create attendance record for today
          const todayDate = new Date();
          todayDate.setUTCHours(0, 0, 0, 0);

          // Check if attendance record already exists for today
          const existingAttendance = await Attendance.findOne({
            userId: leave.userId,
            date: {
              $gte: today.toDate(),
              $lt: moment(today).add(1, "day").toDate(),
            },
          });

          let attendanceStatus = "Leave";

          // Check if it's a half-day leave
          const isSameDate = moment(leave.fromDate).isSame(
            moment(leave.toDate),
            "day"
          );
          if (
            isSameDate &&
            leave.fromPeriod &&
            leave.toPeriod &&
            leave.fromPeriod === leave.toPeriod
          ) {
            attendanceStatus = "Half-Day";
          }

          if (existingAttendance) {
            // Update existing attendance to mark as leave
            existingAttendance.status = attendanceStatus;
            await existingAttendance.save();
          } else {
            const newAttendance = new Attendance({
              userId: leave.userId,
              date: todayDate,
              status: attendanceStatus,
            });
            await newAttendance.save();
          }
        } catch (attendanceError) {
          console.error(
            "Error updating attendance for same-day leave approval:",
            attendanceError
          );
          // Continue with leave approval even if attendance update fails
        }
      }
      await createNotification({
        userId: [leave.userId.toString()],
        title: "Leave Approved",
        message: `Your leave request from ${moment(leave.fromDate).format(
          "DD MMM YYYY"
        )} to ${moment(leave.toDate).format("DD MMM YYYY")} has been approved.`,
        type: "leave",
      });
      await leave.save();
      return {
        success: true,
        statusCode: 200,
        data: leave,
        message: "Leave approved successfully",
      };
    }
  }
);

exports.getLeavesCount = serviceHandler(async (req) => {
  const { userId } = req.params;
  if (!isValidObjectId(userId)) {
    return { success: false, statusCode: 400, message: "Invalid user ID" };
  }
  const month = parseInt(req.query.month) || new Date().getMonth() + 1;
  const year = parseInt(req.query.year) || new Date().getFullYear();
  const filter = {
    userId,
    status: "Approved",
    $or: [
      {
        fromDate: {
          $gte: new Date(year, month - 1, 1),
          $lt: new Date(year, month, 1),
        },
      },
      {
        toDate: {
          $gte: new Date(year, month - 1, 1),
          $lt: new Date(year, month, 1),
        },
      },
    ],
  };
  const leaves = await Leave.find(filter);
  if (!leaves || leaves.length === 0) {
    return {
      success: false,
      statusCode: 404,
      message: "No leaves found",
    };
  }

  let totalPaidLeaveDays = 0;
  let totalUnpaidLeaveDays = 0;
  leaves.forEach((leave) => {
    const fromDate = moment(leave.fromDate);
    const toDate = moment(leave.toDate);
    if (
      fromDate.month() + 1 === month &&
      fromDate.year() === year &&
      toDate.month() + 1 === month &&
      toDate.year() === year
    ) {
      // Both fromDate and toDate are in the same given month and year

      totalPaidLeaveDays += leave.paidLeave;
      totalUnpaidLeaveDays += leave.unpaidLeave;
    } else if (
      fromDate.month() + 1 < month &&
      toDate.month() + 1 === month &&
      toDate.year() === year
    ) {
      // fromDate is in the previous month, and toDate is in the given month and year
      const daysInGivenMonth = toDate.date();

      const unpaidDaysInGivenMonth = Math.min(
        daysInGivenMonth,
        leave.unpaidLeave
      );
      const paidDaysInGivenMonth = Math.min(
        daysInGivenMonth - unpaidDaysInGivenMonth,
        leave.paidLeave
      );
      totalUnpaidLeaveDays += unpaidDaysInGivenMonth;
      totalPaidLeaveDays += paidDaysInGivenMonth;
    } else if (
      fromDate.month() + 1 === month &&
      fromDate.year() === year &&
      toDate.month() + 1 > month
    ) {
      // fromDate is in the given month and year, and toDate is in the next month
      const daysInGivenMonth =
        moment(fromDate).daysInMonth() - fromDate.date() + 1;

      const paidDaysInGivenMonth = Math.min(daysInGivenMonth, leave.paidLeave);
      const unpaidDaysInGivenMonth = daysInGivenMonth - paidDaysInGivenMonth;
      totalPaidLeaveDays += paidDaysInGivenMonth;
      totalUnpaidLeaveDays += unpaidDaysInGivenMonth;
    }
  });

  return {
    success: true,
    statusCode: 200,
    data: {
      totalPaidLeaveDays,
      totalUnpaidLeaveDays,
    },
  };
});

exports.getAvailableLeaves = serviceHandler(async (userId) => {
  const employee = await Employee.findOne({ userId });
  if (!employee) {
    return { success: false, statusCode: 404, message: "Employee not found" };
  }

  const today = new Date();
  const currentMonth = today.getMonth() + 1;
  const currentYear = today.getFullYear();

  // Get current month unpaid leaves
  const unpaidLeaves = employee.unpaidLeaves.filter((leave) => {
    return leave.month === currentMonth && leave.year === currentYear;
  });

  // Calculate current month available leaves count
  // This should show leaves available for current month applications only
  let currentMonthAvailableLeaves = employee.availableLeaves || 0;
  today.setHours(0, 0, 0, 0);
  today.setMonth(currentMonth);
  today.setDate(1);
  today.setFullYear(currentYear);

  // Get all approved/pending leaves for future months to calculate what's actually available for current month
  const futureLeaves = await Leave.find({
    userId,
    status: { $nin: ["Rejected", "Cancelled", "Expired"] },
    fromDate: { $gt: today }, // Future months only
  });
  // Calculate how many available leaves are already used by future month applications
  let futureUsedFromAvailable = 0;
  futureLeaves.forEach((leave) => {
    // Only count the portion that came from available leaves (not future credits)
    futureUsedFromAvailable += Math.max(
      0,
      leave.paidLeave - leave.futureLeaveUsed
    );
  });

  // The actual available leaves for current month = total available - used by future months
  currentMonthAvailableLeaves = Math.max(
    0,
    (employee.availableLeaves || 0) + futureUsedFromAvailable
  );

  const availableLeaves = {
    availableLeaves: currentMonthAvailableLeaves, // Current month available leaves only
    futureLeaves: employee.futureLeaves || 0,
    // futureLeaves: employee.futureLeaves/employee.earnLeave || 0,
    unpaidLeaves: unpaidLeaves || [],
  };

  return {
    success: true,
    statusCode: 200,
    data: availableLeaves,
  };
});

exports.getMonthlyLeavesCountService = serviceHandler(async (req) => {
  const month = parseInt(req.query.month) || new Date().getMonth() + 1;
  const year = parseInt(req.query.year) || new Date().getFullYear();
  const filter = {
    status: "Approved",
    $or: [
      {
        fromDate: {
          $gte: new Date(year, month - 1, 1),
          $lt: new Date(year, month, 1),
        },
      },
      {
        toDate: {
          $gte: new Date(year, month - 1, 1),
          $lt: new Date(year, month, 1),
        },
      },
    ],
  };
  const leaves = await Leave.find(filter);
  if (!leaves || leaves.length === 0) {
    return {
      success: false,
      statusCode: 404,
      message: "No leaves found",
    };
  }

  let totalCasualLeaveDays = 0;
  leaves.forEach((leave) => {
    const fromDate = moment(leave.fromDate);
    const toDate = moment(leave.toDate);
    if (
      fromDate.month() + 1 === month &&
      fromDate.year() === year &&
      toDate.month() + 1 === month &&
      toDate.year() === year
    ) {
      // Both fromDate and toDate are in the same given month and year

      totalCasualLeaveDays += leave.paidLeave + leave.unpaidLeave;
    } else if (
      fromDate.month() + 1 < month &&
      toDate.month() + 1 === month &&
      toDate.year() === year
    ) {
      // fromDate is in the previous month, and toDate is in the given month and year
      const daysInGivenMonth = toDate.date();

      const unpaidDaysInGivenMonth = Math.min(
        daysInGivenMonth,
        leave.unpaidLeave
      );
      const paidDaysInGivenMonth = Math.min(
        daysInGivenMonth - unpaidDaysInGivenMonth,
        leave.paidLeave
      );
      totalCasualLeaveDays += unpaidDaysInGivenMonth + paidDaysInGivenMonth;
    } else if (
      fromDate.month() + 1 === month &&
      fromDate.year() === year &&
      toDate.month() + 1 > month
    ) {
      // fromDate is in the given month and year, and toDate is in the next month
      const daysInGivenMonth =
        moment(fromDate).daysInMonth() - fromDate.date() + 1;

      const paidDaysInGivenMonth = Math.min(daysInGivenMonth, leave.paidLeave);
      const unpaidDaysInGivenMonth = daysInGivenMonth - paidDaysInGivenMonth;
      totalCasualLeaveDays += paidDaysInGivenMonth + unpaidDaysInGivenMonth;
    }
  });

  return {
    success: true,
    statusCode: 200,
    data: {
      totalCasualLeaveDays,
    },
  };
});

exports.cancelLeaveRequest = serviceHandler(async (leaveId, req) => {
  const data = req.body;
  if (!data) {
    return {
      success: false,
      statusCode: 400,
      message: "Description is required",
    };
  }
  if (!isValidObjectId(leaveId)) {
    return { success: false, statusCode: 400, message: "Invalid leave ID" };
  }
  const { error } = cancelLeaveSchema.validate(data);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  const userId = req.user._id;
  const leave = await Leave.findOne({
    _id: leaveId,
    userId: userId,
  });
  if (!leave) {
    return { success: false, statusCode: 404, message: "Leave not found" };
  }
  if (leave.status !== "Approved") {
    return {
      success: false,
      statusCode: 400,
      message: "Only Approved leaves can be cancelled",
    };
  }
  if (leave?.cancelStatus) {
    return {
      success: false,
      statusCode: 400,
      message: "Leave cancellation request already submitted",
    };
  }
  if (data.cancelStatus) {
    leave.cancelStatus = true;
  }
  leave.cancelReason = data.cancelReason;
  await leave.save();

  return {
    success: true,
    statusCode: 200,
    message: "Leave cancellation request submitted successfully",
    data: leave,
  };
});
