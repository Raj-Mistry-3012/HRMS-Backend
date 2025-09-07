const {
  applyLeave,
  getLeavesByUserId,
  approveOrRejectLeave,
  getLeavesCount,
  getAllLeaves,
  deleteLeave,
  updateLeave,
  getAvailableLeaves,
  getMonthlyLeavesCountService,
  cancelLeaveRequest,
} = require("../services/leave.service");
const { asyncHandler } = require("../utils/asyncHandler");

exports.applyLeaveController = asyncHandler(async (req, res) => {
  const response = await applyLeave(req.user._id, req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(201, response.data, response.message);
});

exports.deleteLeaveController = asyncHandler(async (req, res) => {
  const response = await deleteLeave(req.params.leaveId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Leave deleted successfully");
});

exports.updatedLeaveController = asyncHandler(async (req, res) => {
  const response = await updateLeave(req.params.leaveId, req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Leave updated successfully");
});

exports.getLeavesByUserId = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  const response = await getLeavesByUserId(userId, req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }

  return res.success(200, response.data, "Leaves fetched successfully");
});

exports.getAllLeaves = asyncHandler(async (req, res) => {
  const response = await getAllLeaves(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "All Leaves fetched successfully");
});

exports.approveOrRejectLeave = asyncHandler(async (req, res) => {
  const { leaveId } = req.params;
  const response = await approveOrRejectLeave(req.user, leaveId, req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Leave updated successfully");
});

exports.getLeavesCount = asyncHandler(async (req, res) => {
  const response = await getLeavesCount(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Leaves count fetched successfully");
});

exports.getAvailableLeaves = asyncHandler(async (req, res) => {
  const { _id } = req.user;
  const response = await getAvailableLeaves(_id.toString());
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(
    200,
    response.data,
    "Available leaves fetched successfully"
  );
});

exports.getMonthlyLeavesCount = asyncHandler(async (req, res) => {
  const response = await getMonthlyLeavesCountService(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(
    200,
    response.data,
    "Monthly leaves count fetched successfully"
  );
});

exports.cancelLeaveRequest = asyncHandler(async (req, res) => {
  const { leaveId } = req.params;
  const response = await cancelLeaveRequest(leaveId, req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(
    200,
    response.data,
    "Leave request cancelled successfully"
  );
});
