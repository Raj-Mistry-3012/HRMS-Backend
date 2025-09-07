const cron = require("node-cron");
const moment = require("moment");
const Employee = require("../models/employees.model");
const User = require("../models/users.model");
const { serviceHandler } = require("../utils/asyncHandler");
const { createNotification } = require("../services/notification.service");

const checkProbationEnd = serviceHandler(async () => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const employeesWithEndingProbation = await Employee.find({
    endDateOfProbation: {
      $lt: today,
    },
    probationStatus: true,
  }).populate('userId', 'fullName email');

  if (employeesWithEndingProbation.length === 0) {
    console.log("No employees with probation ending today.");
    return;
  }

  // Get all admin and HR users
  const adminHrUsers = await User.find({
    role: { $in: ['admin', 'hr'] },
    status: true
  });

  for (const emp of employeesWithEndingProbation) {
    console.log(`Employee ID: ${emp._id} - Probation period ending for ${emp.userId.fullName}`);

    // Update probation status to false
    await Employee.findByIdAndUpdate(emp._id, {
      probationStatus: false
    });

    // Create notification for the employee
    const employeeNotificationData = {
      userId: [emp.userId._id],
      title: "Probation Period Completed",
      message: `Congratulations! Your probation period has ended successfully. You are now a confirmed employee.`,
      type: "announcement"
    };

    await createNotification(employeeNotificationData);

    // Create notification for admin and HR
    if (adminHrUsers.length > 0) {
      const adminHrNotificationData = {
        userId: adminHrUsers.map(user => user._id),
        title: "Employee Probation Completed",
        message: `${emp.userId.fullName} (${emp.employeeId}) has successfully completed their probation period.`,
        type: "announcement"
      };

      await createNotification(adminHrNotificationData);
    }
  }

  console.log(`Processed ${employeesWithEndingProbation.length} employees with ending probation.`);
});

const checkInternshipEnd = serviceHandler(async () => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  console.log(`Running internship end check at ${new Date()}`);

  const employeesWithEndingInternship = await Employee.find({
    endDateOfInternship: {
      $lt: today,
    },
    internshipStatus: true,
  }).populate('userId', 'fullName email');

  if (employeesWithEndingInternship.length === 0) {
    console.log("No employees with internship ending today.");
    return;
  }

  // Get all admin and HR users
  const adminHrUsers = await User.find({
    role: { $in: ['admin', 'hr'] },
    status: true
  });

  for (const emp of employeesWithEndingInternship) {
    console.log(`Employee ID: ${emp._id} - Internship period ending for ${emp.userId.fullName}`);

    // Update internship status to false
    await Employee.findByIdAndUpdate(emp._id, {
      internshipStatus: false
    });

    // Create notification for the employee
    const employeeNotificationData = {
      userId: [emp.userId._id],
      title: "Internship Period Completed",
      message: `Your internship period has ended. Please contact HR for further information about your employment status.`,
      type: "announcement"
    };

    await createNotification(employeeNotificationData);

    // Create notification for admin and HR
    if (adminHrUsers.length > 0) {
      const adminHrNotificationData = {
        userId: adminHrUsers.map(user => user._id),
        title: "Employee Internship Completed",
        message: `${emp.userId.fullName} (${emp.employeeId}) has completed their internship period.`,
        type: "announcement"
      };

      await createNotification(adminHrNotificationData);
    }
  }

  console.log(`Processed ${employeesWithEndingInternship.length} employees with ending internship.`);
});

const checkBondEnd = serviceHandler(async () => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  console.log(`Running bond end check at ${new Date()}`);

  const employeesWithEndingBond = await Employee.find({
    endDateOfBond: {
      $lt: today,
    },
    bondStatus: true,
  }).populate('userId', 'fullName email');

  if (employeesWithEndingBond.length === 0) {
    console.log("No employees with bond ending today.");
    return;
  }

  // Get all admin and HR users
  const adminHrUsers = await User.find({
    role: { $in: ['admin', 'hr'] },
    status: true
  });

  for (const emp of employeesWithEndingBond) {
    console.log(`Employee ID: ${emp._id} - Bond period ending for ${emp.userId.fullName}`);

    // Update bond status to false
    await Employee.findByIdAndUpdate(emp._id, {
      bondStatus: false
    });

    // Create notification for the employee
    const employeeNotificationData = {
      userId: [emp.userId._id],
      title: "Bond Period Completed",
      message: `Your employment bond period has ended. You are now free from bond obligations.`,
      type: "announcement"
    };

    await createNotification(employeeNotificationData);

    // Create notification for admin and HR
    if (adminHrUsers.length > 0) {
      const adminHrNotificationData = {
        userId: adminHrUsers.map(user => user._id),
        title: "Employee Bond Completed",
        message: `${emp.userId.fullName} (${emp.employeeId}) has completed their bond period.`,
        type: "announcement"
      };

      await createNotification(adminHrNotificationData);
    }
  }

  console.log(`Processed ${employeesWithEndingBond.length} employees with ending bond.`);
});

exports.startProbationCheckCron = () => {
  cron.schedule("0 3 * * *", async () => {
    try {
      await checkProbationEnd();
    } catch (error) {
      console.error("Error in probation check cron job:", error);
    }
  });
};

exports.startInternshipCheckCron = () => {
  cron.schedule("0 4 * * *", async () => {
    try {
      await checkInternshipEnd();
    } catch (error) {
      console.error("Error in internship check cron job:", error);
    }
  });
};

exports.startBondCheckCron = () => {
  cron.schedule("0 5 * * *", async () => {
    try {
      await checkBondEnd();
    } catch (error) {
      console.error("Error in bond check cron job:", error);
    }
  });
};