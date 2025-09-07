const cron = require("node-cron");
const Holiday = require("../models/holidays.model");
const User = require("../models/users.model");
const { createNotification } = require("../services/notification.service");
const { serviceHandler } = require("../utils/asyncHandler");

const holidayInactiveCron = serviceHandler(async () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0); // Ensure comparison is date-only

  // Handle non-recurring holidays
  const nonRecurringResult = await Holiday.updateMany(
    {
      recurring: false,
      isActive: true,
      date: { $lt: today },
    },
    { $set: { isActive: false } }
  );

  // Handle recurring holidays
  const recurringHolidays = await Holiday.find({
    recurring: true,
    isActive: true,
    date: { $lt: today },
  });

  let recurringProcessed = 0;
  let newEntriesCreated = 0;

  for (const holiday of recurringHolidays) {
    // Deactivate current recurring holiday
    await Holiday.updateOne(
      { _id: holiday._id },
      { $set: { isActive: false } }
    );
    recurringProcessed++;

    // Create new entry for next year
    const nextYearDate = new Date(holiday.date);
    nextYearDate.setFullYear(nextYearDate.getFullYear() + 1);

    const newHoliday = {
      title: holiday.title,
      description: holiday.description || "",
      recurring: true,
      date: nextYearDate,
      isActive: true,
    };

    await Holiday.create(newHoliday);
    newEntriesCreated++;
  }

  return {
    message: `Holiday cron job complete. Non-recurring - Matched: ${nonRecurringResult.matchedCount}, Modified: ${nonRecurringResult.modifiedCount}. Recurring - Processed: ${recurringProcessed}, New entries created: ${newEntriesCreated}`,
    nonRecurringCount: nonRecurringResult.modifiedCount,
    recurringProcessed,
    newEntriesCreated,
  };
});

const checkHolidayToday = serviceHandler(async () => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0); // Ensure comparison is date-only

  // Check if there are holidays scheduled for today
  const holidays = await Holiday.find({
    date: today,
    isActive: true,
  });

  if (holidays.length === 0) {
    return {
      message: "No holiday scheduled for today",
      hasHoliday: false,
    };
  }

  // Get all active employees
  const activeEmployees = await User.find({
    status: true,
  }).select("_id");

  if (activeEmployees.length === 0) {
    return {
      message: "No active employees found to notify",
      hasHoliday: true,
      notificationsSent: 0,
    };
  }

  // Create notification for all active employees
  const userIds = activeEmployees.map((emp) => emp._id.toString());

  // Create holiday message based on number of holidays
  const holidayTitles = holidays.map((h) => h.title);
  let holidayMessage;

  if (holidayTitles.length === 1) {
    holidayMessage = `Today is a holiday: ${holidayTitles[0]}.`;
  } else if (holidayTitles.length === 2) {
    holidayMessage = `Today is a holiday: ${holidayTitles[0]} and ${holidayTitles[1]}.`;
  } else {
    const lastHoliday = holidayTitles.pop();
    holidayMessage = `Today is a holiday: ${holidayTitles.join(
      ", "
    )} and ${lastHoliday}.`;
  }

  const notificationData = {
    userId: userIds,
    title: "Holiday Alert",
    message: holidayMessage,
    type: "holiday",
  };

  const notificationResult = await createNotification(notificationData);
  if (!notificationResult.success) {
    console.log("Error Message", notificationResult.message);
  }

  return {
    message: `Holiday notification sent to ${userIds.length} active employees`,
    hasHoliday: true,
    notificationsSent: userIds.length,
    holidays: holidays.map((h) => ({
      title: h.title,
      description: h.description,
    })),
    notificationResult,
  };
});

exports.holidayCronJob = () => {
  cron.schedule("9 0 * * *", async () => {
    // Runs every day at midnight
    console.log("Running holiday cron job...");

    try {
      const result = await holidayInactiveCron();
      console.log(result.message);

      const response = await checkHolidayToday();
      console.log(response.message);

      if (response.hasHoliday) {
        console.log(
          `Holiday notifications sent to ${response.notificationsSent} employees`
        );
        console.log(`Holiday: ${response.holidayTitle}`);
        if (response.holidayDescription) {
          console.log(`Description: ${response.holidayDescription}`);
        }
      }
    } catch (err) {
      console.error("Error running holiday cron job:", err);
    }
  });
};
