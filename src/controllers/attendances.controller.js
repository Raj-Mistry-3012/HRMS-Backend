const {
  clockInService,
  clockOutService,
  getAttendanceService,
  getTodayClockInDataService,
  getMonthlyAttendanceService,
  getDailyAttendanceService,
  getDailyAttendancePDFService,
  getMonthlyAttendancePDFService,
  updateDailylogsService,
  startBreakService,
  endBreakService,
} = require("../services/attendances.service");
const { asyncHandler } = require("../utils/asyncHandler");

exports.clockIn = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const response = await clockInService(userId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Clock in successful");
});

exports.startBreak = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const response = await startBreakService(userId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Break started successfully");
});

exports.endBreak = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const response = await endBreakService(userId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Break ended successfully");
});

exports.clockOut = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const logs = req?.body?.logs;
  const response = await clockOutService(userId, logs);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Clock out successful");
});

exports.getAttendance = asyncHandler(async (req, res) => {
  const response = await getAttendanceService(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Attendance retrieved successfully");
});

exports.getTodayClockInData = asyncHandler(async (req, res) => {
  const response = await getTodayClockInDataService(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(
    200,
    response.data,
    "Clock in data retrieved successfully"
  );
});

exports.getMonthlyAttendance = asyncHandler(async (req, res) => {
  const response = await getMonthlyAttendanceService(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Attendance retrieved successfully");
});

exports.getDailyAttendance = asyncHandler(async (req, res) => {
  const response = await getDailyAttendanceService(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Attendance retrieved successfully");
});

exports.getDailyAttendancePDF = asyncHandler(async (req, res) => {
  const response = await getDailyAttendancePDFService(req);

  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename=daily-attendance-${
      req.query.date || new Date().toISOString().split("T")[0]
    }.pdf`
  );
  return res.send(response.data);
});

exports.getMonthlyAttendancePDF = asyncHandler(async (req, res) => {
  const response = await getMonthlyAttendancePDFService(req);

  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename=monthly-attendance-${
      req.query.month || new Date().getMonth() + 1
    }-${req.query.year || new Date().getFullYear()}.pdf`
  );
  return res.send(response.data);
});

exports.updateDailyLogs = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const logs = req?.body?.logs;
  const attendanceId = req?.params?.attendanceId;
  const response = await updateDailylogsService(attendanceId, userId, logs);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Logs updated successfully");
});