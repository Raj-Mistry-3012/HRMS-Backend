const { Router } = require("express");
const {
  createPayroll,
  getAllPayrolls,
  getPayrollById,
  updatePayroll,
  deletePayroll,
  getEmployeePayrollInfo,
  getEmployeePayroll,
} = require("../controllers/payroll.controller");
const { checkRole, verifyJWT } = require("../middlewares/auth.middleware"); 

const payrollRoutes = Router();

payrollRoutes.post("/create", checkRole(["admin", "hr"]), createPayroll);

payrollRoutes.get("/all", verifyJWT, getAllPayrolls);

payrollRoutes.get("/id/:id", verifyJWT, getPayrollById);

payrollRoutes.put("/update/:id", checkRole(["admin", "hr"]), updatePayroll);

payrollRoutes.delete("/delete/:id", checkRole(["admin", "hr"]), deletePayroll);

payrollRoutes.get("/unpaid-leave/:userId", checkRole(["admin", "hr"]), getEmployeePayrollInfo);

module.exports = payrollRoutes;