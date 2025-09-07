const { Router } = require("express");
const {
  verifyJWT,
  checkRole,
} = require("../middlewares/auth.middleware");
const {
  applyLeaveController,
  getLeavesByUserId,
  approveOrRejectLeave,
  getLeavesCount,
  getAllLeaves,
  deleteLeaveController,
  updatedLeaveController,
  getAvailableLeaves,
  getMonthlyLeavesCount,
  cancelLeaveRequest,
} = require("../controllers/leave.controller");

const leaveRoutes = Router();

leaveRoutes.post("/apply", verifyJWT, applyLeaveController);
leaveRoutes.delete(
  "/delete/:leaveId",
  verifyJWT,
  deleteLeaveController
);
leaveRoutes.put(
  "/update/:leaveId",
  verifyJWT,
  updatedLeaveController
);
leaveRoutes.get(
  "/get/:userId",
  verifyJWT,
  getLeavesByUserId
);
leaveRoutes.get("/", verifyJWT, getAllLeaves);
leaveRoutes.put(
  "/status/:leaveId",
  verifyJWT,
  approveOrRejectLeave
);
leaveRoutes.get(
  "/count/:userId",
  verifyJWT,
  getLeavesCount
);
leaveRoutes.get("/available/count", verifyJWT, getAvailableLeaves);
leaveRoutes.get("/monthly/count",checkRole(["admin","hr"]),getMonthlyLeavesCount);
leaveRoutes.put("/cancel-request/:leaveId", verifyJWT, cancelLeaveRequest);
module.exports = leaveRoutes;
