const { serviceHandler } = require("../utils/asyncHandler");
const {
  createHolidaySchema,
  updateHolidaySchema,
} = require("../validations/holiday.validation");
const Holiday = require("../models/holidays.model");
const Leave = require("../models/leaves.model");
const { isValidObjectId } = require("mongoose");
const { recalculateAllUserLeaves } = require("../utils/common");

exports.createHoliday = serviceHandler(async (data) => {
  const { error } = createHolidaySchema.validate(data);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const date = new Date(data.date);
  date.setHours(0, 0, 0, 0);

  if (date <= today) {
    return {
      success: false,
      statusCode: 400,
      message: "Holiday date must be in the future",
    };
  }

  const existingHoliday = await Holiday.findOne({
    title: data.title,
    date: data.date,
  });

  if (existingHoliday) {
    return {
      success: false,
      statusCode: 409,
      message: "Holiday already exists",
    };
  }

  const holiday = new Holiday(data);
  await holiday.save();

  // Find all leaves that overlap with this new holiday
  const overlappingLeaves = await Leave.find({
    status: { $nin: ["Rejected", "Cancelled", "Expired"] },
    fromDate: { $lte: data.date },
    toDate: { $gte: data.date },
  });
  const userIds = [...new Set(overlappingLeaves.map((leave) => leave.userId))];
  for (const userId of userIds) {
    await recalculateAllUserLeaves(userId);
  }

  return {
    success: true,
    statusCode: 201,
    data: holiday,
    message: `Holiday created and ${overlappingLeaves.length} leave(s) updated.`,
  };
});


exports.getAllHolidays = serviceHandler(async (req) => {
  const pageNumber = parseInt(req.query.page) || 1;
  const limitNumber = parseInt(req.query.limit) || 10;
  const skip = (pageNumber - 1) * limitNumber;
  const search = req.query.search || null;
  const isActive = req.query.active
    ? req.query.active === "true"
      ? true
      : false
    : true;
  const query = { isActive };
  if (search) {
    query.title = { $regex: search, $options: "i" }; // Case-insensitive search
  }
  const totalHolidays = await Holiday.countDocuments(query);
  const holidays = await Holiday.find(query)
    .skip(skip)
    .limit(limitNumber)
    .sort({ date: isActive ? 1 : -1 });
  const totalPages = Math.ceil(totalHolidays / limitNumber);
  const hasNextPage = pageNumber < totalPages;
  const hasPrevPage = pageNumber > 1;

  const pagination = {
    totalItems: totalHolidays,
    totalPages,
    currentPage: pageNumber,
    limit: limitNumber,
    hasNextPage,
    hasPrevPage,
  };
  return {
    success: true,
    statusCode: 200,
    data: holidays,
    pagination,
  };
});

exports.updateHoliday = serviceHandler(async (holidayId, updateData) => {
  const { error } = updateHolidaySchema.validate(updateData);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  if (!isValidObjectId(holidayId)) {
    return { success: false, statusCode: 400, message: "Invalid Holiday ID" };
  }

  const existing = await Holiday.findOne({ _id: holidayId, isActive: true });
  if (!existing) {
    return { success: false, statusCode: 404, message: "Holiday not found" };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (new Date(existing.date) <= today) {
    return {
      success: false,
      statusCode: 400,
      message: "Cannot update past active holidays",
    };
  }

  const oldDate = new Date(existing.date);
  oldDate.setHours(0, 0, 0, 0);

  const newDate = new Date(updateData.date);
  newDate.setHours(0, 0, 0, 0);

  const conflict = await Holiday.findOne({
    title: updateData.title,
    date: updateData.date,
    _id: { $ne: holidayId },
  });

  if (conflict) {
    return {
      success: false,
      statusCode: 409,
      message: "Another holiday with this title and date already exists",
    };
  }

  const updatedHoliday = await Holiday.findByIdAndUpdate(
    holidayId,
    updateData,
    { new: true }
  );

  // Recalculate leave balances for all users affected by this holiday date change
  const overlappingLeaves = await Leave.find({
    status: { $nin: ["Rejected", "Cancelled", "Expired"] },
    $or: [
      { fromDate: { $lte: existing.date }, toDate: { $gte: existing.date } },
      { fromDate: { $lte: updateData.date }, toDate: { $gte: updateData.date } },
    ],
  });

  const userIds = [...new Set(overlappingLeaves.map((leave) => leave.userId))];

  for (const userId of userIds) {
    await recalculateAllUserLeaves(userId);
  }

  return {
    success: true,
    statusCode: 200,
    data: updatedHoliday,
    message: `Holiday updated and ${overlappingLeaves.length} leave(s) recalculated.`,
  };
});

exports.deleteHoliday = serviceHandler(async (holidayId) => {
  if (!isValidObjectId(holidayId)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid Holiday ID",
    };
  }

  const holiday = await Holiday.findOne({ _id: holidayId, isActive: true });
  if (!holiday) {
    return {
      success: false,
      statusCode: 404,
      message: "Holiday not found",
    };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const holidayDate = new Date(holiday.date);
  holidayDate.setHours(0, 0, 0, 0);

  if (holidayDate <= today) {
    return {
      success: false,
      statusCode: 400,
      message: "Cannot delete past active holidays",
    };
  }

  // Delete holiday
  await Holiday.findByIdAndDelete(holidayId);

  // Recalculate affected leaves
  const overlappingLeaves = await Leave.find({
    status: { $nin: ["Rejected", "Cancelled", "Expired"] },
    fromDate: { $lte: holiday.date },
    toDate: { $gte: holiday.date },
  });

  const userIds = [...new Set(overlappingLeaves.map((leave) => leave.userId))];

  for (const userId of userIds) {
    await recalculateAllUserLeaves(userId);
  }

  return {
    success: true,
    statusCode: 200,
    message: `Holiday deleted successfully and ${userIds.length} leave(s) updated.`,
  };
});

