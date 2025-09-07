const { Router } = require("express");
const {
  createNotification,
  getUserNotifications,
  getAllNotifications,
  markAsRead,
  markAllAsRead,
  updateNotification,
  deleteNotification,
} = require("../controllers/notification.controller");
const { verifyJWT, checkRole } = require("../middlewares/auth.middleware");

const notificationRoutes = Router();

// Admin/HR routes - Create notifications
notificationRoutes.post(
  "/create",
  checkRole(["admin", "hr"]),
  createNotification
);

// Admin/HR routes - Manage all notifications
notificationRoutes.get("/all", checkRole(["admin", "hr"]), getAllNotifications);
notificationRoutes.put(
  "/update/:id",
  checkRole(["admin", "hr"]),
  updateNotification
);
notificationRoutes.delete(
  "/delete/:id",
  checkRole(["admin", "hr"]),
  deleteNotification
);

// User routes - Manage own notifications
notificationRoutes.get("/my-notifications", verifyJWT, getUserNotifications);
notificationRoutes.get(
  "/user/:userId",
  checkRole(["admin", "hr"]),
  getUserNotifications
);
notificationRoutes.put("/mark-read/:id", verifyJWT, markAsRead);
notificationRoutes.put("/mark-all-read", verifyJWT, markAllAsRead);
notificationRoutes.put("/user-update/:id", verifyJWT, updateNotification);
notificationRoutes.delete("/user-delete/:id", verifyJWT, deleteNotification);

module.exports = notificationRoutes;
