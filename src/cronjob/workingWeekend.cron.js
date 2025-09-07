const cron = require("node-cron");
const { serviceHandler } = require("../utils/asyncHandler");
const WorkingWeekend = require("../models/workingWeekend.model");
const User = require("../models/users.model");
const { createNotification } = require("../services/notification.service");

const workingWeekendInactiveCron = serviceHandler(async () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0); // Ensure comparison is date-only

  const result = await WorkingWeekend.updateMany(
    {
      status: true,
      date: { $lt: today },
    },
    { $set: { status: false } }
  );

  return {
    message: `Working Weekend cron job complete. Matched: ${result.matchedCount}, Modified: ${result.modifiedCount}`,
    count: result.modifiedCount,
  };
});

const checkWorkingWeekendToday = serviceHandler(async () => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0); // Ensure comparison is date-only

  // Check if there's a working weekend scheduled for today
  const workingWeekend = await WorkingWeekend.findOne({
    date: today,
    status: true,
  });

  if (!workingWeekend) {
    return {
      message: "No working weekend scheduled for today",
      hasWorkingWeekend: false,
    };
  }

  // Get all active employees
  const activeEmployees = await User.find({
    status: true,
  }).select("_id");

  if (activeEmployees.length === 0) {
    return {
      message: "No active employees found to notify",
      hasWorkingWeekend: true,
      notificationsSent: 0,
    };
  }

  // Create notification for all active employees
  const userIds = activeEmployees.map((emp) => emp._id.toString());

  const notificationData = {
    userId: userIds,
    title: "Working Weekend Alert",
    message: `Today is a working weekend. Reason: ${workingWeekend.reason}`,
    type: "working_weekend",
  };

  const notificationResult = await createNotification(notificationData);

  return {
    message: `Working weekend notification sent to ${userIds.length} active employees`,
    hasWorkingWeekend: true,
    notificationsSent: userIds.length,
    workingWeekendReason: workingWeekend.reason,
    notificationResult,
  };
});

exports.workingWeekendCronJob = () => {
  cron.schedule("9 0 * * *", async () => {
    // Runs every day at midnight
    console.log("Running working weekend cron job...");

    try {
      const result = await workingWeekendInactiveCron();
      console.log(result.message);

      const response = await checkWorkingWeekendToday();
      console.log(response.message);

      if (response.hasWorkingWeekend) {
        console.log(
          `Notifications sent to ${response.notificationsSent} employees`
        );
        console.log(`Working weekend reason: ${response.workingWeekendReason}`);
      }
    } catch (err) {
      console.error("Error running working weekend cron job:", err);
    }
  });
};
