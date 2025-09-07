const { Router } = require("express");
const { verifyJWT, checkRole } = require("../middlewares/auth.middleware");
const {
  createDepartment,
  getAllDepartmentName,
  getAllDepartmentDetails,
  updateDepartment,
  deleteDepartment,
} = require("../controllers/department.controller");

const departmentRoutes = Router();

departmentRoutes.post("/create", checkRole(["admin", "hr"]), createDepartment);
departmentRoutes.get("/name", verifyJWT, getAllDepartmentName);
departmentRoutes.get(
  "/all",
  checkRole(["admin", "hr"]),
  getAllDepartmentDetails
);
departmentRoutes.put(
  "/update/:departmentId",
  checkRole(["admin", "hr"]),
  updateDepartment
);
departmentRoutes.delete(
  "/delete/:departmentId",
  checkRole(["admin", "hr"]),
  deleteDepartment
);
module.exports = departmentRoutes;
