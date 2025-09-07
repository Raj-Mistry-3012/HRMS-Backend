const {
  createDepartment,
  getAllDepartmentName,
  getAllDepartmentDetails,
  updateDepartment,
  deleteDepartment,
} = require("../services/department.service");
const { asyncHandler } = require("../utils/asyncHandler");

exports.createDepartment = asyncHandler(async (req, res) => {
  const response = await createDepartment(req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }

  return res.success(201, response.data, "Department created successfully");
});

exports.getAllDepartmentName = asyncHandler(async (req, res) => {
  const response = await getAllDepartmentName();
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Departments fetched successfully");
});

exports.getAllDepartmentDetails = asyncHandler(async (req, res) => {
  const response = await getAllDepartmentDetails(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(
    200,
    { data: response.data, pagination: response.pagination },
    "Departments fetched successfully"
  );
});

exports.updateDepartment = asyncHandler(async (req, res) => {
  const { departmentId } = req.params;
  const response = await updateDepartment(departmentId, req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Department updated successfully");
});

exports.deleteDepartment = asyncHandler(async (req, res) => {
  const { departmentId } = req.params;
  const response = await deleteDepartment(departmentId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, {}, "Department deleted successfully");
});
