const mongoose = require("mongoose");
const Department = require("../models/departments.model");
const Designation = require("../models/designations.model");
const Employee = require("../models/employees.model");
const User = require("../models/users.model");
const { serviceHandler } = require("../utils/asyncHandler");
const {
  updateEmployeeSchema,
  updateEmployeeByAdminSchema,
  evaluationUpdateSchema,
  bonusHistorySchema,
  deleteEmployeeSchema,
  updateDesignationDepartmentSchema,
  designationDepartmentSchema,
} = require("../validations/employees.validation");
const moment = require("moment");
const { Readable } = require("stream");
const path = require("path");
const driveService = require("../utils/driveService");
const Attendance = require("../models/attendances.model");
const Leave = require("../models/leaves.model");

// const generateEmployeeId = (prefix = "EMP", length = 5) => {
//   const randomNumbers = Math.floor(Math.random() * Math.pow(10, length))
//     .toString()
//     .padStart(length, "0");

//   return `${prefix}${randomNumbers}`;
// };

// Helper function to calculate bonus history entries
const calculateBonusEntries = (
  startMonth,
  startYear,
  repeatCount,
  repeatDiff,
  evaluationType,
  notes
) => {
  const entries = [];
  let currentMonth = startMonth;
  let currentYear = startYear;

  for (let i = 0; i < repeatCount; i++) {
    entries.push({
      status: false,
      month: currentMonth,
      year: currentYear,
      type: evaluationType.charAt(0).toUpperCase() + evaluationType.slice(1),
      amount: 0,
      notes: notes,
    });

    // Calculate next month/year based on repeatDiff
    if (repeatDiff === 0) {
      // If repeatDiff is 0, add entries for consecutive months
      currentMonth += 1;
      if (currentMonth > 12) {
        currentMonth = 1;
        currentYear += 1;
      }
    } else {
      // Add repeatDiff months to get the next entry
      currentMonth += repeatDiff;
      while (currentMonth > 12) {
        currentMonth -= 12;
        currentYear += 1;
      }
    }
  }

  return entries;
};

exports.createEmployee = serviceHandler(
  async (userId, employeeData, options = {}) => {
    const {
      departmentId,
      designationId,
      dateOfJoining,
      employmentType,
      probationPeriod,
      internshipPeriod,
      bond,
      managerId,
      employeeId,
      salary,
      performance,
      utility,
      guarantee,
      availableLeaves,
    } = employeeData;

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const department = await Department.findById(departmentId);
    if (!department) {
      return {
        success: false,
        statusCode: 404,
        message: "Department not found",
      };
    }
    const designation = await Designation.findOne({
      _id: designationId,
      departmentId,
    });
    if (!designation) {
      return {
        success: false,
        statusCode: 404,
        message: "Designation not found",
      };
    }
    if (managerId) {
      const manager = await User.findOne({ _id: managerId, status: true });
      if (!manager) {
        return {
          success: false,
          statusCode: 404,
          message: "Manager not found",
        };
      }
    }
    const designationHistory = [
      {
        designation: designation.title,
        department: department.name,
        startDate: new Date(dateOfJoining),
      },
    ];

    // const todayDate = new Date(today);
    // if (!dateOfJoining || new Date(dateOfJoining) < todayDate) {
    //   return {
    //     success: false,
    //     statusCode: 400,
    //     message: "Date of joining must be today or a future date",
    //   };
    // }

    const employee = await Employee.findOne({ employeeId });
    if (employee) {
      return {
        success: false,
        statusCode: 400,
        message: "Employee with this employeeId already exists",
      };
    }

    // Parse evaluation data
    const performanceData = JSON.parse(performance);
    const utilityData = JSON.parse(utility);
    const guaranteeData = JSON.parse(guarantee);

    // Calculate bonus history entries for each evaluation type
    let bonusHistory = [];

    // Process each evaluation type
    [
      { type: "performance", data: performanceData },
      { type: "utility", data: utilityData },
      { type: "guarantee", data: guaranteeData },
    ].forEach(({ type, data }) => {
      // If status is false and we have month, year, and notes
      if (data.status === true && data.month && data.year && data.notes) {
        // Set default values for optional parameters
        const repeatCount = data.repeatCount || 1; // Default to 1 if not provided
        const repeatDiff = data.repeatDiff !== undefined ? data.repeatDiff : 1; // Default to 1 if not provided

        const bonusEntries = calculateBonusEntries(
          data.month,
          data.year,
          repeatCount,
          repeatDiff,
          type,
          data.notes
        );
        bonusHistory = bonusHistory.concat(bonusEntries);
      }
    });

    let empData = {
      userId,
      availableLeaves: availableLeaves || 0,
      employeeId,
      departmentId,
      designationId,
      dateOfJoining,
      employmentType,
      managerId: managerId || null,
      performance: performanceData,
      utility: utilityData,
      guarantee: guaranteeData,
      designationHistory,
      salary: salary,
      salaryHistory: [], // Initialize empty salary history
      bonusHistory: bonusHistory, // Add calculated bonus history
    };

    // Add initial salary history entry if salary is provided
    if (salary && salary > 0) {
      empData.salaryHistory = [
        {
          salary: salary,
          previousSalary: 0,
          incrementPercentage: 0,
          note: "Initial salary",
          createdAt: new Date(),
        },
      ];
    }
    if (probationPeriod) {
      const endDateOfProbation = new Date(
        new Date(dateOfJoining).setMonth(
          new Date(dateOfJoining).getMonth() + Number(probationPeriod)
        )
      );

      empData = {
        ...empData,
        probationPeriod,
        endDateOfProbation,
        probationStatus: true,
      };
    }
    if (internshipPeriod) {
      const endDateOfInternship = new Date(
        new Date(dateOfJoining).setMonth(
          new Date(dateOfJoining).getMonth() + Number(internshipPeriod)
        )
      );

      empData = {
        ...empData,
        internshipPeriod,
        endDateOfInternship,
        internshipStatus: true,
      };
    }

    if (bond) {
      // Bond is now stored directly in months (6, 12, 18, 24, 30, 36)
      const bondInMonths = Number(bond);

      const endDateOfBond = new Date(
        new Date(dateOfJoining).setMonth(
          new Date(dateOfJoining).getMonth() + bondInMonths
        )
      );

      empData = {
        ...empData,
        bond,
        endDateOfBond,
        bondStatus: true,
      };
    }
    const newEmployee = new Employee(empData);

    // First save to get auto-generated _id fields for bonusHistory entries
    const savedEmployee = await newEmployee.save(options);

    // Now collect bonus IDs and update the evaluation objects
    const performanceBonusIds = [];
    const utilityBonusIds = [];
    const guaranteeBonusIds = [];

    savedEmployee.bonusHistory.forEach((bonus) => {
      if (bonus.type === "Performance") {
        performanceBonusIds.push(bonus._id.toString());
      } else if (bonus.type === "Utility") {
        utilityBonusIds.push(bonus._id.toString());
      } else if (bonus.type === "Guarantee") {
        guaranteeBonusIds.push(bonus._id.toString());
      }
    });

    // Update the evaluation objects with their respective bonus IDs
    savedEmployee.performance.bonusIds = performanceBonusIds;
    savedEmployee.utility.bonusIds = utilityBonusIds;
    savedEmployee.guarantee.bonusIds = guaranteeBonusIds;

    // Save again with updated bonus IDs
    const finalEmployee = await savedEmployee.save(options);
    return { success: true, statusCode: 201, data: finalEmployee };
  }
);

exports.getEmployeeInfoData = serviceHandler(async (userId) => {
  const emp = await Employee.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(userId) } },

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
        from: "departments",
        localField: "departmentId",
        foreignField: "_id",
        as: "department",
      },
    },
    { $unwind: "$department" },

    {
      $lookup: {
        from: "designations",
        localField: "designationId",
        foreignField: "_id",
        as: "designation",
      },
    },
    { $unwind: "$designation" },

    {
      $lookup: {
        from: "users",
        localField: "managerId",
        foreignField: "_id",
        as: "manager",
      },
    },
    { $unwind: { path: "$manager", preserveNullAndEmptyArrays: true } },

    {
      $project: {
        _id: 1,
        userId: 1,
        employmentType: 1,
        dateOfJoining: 1,
        endDateOfProbation: 1,
        probationPeriod: 1,
        endDateOfInternship: 1,
        internshipPeriod: 1,
        endDateOfBond: 1,
        bond: 1,
        earnLeave: 1,
        employeeId: 1,
        availableLeaves: 1,
        designationHistory: 1,
        performance: 1,
        utility: 1,
        guarantee: 1,
        salaryHistory: 1,
        bonusHistory: 1,
        isTaskMandatory: 1,
        leaving: 1,
        fullName: "$user.fullName",
        email: "$user.email",
        phone: "$user.phone",
        role: "$user.role",
        status: "$user.status",
        departmentId: "$department._id",
        department: "$department.name",
        designationId: "$designation._id",
        designationTitle: "$designation.title",
        managerName: "$manager.fullName",
        managerId: "$manager._id",
        personalDetails: "$personalDetails",
        contactDetails: "$contactDetails",
        bankDetails: "$bankDetails",
        salary: 1,
        documents: "$documents",
      },
    },
  ]);

  if (!emp[0]) {
    return { success: false, statusCode: 404, message: "Employee not found" };
  }
  return { success: true, statusCode: 200, data: emp[0] };
});

exports.getAllEmployeeInfo = serviceHandler(async (req) => {
  const pageNumber = parseInt(req.query.page) || 1;
  const limitNumber = parseInt(req.query.limit) || 10;
  const skip = (pageNumber - 1) * limitNumber;
  const fullName = req.query.fullName || null;
  const email = req.query.email || null;
  const employeeId = req.query.employeeId || null;
  const department = req.query.department || null;
  const role = req.query.role || null;
  const status = req.query.status === "false" ? false : true;

  // Simplified sorting parameters - default to employeeId asc, no "none" option
  const sortBy = req.query.sortby || "employeeId";
  const sortOrder = req.query.sortorder === "desc" ? -1 : 1; // Default to asc (1)

  const matchStage = { "user.status": status };

  if (department) {
    matchStage.departmentId = new mongoose.Types.ObjectId(department);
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
        from: "departments",
        localField: "departmentId",
        foreignField: "_id",
        as: "department",
      },
    },
    { $unwind: "$department" },

    {
      $lookup: {
        from: "designations",
        localField: "designationId",
        foreignField: "_id",
        as: "designation",
      },
    },
    { $unwind: "$designation" },

    {
      $lookup: {
        from: "users",
        localField: "managerId",
        foreignField: "_id",
        as: "manager",
      },
    },
    { $unwind: { path: "$manager", preserveNullAndEmptyArrays: true } },

    {
      $match: {
        ...matchStage,
        ...(fullName && {
          "user.fullName": { $regex: fullName, $options: "i" },
        }),
        ...(email && { "user.email": { $regex: email, $options: "i" } }),
        ...(employeeId && {
          employeeId: { $regex: employeeId, $options: "i" },
        }),
        ...(role && { "user.role": role }),
      },
    },
    {
      $project: {
        _id: 1,
        userId: 1,
        employmentType: 1,
        dateOfJoining: 1,
        employeeId: 1,
        availableLeaves: 1,
        designationHistory: 1,
        bonusHistory: 1,
        salaryHistory: 1,
        fullName: "$user.fullName",
        email: "$user.email",
        phone: "$user.phone",
        role: "$user.role",
        status: "$user.status",
        departmentId: "$department._id",
        department: "$department.name",
        designationId: "$designation._id",
        designationTitle: "$designation.title",
        managerName: "$manager.fullName",
        managerId: "$manager._id",
        personalDetails: "$personalDetails",
        contactDetails: "$contactDetails",
        bankDetails: "$bankDetails",
        documents: "$documents",
        leaving: "$leaving",
        salary: 1,
        createdAt: 1,
        updatedAt: 1,
      },
    },
  ];

  // Apply sorting - always sort (no null check needed since we removed "none" option)
  const sortField = sortBy;
  const sortObj = { [sortField]: sortOrder };

  // Add secondary sorts to ensure stable pagination
  if (sortField !== "employeeId") {
    sortObj.employeeId = 1;
  }
  if (sortField !== "_id") {
    sortObj._id = 1; // _id is always unique
  }

  pipeline.push({ $sort: sortObj });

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

  const [countResult, employees] = await Promise.all([
    Employee.aggregate(countPipeline, aggregateOptions),
    Employee.aggregate(pipeline, aggregateOptions),
  ]);

  const totalUsers = countResult[0]?.total || 0;

  if (employees.length === 0) {
    return {
      success: false,
      statusCode: 404,
      message: "No employees found",
    };
  }

  const totalPages = Math.ceil(totalUsers / limitNumber);
  const hasNextPage = pageNumber < totalPages;
  const hasPrevPage = pageNumber > 1;

  const pagination = {
    totalItems: totalUsers,
    totalPages,
    currentPage: pageNumber,
    limit: limitNumber,
    hasNextPage,
    hasPrevPage,
  };

  return {
    success: true,
    statusCode: 200,
    data: employees,
    pagination,
  };
});

exports.getAllEmployeeEvaluation = serviceHandler(async (req) => {
  const pageNumber = parseInt(req.query.page) || 1;
  const limitNumber = parseInt(req.query.limit) || 10;
  const skip = (pageNumber - 1) * limitNumber;
  const search = req.query.search || null;
  const year = parseInt(req.query.year) || null;
  const month = parseInt(req.query.month) || null;
  const isActive = req.query.active
    ? req.query.active === "true"
      ? true
      : false
    : false;

  const matchStage = { "user.status": true };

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
        from: "departments",
        localField: "departmentId",
        foreignField: "_id",
        as: "department",
      },
    },
    { $unwind: "$department" },

    {
      $lookup: {
        from: "designations",
        localField: "designationId",
        foreignField: "_id",
        as: "designation",
      },
    },
    { $unwind: "$designation" },

    {
      $lookup: {
        from: "users",
        localField: "managerId",
        foreignField: "_id",
        as: "manager",
      },
    },
    { $unwind: { path: "$manager", preserveNullAndEmptyArrays: true } },

    {
      $match: {
        ...matchStage,
        ...(search && {
          "user.fullName": { $regex: search, $options: "i" },
        }),
      },
    },
    {
      $project: {
        _id: 1,
        userId: 1,
        employmentType: 1,
        dateOfJoining: 1,
        employeeId: 1,
        fullName: "$user.fullName",
        email: "$user.email",
        phone: "$user.phone",
        role: "$user.role",
        status: "$user.status",
        departmentId: "$department._id",
        department: "$department.name",
        designationId: "$designation._id",
        designationTitle: "$designation.title",
        managerName: "$manager.fullName",
        managerId: "$manager._id",
        bonusHistory: 1,
        createdAt: 1,
        updatedAt: 1,
      },
    },
  ];

  // // Pagination
  // pipeline.push({ $skip: skip }, { $limit: limitNumber });

  // // Count pipeline (same structure, just with count)
  // const countPipeline = pipeline.slice(0, -2).concat([{ $count: "total" }]);

  // Enhanced collation for better text sorting
  const aggregateOptions = {
    collation: {
      locale: "en",
      numericOrdering: true,
      caseLevel: false,
      strength: 2, // Case insensitive
    },
  };

  const employees = await Employee.aggregate(pipeline, aggregateOptions);

  const data = [];
  employees.map((employee) => {
    const employeeData = {
      userId: employee.userId,
      fullName: employee.fullName,
      employeeId: employee.employeeId,
      department: employee.department,
      designation: employee.designationTitle,
      manager: employee.managerName,
    };

    // Process bonus history entries as separate rows
    if (employee.bonusHistory && employee.bonusHistory.length > 0) {
      employee.bonusHistory.forEach((bonus) => {
        // Apply filters to bonus history entries
        if (year && bonus.year !== year) return;
        if (month && bonus.month !== month) return;
        if (isActive !== undefined && bonus.status !== isActive) return;
        // If isActive is false, only return data that has both month and year
        if (isActive === false && (!bonus.month || !bonus.year)) return;
        data.push({
          ...employeeData,
          evaluationType: bonus.type.toLowerCase(),
          status: bonus.status,
          month: bonus.month,
          year: bonus.year,
          amount: bonus.amount,
          notes: bonus.notes,
          bonusId: bonus._id,
          isBonusEntry: true, // Flag to identify bonus history entries
        });
      });
    }
  });

  const countResult = data.length || 0;
  // Sort data by month and year wise
  data.sort((a, b) => {
    // If isActive is false, sort in descending order
    if (isActive) {
      // First sort by year (descending)
      if (a.year !== b.year) {
        return b.year - a.year;
      }
      // Then sort by month (descending)
      return b.month - a.month;
    } else {
      // If isActive is true, sort in ascending order
      // First sort by year
      if (a.year !== b.year) {
        return a.year - b.year;
      }
      // Then sort by month
      return a.month - b.month;
    }
  });

  const responseData = data.slice(skip, skip + limitNumber);

  if (employees.length === 0) {
    return {
      success: false,
      statusCode: 404,
      message: "No employees found",
    };
  }

  const totalPages = Math.ceil(countResult / limitNumber);

  const pagination = {
    totalItems: countResult,
    totalPages,
    currentPage: pageNumber,
    limit: limitNumber,
  };

  return {
    success: true,
    statusCode: 200,
    data: responseData,
    pagination,
  };
});

exports.updateEmployeeInfo = serviceHandler(
  async (currentUser, userId, updateData) => {
    if (!userId) {
      return {
        success: false,
        statusCode: 400,
        message: "User ID is required",
      };
    }
    let schema = updateEmployeeSchema;
    const isAdmin = ["admin", "hr"].includes(currentUser.role);

    if (isAdmin) {
      schema = updateEmployeeByAdminSchema;
    }
    const { error } = schema.validate(updateData);
    if (error) {
      return { success: false, statusCode: 400, message: error.message };
    }

    const employee = await Employee.findOne({
      userId: new mongoose.Types.ObjectId(userId),
    });
    if (!employee) {
      return { success: false, statusCode: 404, message: "Employee not found" };
    }
    const isManager = await Employee.findOne({
      managerId: userId,
      status: true,
    });
    if (isManager && updateData?.status === false) {
      return {
        success: false,
        statusCode: 400,
        message:
          "Cannot deactivate employee who is a manager of other employees",
      };
    }
    // if (
    //   updateData?.dateOfJoining &&
    //   new Date(updateData?.dateOfJoining).getTime() !==
    //     new Date(employee?.dateOfJoining).getTime() &&
    //   new Date(updateData?.dateOfJoining).setHours(0, 0, 0, 0) <
    //     new Date().setHours(0, 0, 0, 0)
    // ) {
    //   return {
    //     success: false,
    //     statusCode: 400,
    //     message: "Date of joining cannot be in the past",
    //   };
    // }
    if (updateData?.personalDetails?.dob) {
      if (
        new Date(updateData?.personalDetails?.dob) >
        new Date(employee?.dateOfJoining)
      ) {
        return {
          success: false,
          statusCode: 400,
          message: "Date of birth cannot be after date of joining",
        };
      }
      const dob = new Date(updateData?.personalDetails?.dob);
      const minDate = new Date("1926-01-01");
      const maxDate = new Date("2019-12-31");
      if (dob < minDate || dob > maxDate) {
        return {
          success: false,
          statusCode: 400,
          message: "Date of birth must be between 1926-01-01 and 2019-12-31",
        };
      }
    }

    // Merge new data with existing data
    const updatedFields = {
      personalDetails: {
        ...employee.personalDetails,
        ...updateData.personalDetails,
      },
      contactDetails: {
        ...employee.contactDetails,
        ...updateData.contactDetails,
      },
      bankDetails: {
        ...employee.bankDetails,
        ...updateData.bankDetails,
      },
    };
    if (!isAdmin) {
      if (updateData?.phone) {
        const user = await User.findOne({
          phone: updateData.phone,
        });
        if (user && user._id.toString() !== userId) {
          return {
            success: false,
            statusCode: 400,
            message: "Phone number already exists",
          };
        }
      }
      await User.findByIdAndUpdate(
        userId,
        { phone: updateData.phone },
        { new: true }
      );
    }

    if (isAdmin) {
      const userUpdateFields = {};
      const allowedUserFields = [
        "fullName",
        "email",
        "phone",
        "role",
        "status",
      ];
      for (const field of allowedUserFields) {
        if (field in updateData) {
          userUpdateFields[field] = updateData[field];

          if (field === "email") {
            const user = await User.findOne({
              email: updateData.email,
            });

            if (user && user._id.toString() !== userId) {
              return {
                success: false,
                statusCode: 400,
                message: "Email already exists",
              };
            }
          }

          if (field === "phone") {
            const user = await User.findOne({
              phone: updateData.phone,
            });
            if (user && user._id.toString() !== userId) {
              return {
                success: false,
                statusCode: 400,
                message: "Phone number already exists",
              };
            }
          }
        }
      }

      if (Object.keys(userUpdateFields).length > 0) {
        await User.findByIdAndUpdate(userId, userUpdateFields, { new: true });
      }
      if (updateData.probationPeriod) {
        const endDateOfProbation = new Date(
          new Date(updateData.dateOfJoining).setMonth(
            new Date(updateData.dateOfJoining).getMonth() +
              Number(updateData.probationPeriod)
          )
        );
        updatedFields.probationPeriod = Number(updateData.probationPeriod);
        updatedFields.endDateOfProbation = endDateOfProbation;
      }
      if (updateData.internshipPeriod) {
        const endDateOfInternship = new Date(
          new Date(updateData.dateOfJoining).setMonth(
            new Date(updateData.dateOfJoining).getMonth() +
              Number(updateData.internshipPeriod)
          )
        );
        updatedFields.internshipPeriod = Number(updateData.internshipPeriod);
        updatedFields.endDateOfInternship = endDateOfInternship;
      }

      if (updateData.bond) {
        // Bond is now stored directly in months (6, 12, 18, 24, 30, 36)
        const bondInMonths = Number(updateData.bond);

        const joiningDate = new Date(updateData.dateOfJoining);
        const endDateOfBond = new Date(joiningDate);
        endDateOfBond.setMonth(joiningDate.getMonth() + bondInMonths);

        updatedFields.bond = Number(updateData.bond);
        updatedFields.endDateOfBond = endDateOfBond;
      }

      // Handle employeeId update
      if (
        updateData.employeeId &&
        updateData.employeeId !== employee.employeeId
      ) {
        // Check if the new employeeId already exists
        const existingEmployee = await Employee.findOne({
          employeeId: updateData.employeeId,
          _id: { $ne: employee._id }, // Exclude current employee
        });

        if (existingEmployee) {
          return {
            success: false,
            statusCode: 400,
            message: "Employee ID already exists",
          };
        }

        updatedFields.employeeId = updateData.employeeId;
      }

      const departmentId = updateData.departmentId || employee.departmentId;
      const designationId = updateData.designationId || employee.designationId;
      const managerId = updateData.managerId || employee.managerId;
      const department = await Department.findById(departmentId);
      if (!department) {
        return {
          success: false,
          statusCode: 404,
          message: "Department not found",
        };
      }
      const designation = await Designation.findOne({
        _id: designationId,
        departmentId,
      });
      if (!designation) {
        return {
          success: false,
          statusCode: 404,
          message: "Designation not found",
        };
      }
      const manager = await User.findById(managerId);
      if (!manager && !isAdmin) {
        return {
          success: false,
          statusCode: 404,
          message: "Manager not found",
        };
      }
      if (
        updateData?.role === "hr" &&
        !["hr", "admin"].includes(manager?.role)
      ) {
        return {
          success: false,
          statusCode: 400,
          message: "Only HR or Admin can be assigned as HR",
        };
      } else if (
        updateData?.role === "admin" &&
        manager?.role &&
        !["admin"].includes(manager?.role)
      ) {
        return {
          success: false,
          statusCode: 400,
          message: "Only Admin can be assigned as Admin",
        };
      }
      const designationHistory = employee.designationHistory || [];
      if (
        updateData.designationId &&
        updateData.designationId.toString() !==
          employee.designationId.toString()
      ) {
        // Set endDate for the last designation history entry
        if (designationHistory.length > 0) {
          const lastindex = designationHistory.length - 1;
          designationHistory[lastindex].endDate = new Date();
          designationHistory[lastindex].duration = moment
            .duration(new Date() - designationHistory[lastindex].startDate)
            .humanize();
        }
        designationHistory.push({
          designation: designation.title,
          department: department.name,
        });
      }
      updatedFields.designationHistory = designationHistory;
      if (
        updateData?.dateOfJoining &&
        new Date(updateData?.dateOfJoining) <
          new Date(employee?.personalDetails?.dob)
      ) {
        return {
          success: false,
          statusCode: 400,
          message: "Date of joining cannot be before date of birth",
        };
      }
      if (updateData?.dateOfJoining) {
        if (
          (new Date(updateData?.dateOfJoining) <=
            new Date(designationHistory[0]?.endDate) ||
            designationHistory[0]?.endDate === undefined) &&
          designationHistory.length > 0
        ) {
          designationHistory[0].startDate = new Date(updateData?.dateOfJoining);
          if (designationHistory[0]?.endDate !== undefined) {
            designationHistory[0].duration = moment
              .duration(
                new Date(designationHistory[0].endDate) -
                  new Date(updateData?.dateOfJoining)
              )
              .humanize();
          }
        } else if (designationHistory.length === 0) {
          designationHistory.push({
            designation: designation.title,
            department: department.name,
            startDate: new Date(updateData?.dateOfJoining),
          });
        } else {
          return {
            success: false,
            statusCode: 400,
            message:
              "Date of joining cannot be before the start date of designation history",
          };
        }
      }
      if (updateData?.dateOfLeaving && updateData.status === false) {
        if (
          (new Date(updateData?.dateOfLeaving) >
            new Date(
              designationHistory[designationHistory.length - 1]?.startDate
            ) ||
            designationHistory[designationHistory.length - 1]?.startDate ===
              undefined) &&
          designationHistory.length > 0
        ) {
          const lastIndex = designationHistory.length - 1;
          designationHistory[lastIndex].endDate = new Date(
            updateData?.dateOfLeaving
          );
          if (designationHistory[lastIndex]?.startDate !== undefined) {
            designationHistory[lastIndex].duration = moment
              .duration(
                new Date(updateData?.dateOfLeaving) -
                  new Date(designationHistory[lastIndex].startDate)
              )
              .humanize();
          }
          updatedFields.designationHistory = designationHistory;
          const leaving = employee.leaving;
          leaving.dateOfLeaving = new Date(updateData?.dateOfLeaving);
          updatedFields.leaving = leaving;
        } else {
          return {
            success: false,
            statusCode: 400,
            message:
              "Date of leaving cannot be before the start date of designation history",
          };
        }
      }
      updatedFields.performance = {
        ...employee.performance,
        ...updateData.performance,
      };
      updatedFields.utility = {
        ...employee.utility,
        ...updateData.utility,
      };
      updatedFields.guarantee = {
        ...employee.guarantee,
        ...updateData.guarantee,
      };
      updatedFields.dateOfJoining =
        updateData.dateOfJoining || employee.dateOfJoining;
      updatedFields.employmentType =
        updateData.employmentType || employee.employmentType;
      updatedFields.managerId = updateData.managerId || employee.managerId;
      updatedFields.departmentId =
        updateData.departmentId || employee.departmentId;
      updatedFields.designationId =
        updateData.designationId || employee.designationId;
      updatedFields.earnLeave =
        updateData.earnLeave !== undefined
          ? updateData.earnLeave
          : employee.earnLeave;
      updatedFields.availableLeaves =
        updateData.availableLeaves !== undefined
          ? updateData.availableLeaves
          : employee.availableLeaves;
      updatedFields.isTaskMandatory =
        updateData.isTaskMandatory ?? employee.isTaskMandatory;
      updatedFields.status = updateData.status ?? employee.status;

      // Handle salary history - support both create and update operations
      const salaryHistory = employee.salaryHistory || [];

      if (updateData.salaryHistoryId) {
        // Update existing salary history entry
        const salaryHistoryIndex = salaryHistory.findIndex(
          (entry) => entry._id.toString() === updateData.salaryHistoryId
        );

        if (salaryHistoryIndex === -1) {
          return {
            success: false,
            statusCode: 404,
            message: "Salary history entry not found",
          };
        }

        // Validate required fields for update
        if (!updateData.salary || updateData.previousSalary === undefined) {
          return {
            success: false,
            statusCode: 400,
            message:
              "Salary and previous salary are required for updating salary history",
          };
        }

        // Update the specific salary history entry
        salaryHistory[salaryHistoryIndex] = {
          ...salaryHistory[salaryHistoryIndex],
          salary: updateData.salary,
          previousSalary: updateData.previousSalary,
          incrementPercentage: updateData.incrementPercentage || 0,
          note: updateData.salaryNote || "",
          updatedAt: new Date(),
        };

        updatedFields.salaryHistory = salaryHistory;

        // Update current salary if this is the latest entry (most recent)
        const isLatestEntry = salaryHistoryIndex === salaryHistory.length - 1;
        if (isLatestEntry) {
          updatedFields.salary = updateData.salary;
        }
      } else if (updateData.salary && updateData.salary !== employee.salary) {
        // Create new salary history entry (existing functionality)
        const currentSalary = employee.salary || 0;
        const newSalary = updateData.salary;

        // Add new salary history entry
        salaryHistory.push({
          salary: newSalary,
          previousSalary: currentSalary,
          incrementPercentage: updateData.incrementPercentage || 0,
          note: updateData.salaryNote || "",
          createdAt: new Date(),
        });
        updatedFields.salaryHistory = salaryHistory;
        updatedFields.salary = newSalary;
      }
    }
    const updatedEmployee = await Employee.findOneAndUpdate(
      { userId: new mongoose.Types.ObjectId(userId) },
      { $set: updatedFields },
      { new: true }
    );

    return { success: true, statusCode: 200, data: updatedEmployee };
  }
);

exports.updateEmployeeEvaluationStatus = serviceHandler(
  async (userId, bonusId, amount = 1000) => {
    if (!userId) {
      return {
        success: false,
        statusCode: 400,
        message: "User ID is required",
      };
    }
    if (!bonusId) {
      return {
        success: false,
        statusCode: 400,
        message: "Bonus ID is required",
      };
    }
    if (!amount) {
      return {
        success: false,
        statusCode: 400,
        message: "Amount is required",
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

    // Find the bonus entry in bonusHistory by bonusId
    const bonusIndex = employee.bonusHistory.findIndex(
      (bonus) => bonus._id.toString() === bonusId
    );

    if (bonusIndex === -1) {
      return {
        success: false,
        statusCode: 404,
        message: "Bonus entry not found",
      };
    }

    // Update the bonus entry status and amount
    employee.bonusHistory[bonusIndex].status = true;
    employee.bonusHistory[bonusIndex].amount = amount;

    const type = employee.bonusHistory[bonusIndex].type.toLowerCase();
    const bonusIds = employee[type].bonusIds;

    // Check if there are any bonus entries with status false for this type's bonus IDs
    const hasUncompletedBonus = employee.bonusHistory.some(
      (bonus) =>
        bonusIds.includes(bonus._id.toString()) && bonus.status === false
    );

    // If no uncompleted bonuses found, update the employee type data
    if (!hasUncompletedBonus) {
      employee[type] = { status: false, bonusIds: [] };
    }

    await employee.save();

    return {
      success: true,
      statusCode: 200,
      data: employee,
      message: "Bonus status updated successfully",
    };
  }
);

exports.uploadDocumentToDrive = serviceHandler(async (file) => {
  if (!file) {
    return {
      success: false,
      statusCode: 400,
      message: "File is required",
    };
  }

  const metaData = {
    name: file.originalname,
    parents: [process.env.FOLDER_ID],
  };

  let fileStream;

  if (file.buffer) {
    fileStream = new Readable();
    fileStream.push(file.buffer);
    fileStream.push(null);
  } else {
    fileStream = require("fs").createReadStream(
      path.join(file.destination, file.filename)
    );
  }

  const media = {
    mimeType: file.mimetype,
    body: fileStream,
  };

  const response = await driveService.files.create({
    resource: metaData,
    media: media,
    fields: "id",
  });

  await driveService.permissions.create({
    fileId: response.data.id,
    requestBody: {
      role: "reader",
      type: "anyone",
    },
  });

  const fileData = await driveService.files.get({
    fileId: response.data.id,
    fields: "webViewLink, webContentLink",
  });

  return {
    success: true,
    statusCode: 200,
    data: {
      fileId: response.data.id,
      fileName: file.originalname,
      fileUrl: fileData.data.webViewLink,
    },
  };
});

function extractGoogleDriveFileID(url) {
  const regex = /\/d\/([a-zA-Z0-9_-]{25,})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

exports.updateDocument = serviceHandler(async (userId, documentId, file) => {
  if (!file) {
    return {
      success: false,
      statusCode: 400,
      message: "File is required",
    };
  }
  if (!userId) {
    return {
      success: false,
      statusCode: 400,
      message: "User ID is required",
    };
  }
  if (!documentId) {
    return {
      success: false,
      statusCode: 400,
      message: "Document ID is required",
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
  const document = employee.documents.id(documentId);
  if (!document) {
    return {
      success: false,
      statusCode: 404,
      message: "Document not found",
    };
  }
  const fileId = extractGoogleDriveFileID(document.url);
  if (!fileId) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid file URL",
    };
  }
  const metaData = {
    name: file.originalname,
    parents: [process.env.FOLDER_ID],
  };
  let fileStream;
  if (file.buffer) {
    fileStream = new Readable();
    fileStream.push(file.buffer);
    fileStream.push(null);
  } else {
    fileStream = require("fs").createReadStream(
      path.join(file.destination, file.filename)
    );
  }
  const media = {
    mimeType: file.mimetype,
    body: fileStream,
  };

  const response = await driveService.files.create({
    resource: metaData,
    media: media,
    fields: "id",
  });

  await driveService.files.delete({
    fileId: fileId,
  });

  document.url = `https://drive.google.com/file/d/${response.data.id}/view`;

  await driveService.permissions.create({
    fileId: response.data.id,
    requestBody: {
      role: "reader",
      type: "anyone",
    },
  });

  // Get the updated file data
  const fileData = await driveService.files.get({
    fileId: response.data.id,
    fields: "webViewLink, webContentLink",
  });

  document.url = fileData.data.webViewLink;
  await employee.save();

  return {
    success: true,
    statusCode: 200,
    data: {
      fileId: response.data.id,
      fileName: file.originalname,
      fileUrl: fileData.data.webViewLink,
    },
  };
});

exports.deleteDocument = serviceHandler(async (userId, documentId) => {
  if (!documentId) {
    return {
      success: false,
      statusCode: 400,
      message: "document ID is required",
    };
  }

  if (!userId) {
    return {
      success: false,
      statusCode: 400,
      message: "User ID is required",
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
  const document = employee.documents.id(documentId);
  if (!document) {
    return {
      success: false,
      statusCode: 404,
      message: "Document not found",
    };
  }
  await employee.updateOne({
    $pull: {
      documents: {
        _id: documentId,
      },
    },
  });
  const fileId = extractGoogleDriveFileID(document?.url);
  const file = await driveService.files.get({
    fileId: fileId,
    fields: "id, name",
  });

  if (!file.data.id) {
    return {
      success: false,
      statusCode: 404,
      message: "File not found",
    };
  }

  await driveService.files.delete({
    fileId: fileId,
  });

  return {
    success: true,
    statusCode: 200,
    data: null,
  };
});

exports.deleteEmployee = serviceHandler(async (userId, data, session) => {
  if (!userId) {
    return {
      success: false,
      statusCode: 400,
      message: "User ID is required",
    };
  }
  const { error } = deleteEmployeeSchema.validate(data);

  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid User ID",
    };
  }
  const isManager = await Employee.findOne({
    managerId: userId,
    status: true,
  });
  if (isManager) {
    return {
      success: false,
      statusCode: 400,
      message: "Cannot delete employee who is a manager of other employees",
    };
  }
  const isManagerDesignation = await Designation.findOne({
    managerId: userId,
    isDeleted: false,
  });
  if (isManagerDesignation) {
    return {
      success: false,
      statusCode: 400,
      message: "Cannot delete employee who is a manager of designations",
    };
  }
  const employee = await Employee.findOne({ userId, status: true });

  if (!employee) {
    return {
      success: false,
      statusCode: 404,
      message: "Employee not found",
    };
  }
  if (employee.status === false) {
    return {
      success: false,
      statusCode: 400,
      message: "Employee is already deleted",
    };
  }

  // Validate that leaving date is not before joining date
  const leavingDate = new Date(data.date);
  const joiningDate = new Date(employee.dateOfJoining);

  if (leavingDate < joiningDate) {
    return {
      success: false,
      statusCode: 400,
      message: "Date of leaving cannot be before date of joining",
    };
  }
  const designationHistory = employee.designationHistory || [];
  const lastindex = designationHistory.length - 1;
  if (
    (leavingDate <= new Date(designationHistory[lastindex]?.startDate) ||
      designationHistory[lastindex]?.startDate === undefined) &&
    designationHistory.length > 0
  ) {
    return {
      success: false,
      statusCode: 400,
      message:
        "Date of leaving cannot be before the start date of designation history",
    };
  }
  employee.leaving = {
    type: data.type,
    reasonForLeaving: data.reason,
    dateOfLeaving: data.date,
  };
  employee.status = false;
  designationHistory[lastindex].endDate = leavingDate;
  designationHistory[lastindex].duration = moment
    .duration(leavingDate - designationHistory[lastindex].startDate)
    .humanize();
  employee.designationHistory = designationHistory;
  employee.save();

  const user = await User.findByIdAndUpdate(
    { _id: userId },
    { status: false },
    { new: true, session }
  );
  if (!user) {
    return {
      success: false,
      statusCode: 404,
      message: "User not found",
    };
  }
  return {
    success: true,
    statusCode: 200,
    message: "Employee deleted successfully",
  };
});

exports.getEmployeesUnderManagerService = serviceHandler(async (userId) => {
  if (!userId) {
    return {
      success: false,
      statusCode: 400,
      message: "User ID is required",
    };
  }
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid User ID",
    };
  }
  const user = await User.findOne({ _id: userId, status: true });
  if (!user) {
    return {
      success: false,
      statusCode: 404,
      message: "User not found",
    };
  }
  const users = await Employee.aggregate([
    {
      $match: {
        managerId: new mongoose.Types.ObjectId(userId),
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
    { $unwind: "$user" },
    {
      $match: {
        "user.status": true,
      },
    },
    {
      $project: {
        _id: 1,
        userId: 1,
        employeeId: 1,
        fullName: "$user.fullName",
        email: "$user.email",
        phone: "$user.phone",
        role: "$user.role",
        status: "$user.status",
      },
    },
  ]);
  if (!users) {
    return {
      success: false,
      statusCode: 404,
      message: "Not any employee under you",
    };
  }
  return {
    success: true,
    statusCode: 200,
    data: users,
  };
});

exports.getAllEmployeeForChart = serviceHandler(async () => {
  const employees = await Employee.aggregate([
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
    { $unwind: "$department" },
    {
      $lookup: {
        from: "designations",
        localField: "designationId",
        foreignField: "_id",
        as: "designation",
      },
    },
    { $unwind: "$designation" },
    {
      $addFields: {
        managerId: {
          $cond: [{ $ifNull: ["$managerId", false] }, "$managerId", null],
        },
      },
    },
    {
      $project: {
        _id: 1,
        userId: { $toString: "$userId" }, // Convert ObjectId to string
        managerId: {
          $cond: [
            { $ifNull: ["$managerId", false] },
            { $toString: "$managerId" },
            null,
          ],
        }, // Convert ObjectId to string
        fullName: "$user.fullName",
        designation: "$designation.title",
        department: "$department.name",
        email: "$user.email",
        role: "$user.role",
        status: "$user.status",
      },
    },
  ]);

  // Create a map for quick lookup
  const employeeMap = new Map();
  employees.forEach((emp) => {
    employeeMap.set(emp.userId, emp);
  });

  // Calculate subordinate count for each employee
  const subordinateCounts = new Map();
  employees.forEach((emp) => {
    subordinateCounts.set(emp.userId, 0); // Initialize count
  });
  employees.forEach((emp) => {
    if (emp.managerId && employeeMap.has(emp.managerId)) {
      subordinateCounts.set(
        emp.managerId,
        (subordinateCounts.get(emp.managerId) || 0) + 1
      );
    }
  });

  // Find top-level employees (no managerId, self-referential, or missing manager)
  const topLevelManagerId = "683ec8730f420a3aa4b7d792"; // Manager ID not in dataset
  const heads = employees.filter((emp) => !emp.managerId);

  // Build hierarchy tree
  const buildHierarchy = (employeeId, level = 0, visited = new Set()) => {
    const employee = employeeMap.get(employeeId);
    if (!employee || visited.has(employeeId)) return [];
    visited.add(employeeId); // Prevent cycles

    const subordinates = employees.filter(
      (emp) =>
        emp.managerId === employeeId &&
        emp.userId !== emp.managerId && // Prevent self-reference
        employeeMap.has(emp.managerId) // Ensure manager exists
    );

    const children = subordinates.flatMap((sub) =>
      buildHierarchy(sub.userId, level + 1, visited)
    );

    return [
      {
        employee,
        level,
        children: subordinates.map((sub) => sub.userId),
      },
      ...children,
    ];
  };

  const hierarchy = heads.flatMap((head) => buildHierarchy(head.userId));

  // Calculate positions
  const levelHeight = 450; // Vertical spacing (as provided)
  const nodeWidth = 300; // Node width (w-64 in Tailwind)
  const horizontalSpacing = 150; // Further reduced space between sibling nodes
  const treeSpacing = 0; // Space between top-level trees (as provided)

  // Map to store node positions and subtree bounds
  const nodePositions = new Map();
  const subtreeBounds = new Map(); // Store { minX, maxX } for each subtree
  const levelXMinMax = new Map();
  const levelXPositions = new Map(); // Track used x-positions per level

  // Function to calculate positions recursively and return subtree bounds
  const calculatePositions = (employeeId, level, xOffset = 0) => {
    const item = hierarchy.find((h) => h.employee.userId === employeeId);
    if (!item) return { minX: 0, maxX: 0 }; // Return zero bounds if not found

    const subordinates = item.children;
    let subPositions = [];
    let minX = xOffset;
    let maxX = xOffset;

    // Calculate positions for subordinates first
    let currentX = xOffset;
    subordinates.forEach((childId) => {
      const childBounds = calculatePositions(childId, level + 1, currentX);
      const childPos = nodePositions.get(childId);
      if (childPos) {
        subPositions.push(childPos.x);
        currentX = childBounds.maxX + horizontalSpacing; // Move to next position
        minX = Math.min(minX, childBounds.minX);
        maxX = Math.max(maxX, childBounds.maxX);
      }
    });

    // Calculate manager's x position
    let x;
    if (subPositions.length > 0) {
      // Center over subordinates
      x = (Math.min(...subPositions) + Math.max(...subPositions)) / 2;
      // Extend bounds to include this node
      minX = Math.min(minX, x - nodeWidth / 2);
      maxX = Math.max(maxX, x + nodeWidth / 2);
    } else {
      // Leaf node: position at xOffset
      x = xOffset;
      minX = x - nodeWidth / 2;
      maxX = x + nodeWidth / 2;
    }

    // Ensure no overlap by checking used x-positions at this level
    const levelPositions = levelXPositions.get(level) || new Set();
    let attempts = 0;
    while (levelPositions.has(Math.round(x)) && attempts < 100) {
      x += nodeWidth + horizontalSpacing; // Shift right if position is taken
      minX += nodeWidth + horizontalSpacing;
      maxX += nodeWidth + horizontalSpacing;
      attempts++;
    }
    if (attempts >= 100) {
      console.warn(
        `Could not find unique position for node ${employeeId} at level ${level}, using x=${x}`
      );
    }
    levelPositions.add(Math.round(x));
    levelXPositions.set(level, levelPositions);

    const y = level * levelHeight;

    // Store position
    nodePositions.set(employeeId, { x, y });
    subtreeBounds.set(employeeId, { minX, maxX });

    // Update min/max x for this level
    const currentMinMax = levelXMinMax.get(level) || { min: x, max: x };
    levelXMinMax.set(level, {
      min: Math.min(currentMinMax.min, minX),
      max: Math.max(currentMinMax.max, maxX),
    });

    return { minX, maxX };
  };

  // Calculate positions for each top-level employee
  let currentX = 0;
  heads.forEach((head) => {
    const bounds = calculatePositions(head.userId, 0, currentX);
    currentX = bounds.maxX + treeSpacing; // Move to next top-level tree
  });

  // Create nodes
  const calculatedNodes = hierarchy.map((item) => {
    const pos = nodePositions.get(item.employee.userId) || {
      x: 0,
      y: item.level * levelHeight,
    };
    return {
      id: item.employee.userId,
      type: "employee",
      position: pos,
      data: {
        ...item.employee,
        subordinateCount: subordinateCounts.get(item.employee.userId) || 0,
      },
    };
  });

  // Calculate global x-offset to center the graph
  let globalMinX = 0;
  let globalMaxX = 0;
  levelXMinMax.forEach(({ min, max }) => {
    globalMinX = Math.min(globalMinX, min);
    globalMaxX = Math.max(globalMaxX, max);
  });
  const xOffset = -(globalMinX + globalMaxX) / 2;

  // Apply x-offset to all nodes
  const adjustedNodes = calculatedNodes.map((node) => ({
    ...node,
    position: { x: node.position.x + xOffset, y: node.position.y },
  }));

  // Create edges with explicit source and target handles
  const calculatedEdges = hierarchy.flatMap((item) =>
    item.children
      .filter((childId) => employeeMap.has(item.employee.userId))
      .map((childId) => ({
        id: `e${item.employee.userId}-${childId}`,
        source: item.employee.userId,
        target: childId,
        sourceHandle: "bottom",
        targetHandle: "top",
        type: "default",
        animated: true,
        style: {
          stroke: "#6366f1",
          strokeWidth: 2,
        },
      }))
  );

  return {
    success: true,
    statusCode: 200,
    data: {
      nodes: adjustedNodes,
      edges: calculatedEdges,
    },
  };
});

exports.UpdateEvaluation = serviceHandler(async (userId, body) => {
  // Validate the request body
  const { error } = evaluationUpdateSchema.validate(body);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  // Find the user/employee
  const employee = await Employee.findOne({
    userId: new mongoose.Types.ObjectId(userId),
  });
  if (!employee) {
    return { success: false, statusCode: 404, message: "Employee not found" };
  }

  // Check for ongoing evaluations BEFORE processing
  for (const evaluationType of ["performance", "utility", "guarantee"]) {
    if (body[evaluationType]) {
      const evaluation = body[evaluationType];
      const currentEvaluation = employee[evaluationType];

      // Check if any bonusIds exist and have status true in bonusHistory
      const hasTrueBonusEntries =
        evaluation.status === true &&
        currentEvaluation &&
        currentEvaluation.bonusIds &&
        Array.isArray(currentEvaluation.bonusIds) &&
        currentEvaluation.bonusIds.length > 0 &&
        employee.bonusHistory &&
        employee.bonusHistory.some(
          (bonus) =>
            currentEvaluation.bonusIds.includes(bonus._id.toString()) &&
            bonus.status === true
        );

      // If evaluation has true bonus entries, return error immediately
      if (hasTrueBonusEntries) {
        return {
          success: false,
          statusCode: 400, // Changed from 404 to 400 as this is a validation error
          message:
            "Ongoing evaluation! Evaluation cannot be updated. You can inactive it.",
        };
      }
    }
  }

  // Update employee evaluation data
  const updateFields = {};
  let bonusEntriesToAdd = [];
  let updatedBonusHistory = [...(employee.bonusHistory || [])];

  // Process each evaluation type (now we know none have ongoing bonuses)
  for (const evaluationType of ["performance", "utility", "guarantee"]) {
    if (body[evaluationType]) {
      const evaluation = body[evaluationType];
      const currentEvaluation = employee[evaluationType];

      // Update the evaluation data
      updateFields[evaluationType] = {
        ...currentEvaluation,
        ...evaluation,
      };

      // If status is false and bonusIds exist, remove all false status bonus history and empty bonusIds
      if (
        evaluation.status === false &&
        currentEvaluation &&
        currentEvaluation.bonusIds &&
        currentEvaluation.bonusIds.length > 0
      ) {
        // Remove bonus history entries with status false for this type
        updatedBonusHistory = updatedBonusHistory.filter(
          (bonus) =>
            !(
              bonus.status === false &&
              bonus.type ===
                evaluationType.charAt(0).toUpperCase() + evaluationType.slice(1)
            )
        );

        // Empty the bonusIds array for this evaluation type
        updateFields[evaluationType] = {
          status: false,
          bonusIds: [],
        };
      }
      // If status is true and we have month, year, and notes
      else if (
        evaluation.status === true &&
        evaluation.month &&
        evaluation.year &&
        evaluation.notes
      ) {
        // Set default values for optional parameters
        const repeatCount = evaluation.repeatCount || 1; // Default to 1 if not provided
        const repeatDiff =
          evaluation.repeatDiff !== undefined ? evaluation.repeatDiff : 1; // Default to 1 if not provided

        // Check if bonusIds exist for this evaluation type
        const existingBonusIds =
          (currentEvaluation && currentEvaluation.bonusIds) || [];

        // Get all existing bonus entries for this evaluation type (both true and false status)
        const existingBonusEntries = updatedBonusHistory.filter((bonus) =>
          existingBonusIds.includes(bonus?._id?.toString())
        );

        // Get months/years that already have status: true for this evaluation type
        const completedBonusMonths = updatedBonusHistory
          .filter(
            (bonus) =>
              bonus.type ===
                evaluationType.charAt(0).toUpperCase() +
                  evaluationType.slice(1) && bonus.status === true
          )
          .map((bonus) => `${bonus.month}-${bonus.year}`);

        // Remove existing bonus entries with status false for this evaluation type
        // But preserve entries with status true
        if (existingBonusIds.length > 0) {
          updatedBonusHistory = updatedBonusHistory.filter((bonus) => {
            // Keep the bonus if:
            // 1. It's not in the existing bonusIds for this evaluation type, OR
            // 2. It has status true (preserve completed bonuses)
            return (
              !existingBonusIds.includes(bonus?._id?.toString()) ||
              bonus.status === true
            );
          });
        }

        // Validate that evaluation month/year is not before dateOfJoining
        const joiningDate = new Date(employee.dateOfJoining);
        const evaluationDate = new Date(
          evaluation.year,
          evaluation.month - 1,
          1
        ); // month is 0-indexed in Date constructor

        if (evaluationDate < joiningDate) {
          return {
            success: false,
            statusCode: 400,
            message: `Evaluation date (${evaluation.month}/${
              evaluation.year
            }) cannot be before employee's date of joining (${joiningDate.toLocaleDateString()})`,
          };
        }

        // Create new bonus entries
        const allNewBonusEntries = calculateBonusEntries(
          evaluation.month,
          evaluation.year,
          repeatCount,
          repeatDiff,
          evaluationType,
          evaluation.notes
        );

        // Validate that all generated bonus entries are not before dateOfJoining
        const invalidEntries = allNewBonusEntries.filter((entry) => {
          const entryDate = new Date(entry.year, entry.month - 1, 1);
          return entryDate < joiningDate;
        });

        if (invalidEntries.length > 0) {
          return {
            success: false,
            statusCode: 400,
            message: `Some evaluation dates would be before employee's date of joining. First invalid date: ${invalidEntries[0].month}/${invalidEntries[0].year}`,
          };
        }

        const bonusExist = allNewBonusEntries.filter((entry) =>
          completedBonusMonths.includes(`${entry.month}-${entry.year}`)
        );
        if (bonusExist.length > 0) {
          return {
            success: false,
            statusCode: 400, // Changed from 404 to 400 as this is a validation error
            message: `Already bonus Exists for this evaluation type ${bonusExist[0].month}/${bonusExist[0].year}`,
          };
        }

        // Filter out entries for months that already have status: true
        const newBonusEntries = allNewBonusEntries.filter(
          (entry) =>
            !completedBonusMonths.includes(`${entry.month}-${entry.year}`)
        );

        // Add new entries to the collection (only those that don't conflict with completed bonuses)
        bonusEntriesToAdd = bonusEntriesToAdd.concat(newBonusEntries);
        updatedBonusHistory = updatedBonusHistory.concat(newBonusEntries);

        // Mark this evaluation for bonus ID update
        updateFields[evaluationType]._needsBonusIds = true;
      }
    }
  }

  // Set the updated bonus history
  updateFields.bonusHistory = updatedBonusHistory;

  // Update the employee document
  const updatedEmployee = await Employee.findOneAndUpdate(
    { userId: new mongoose.Types.ObjectId(userId) },
    { $set: updateFields },
    { new: true }
  );

  // If we added new bonus entries, we need to update the bonusIds arrays
  if (bonusEntriesToAdd.length > 0) {
    const bonusIdUpdates = {};

    // Collect bonus IDs for each evaluation type that needs them
    ["performance", "utility", "guarantee"].forEach((evaluationType) => {
      if (
        updateFields[evaluationType] &&
        updateFields[evaluationType]._needsBonusIds
      ) {
        // Find bonus entries for this evaluation type from the updated employee
        // Only get the newly added entries (status false) that match the notes
        // Exclude entries for months that already have completed bonuses
        const completedBonusMonthsForType = updatedEmployee.bonusHistory
          .filter(
            (bonus) =>
              bonus.type ===
                evaluationType.charAt(0).toUpperCase() +
                  evaluationType.slice(1) && bonus.status === true
          )
          .map((bonus) => `${bonus.month}-${bonus.year}`);

        const bonusIds = updatedEmployee.bonusHistory
          .filter(
            (bonus) =>
              bonus.type ===
                evaluationType.charAt(0).toUpperCase() +
                  evaluationType.slice(1) &&
              bonus.status === false &&
              bonus.notes === updateFields[evaluationType].notes &&
              !completedBonusMonthsForType.includes(
                `${bonus.month}-${bonus.year}`
              )
          )
          .map((bonus) => bonus._id.toString());

        bonusIdUpdates[`${evaluationType}.bonusIds`] = bonusIds;

        // Clean up the temporary flag
        delete updateFields[evaluationType]._needsBonusIds;
      }
    });

    // Update bonusIds if we have any to update
    if (Object.keys(bonusIdUpdates).length > 0) {
      await Employee.findOneAndUpdate(
        { userId: new mongoose.Types.ObjectId(userId) },
        { $set: bonusIdUpdates }
      );

      // Fetch the final updated employee with bonusIds
      const finalEmployee = await Employee.findOne({
        userId: new mongoose.Types.ObjectId(userId),
      });

      return {
        success: true,
        statusCode: 200,
        data: finalEmployee,
        message: "Employee evaluation updated successfully",
      };
    }
  }

  return {
    success: true,
    statusCode: 200,
    data: updatedEmployee,
    message: "Employee evaluation updated successfully",
  };
});

exports.addBonusHistory = serviceHandler(async (userId, body) => {
  // Validate the request body
  const { error } = bonusHistorySchema.validate(body);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  // Find the user/employee
  const employee = await Employee.findOne({
    userId: new mongoose.Types.ObjectId(userId),
  });
  if (!employee) {
    return { success: false, statusCode: 404, message: "Employee not found" };
  }

  // Check if bonus month/year is earlier than employee's date of joining
  const joiningDate = new Date(employee.dateOfJoining);
  const bonusDate = new Date(body.year, body.month - 1); // month is 0-indexed in Date constructor

  if (bonusDate < joiningDate) {
    return {
      success: false,
      statusCode: 400,
      message:
        "Bonus month and year cannot be earlier than employee's date of joining",
    };
  }

  // Check if bonus history with same title, month, and year already exists
  const existingBonus = employee.bonusHistory.find(
    (bonus) =>
      bonus.title === body.title &&
      bonus.month === body.month &&
      bonus.year === body.year
  );

  if (existingBonus) {
    return {
      success: false,
      statusCode: 409,
      message: "Bonus history with same title, month, and year already exists",
    };
  }

  // Add new bonus history entry
  employee.bonusHistory.push(body);

  // Save the updated employee document
  await employee.save();

  return {
    success: true,
    statusCode: 200,
    data: employee,
    message: "Bonus history added successfully",
  };
});

exports.addDesignationDepartment = serviceHandler(async (userId, body) => {
  // Validate the request body
  const { error } = designationDepartmentSchema.validate(body);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  const { designationId, departmentId, startDate } = body;

  // Find the user/employee
  const employee = await Employee.findOne({
    userId: new mongoose.Types.ObjectId(userId),
  });
  if (!employee) {
    return { success: false, statusCode: 404, message: "Employee not found" };
  }

  // Check if department exists
  const department = await Department.findOne({
    _id: departmentId,
    isDeleted: false,
  });
  if (!department) {
    return { success: false, statusCode: 404, message: "Department not found" };
  }

  // Check if designation exists and belongs to the given department
  const designation = await Designation.findOne({
    _id: designationId,
    departmentId: departmentId,
    isDeleted: false,
  });
  if (!designation) {
    return {
      success: false,
      statusCode: 404,
      message: "Designation not found in the specified department",
    };
  }

  const newStartDate = new Date(startDate);

  // Check if there's existing designation history
  if (employee.designationHistory && employee.designationHistory.length > 0) {
    // Get the last (current) designation history entry
    const lastDesignation =
      employee.designationHistory[employee.designationHistory.length - 1];

    // Check if new start date is valid (should be after or equal to last designation start date)
    const lastStartDate = new Date(lastDesignation.startDate);
    if (newStartDate < lastStartDate) {
      return {
        success: false,
        statusCode: 400,
        message:
          "New designation start date cannot be earlier than the current designation start date",
      };
    }
    if (
      lastDesignation.designation === designation.title &&
      lastDesignation.department === department.name
    ) {
      return {
        success: false,
        statusCode: 400,
        message:
          "New designation and department cannot be the same as the previous entry",
      };
    }

    // Update the last designation history entry with end date and duration
    if (!lastDesignation.endDate) {
      lastDesignation.endDate = newStartDate;

      // Calculate duration using moment.js
      lastDesignation.duration = moment
        .duration(newStartDate - lastDesignation.startDate)
        .humanize();
    }
  }

  // Add new designation history entry
  const newDesignationHistory = {
    designation: designation.title,
    department: department.name,
    startDate: newStartDate,
    endDate: null,
    duration: "Ongoing",
  };

  employee.designationHistory.push(newDesignationHistory);

  // Update current designation and department
  employee.designationId = designationId;
  employee.departmentId = departmentId;

  // Save the updated employee document
  await employee.save();

  return {
    success: true,
    statusCode: 200,
    data: employee,
    message: "Designation and department added successfully",
  };
});

exports.updateDesignationDepartment = serviceHandler(async (userId, body) => {
  // Validate the request body
  const { error } = updateDesignationDepartmentSchema.validate(body);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  const { historyId, designationId, departmentId, startDate } = body;

  // Find the user/employee
  const employee = await Employee.findOne({
    userId: new mongoose.Types.ObjectId(userId),
  });
  if (!employee) {
    return { success: false, statusCode: 404, message: "Employee not found" };
  }

  // Check if department exists
  const department = await Department.findOne({
    _id: departmentId,
    isDeleted: false,
  });
  if (!department) {
    return { success: false, statusCode: 404, message: "Department not found" };
  }

  // Check if designation exists and belongs to the given department
  const designation = await Designation.findOne({
    _id: designationId,
    departmentId: departmentId,
    isDeleted: false,
  });
  if (!designation) {
    return {
      success: false,
      statusCode: 404,
      message: "Designation not found in the specified department",
    };
  }

  // Check if designation history exists and if historyId is the last entry
  if (
    !employee.designationHistory ||
    employee.designationHistory.length === 0
  ) {
    return {
      success: false,
      statusCode: 404,
      message: "No designation history found for this employee",
    };
  }

  // Find the history entry by historyId
  const historyIndex = employee.designationHistory.findIndex(
    (history) => history._id.toString() === historyId
  );

  if (historyIndex === -1) {
    return {
      success: false,
      statusCode: 404,
      message: "Designation history entry not found",
    };
  }

  // Check if the historyId is the last entry (only last entry can be updated)
  const lastIndex = employee.designationHistory.length - 1;
  if (historyIndex !== lastIndex) {
    return {
      success: false,
      statusCode: 400,
      message: "Only the latest designation history entry can be updated",
    };
  }

  const newStartDate = new Date(startDate);
  const historyToUpdate = employee.designationHistory[historyIndex];

  // Check start date validation against previous history entry
  if (historyIndex > 0) {
    const previousHistory = employee.designationHistory[historyIndex - 1];
    const previousStartDate = new Date(previousHistory.startDate);

    if (newStartDate <= previousStartDate) {
      return {
        success: false,
        statusCode: 400,
        message:
          "Start date must be after the previous designation history start date",
      };
    }

    // Check if the new designation and department are the same as previous
    if (
      previousHistory.designation === designation.title &&
      previousHistory.department === department.name
    ) {
      return {
        success: false,
        statusCode: 400,
        message:
          "New designation and department cannot be the same as the previous entry",
      };
    }
  }

  // Update the designation history entry
  historyToUpdate.designation = designation.title;
  historyToUpdate.department = department.name;
  historyToUpdate.startDate = newStartDate;

  // Update previous history entry's end date if it exists
  if (historyIndex > 0) {
    const previousHistory = employee.designationHistory[historyIndex - 1];
    previousHistory.endDate = newStartDate;

    // Recalculate duration for previous history entry
    const previousStartDate = new Date(previousHistory.startDate);
    previousHistory.duration = moment
      .duration(newStartDate - previousStartDate)
      .humanize();
  }

  // Recalculate duration if there's an end date
  if (historyToUpdate.endDate) {
    historyToUpdate.duration = moment
      .duration(historyToUpdate.endDate - newStartDate)
      .humanize();
  }

  // Update current designation and department in employee record
  employee.designationId = designationId;
  employee.departmentId = departmentId;

  // Save the updated employee document
  await employee.save();

  return {
    success: true,
    statusCode: 200,
    data: employee,
    message: "Designation and department updated successfully",
  };
});
