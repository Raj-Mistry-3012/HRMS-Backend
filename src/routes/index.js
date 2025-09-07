const attendanceRoutes = require("./attendances.route");
const departmentRoutes = require("./department.route");
const designationRoutes = require("./designation.route");
const empRoutes = require("./employee.route");
const leaveRoutes = require("./leave.route");
const userRoutes = require("./users.route");
const dashboardRoutes = require("./dashboard.routes");
const holidayRoutes = require("./holiday.route");
const jobRoutes = require("./jobs.route");
const applicantRoutes = require("./applicant.route");
const workingWeekendRoutes = require("./workingWeekend.route");
const payrollRoutes = require("./payroll.route");
const notificationRoutes = require("./notification.route");

const mainRoutes = (app) => {
  app.use("/user", userRoutes);
  app.use("/emp", empRoutes);
  app.use("/leave", leaveRoutes);
  app.use("/attendance", attendanceRoutes);
  app.use("/department", departmentRoutes);
  app.use("/designation", designationRoutes);
  app.use("/dashboard", dashboardRoutes);
  app.use("/holiday", holidayRoutes);
  app.use("/job", jobRoutes);
  app.use("/applicant", applicantRoutes);
  app.use("/working-weekend", workingWeekendRoutes);
  app.use("/payroll", payrollRoutes);
  app.use("/notifications", notificationRoutes);
};

module.exports = mainRoutes;
