const { Router } = require("express");
const { checkRole } = require("../middlewares/auth.middleware");
const {
  createDesignation,
  getAllDesignationName,
  getAllDesignationDetails,
  updateDesignation,
  deleteDesignation,
} = require("../controllers/designation.controller");

const designationRoutes = Router();

designationRoutes.post("/create", checkRole(["admin", "hr"]), createDesignation);
designationRoutes.get(
  "/name/:departmentId",
  checkRole(["admin", "hr"]),
  getAllDesignationName
);
designationRoutes.get(
  "/all",
  checkRole(["admin", "hr"]),
  getAllDesignationDetails
);
designationRoutes.put(
  "/update/:designationId",
  checkRole(["admin", "hr"]),
  updateDesignation
);
designationRoutes.delete(
  "/delete/:designationId",
  checkRole(["admin", "hr"]),
  deleteDesignation
);

module.exports = designationRoutes;
