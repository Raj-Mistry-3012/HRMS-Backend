const { serviceHandler } = require("../utils/asyncHandler");
const {
  createApplicantSchema,
  updateApplicantSchema,
} = require("../validations/applicant.validation");
const Applicant = require("../models/applicants.model");
const Job = require("../models/jobs.model");
const Department = require("../models/departments.model");
const User = require("../models/users.model");
const Holiday = require("../models/holidays.model");
const { isValidObjectId } = require("mongoose");
const mongoose = require("mongoose");
const { Readable } = require("stream");
const driveService = require("../utils/driveService");
const { updateDocument } = require("./employee.service");

exports.createApplicant = serviceHandler(async (data, file) => {
  const { error } = createApplicantSchema.validate(data);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  // Check if email or phone belongs to an existing user (interviewer/employee)
  const existingUser = await User.findOne({
    $or: [
      { email: data.email },
      { phone: data.phone },
    ],
  });

  if (existingUser) {
    if (existingUser.email === data.email) {
      return {
        success: false,
        statusCode: 400,
        message:
          "This email belongs to an existing employee/interviewer. Please use a different email.",
      };
    }
    if (existingUser.phone === data.phone) {
      return {
        success: false,
        statusCode: 400,
        message:
          "This phone number belongs to an existing employee/interviewer. Please use a different phone number.",
      };
    }
  }

  // Validate interview date against current date and holidays
  if (data.date) {
    const interviewDate = new Date(data.date);
    const currentDate = new Date();

    const interviewDateOnly = new Date(
      interviewDate.getFullYear(),
      interviewDate.getMonth(),
      interviewDate.getDate()
    );
    const currentDateOnly = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth(),
      currentDate.getDate()
    );

    if (interviewDateOnly < currentDateOnly) {
      return {
        success: false,
        statusCode: 400,
        message: "Interview date cannot be set before today.",
      };
    }

  if (interviewDateOnly.getTime() === currentDateOnly.getTime()) {
      const currentTime = currentDate.toTimeString().slice(0, 5); // Current time in HH:MM
      if (data.time <= currentTime) {
        return {
          success: false,
          statusCode: 400,
          message: "Interview time for today cannot be in the past.",
        };
      }
    }

    // Check if interview date falls on a holiday (including recurring holidays)
    const interviewDay = interviewDate.getDate();
    const interviewMonth = interviewDate.getMonth();

    const holidays = await Holiday.find({ isActive: true });

    for (const holiday of holidays) {
      const holidayDate = new Date(holiday.date);
      const holidayDay = holidayDate.getDate();
      const holidayMonth = holidayDate.getMonth();
      const holidayYear = holidayDate.getFullYear();

      // Check for non-recurring holiday (exact date match)
      if (!holiday.recurring && holidayYear === interviewDate.getFullYear()) {
        if (holidayDay === interviewDay && holidayMonth === interviewMonth) {
          return {
            success: false,
            statusCode: 400,
            message: `Interview date cannot be scheduled on a holiday (${holiday.title})`,
          };
        }
      }

      // Check for recurring holiday (same day and month, any year)
      if (holiday.recurring) {
        if (holidayDay === interviewDay && holidayMonth === interviewMonth) {
          return {
            success: false,
            statusCode: 400,
            message: `Interview date cannot be scheduled on a recurring holiday (${holiday.title})`,
          };
        }
      }
    }
  }

  if (file) {
    // Validate file (e.g., size, type)
    const allowedMimeTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return {
        success: false,
        statusCode: 400,
        message: "Resume must be a PDF or Word document",
      };
    }
    if (file.size > 5 * 1024 * 1024) {
      // 5MB limit
      return {
        success: false,
        statusCode: 400,
        message: "Resume file size must not exceed 5MB",
      };
    }
  }

  const existingApplicant = await Applicant.findOne({
    jobId: data.jobId,
    email: data.email,
  });

  if (existingApplicant) {
    return {
      success: false,
      statusCode: 409,
      message: "You have already applied for this job",
    };
  }

  const existingJob = await Job.findOne({
    _id: data.jobId,
    status: "Active",
  });
  if (!existingJob) {
    return {
      success: false,
      statusCode: 404,
      message: "Job not found",
    };
  }

  if (data.interviewers) {
    const existingEmployee = await User.findOne({
      _id: data.interviewers,
      status: true,
    });
    if (!existingEmployee) {
      return {
        success: false,
        statusCode: 404,
        message: "Interviewer not found",
      };
    }
  }

  let resumeUrl = null;
  let resumeName = null;
  if (file) {
    const metaData = {
      name: file.originalname.substring(0, file.originalname.lastIndexOf(".")),
      parents: [process.env.FOLDER_ID],
    };

    let fileStream = new Readable();
    fileStream.push(file.buffer);
    fileStream.push(null);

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
      fields: "webViewLink",
    });

    resumeUrl = fileData.data.webViewLink;
    resumeName = file.originalname; // Store the full original filename
  }

  const newApplicant = new Applicant({
    ...data,
    resumeUrl,
    resumeName,
  });
  await newApplicant.save();

  return {
    success: true,
    statusCode: 201,
    data: newApplicant,
  };
});

exports.getAllApplicants = serviceHandler(async (req) => {
  const pageNumber = parseInt(req.query.page) || 1;
  const limitNumber = parseInt(req.query.limit) || 10;
  const skip = (pageNumber - 1) * limitNumber;
  const fullName = req.query.fullName || null;
  const jobPosition = req.query.jobPosition || null;
  const department = req.query.department || null;
  const job = req.query.job || null;
  const status = req.query.status || null;

  // Simplified sorting parameters - default to appliedDate desc, no "none" option
  const sortBy = req.query.sortby || "appliedDate";
  const sortOrder = req.query.sortorder === "asc" ? 1 : -1; // Default to desc (-1)

  const matchStage = {};

  // Status filter
  if (status && status !== "all") {
    // For specific status, show only that status
    matchStage.status = status;
  } else if (!status || status === "all") {
    // If no status filter or "All" is selected, show all statuses ("Applied", "Interviewed", "Selected")
    matchStage.status = { $in: ["Applied", "Interviewed", "Selected"] };
  }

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
    matchStage["jobInfo.departmentId"] = new mongoose.Types.ObjectId(
      department
    );
  }

  // Job ID filter
  if (job) {
    if (!mongoose.Types.ObjectId.isValid(job)) {
      return {
        success: false,
        statusCode: 400,
        message: "Invalid Job ID format",
      };
    }
    const jobExists = await Applicant.exists({ jobId: job });
    if (!jobExists) {
      return {
        success: false,
        statusCode: 404,
        message: "No applicants found for this job",
      };
    }
    matchStage["jobInfo._id"] = new mongoose.Types.ObjectId(job);
  }

  const pipeline = [
    {
      $lookup: {
        from: "jobs",
        localField: "jobId",
        foreignField: "_id",
        as: "jobInfo",
      },
    },
    { $unwind: { path: "$jobInfo", preserveNullAndEmptyArrays: true } },

    {
      $lookup: {
        from: "departments",
        localField: "jobInfo.departmentId",
        foreignField: "_id",
        as: "departmentInfo",
      },
    },
    { $unwind: { path: "$departmentInfo", preserveNullAndEmptyArrays: true } },

    {
      $match: {
        ...matchStage,
        ...(fullName && {
          fullName: { $regex: fullName, $options: "i" },
        }),
        ...(jobPosition && {
          "jobInfo.title": { $regex: jobPosition, $options: "i" },
        }),
      },
    },

    {
      $project: {
        _id: 1,
        position: { $ifNull: ["$jobInfo.title", "N/A"] },
        departmentName: { $ifNull: ["$departmentInfo.name", "N/A"] },
        jobId: 1,
        applicantName: "$fullName",
        email: 1,
        appliedDate: "$createdAt",
        status: 1,
        date: 1,
        phone: 1,
        time: 1,
        type: 1,
        interviewers: 1,
        feedback: 1,
        resumeUrl: 1,
        resumeName: 1,
        // Add fields for sorting
        fullName: 1,
        createdAt: 1,
      },
    }
  ];

  // Apply sorting - always sort (no null check needed since we removed "none" option)
  const sortField = sortBy === "appliedDate" ? "createdAt" : sortBy;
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

  const [countResult, applicants] = await Promise.all([
    Applicant.aggregate(countPipeline, aggregateOptions),
    Applicant.aggregate(pipeline, aggregateOptions),
  ]);

  const totalApplicants = countResult[0]?.total || 0;

  if (applicants.length === 0) {
    return {
      success: false,
      statusCode: 404,
      message: "No applicants found",
    };
  }

  const totalPages = Math.ceil(totalApplicants / limitNumber);
  const hasNextPage = pageNumber < totalPages;
  const hasPrevPage = pageNumber > 1;

  const pagination = {
    totalItems: totalApplicants,
    totalPages,
    currentPage: pageNumber,
    limit: limitNumber,
    hasNextPage,
    hasPrevPage,
  };

  return {
    success: true,
    statusCode: 200,
    data: applicants,
    pagination,
  };
});

exports.getApplicantById = serviceHandler(async (req) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid Applicant ID format",
    };
  }

  const pipeline = [
    {
      $match: {
        _id: new mongoose.Types.ObjectId(id),
      },
    },
    {
      $lookup: {
        from: "jobs",
        localField: "jobId",
        foreignField: "_id",
        as: "jobInfo",
      },
    },
    { $unwind: { path: "$jobInfo", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "departments",
        localField: "jobInfo.departmentId",
        foreignField: "_id",
        as: "departmentInfo",
      },
    },
    { $unwind: { path: "$departmentInfo", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "users",
        localField: "interviewers",
        foreignField: "_id",
        as: "interviewers",
      },
    },
    { $unwind: { path: "$interviewers", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 1,
        position: { $ifNull: ["$jobInfo.title", "N/A"] },
        departmentName: { $ifNull: ["$departmentInfo.name", "N/A"] },
        applicantName: "$fullName",
        email: 1,
        appliedDate: "$createdAt",
        status: 1,
        phone: 1,
        date: 1,
        time: 1,
        type: 1,
        interviewers: 1,
        interviewersName: { $ifNull: ["$interviewers.fullName", "N/A"] },
        feedback: 1,
        resumeUrl: 1,
        resumeName: 1,
      },
    },
  ];

  const applicant = await Applicant.aggregate(pipeline);

  if (!applicant || applicant.length === 0) {
    return {
      success: false,
      statusCode: 404,
      message: "Applicant not found",
    };
  }

  return {
    success: true,
    statusCode: 200,
    data: applicant[0],
  };
});

function extractGoogleDriveFileID(url) {
  const regex = /\/d\/([a-zA-Z0-9_-]{25,})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

exports.updateApplicant = serviceHandler(async (applicantId, data, file) => {
  // Validate applicantId
  if (!applicantId || !isValidObjectId(applicantId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid or missing Applicant ID",
    };
  }

  // Check if at least one field is provided
  if (!data && !file) {
    return {
      success: false,
      statusCode: 400,
      message: "No update data or file provided",
    };
  }

  // Validate schema if data exists
  if (data) {
    const { error } = updateApplicantSchema.validate(data);
    if (error)
      return {
        success: false,
        statusCode: 400,
        message: error.message,
      };
  }

  // Find applicant
  const applicant = await Applicant.findById(applicantId);
  if (!applicant) {
    return {
      success: false,
      statusCode: 404,
      message: "Applicant not found",
    };
  }

  // Check if email or phone belongs to an existing user (interviewer/employee)
  if (data?.email || data?.phone) {
    const existingUser = await User.findOne({
      $or: [
        { email: data.email || applicant.email },
        { phone: data.phone || applicant.phone },
      ],
    });

    if (existingUser) {
      if (existingUser.email === (data.email || applicant.email)) {
        return {
          success: false,
          statusCode: 400,
          message:
            "This email belongs to an existing employee/interviewer. Please use a different email.",
        };
      }
      if (existingUser.phone === (data.phone || applicant.phone)) {
        return {
          success: false,
          statusCode: 400,
          message:
            "This phone number belongs to an existing employee/interviewer. Please use a different phone number.",
        };
      }
    }
  }

  // Validate interview date against application date (createdAt)
  if (data?.date) {
    const interviewDate = new Date(data.date);
    if (isNaN(interviewDate.getTime())) {
      return {
        success: false,
        statusCode: 400,
        message: "Invalid interview date format",
      };
    }
    const interviewDateOnly = new Date(
      interviewDate.getFullYear(),
      interviewDate.getMonth(),
      interviewDate.getDate()
    );
    const applicationDateOnly = new Date(
      applicant.createdAt.getFullYear(),
      applicant.createdAt.getMonth(),
      applicant.createdAt.getDate()
    );

    if (interviewDateOnly < applicationDateOnly) {
      return {
        success: false,
        statusCode: 400,
        message: "Interview date cannot be set before the application date",
      };
    }

    // Check if interview date falls on a holiday (including recurring holidays)
    const interviewDay = interviewDate.getDate();
    const interviewMonth = interviewDate.getMonth();

    const holidays = await Holiday.find({ isActive: true });

    for (const holiday of holidays) {
      const holidayDate = new Date(holiday.date);
      const holidayDay = holidayDate.getDate();
      const holidayMonth = holidayDate.getMonth();
      const holidayYear = holidayDate.getFullYear();

      // Check for non-recurring holiday (exact date match)
      if (!holiday.recurring && holidayYear === interviewDate.getFullYear()) {
        if (holidayDay === interviewDay && holidayMonth === interviewMonth) {
          return {
            success: false,
            statusCode: 400,
            message: `Interview date cannot be scheduled on a holiday (${holiday.title})`,
          };
        }
      }

      // Check for recurring holiday (same day and month, any year)
      if (holiday.recurring) {
        if (holidayDay === interviewDay && holidayMonth === interviewMonth) {
          return {
            success: false,
            statusCode: 400,
            message: `Interview date cannot be scheduled on a recurring holiday (${holiday.title})`,
          };
        }
      }
    }
  }

  // Validate jobId if provided
  if (data?.jobId) {
    const jobExists = await Job.exists({
      _id: data.jobId,
      status: "Active",
    });
    if (!jobExists) {
      return {
        success: false,
        statusCode: 404,
        message: "Active job not found",
      };
    }

    // Check for duplicate application
    const duplicateApplicant = await Applicant.findOne({
      jobId: data.jobId,
      email: data.email || applicant.email,
      _id: { $ne: applicantId },
    });
    if (duplicateApplicant) {
      return {
        success: false,
        statusCode: 409,
        message: "Duplicate application for this job",
      };
    }
  }

  // Validate interviewer if provided
  if (data?.interviewers) {
    const interviewerExists = await User.exists({
      _id: data.interviewers,
      status: true,
    });
    if (!interviewerExists) {
      return {
        success: false,
        statusCode: 404,
        message: "Interviewer not found or inactive",
      };
    }
  }

  // Handle file upload
  let resumeUrl = applicant.resumeUrl;
  let resumeName = applicant.resumeName;
  if (file) {
    // Validate file type and size
    const allowedMimeTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

    if (!allowedMimeTypes.includes(file.mimetype)) {
      return {
        success: false,
        statusCode: 400,
        message: "Only PDF or Word files allowed",
      };
    }

    if (file.size > 5 * 1024 * 1024) {
      return {
        success: false,
        statusCode: 400,
        message: "File size exceeds 5MB limit",
      };
    }

    try {
      if (resumeUrl) {
        // Update existing file using employee service updateDocument
        // Create a mock document structure that updateDocument expects
        const mockEmployee = {
          documents: [
            {
              _id: "mock-doc-id",
              url: resumeUrl,
            },
          ],
          save: async () => {}, // Mock save function
        };

        // Mock the employee.documents.id function
        mockEmployee.documents.id = () => mockEmployee.documents[0];

        // Temporarily override Employee.findOne to return our mock
        const originalFindOne = require("../models/employees.model").findOne;
        require("../models/employees.model").findOne = () =>
          Promise.resolve(mockEmployee);

        const updateResult = await updateDocument(
          "mock-user-id",
          "mock-doc-id",
          file
        );

        // Restore original function
        require("../models/employees.model").findOne = originalFindOne;

        if (!updateResult.success) {
          throw new Error(updateResult.message);
        }

        resumeUrl = updateResult.data.fileUrl;
      } else {
        // Create new file - use the existing logic from your original code
        const metaData = {
          name: file.originalname.replace(/\.[^/.]+$/, ""), // Remove extension
          parents: [process.env.FOLDER_ID],
        };

        const fileStream = new Readable();
        fileStream.push(file.buffer);
        fileStream.push(null);

        const media = { mimeType: file.mimetype, body: fileStream };

        const response = await driveService.files.create({
          resource: metaData,
          media,
          fields: "id",
        });

        await driveService.permissions.create({
          fileId: response.data.id,
          requestBody: { role: "reader", type: "anyone" },
        });

        // Retry fetching webViewLink for new file
        let attempts = 0;
        const maxAttempts = 3;
        while (attempts < maxAttempts) {
          const fileData = await driveService.files.get({
            fileId: response.data.id,
            fields: "webViewLink,trashed",
          });

          if (fileData.data.webViewLink && !fileData.data.trashed) {
            resumeUrl = fileData.data.webViewLink;
            break;
          }

          attempts++;
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }

        if (!resumeUrl) {
          throw new Error("Failed to retrieve new file link");
        }
      }

      // Update resumeName when a new file is uploaded
      resumeName = file.originalname;
    } catch (err) {
      console.error("Google Drive error:", err);
      return {
        success: false,
        statusCode: 500,
        message: "Failed to process resume",
      };
    }
  }

  // Update applicant with lean option to reduce overhead
  const updatedApplicant = await Applicant.findByIdAndUpdate(
    applicantId,
    {
      ...data,
      ...(resumeUrl && { resumeUrl }),
      ...(resumeName && { resumeName }),
    },
    { new: true, runValidators: true, lean: true }
  );

  if (!updatedApplicant) {
    return {
      success: false,
      statusCode: 500,
      message: "Failed to update applicant",
    };
  }

  // Verify the update was applied
  const verifiedApplicant = await Applicant.findById(applicantId).lean();
  if (
    !verifiedApplicant ||
    (resumeUrl && verifiedApplicant.resumeUrl !== resumeUrl) ||
    (resumeName && verifiedApplicant.resumeName !== resumeName)
  ) {
    return {
      success: false,
      statusCode: 500,
      message: "Update verification failed",
    };
  }

  return {
    success: true,
    statusCode: 200,
    data: updatedApplicant,
  };
});

exports.deleteApplicant = serviceHandler(async (applicantId) => {
  // Validate applicantId
  if (!applicantId) {
    return {
      success: false,
      statusCode: 400,
      message: "Applicant ID is required",
    };
  }

  if (!isValidObjectId(applicantId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid Applicant ID format",
    };
  }

  // Find applicant and check existence
  const applicant = await Applicant.findById(applicantId);
  if (!applicant) {
    return {
      success: false,
      statusCode: 404,
      message: "Applicant not found",
    };
  }

  // Delete resume from Google Drive if exists
  if (applicant.resumeUrl) {
    const fileId = extractGoogleDriveFileID(applicant.resumeUrl);
    if (fileId) {
      try {
        await driveService.files.delete({
          fileId,
          supportsAllDrives: true, // Important for shared drives
        });
      } catch (error) {
        console.error("Google Drive deletion error:", error.message);
        // Continue with deletion even if file deletion fails
      }
    }
  }

  // Delete applicant record
  const deletedApplicant = await Applicant.findByIdAndDelete(applicantId);
  if (!deletedApplicant) {
    return {
      success: false,
      statusCode: 500,
      message: "Failed to delete applicant",
    };
  }

  return {
    success: true,
    statusCode: 200,
    data: null,
    message: "Applicant deleted successfully",
  };
});
