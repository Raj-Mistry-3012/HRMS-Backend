const { serviceHandler } = require("../utils/asyncHandler");
const {
  createWorkingWeekendSchema,
  updateWorkingWeekendSchema,
} = require("../validations/workingWeekend.validation");
const WorkingWeekend = require("../models/workingWeekend.model");
const { isValidObjectId } = require("mongoose");
const { recalculateAllUserLeaves } = require("../utils/common");
const Leave = require("../models/leaves.model");

exports.createWorkingWeekend = serviceHandler(async (data) => {
  const { error } = createWorkingWeekendSchema.validate(data);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const date = new Date(data.date);
  date.setHours(0, 0, 0, 0);

  const dayOfWeek = date.getDay();
  if (date < today) {
    return {
      success: false,
      statusCode: 400,
      message: "Date must be today or a future date",
    };
  }

  if (dayOfWeek !== 0 && dayOfWeek !== 6) {
    return {
      success: false,
      statusCode: 400,
      message:
        "Only weekend dates (Saturday or Sunday) can be marked as working",
    };
  }
  const existingEntry = await WorkingWeekend.findOne({ date :data.date });
  if (existingEntry) {
    return {
      success: false,
      statusCode: 409,
      message: "This weekend date is already marked as working",
    };
  }

  const newEntry = new WorkingWeekend(data);
  await newEntry.save();

  // 🧠 Find all leaves that span this weekend date
  const overlappingLeaves = await Leave.find({
    status: { $nin: ["Rejected", "Cancelled", "Expired"] },
    fromDate: { $lte: data.date },
    toDate: { $gte: data.date },
  });
  const userIds = [...new Set(overlappingLeaves.map((leave) => leave.userId))];

  for (const userId of userIds) {
    // Trigger recalculation of all leave history for the user
    await recalculateAllUserLeaves(userId);
  }
  return {
    success: true,
    statusCode: 201,
    data: newEntry,
    message: `Working weekend created and ${overlappingLeaves.length} leave(s) updated.`,
  };
});

exports.getAllWorkingWeekends = serviceHandler(async (req) => {
  const pageNumber = parseInt(req.query.page) || 1;
  const limitNumber = parseInt(req.query.limit) || 10;
  const skip = (pageNumber - 1) * limitNumber;
  const status = req.query.status
    ? req.query.status === "true"
      ? true
      : false
    : true;

  const query = {};
  if (status !== undefined) {
    query.status = status;
  }

  const total = await WorkingWeekend.countDocuments(query);
  const results = await WorkingWeekend.find(query)
    .skip(skip)
    .limit(limitNumber)
    .sort({ date: 1 });

  const totalPages = Math.ceil(total / limitNumber);

  return {
    success: true,
    statusCode: 200,
    data: results,
    pagination: {
      totalItems: total,
      totalPages,
      currentPage: pageNumber,
      limit: limitNumber,
      hasNextPage: pageNumber < totalPages,
      hasPrevPage: pageNumber > 1,
    },
  };
});

exports.updateWorkingWeekend = serviceHandler(async (id, updateData) => {
  const { error } = updateWorkingWeekendSchema.validate(updateData);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  if (!isValidObjectId(id)) {
    return { success: false, statusCode: 400, message: "Invalid ID" };
  }

  const existing = await WorkingWeekend.findById(id);
  if (!existing) {
    return { success: false, statusCode: 404, message: "Entry not found" };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (new Date(existing.date) < today) {
    return {
      success: false,
      statusCode: 400,
      message: "Cannot update past entries",
    };
  }

  const oldDate = new Date(existing.date);
  oldDate.setHours(0, 0, 0, 0);

  const newDate = new Date(updateData.date);
  newDate.setHours(0, 0, 0, 0);

  const dayOfWeek = newDate.getDay();
  if (dayOfWeek !== 0 && dayOfWeek !== 6) {
    return {
      success: false,
      statusCode: 400,
      message:
        "Only weekend dates (Saturday or Sunday) can be marked as working",
    };
  }

  const conflict = await WorkingWeekend.findOne({
    date: updateData.date,
    _id: { $ne: id },
  });

  if (conflict) {
    return {
      success: false,
      statusCode: 409,
      message: "Another entry with this date already exists",
    };
  }

  const updated = await WorkingWeekend.findByIdAndUpdate(id, updateData, {
    new: true,
  });

  // Recalculate leave balances for all users affected by this weekend date change
  const overlappingLeaves = await Leave.find({
    status: { $nin: ["Rejected", "Cancelled", "Expired"] },
    $or: [
      { fromDate: { $lte: existing.date }, toDate: { $gte: existing.date } },
      {
        fromDate: { $lte: updateData.date },
        toDate: { $gte: updateData.date },
      },
    ],
  });

  const userIds = [...new Set(overlappingLeaves.map((leave) => leave.userId))];
  for (const userId of userIds) {
    await recalculateAllUserLeaves(userId);
  }

  return {
    success: true,
    statusCode: 200,
    data: updated,
    message: `Working weekend updated and ${overlappingLeaves.length} leave(s) recalculated.`,
  };
});

exports.deleteWorkingWeekend = serviceHandler(async (id) => {
  if (!isValidObjectId(id)) {
    return { success: false, statusCode: 400, message: "Invalid ID" };
  }

  const entry = await WorkingWeekend.findById(id);
  if (!entry) {
    return { success: false, statusCode: 404, message: "Entry not found" };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (new Date(entry.date) < today) {
    return {
      success: false,
      statusCode: 400,
      message: "Cannot delete past entries",
    };
  }

  const targetDate = new Date(entry.date);
  targetDate.setHours(0, 0, 0, 0);

  // Delete the working weekend entry
  await WorkingWeekend.findByIdAndDelete(id);

  // Recalculate leave balances for any users affected by removal
  const overlappingLeaves = await Leave.find({
    status: { $nin: ["Rejected", "Cancelled", "Expired"] },
    fromDate: { $lte: entry.date },
    toDate: { $gte: entry.date },
  });

  const userIds = [...new Set(overlappingLeaves.map((leave) => leave.userId))];

  for (const userId of userIds) {
    await recalculateAllUserLeaves(userId);
  }

  return {
    success: true,
    statusCode: 200,
    message: `Entry deleted successfully and ${userIds.length} leave(s) updated.`,
  };
});
