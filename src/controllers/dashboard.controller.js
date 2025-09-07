const { asyncHandler } = require("../utils/asyncHandler");
const {
  getUserDashboard,
  getAdminDashboard,
} = require("../services/dashboard.service");

exports.getUserDashboard = asyncHandler(async (req, res) => {
  const { id } = req.params; // Extract user ID from route parameter
  
  // Optional: Verify that the authenticated user can only access their own dashboard
  if (req.user._id.toString() !== id) {
    return res.error(403, "Unauthorized: You can only access your own dashboard");
  }

  const response = await getUserDashboard(id);
  
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  
  return res.success(200, response.data, "Dashboard data fetched successfully");
});

exports.getAdminDashboard = asyncHandler(async (req, res) => {
  const { id } = req.params; // Extract admin ID from route parameter
  
  // Optional: Verify that the authenticated user is accessing their own admin dashboard
  if (req.user._id.toString() !== id) {
    return res.error(403, "Unauthorized: You can only access your own admin dashboard");
  }

  const response = await getAdminDashboard();
  
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  
  return res.success(200, response.data, "Admin dashboard data fetched successfully");
});
