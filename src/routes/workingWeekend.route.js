const { Router } = require("express");
const {
  createWorkingWeekend,
  getAllWorkingWeekends,
  updateWorkingWeekend,
  deleteWorkingWeekend,
} = require("../controllers/workingWeekend.controller");
const { verifyJWT, checkRole } = require("../middlewares/auth.middleware");

const workingWeekendRoutes = Router();

workingWeekendRoutes.post("/create", checkRole(["admin", "hr"]), createWorkingWeekend);
workingWeekendRoutes.get("/all", verifyJWT, getAllWorkingWeekends);
workingWeekendRoutes.put("/update/:id", checkRole(["admin", "hr"]), updateWorkingWeekend);
workingWeekendRoutes.delete("/delete/:id", checkRole(["admin", "hr"]), deleteWorkingWeekend);

module.exports = workingWeekendRoutes;
