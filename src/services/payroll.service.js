const { serviceHandler } = require("../utils/asyncHandler");
const {
  createPayrollSchema,
  updatePayrollSchema,
} = require("../validations/payroll.validation");
const Payroll = require("../models/payroll.model");
const Employee = require("../models/employees.model");
const Holiday = require("../models/holidays.model");
const Attendance = require("../models/attendances.model");
const { isValidObjectId, default: mongoose } = require("mongoose");
const { createNotification } = require("./notification.service");

exports.createPayroll = serviceHandler(async (data) => {
  const { error } = createPayrollSchema.validate(data);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  const userId = data.userId;

  if (!isValidObjectId(userId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid user ID format",
    };
  }

  const employee = await Employee.findOne({ userId });
  if (!employee) {
    return {
      success: false,
      statusCode: 404,
      message: "Employee not found",
    };
  }

  const existingPayroll = await Payroll.findOne({
    userId: userId,
    month: data.month,
    year: data.year,
  });

  if (existingPayroll) {
    return {
      success: false,
      statusCode: 409,
      message: `Payroll already exists for this employee for ${data.month}/${data.year}`,
    };
  }

  const totalDays = new Date(data.year, data.month, 0).getDate();

  const dailyWage = data.totalMonthlySalary / data.workingDays;

  const baseSalary = dailyWage * data.attendanceDays;

  let totalAdjustments = 0;
  if (data.salaryAdjustments && data.salaryAdjustments.length > 0) {
    totalAdjustments = data.salaryAdjustments.reduce((sum, adjustment) => {
      return sum + (adjustment.amount || 0);
    }, 0);
  }

  const totalNetPay = baseSalary + totalAdjustments;

  const payrollData = {
    userId: userId,
    employeeId: employee._id,
    month: data.month,
    year: data.year,
    totalDays: totalDays,
    totalMonthlySalary: data.totalMonthlySalary,
    workingDays: data.workingDays,
    attendanceDays: data.attendanceDays,
    dailyWage: Math.round(dailyWage * 100) / 100,
    LOP: data.LOP || 0,
    salaryAdjustments: data.salaryAdjustments || [],
    totalNetPay: Math.round(totalNetPay * 100) / 100,
    comments: data.comments || "",
    totalPayableSalary: data.totalPayableSalary || 0,
  };

  const payroll = new Payroll(payrollData);
  await createNotification({
    userId: [userId.toString()],
    title: "Payroll Created",
    type: "payroll",
    message: `Payroll for ${data.month}/${data.year} has been created successfully.`,
  });
  await payroll.save();

  return {
    success: true,
    statusCode: 201,
    data: {
      payroll,
      calculations: {
        baseSalary: Math.round(baseSalary * 100) / 100,
        totalAdjustments: Math.round(totalAdjustments * 100) / 100,
        dailyWage: Math.round(dailyWage * 100) / 100,
        totalNetPay: Math.round(totalNetPay * 100) / 100,
      },
    },
  };
});

exports.getAllPayrolls = serviceHandler(async (query) => {
  let {
    page = 1,
    limit = 10,
    userId,
    month = new Date().getMonth() === 0 ? 12 : new Date().getMonth(),
    year = new Date().getMonth() === 0 
      ? new Date().getFullYear() - 1 
      : new Date().getFullYear(),
    fullName,
    employeeId,
    sortBy = "createdAt",
    sortOrder = "desc",
  } = query;

  const matchStage = {};
  if (userId && isValidObjectId(userId)) {
    matchStage.userId = new mongoose.Types.ObjectId(userId);
    limit = 12;
    month = null;
  }
  if (month) {
    matchStage.month = parseInt(month);
  }
  if (year) {
    matchStage.year = parseInt(year);
  }

  const skip = (parseInt(page) - 1) * parseInt(limit);
  const sortOptions = {};
  sortOptions[sortBy] = sortOrder === "desc" ? -1 : 1;

  const pipeline = [
    ...(Object.keys(matchStage).length > 0 ? [{ $match: matchStage }] : []),

    {
      $lookup: {
        from: "employees",
        localField: "employeeId",
        foreignField: "_id",
        as: "employee",
        pipeline: [
          {
            $project: {
              employeeId: 1,
            },
          },
        ],
      },
    },
    {
      $lookup: {
        from: "users",
        localField: "userId",
        foreignField: "_id",
        as: "user",
        pipeline: [
          {
            $project: {
              fullName: 1,
              email: 1,
              _id: 1,
            },
          },
        ],
      },
    },

    {
      $unwind: {
        path: "$employee",
        preserveNullAndEmptyArrays: true,
      },
    },

    {
      $unwind: {
        path: "$user",
        preserveNullAndEmptyArrays: true,
      },
    },

    ...(fullName || employeeId
      ? [
          {
            $match: {
              $and: [
                ...(fullName
                  ? [{ "user.fullName": { $regex: fullName, $options: "i" } }]
                  : []),
                ...(employeeId
                  ? [
                      {
                        "employee.employeeId": {
                          $regex: employeeId,
                          $options: "i",
                        },
                      },
                    ]
                  : []),
              ],
            },
          },
        ]
      : []),

    {
      $project: {
        _id: 1,
        userId: 1,
        employeeId: 1,
        month: 1,
        year: 1,
        totalDays: 1,
        totalMonthlySalary: 1,
        workingDays: 1,
        attendanceDays: 1,
        dailyWage: 1,
        LOP: 1,
        salaryAdjustments: 1,
        totalNetPay: 1,
        comments: 1,
        totalPayableSalary: 1,
        user: {
          _id: "$user._id",
          employeeId: "$employee.employeeId",
          name: "$user.fullName",
          email: "$user.email",
        },
        createdAt: 1,
      },
    },

    { $sort: sortOptions },

    {
      $facet: {
        payrolls: [{ $skip: skip }, { $limit: parseInt(limit) }],
        totalCount: [{ $count: "count" }],
        statistics: [
          {
            $group: {
              _id: null,
              totalExpense: { $sum: "$totalNetPay" },
              averageSalary: { $avg: "$totalNetPay" },
              totalRecords: { $sum: 1 },
            },
          },
        ],
      },
    },
  ];

  const result = await Payroll.aggregate(pipeline);

  const payrolls = result[0]?.payrolls || [];
  const totalCount = result[0]?.totalCount[0]?.count || 0;
  const statistics = result[0]?.statistics[0] || {
    totalExpense: 0,
    averageSalary: 0,
    totalRecords: 0,
  };
  const totalPages = Math.ceil(totalCount / parseInt(limit));

  return {
    success: true,
    statusCode: 200,
    data: {
      payrolls,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalCount,
        limit: parseInt(limit),
      },
      statistics: {
        totalExpense: statistics.totalExpense || 0,
        averageSalary: Math.round((statistics.averageSalary || 0) * 100) / 100,
        totalRecords: statistics.totalRecords || 0,
      },
    },
  };
});

exports.getPayrollById = serviceHandler(async (id) => {
  if (!isValidObjectId(id)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid payroll ID format",
    };
  }

  const payroll = await Payroll.findById(id)
    .populate("employeeId", "employeeId")
    .populate("userId", "fullName email");

  if (!payroll) {
    return {
      success: false,
      statusCode: 404,
      message: "Payroll not found",
    };
  }

  return {
    success: true,
    statusCode: 200,
    data: payroll,
  };
});

exports.updatePayroll = serviceHandler(async (id, data) => {
  const { error } = updatePayrollSchema.validate(data);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }
  const userId = data.userId;

  if (!isValidObjectId(id)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid payroll ID format",
    };
  }

  if (!isValidObjectId(userId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid user ID format",
    };
  }

  const payroll = await Payroll.findById(id);
  if (!payroll) {
    return {
      success: false,
      statusCode: 404,
      message: "Payroll not found",
    };
  }

  // Verify userId matches the payroll's userId
  if (payroll.userId.toString() !== userId) {
    return {
      success: false,
      statusCode: 403,
      message: "User ID does not match payroll record",
    };
  }

  // Check for duplicate payroll if month or year is updated
  if (data.month !== undefined || data.year !== undefined) {
    const month = data.month !== undefined ? data.month : payroll.month;
    const year = data.year !== undefined ? data.year : payroll.year;

    const existingPayroll = await Payroll.findOne({
      userId,
      month,
      year,
      _id: { $ne: id }, // Exclude the current payroll
    });

    if (existingPayroll) {
      return {
        success: false,
        statusCode: 409,
        message: `Payroll already exists for this employee for ${month}/${year}`,
      };
    }
  }

  // Store original values for calculations
  const updates = {};
  const month = data.month !== undefined ? data.month : payroll.month;
  const year = data.year !== undefined ? data.year : payroll.year;
  const totalMonthlySalary =
    data.totalMonthlySalary || payroll.totalMonthlySalary;
  const workingDays = data.workingDays || payroll.workingDays;
  const attendanceDays = data.attendanceDays || payroll.attendanceDays;
  const salaryAdjustments = data.salaryAdjustments || payroll.salaryAdjustments;

  // Validate attendance days against working days
  if (data.attendanceDays !== undefined || data.workingDays !== undefined) {
    if (attendanceDays > workingDays) {
      return {
        success: false,
        statusCode: 400,
        message: "Attendance days cannot exceed working days",
      };
    }
  }

  // Calculate new values
  const totalDays = new Date(year, month, 0).getDate();
  const dailyWage = totalMonthlySalary / workingDays;
  const baseSalary = dailyWage * attendanceDays;
  const totalAdjustments = salaryAdjustments.reduce((sum, adjustment) => {
    return sum + (adjustment.amount || 0);
  }, 0);
  const totalNetPay = baseSalary + totalAdjustments;

  // Prepare updates (excluding userId as it's not changeable)
  if (data.month !== undefined) updates.month = month;
  if (data.year !== undefined) updates.year = year;
  if (data.totalMonthlySalary !== undefined)
    updates.totalMonthlySalary = totalMonthlySalary;
  if (data.workingDays !== undefined) updates.workingDays = workingDays;
  if (data.attendanceDays !== undefined)
    updates.attendanceDays = attendanceDays;
  if (data.LOP !== undefined) updates.LOP = data.LOP;
  if (data.salaryAdjustments !== undefined)
    updates.salaryAdjustments = salaryAdjustments;
  if (data.comments !== undefined) updates.comments = data.comments;
  if (data.totalPayableSalary !== undefined)
    updates.totalPayableSalary = data.totalPayableSalary;

  // Update calculated fields
  updates.totalDays = totalDays;
  updates.dailyWage = Math.round(dailyWage * 100) / 100;
  updates.totalNetPay = Math.round(totalNetPay * 100) / 100;

  const updatedPayroll = await Payroll.findByIdAndUpdate(
    id,
    { $set: updates },
    { new: true }
  );

  return {
    success: true,
    statusCode: 200,
    data: {
      payroll: updatedPayroll,
      calculations: {
        baseSalary: Math.round(baseSalary * 100) / 100,
        totalAdjustments: Math.round(totalAdjustments * 100) / 100,
        dailyWage: Math.round(dailyWage * 100) / 100,
        totalNetPay: Math.round(totalNetPay * 100) / 100,
      },
    },
  };
});

exports.deletePayroll = serviceHandler(async (id) => {
  if (!isValidObjectId(id)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid payroll ID format",
    };
  }

  const payroll = await Payroll.findById(id);
  if (!payroll) {
    return {
      success: false,
      statusCode: 404,
      message: "Payroll not found",
    };
  }

  await Payroll.findByIdAndDelete(id);

  return {
    success: true,
    statusCode: 200,
    message: "Payroll deleted successfully",
  };
});

const calculateWorkingDays = async (month, year) => {
  const startDate = new Date(Date.UTC(year, month - 1, 1));
  startDate.setUTCHours(0, 0, 0, 0);

  const endDate = new Date(Date.UTC(year, month, 0));
  endDate.setUTCHours(23, 59, 59, 999);

  // Get holidays for the month
  const holidays = await Holiday.find({
    date: {
      $gte: startDate,
      $lte: endDate,
    },
  });

  let workingDays = 0;
  let currentDate = new Date(startDate);

  while (currentDate <= endDate) {
    const isWeekend = currentDate.getDay() === 0 || currentDate.getDay() === 6;
    const isHoliday = holidays.some(
      (holiday) => holiday.date.toDateString() === currentDate.toDateString()
    );

    if (!isWeekend && !isHoliday) {
      workingDays++;
    }
    currentDate.setDate(currentDate.getDate() + 1);
  }

  return workingDays;
};

// Helper function to calculate attendance days
const calculateAttendanceDays = async (userId, month, year) => {
  const startDate = new Date(Date.UTC(year, month - 1, 1));
  startDate.setUTCHours(0, 0, 0, 0);

  const endDate = new Date(Date.UTC(year, month, 0));
  endDate.setUTCHours(23, 59, 59, 999);

  const attendanceRecords = await Attendance.find({
    userId,
    date: {
      $gte: startDate,
      $lte: endDate,
    },
    status: { $in: ["Present", "Half-Day"] },
  });

  return attendanceRecords.reduce((total, record) => {
    return total + (record.status === "Half-Day" ? 0.5 : 1);
  }, 0);
};

exports.getEmployeePayrollInfo = serviceHandler(async (data) => {
  const { userId, month, year } = data;

  if (!userId) {
    return {
      success: false,
      statusCode: 400,
      message: "Employee ID is required",
    };
  }

  if (!month || !year) {
    return {
      success: false,
      statusCode: 400,
      message: "Month and year are required in query parameters",
    };
  }

  const monthNum = parseInt(month);
  const yearNum = parseInt(year);

  if (isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
    return {
      success: false,
      statusCode: 400,
      message: "Month must be a valid number between 1 and 12",
    };
  }

  if (
    isNaN(yearNum) ||
    yearNum < 1900 ||
    yearNum > new Date().getFullYear() + 10
  ) {
    return {
      success: false,
      statusCode: 400,
      message: "Please provide a valid year",
    };
  }

  const employee = await Employee.findOne({ userId: userId });

  if (!employee) {
    return {
      success: false,
      statusCode: 404,
      message: "Employee not found",
    };
  }

  const unpaidLeave = employee.unpaidLeaves.find(
    (leave) => leave.month === monthNum && leave.year === yearNum
  );

  // Fetch bonus history with status false for the given month and year
  const bonusHistory = employee.bonusHistory.filter(
    (bonus) =>
      bonus.status === false &&
      bonus.month === monthNum &&
      bonus.year === yearNum
  );

  const workingDays = await calculateWorkingDays(monthNum, yearNum);

  // const attendanceDays = await calculateAttendanceDays(
  //   userId,
  //   monthNum,
  //   yearNum
  // );

  const dailySalary = employee.salary / workingDays;
  const unpaidLeaveDays = unpaidLeave ? unpaidLeave.totalLeave : 0;
  const payableSalary = dailySalary * (workingDays - unpaidLeaveDays);
  const attendanceDays = workingDays - unpaidLeaveDays;

  const responseData = {
    employeeId: employee.employeeId,
    userId: employee.userId,
    month: monthNum,
    year: yearNum,
    monthlySalary: employee.salary || 0,
    payableSalary: payableSalary > 0 ? Math.round(payableSalary) : 0,
    workingDays,
    attendanceDays,
    unpaidLeaveDays,
    hasUnpaidLeave: !!unpaidLeave,
    bonusHistory: bonusHistory.map((bonus) => ({
      _id: bonus._id,
      type: bonus.type,
      amount: bonus.amount,
      notes: bonus.notes,
      status: bonus.status,
      month: bonus.month,
      year: bonus.year,
    })),
  };

  if (unpaidLeave) {
    responseData.unpaidLeaveId = unpaidLeave._id;
  }

  return {
    success: true,
    statusCode: 200,
    message: "Employee payroll information retrieved successfully",
    data: responseData,
  };
});
