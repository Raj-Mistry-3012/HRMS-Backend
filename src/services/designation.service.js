const Designation = require("../models/designations.model");
const Department = require("../models/departments.model");
const Employee = require("../models/employees.model");
const User = require("../models/users.model");
const { serviceHandler } = require("../utils/asyncHandler");
const {
  createDesignationSchema,
  updateDesignationSchema,
} = require("../validations/designation.validation");
const { isValidObjectId } = require("mongoose");

exports.createDesignation = serviceHandler(async (data) => {
  const { error } = createDesignationSchema.validate(data);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }
  const existingDesignation = await Designation.findOne({
    title: data.title,
    departmentId: data.departmentId,
    isDeleted: false,
  });
  if (existingDesignation) {
    return {
      success: false,
      statusCode: 409,
      message: "Designation already exists",
    };
  }
  const department = await Department.findById(data.departmentId);
  if (!department) {
    return { success: false, statusCode: 404, message: "Department not found" };
  }
  if (data.managerId) {
    const manager = await User.findOne({ _id: data.managerId, status: true });
    if (!manager) {
      return { success: false, statusCode: 404, message: "Manager not found" };
    }
  }
  const designation = new Designation({
    title: data.title,
    departmentId: data.departmentId,
    managerId: data.managerId || null,
  });
  await designation.save();
  return { success: true, statusCode: 201, data: designation };
});

exports.getAllDesignationName = serviceHandler(async (departmentId) => {
  const designations = await Designation.find({
    departmentId,
    isDeleted: false,
  }).select("title");
  return { success: true, statusCode: 200, data: designations };
});

exports.getAllDesignationDetails = serviceHandler(async (req) => {
  const pageNumber = parseInt(req.query.page) || 1;
  const limitNumber = parseInt(req.query.limit) || 10;
  const skip = (pageNumber - 1) * limitNumber;
  const search = req.query.search || null;

  // Simplified sorting parameters - default to createdAt desc, no "none" option
  const sortBy = req.query.sortby || "createdAt";
  const sortOrder = req.query.sortorder === "asc" ? 1 : -1; // Default to desc (-1)

  const query = { isDeleted: false };
  if (search) {
    query.title = { $regex: search, $options: "i" }; // Case-insensitive search
  }

  const pipeline = [
    { $match: query },
    {
      $lookup: {
        from: "departments", // Assuming the collection name for departments is 'departments'
        localField: "departmentId",
        foreignField: "_id", // Assuming '_id' is the field in departments referencing the department
        as: "department",
      },
    },
    {
      $unwind: "$department",
    },
    {
      $lookup: {
        from: "employees", // Assuming the collection name for employees is 'employees'
        localField: "_id",
        foreignField: "designationId", // Assuming 'designationId' is the field in employees referencing the department
        as: "employees",
      },
    },
    {
      $addFields: {
        employees: {
          $filter: {
            input: "$employees",
            cond: { $eq: ["$$this.status", true] },
          },
        },
      },
    },
    {
      $addFields: {
        totalEmployees: { $size: "$employees" },
      },
    },
    {
      $lookup: {
        from: "users", // Assuming the collection name for users is 'users'
        localField: "managerId",
        foreignField: "_id", // Assuming '_id' is the field in users referencing the manager
        as: "manager",
      },
    },
    {
      $unwind: { path: "$manager", preserveNullAndEmptyArrays: true },
    },
    {
      $project: {
        _id: 1,
        title: 1,
        status: 1,
        manager: "$manager.fullName",
        managerId: "$manager._id",
        createdAt: 1,
        updatedAt: 1,
        department: 1,
        totalEmployees: 1,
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

  const [countResult, designations] = await Promise.all([
    Designation.aggregate(countPipeline, aggregateOptions),
    Designation.aggregate(pipeline, aggregateOptions),
  ]);

  const totalDesignations = countResult[0]?.total || 0;

  if (designations.length === 0) {
    return {
      success: false,
      statusCode: 404,
      message: "No designations found",
    };
  }

  const totalPages = Math.ceil(totalDesignations / limitNumber);
  const hasNextPage = pageNumber < totalPages;
  const hasPrevPage = pageNumber > 1;

  const pagination = {
    totalItems: totalDesignations,
    totalPages,
    currentPage: pageNumber,
    limit: limitNumber,
    hasNextPage,
    hasPrevPage,
  };

  return {
    success: true,
    statusCode: 200,
    data: designations,
    pagination,
  };
});

exports.updateDesignation = serviceHandler(async (designationId, data) => {
  if (!designationId) {
    return {
      success: false,
      statusCode: 400,
      message: "Designation ID is required",
    };
  }
  if (!isValidObjectId(designationId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid Designation ID",
    };
  }
  if (!data) {
    return {
      success: false,
      statusCode: 400,
      message: "Designation data is required",
    };
  }
  const { error } = updateDesignationSchema.validate(data);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }
  if (data.departmentId) {
    const department = await Department.findById(data.departmentId);
    if (!department) {
      return {
        success: false,
        statusCode: 404,
        message: "Department not found",
      };
    }
  }
  if (data.managerId) {
    const manager = await User.findOne({ _id: data.managerId, status: true });
    if (!manager) {
      return {
        success: false,
        statusCode: 404,
        message: "Manager not found",
      };
    }
  }
  const existingDesignation = await Designation.findOne({
    title: data.title,
    _id: { $ne: designationId },
    isDeleted: false,
  });
  if (existingDesignation) {
    return {
      success: false,
      statusCode: 409,
      message: "Designation already exists",
    };
  }
  if (!data.managerId) {
    data.managerId = null;
  }
  const designation = await Designation.findByIdAndUpdate(designationId, data, {
    new: true,
  });
  if (!designation) {
    return {
      success: false,
      statusCode: 404,
      message: "Designation not found",
    };
  }
  return { success: true, statusCode: 200, data: designation };
});

exports.deleteDesignation = serviceHandler(async (designationId) => {
  if (!designationId) {
    return {
      success: false,
      statusCode: 400,
      message: "Designation ID is required",
    };
  }
  if (!isValidObjectId(designationId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid Designation ID",
    };
  }
  const existingEmployee = await Employee.findOne({
    designationId,
    status: true,
  });
  if (existingEmployee) {
    return {
      success: false,
      statusCode: 409,
      message: "Designation cannot be deleted as it is assigned to an employee",
    };
  }
  const designation = await Designation.findByIdAndUpdate(
    designationId,
    { isDeleted: true },
    { new: true }
  );
  if (!designation) {
    return {
      success: false,
      statusCode: 404,
      message: "Designation not found",
    };
  }
  return { success: true, statusCode: 200, data: designation };
});
