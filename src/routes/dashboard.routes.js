const { Router } = require("express");
const { 
  getUserDashboard,
  getAdminDashboard,
} = require("../controllers/dashboard.controller");
const { verifyJWT, checkRole } = require("../middlewares/auth.middleware");

const dashboardRoutes = Router();

// Role-specific endpoints
dashboardRoutes.get("/user/:id", verifyJWT, checkRole(["employee"]), getUserDashboard);
dashboardRoutes.get("/admin/:id", verifyJWT, checkRole(["admin", "hr"]), getAdminDashboard);

module.exports = dashboardRoutes;