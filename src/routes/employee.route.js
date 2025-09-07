const { Router } = require("express");
const {
  checkRoleOrSelf,
  verifyJWT,
} = require("../middlewares/auth.middleware");
const {
  getEmployeeInfo,
  updateEmployeeInfo,
  getAllEmployeeInfo,
  uploadDocument,
  deleteDocument,
  updateDocument,
  deleteEmployee,
  getEmployeesUnderManager,
  getAllEmployeeForChart,
  getAllEmployeeEvaluation,
  updateEmployeeEvaluationStatus,
  updateEvaluation,
  addBonusHistory,
  addDesignationDepartment,
  updateDesignationDepartment,
} = require("../controllers/employee.controller");
const upload = require("../middlewares/multer.middleware");

const empRoutes = Router();

empRoutes.get("/get/:id", checkRoleOrSelf(["admin", "hr"]), getEmployeeInfo);
empRoutes.get("/all", checkRoleOrSelf(["admin", "hr"]), getAllEmployeeInfo);
empRoutes.get(
  "/all-evaluation",
  checkRoleOrSelf(["admin", "hr"]),
  getAllEmployeeEvaluation
);
empRoutes.put(
  "/update/:id",
  checkRoleOrSelf(["admin", "hr"]),
  updateEmployeeInfo
);
empRoutes.put(
  "/update-evaluation/:id",
  checkRoleOrSelf(["admin", "hr"]),
  updateEmployeeEvaluationStatus
);
empRoutes.put(
  "/evaluation/:id",
  checkRoleOrSelf(["admin", "hr"]),
  updateEvaluation
);
empRoutes.post(
  "/upload-document/:id",
  checkRoleOrSelf(["admin", "hr"]),
  upload.single("document"),
  uploadDocument
);
empRoutes.put(
  "/update-document/:id/:documentId",
  checkRoleOrSelf(["admin", "hr"]),
  upload.single("document"),
  updateDocument
);
empRoutes.delete(
  "/delete-document/:id/:documentId",
  checkRoleOrSelf(["admin", "hr"]),
  deleteDocument
);
empRoutes.delete(
  "/delete/:id",
  checkRoleOrSelf(["admin", "hr"]),
  deleteEmployee
);
empRoutes.get("/under-manager/:userId", verifyJWT, getEmployeesUnderManager);
empRoutes.get("/all-for-chart", verifyJWT, getAllEmployeeForChart);
empRoutes.post(
  "/add-bonus-history/:id",
  checkRoleOrSelf(["admin", "hr"]),
  addBonusHistory
);
empRoutes.post(
  "/add-designation-department/:id",
  checkRoleOrSelf(["admin", "hr"]),
  addDesignationDepartment
);
empRoutes.put(
  "/update-designation-department/:id",
  checkRoleOrSelf(["admin", "hr"]),
  updateDesignationDepartment
);
module.exports = empRoutes;
