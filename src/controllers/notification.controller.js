const {
  createNotification,
  getUserNotifications,
  getAllNotifications,
  markAsRead,
  markAllAsRead,
  updateNotification,
  deleteNotification,
} = require("../services/notification.service");
const { asyncHandler } = require("../utils/asyncHandler");

exports.createNotification = asyncHandler(async (req, res) => {
  const response = await createNotification(req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(201, response.data, response.message);
});

exports.getUserNotifications = asyncHandler(async (req, res) => {
  const response = await getUserNotifications(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(
    200,
    { data: response.data, pagination: response.pagination },
    "User notifications fetched successfully"
  );
});

exports.getAllNotifications = asyncHandler(async (req, res) => {
  const response = await getAllNotifications(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(
    200,
    { data: response.data, pagination: response.pagination },
    "All notifications fetched successfully"
  );
});

exports.markAsRead = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const userId = req.user.id; // From JWT middleware
  const response = await markAsRead(id, userId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, response.message);
});

exports.markAllAsRead = asyncHandler(async (req, res) => {
  const userId = req.user.id; // From JWT middleware
  const response = await markAllAsRead(userId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, response.message);
});

exports.updateNotification = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const userId =
    req.user.role === "admin" || req.user.role === "hr" ? null : req.user.id;
  const response = await updateNotification(id, req.body, userId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, response.message);
});

exports.deleteNotification = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const userId = req.user.id;
  const response = await deleteNotification(id, userId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, null, response.message);
});
