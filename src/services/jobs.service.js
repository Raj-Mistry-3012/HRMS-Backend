const { serviceHandler } = require("../utils/asyncHandler");
const {
  createJobSchema,
  updateJobSchema,
} = require("../validations/jobs.validation");
const mongoose = require("mongoose");
const Job = require("../models/jobs.model");
const Designation = require("../models/designations.model");
const Department = require("../models/departments.model");
const { isValidObjectId } = require("mongoose");

exports.createJob = serviceHandler(async (data) => {
  const { error } = createJobSchema.validate(data);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  // Validate that job is not being posted on a past date
  if (data.postedDate) {
    const postedDate = new Date(data.postedDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Reset time to start of day for accurate comparison

    if (postedDate < today) {
      return {
        success: false,
        statusCode: 400,
        message: "Job cannot be posted on a past date",
      };
    }
  }
  // Validate departmentId
  const department = await Department.findById(data.departmentId);
  if (!department) {
    return {
      success: false,
      statusCode: 404,
      message: "Department not found",
    };
  }

  // Validate designationId
  const designation = await Designation.findOne({
    _id: data.designationId,
    departmentId: data.departmentId,
  });
  if (!designation) {
    return {
      success: false,
      statusCode: 404,
      message: "Designation not found",
    };
  }

  // Check if designation belongs to the specified department
  if (!designation.departmentId.equals(department._id)) {
    return {
      success: false,
      statusCode: 400,
      message:
        "The specified designation does not belong to the selected department",
    };
  }

  // Check if this is a repost (same title, department, designation with closed status)
  const existingClosedJob = await Job.findOne({
    title: data.title,
    departmentId: data.departmentId,
    designationId: data.designationId,
    status: "Closed",
  });

  // If this is a repost of a closed job, reset totalSelected to 0 and totalPosition to 1
  if (existingClosedJob) {
    data.totalSelected = 0;
    if (!data.totalPosition) {
      data.totalPosition = 1;
    }
  }

  // Modified duplicate check - Allow repost if creating as Draft
  if (data.status !== "Draft") {
    // Only check for duplicates if status is Active or not specified (defaults to Active)
    const duplicateCheckQuery = {
      title: data.title,
      status: { $in: ["Active", "Draft"] },
    };

    const existingJob = await Job.findOne(duplicateCheckQuery);

    if (existingJob) {
      return {
        success: false,
        statusCode: 409,
        message: "Job with this title already exists",
      };
    }
  } else {
    // For Draft jobs, only check against Active jobs to allow reposting
    const duplicateCheckQuery = {
      title: data.title,
      status: "Active",
    };

    const existingJob = await Job.findOne(duplicateCheckQuery);

    if (existingJob) {
      return {
        success: false,
        statusCode: 409,
        message:
          "An active job with this title already exists. Please use a different title or wait until the active job is closed.",
      };
    }
  }

  // Create new job with the data
  const job = new Job(data);
  await job.save();

  return {
    success: true,
    statusCode: 201,
    data: job,
    message: existingClosedJob
      ? "Job reposted successfully with reset counters"
      : "Job created successfully",
  };
});

exports.getAllJobs = serviceHandler(async (req) => {
  const pageNumber = parseInt(req.query.page) || 1;
  const limitNumber = parseInt(req.query.limit) || 10;
  const skip = (pageNumber - 1) * limitNumber;
  const title = req.query.title || null;
  const departmentName = req.query.departmentName || null;
  const designationTitle = req.query.designationTitle || null;
  const department = req.query.department || null;
  const status = req.query.status || null;

  // Simplified sorting parameters - default to postedDate desc, no "none" option
  const sortBy = req.query.sortby || "postedDate";
  const sortOrder = req.query.sortorder === "asc" ? 1 : -1; // Default to desc (-1)
  const isEmployee = req.user.role === "employee";

  const matchStage = {};

  // Department filter
  if (department) {
    if (!mongoose.Types.ObjectId.isValid(department)) {
      return {
        success: false,
        statusCode: 400,
        message: "Invalid Department ID format",
      };
    }
    const departmentExists = await Department.exists({ _id: department });
    if (!departmentExists) {
      return {
        success: false,
        statusCode: 404,
        message: "Department not found",
      };
    }
    matchStage.departmentId = new mongoose.Types.ObjectId(department);
  }

  // Status filter
  if (status && status !== "all") {
    // For specific status, show only that status
    matchStage.status = status;
  } else if (!status || status === "all") {
    // If no status filter or "All" is selected, show all statuses (Active and Draft)
    if (isEmployee) {
      matchStage.status = { $in: ["Active"] }; // Employees see only Active and Draft jobs
    } else {
      matchStage.status = { $in: ["Active", "Draft"] }; // Admins see all except Deleted
    }
  }

  const pipeline = [
    { $match: matchStage },
    {
      $lookup: {
        from: "departments",
        localField: "departmentId",
        foreignField: "_id",
        as: "departmentInfo",
      },
    },
    {
      $lookup: {
        from: "designations",
        localField: "designationId",
        foreignField: "_id",
        as: "designationInfo",
      },
    },
    { $unwind: { path: "$departmentInfo", preserveNullAndEmptyArrays: false } },
    {
      $unwind: { path: "$designationInfo", preserveNullAndEmptyArrays: false },
    },
    {
      $match: {
        "departmentInfo.status": { $ne: "Deleted" },
        "designationInfo.status": { $ne: "Deleted" },
        ...(title && { title: { $regex: title, $options: "i" } }),
        ...(departmentName && {
          "departmentInfo.name": { $regex: departmentName, $options: "i" },
        }),
        ...(designationTitle && {
          "designationInfo.title": { $regex: designationTitle, $options: "i" },
        }),
      },
    },
    {
      $project: {
        _id: 1,
        title: 1,
        description: 1,
        postedDate: 1,
        status: 1,
        type: 1,
        location: 1,
        createdAt: 1,
        updatedAt: 1,
        requirements: 1,
        totalPosition: 1,
        totalSelected: 1,
        departmentName: { $ifNull: ["$departmentInfo.name", "N/A"] },
        designationTitle: { $ifNull: ["$designationInfo.title", "N/A"] },
        designationId: 1,
        departmentId: 1,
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

  const [countResult, jobs] = await Promise.all([
    Job.aggregate(countPipeline, aggregateOptions),
    Job.aggregate(pipeline, aggregateOptions),
  ]);

  const totalItems = countResult[0]?.total || 0;

  if (jobs.length === 0) {
    return {
      success: false,
      statusCode: 404,
      message: "No jobs found",
    };
  }

  const totalPages = Math.ceil(totalItems / limitNumber);
  const hasNextPage = pageNumber < totalPages;
  const hasPrevPage = pageNumber > 1;

  const pagination = {
    totalItems,
    totalPages,
    currentPage: pageNumber,
    limit: limitNumber,
    hasNextPage,
    hasPrevPage,
  };

  return {
    success: true,
    statusCode: 200,
    data: jobs,
    pagination,
  };
});

exports.updateJob = serviceHandler(async (jobId, updateData) => {
  const { error } = updateJobSchema.validate(updateData);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  // Validate that job is not being updated with a past date
  if (updateData.postedDate) {
    const postedDate = new Date(updateData.postedDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Reset time to start of day for accurate comparison

    if (updateData < today) {
      return {
        success: false,
        statusCode: 400,
        message: "Job cannot be updated with a past date",
      };
    }
  }

  // Get the current job first
  const currentJob = await Job.findById(jobId);
  if (!currentJob) {
    return { success: false, statusCode: 404, message: "Job not found" };
  }

  // Check designation and department linkage if either is being updated
  if (updateData.designationId || updateData.departmentId) {
    const designationId = updateData.designationId || currentJob.designationId;
    const departmentId = updateData.departmentId || currentJob.departmentId;

    // Validate designation
    const designation = await Designation.findOne({
      _id: designationId,
      departmentId: departmentId,
    });
    if (!designation) {
      return {
        success: false,
        statusCode: 404,
        message: "Designation not found",
      };
    }

    // Validate department
    const department = await Department.findById(departmentId);
    if (!department) {
      return {
        success: false,
        statusCode: 404,
        message: "Department not found",
      };
    }

    // Check if designation belongs to the department
    if (!designation.departmentId.equals(department._id)) {
      return {
        success: false,
        statusCode: 400,
        message:
          "The specified designation does not belong to the selected department",
      };
    }
  }

  // Check for duplicate job title when updating
  if (updateData.title) {
    // Determine the final status after update
    const finalStatus = updateData.status || currentJob.status;

    // If the final status is "Closed", allow duplicate titles (multiple closed jobs can have same title)
    if (finalStatus !== "Closed") {
      // Only check for duplicates if the final status is Active or Draft
      const duplicateCheckQuery = {
        title: updateData.title,
        _id: { $ne: jobId }, // Exclude current job from the check
        status: { $in: ["Active", "Draft"] }, // Only check against Active and Draft jobs
      };

      const existingJob = await Job.findOne(duplicateCheckQuery);

      if (existingJob) {
        return {
          success: false,
          statusCode: 409,
          message: "Job with this title already exists",
        };
      }
    }
  }

  const job = await Job.findByIdAndUpdate(jobId, updateData, { new: true });

  if (!job) {
    return { success: false, statusCode: 404, message: "Job not found" };
  }

  const updatedJob = await Job.aggregate([
    { $match: { _id: job._id } },
    {
      $lookup: {
        from: "departments",
        localField: "departmentId",
        foreignField: "_id",
        as: "departmentInfo",
      },
    },
    {
      $lookup: {
        from: "designations",
        localField: "designationId",
        foreignField: "_id",
        as: "designationInfo",
      },
    },
    { $unwind: { path: "$departmentInfo", preserveNullAndEmptyArrays: true } },
    { $unwind: { path: "$designationInfo", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 1,
        title: 1,
        description: 1,
        postedDate: 1,
        status: 1,
        type: 1,
        location: 1,
        createdAt: 1,
        updatedAt: 1,
        requirements: 1,
        totalPosition: 1,
        totalSelected: 1,
        departmentId: {
          _id: "$departmentInfo._id",
          name: "$departmentInfo.name",
        },
        designationId: {
          _id: "$designationInfo._id",
          title: "$designationInfo.title",
        },
      },
    },
  ]);

  return { success: true, statusCode: 200, data: updatedJob[0] || job };
});

exports.deleteJob = serviceHandler(async (jobId) => {
  if (!jobId) {
    return {
      success: false,
      statusCode: 400,
      message: "Job ID is required",
    };
  }
  if (!isValidObjectId(jobId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid Job ID",
    };
  }
  const job = await Job.findByIdAndDelete(jobId);
  if (!job) {
    return { success: false, statusCode: 404, message: "Job not found" };
  }
  return {
    success: true,
    statusCode: 200,
    message: "Job deleted successfully",
  };
});

exports.getJobTitles = serviceHandler(async () => {
  const jobs = await Job.find({ status: "Active" }, "title _id").lean();

  if (!jobs || jobs.length === 0) {
    return {
      success: false,
      statusCode: 404,
      message: "No active jobs found",
    };
  }

  return {
    success: true,
    statusCode: 200,
    data: jobs.map((job) => ({
      id: job._id,
      title: job.title,
    })),
  };
});

exports.getJobById = serviceHandler(async (jobId) => {
  if (!jobId) {
    return {
      success: false,
      statusCode: 400,
      message: "Job ID is required",
    };
  }
  if (!isValidObjectId(jobId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid Job ID",
    };
  }

  const pipeline = [
    { $match: { _id: new mongoose.Types.ObjectId(jobId) } },
    {
      $lookup: {
        from: "departments",
        localField: "departmentId",
        foreignField: "_id",
        as: "departmentInfo",
      },
    },
    {
      $lookup: {
        from: "designations",
        localField: "designationId",
        foreignField: "_id",
        as: "designationInfo",
      },
    },
    { $unwind: { path: "$departmentInfo", preserveNullAndEmptyArrays: false } },
    {
      $unwind: { path: "$designationInfo", preserveNullAndEmptyArrays: false },
    },
    {
      $match: {
        "departmentInfo.status": { $ne: "Deleted" },
        "designationInfo.status": { $ne: "Deleted" },
      },
    },
    {
      $project: {
        _id: 1,
        title: 1,
        description: 1,
        postedDate: 1,
        status: 1,
        type: 1,
        location: 1,
        createdAt: 1,
        updatedAt: 1,
        requirements: 1,
        totalPosition: 1,
        totalSelected: 1,
        departmentName: { $ifNull: ["$departmentInfo.name", "N/A"] },
        designationTitle: { $ifNull: ["$designationInfo.title", "N/A"] },
        designationId: 1,
        departmentId: 1,
      },
    },
  ];

  const job = await Job.aggregate(pipeline);

  if (!job || job.length === 0) {
    return {
      success: false,
      statusCode: 404,
      message: "Job not found",
    };
  }

  return {
    success: true,
    statusCode: 200,
    data: job[0],
  };
});
