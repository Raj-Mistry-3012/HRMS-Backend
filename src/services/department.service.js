const { isValidObjectId } = require("mongoose");
const Department = require("../models/departments.model");
const { serviceHandler } = require("../utils/asyncHandler");
const {
  createDepartmentSchema,
  updateDepartmentSchema,
} = require("../validations/departments.validation");
const Employee = require("../models/employees.model");
const Designation = require("../models/designations.model");

exports.createDepartment = serviceHandler(async (data) => {
  const { error } = createDepartmentSchema.validate(data);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }
  const existingDepartment = await Department.findOne({ name: data.name, isDeleted: false });
  if (existingDepartment) {
    return {
      success: false,
      statusCode: 409,
      message: "Department already exists",
    };
  }
  const department = new Department(data);
  await department.save();
  return { success: true, statusCode: 201, data: department };
});

exports.getAllDepartmentName = serviceHandler(async () => {
  const departments = await Department.find({isDeleted:false}).select("name");
  return { success: true, statusCode: 200, data: departments };
});

exports.getAllDepartmentDetails = serviceHandler(async (req) => {
  const pageNumber = parseInt(req.query.page) || 1;
  const limitNumber = parseInt(req.query.limit) || 10;
  const skip = (pageNumber - 1) * limitNumber;
  const search = req.query.search || null;

  // Simplified sorting parameters - default to createdAt desc, no "none" option
  const sortBy = req.query.sortby || "createdAt";
  const sortOrder = req.query.sortorder === "asc" ? 1 : -1; // Default to desc (-1)

const query = {isDeleted: false}; // Filter out deleted departments
  if (search) {
    query.name = { $regex: search, $options: "i" }; // Case-insensitive search
  }

  const pipeline = [
    { $match: query },
    {
      $lookup: {
        from: "employees", // Assuming the collection name for employees is 'employees'
        localField: "_id",
        foreignField: "departmentId", // Assuming 'departmentId' is the field in employees referencing the department
        pipeline: [
          {
            $lookup: {
              from: "users",
              localField: "userId",
              foreignField: "_id",
              as: "user",
            },
          },
          {
            $match: {
              "user.status": true,
            },
          },
        ],
        as: "employees",
      },
    },
    {
      $addFields: {
        totalEmployees: { $size: "$employees" },
      },
    },
    {
      $lookup: {
        from: "designations", // Assuming the collection name for designations is 'designations'
        localField: "_id",
        foreignField: "departmentId", // Assuming 'departmentId' is the field in designations referencing the department
        as: "designations",
      },
    },
    {
      $addFields: {
        designations: {
          $filter: {
            input: "$designations",
            cond: { $eq: ["$$this.isDeleted", false] }
          }
        }
      },
    },
    {
      $addFields: {
        totalDesignations: { $size: "$designations" },
      },
    },
    {
      $project: {
        employees: 0, // Exclude the employees array if not needed
        designations: 0, // Exclude the designations array if not needed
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

  const [countResult, departments] = await Promise.all([
    Department.aggregate(countPipeline, aggregateOptions),
    Department.aggregate(pipeline, aggregateOptions),
  ]);

  const totalDepartments = countResult[0]?.total || 0;

  if (departments.length === 0) {
    return { success: false, statusCode: 404, message: "No departments found" };
  }

  const totalPages = Math.ceil(totalDepartments / limitNumber);
  const hasNextPage = pageNumber < totalPages;
  const hasPrevPage = pageNumber > 1;

  const pagination = {
    totalItems: totalDepartments,
    totalPages,
    currentPage: pageNumber,
    limit: limitNumber,
    hasNextPage,
    hasPrevPage,
  };

  return { success: true, statusCode: 200, data: departments, pagination };
});

exports.updateDepartment = serviceHandler(async (departmentId, data) => {
  if (!departmentId) {
    return {
      success: false,
      statusCode: 400,
      message: "Department ID is required",
    };
  }
  if (!isValidObjectId(departmentId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid Department ID",
    };
  }
  if (!data) {
    return {
      success: false,
      statusCode: 400,
      message: "Department data is required",
    };
  }
  const { error } = updateDepartmentSchema.validate(data);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }
  const department = await Department.findById(departmentId);
  if (!department) {
    return { success: false, statusCode: 404, message: "Department not found" };
  }
  const existingDepartment = await Department.findOne({
    name: data.name,
    isDeleted: false,
    _id: { $ne: departmentId },
  });
  if (existingDepartment) {
    return {
      success: false,
      statusCode: 409,
      message: "Department already exists",
    };
  }
  if(!data.description){
    data.description = null
  }
  const updatedDepartment = await Department.findByIdAndUpdate(
    departmentId,
    data,
    { new: true }
  );
  if (!updatedDepartment) {
    return {
      success: false,
      statusCode: 500,
      message: "Failed to update department",
    };
  }
  return { success: true, statusCode: 200, data: updatedDepartment };
});

exports.deleteDepartment = serviceHandler(async (departmentId) => {
  if (!departmentId) {
    return {
      success: false,
      statusCode: 400,
      message: "Department ID is required",
    };
  }
  if (!isValidObjectId(departmentId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid Department ID",
    };
  }
  const department = await Department.findById(departmentId);
  if (!department) {
    return { success: false, statusCode: 404, message: "Department not found" };
  }
  const existingEmployees = await Employee.findOne({
    departmentId: departmentId,
    status:true
  });
  if (existingEmployees) {
    return {
      success: false,
      statusCode: 409,
      message: "Department cannot be deleted as it has employees",
    };
  }
  const existingDesignations = await Designation.findOne({
    departmentId: departmentId,
    isDeleted: false
  });
  if (existingDesignations) {
    return {
      success: false,
      statusCode: 409,
      message: "Department cannot be deleted as it has designations",
    };
  }
  const deletedDepartment = await Department.findByIdAndUpdate(
    departmentId,
    { isDeleted: true },
    { new: true }
  );
  if (!deletedDepartment) {
    return {
      success: false,
      statusCode: 500,
      message: "Failed to delete department",
    };
  }
  return {
    success: true,
    statusCode: 200,
    message: "Department deleted successfully",
  };
});
