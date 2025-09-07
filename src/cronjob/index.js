const { startAttendanceCron } = require("./attendance.cron");
const {
  startProbationCheckCron,
  startInternshipCheckCron,
  startBondCheckCron,
} = require("./employee.cron");
const {
  startLeaveExpiryCron,
  startMonthlyLeaveAdditionCron,
} = require("./leave.cron");
const { holidayCronJob } = require("./holiday.cron");
const { workingWeekendCronJob } = require("./workingWeekend.cron");

exports.initCronJobs = () => {
  startAttendanceCron();
  startLeaveExpiryCron();
  startProbationCheckCron();
  startMonthlyLeaveAdditionCron();
  startInternshipCheckCron();
  startBondCheckCron();
  holidayCronJob();
  workingWeekendCronJob();
};
