const {
  getAllDesignationName,
  createDesignation,
  getAllDesignationDetails,
  updateDesignation,
  deleteDesignation,
} = require("../services/designation.service");
const { asyncHandler } = require("../utils/asyncHandler");
exports.createDesignation = asyncHandler(async (req, res) => {
  const response = await createDesignation(req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }

  return res.success(201, response.data, "Designation created successfully");
});

exports.getAllDesignationName = asyncHandler(async (req, res) => {
  const { departmentId } = req.params;
  const response = await getAllDesignationName(departmentId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Designations fetched successfully");
});

exports.getAllDesignationDetails = asyncHandler(async (req, res) => {
  const response = await getAllDesignationDetails(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(
    200,
    { data: response.data, pagination: response.pagination },
    "Designations fetched successfully"
  );
});

exports.updateDesignation = asyncHandler(async (req, res) => {
  const { designationId } = req.params;
  const response = await updateDesignation(designationId, req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Designation updated successfully");
});

exports.deleteDesignation = asyncHandler(async (req, res) => {
  const { designationId } = req.params;
  const response = await deleteDesignation(designationId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, null, "Designation deleted successfully");
});
