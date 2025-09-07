const { serviceHandler } = require("../utils/asyncHandler");
const {
  createNotificationSchema,
  updateNotificationSchema,
} = require("../validations/notification.validation");
const Notification = require("../models/notification.model");
const { isValidObjectId } = require("mongoose");
const User = require("../models/users.model");
const mongoose = require("mongoose");
const { sendNotification } = require("../utils/notification");
const { Types } = mongoose;

// Create notification for multiple users
exports.createNotification = serviceHandler(async (data) => {
  const { error } = createNotificationSchema.validate(data);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  // Validate all user IDs
  const userNotFound = [];
  const userFound = [];
  const { userId, title, message, type } = data;
  // for (const id of userId) {
  //   if (!isValidObjectId(id)) {
  //     return {
  //       success: false,
  //       statusCode: 400,
  //       message: `Invalid user ID: ${id}`,
  //     };
  //   } else {
  //     const userExists = await User.findOne({ _id: id, status: true });
  //     if (!userExists) {
  //       userNotFound.push(id);
  //     } else {
  //       userFound.push(id);
  //     }
  //   }
  // }

  if (userId.length === 0) {
    return {
      success: false,
      statusCode: 404,
      message: "No valid users found for notification",
    };
  }
  const newNotification = new Notification({
    userId: userId,
    title,
    message,
    type,
    isRead: [],
    isDeleted: false,
  });
  await newNotification.save();

  sendNotification(userId, {
    type: "refetch_notification",
    message: "New notification available",
  });

  return {
    success: true,
    statusCode: 201,
    data: newNotification,
    message: "Notification created successfully.",
  };
});

// Get all notifications for a specific user
exports.getUserNotifications = serviceHandler(async (req) => {
  const rawUserId = req.params.userId || req.user.id;
  const pageNumber = parseInt(req.query.page) || 1;
  const limitNumber = parseInt(req.query.limit) || 10;
  const skip = (pageNumber - 1) * limitNumber;

  const isRead = req.query.isRead;
  const type = req.query.type;

  if (!isValidObjectId(rawUserId)) {
    return { success: false, statusCode: 400, message: "Invalid user ID" };
  }
  const userId = new Types.ObjectId(rawUserId);
  const query = {
    userId: { $in: [userId] },
    isDeleted: false,
  };

  if (type) {
    query.type = type;
  }

  // For read status, we need to check if user ID exists in isRead array
  let aggregateQuery = [
    { $match: query },
    {
      $addFields: {
        userReadStatus: {
          $cond: {
            if: {
              $in: [new mongoose.Types.ObjectId(userId), "$isRead.userId"],
            },
            then: true,
            else: false,
          },
        },
      },
    },
  ];

  // Add read status filter if specified
  if (isRead !== undefined) {
    const readFilter = isRead === "true";
    aggregateQuery.push({
      $match: { userReadStatus: readFilter },
    });
  }

  // Add sorting, skip, limit
  aggregateQuery.push(
    { $sort: { createdAt: -1 } },
    { $skip: skip },
    { $limit: limitNumber },
    {
      $lookup: {
        from: "users",
        localField: "userId",
        foreignField: "_id",
        as: "users",
        pipeline: [{ $project: { name: 1, email: 1 } }],
      },
    }
  );

  const results = await Notification.aggregate(aggregateQuery);

  // Get total count
  const totalQuery = [...aggregateQuery.slice(0, -4)]; // Remove sort, skip, limit, lookup
  const totalResults = await Notification.aggregate([
    ...totalQuery,
    { $count: "total" },
  ]);

  const total = totalResults.length > 0 ? totalResults[0].total : 0;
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

// Get all notifications (admin/hr access)
exports.getAllNotifications = serviceHandler(async (req) => {
  const pageNumber = parseInt(req.query.page) || 1;
  const limitNumber = parseInt(req.query.limit) || 10;
  const skip = (pageNumber - 1) * limitNumber;

  const type = req.query.type;
  const userId = req.query.userId;

  const query = { isDeleted: false };

  if (type) {
    query.type = type;
  }

  if (userId && isValidObjectId(userId)) {
    query.userId = { $in: [userId] };
  }

  const total = await Notification.countDocuments(query);
  const results = await Notification.find(query)
    .skip(skip)
    .limit(limitNumber)
    .sort({ createdAt: -1 })
    .populate("userId", "name email");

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

// Mark notification as read for a specific user
exports.markAsRead = serviceHandler(async (id, userId) => {
  if (!isValidObjectId(id)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid notification ID",
    };
  }

  if (!isValidObjectId(userId)) {
    return { success: false, statusCode: 400, message: "Invalid user ID" };
  }

  const notification = await Notification.findOne({
    _id: id,
    userId: { $in: [userId] },
    isDeleted: false,
  });

  if (!notification) {
    return {
      success: false,
      statusCode: 404,
      message: "Notification not found",
    };
  }

  // Check if user has already read this notification
  const alreadyRead = notification.isRead.some(
    (read) => read.userId.toString() === userId.toString()
  );

  if (alreadyRead) {
    return {
      success: true,
      statusCode: 200,
      data: notification,
      message: "Notification already marked as read",
    };
  }

  // Add user to isRead array
  notification.isRead.push({
    userId: userId,
    readAt: new Date(),
  });

  await notification.save();

  return {
    success: true,
    statusCode: 200,
    data: notification,
    message: "Notification marked as read successfully",
  };
});

// Mark all notifications as read for a user
exports.markAllAsRead = serviceHandler(async (userId) => {
  if (!isValidObjectId(userId)) {
    return { success: false, statusCode: 400, message: "Invalid user ID" };
  }

  // Find all notifications for this user that they haven't read yet
  const notifications = await Notification.find({
    userId: { $in: [userId] },
    isDeleted: false,
    "isRead.userId": { $ne: userId },
  });

  let modifiedCount = 0;

  for (const notification of notifications) {
    notification.isRead.push({
      userId: userId,
      readAt: new Date(),
    });
    await notification.save();
    modifiedCount++;
  }

  return {
    success: true,
    statusCode: 200,
    data: { modifiedCount },
    message: `${modifiedCount} notifications marked as read`,
  };
});

// Update notification
exports.updateNotification = serviceHandler(
  async (id, updateData, requestingUserId) => {
    const { error } = updateNotificationSchema.validate(updateData);
    if (error) {
      return { success: false, statusCode: 400, message: error.message };
    }

    if (!isValidObjectId(id)) {
      return {
        success: false,
        statusCode: 400,
        message: "Invalid notification ID",
      };
    }

    const query = { _id: id, isDeleted: false };
    // If not admin/hr, restrict to notifications where user is in userId array
    if (requestingUserId) {
      query.userId = { $in: [requestingUserId] };
    }

    const notification = await Notification.findOne(query);
    if (!notification) {
      return {
        success: false,
        statusCode: 404,
        message: "Notification not found",
      };
    }

    const updated = await Notification.findByIdAndUpdate(id, updateData, {
      new: true,
    }).populate("userId", "name email");

    return {
      success: true,
      statusCode: 200,
      data: updated,
      message: "Notification updated successfully",
    };
  }
);

// Soft delete notification
exports.deleteNotification = serviceHandler(async (id, requestingUserId) => {
  if (!isValidObjectId(id)) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid notification ID",
    };
  }

  const notification = await Notification.findOne({
    _id: id,
    isDeleted: false,
  });
  if (!notification) {
    return {
      success: false,
      statusCode: 404,
      message: "Notification not found",
    };
  }

  // If requestingUserId is provided, remove only that user from userId array
  if (requestingUserId) {
    // Remove user from userId array
    notification.userId = notification.userId.filter(
      (uid) => uid.toString() !== requestingUserId.toString()
    );
    // Also remove from isRead array if present
    notification.isRead = notification.isRead.filter(
      (read) => read.userId.toString() !== requestingUserId.toString()
    );

    // If no users left, soft delete the notification
    if (notification.userId.length === 0) {
      notification.isDeleted = true;
    }

    await notification.save();

    return {
      success: true,
      statusCode: 200,
      message: notification.isDeleted
        ? "Notification deleted successfully"
        : "User removed from notification successfully",
    };
  } else {
    // Admin/HR: soft delete for all users
    notification.isDeleted = true;
    await notification.save();
    return {
      success: true,
      statusCode: 200,
      message: "Notification deleted successfully",
    };
  }
});
