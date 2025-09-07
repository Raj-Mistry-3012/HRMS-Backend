const { Router } = require("express");
const {
  createHoliday,
  getAllHolidays,
  updateHoliday,
  deleteHoliday,
} = require("../controllers/holiday.controller");
const { checkRole, verifyJWT } = require("../middlewares/auth.middleware");

const holidayRoutes = Router();

holidayRoutes.post("/create", checkRole(["admin", "hr"]), createHoliday);
holidayRoutes.get("/all", verifyJWT, getAllHolidays);
holidayRoutes.put("/update/:id", checkRole(["admin", "hr"]), updateHoliday);
holidayRoutes.delete("/delete/:id", checkRole(["admin", "hr"]), deleteHoliday);

module.exports = holidayRoutes;
