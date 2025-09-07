const { Router } = require("express");
const { verifyJWT, checkRole } = require("../middlewares/auth.middleware");
const {
  clockIn,
  clockOut,
  getAttendance,
  getTodayClockInData,
  getMonthlyAttendance,
  getDailyAttendance,
  getDailyAttendancePDF,
  getMonthlyAttendancePDF,
  updateDailyLogs,
  startBreak,
  endBreak
} = require("../controllers/attendances.controller");

const attendanceRoutes = Router();

attendanceRoutes.post("/clock-in", verifyJWT, clockIn);
attendanceRoutes.post("/start-break", verifyJWT, startBreak);
attendanceRoutes.post("/end-break", verifyJWT, endBreak);
attendanceRoutes.post("/clock-out", verifyJWT, clockOut);
attendanceRoutes.get("/month", checkRole(["admin", "hr"]), getMonthlyAttendance);
attendanceRoutes.get("/daily", verifyJWT, getDailyAttendance);
attendanceRoutes.get("/today/:userId", verifyJWT, getTodayClockInData);
attendanceRoutes.get("/get/:userId", verifyJWT, getAttendance);
attendanceRoutes.put("/update/:attendanceId",verifyJWT, updateDailyLogs);
attendanceRoutes.get("/daily-pdf",checkRole(["admin", "hr"]), getDailyAttendancePDF);
attendanceRoutes.get("/monthly-pdf",checkRole(["admin", "hr"]), getMonthlyAttendancePDF);

module.exports = attendanceRoutes;
