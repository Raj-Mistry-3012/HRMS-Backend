const {
  createPayroll,
  getAllPayrolls,
  getPayrollById,
  updatePayroll,
  deletePayroll,
  getEmployeePayrollInfo,
  getEmployeePayroll,
} = require("../services/payroll.service");
const { asyncHandler } = require("../utils/asyncHandler");

exports.createPayroll = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const response = await createPayroll(req.body, userId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(201, response.data, "Payroll created successfully");
});

exports.getAllPayrolls = asyncHandler(async (req, res) => {
  const response = await getAllPayrolls(req.query);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Payrolls retrieved successfully");
});

exports.getPayrollById = asyncHandler(async (req, res) => {
  const response = await getPayrollById(req.params.id);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Payroll retrieved successfully");
});

exports.updatePayroll = asyncHandler(async (req, res) => {
  const response = await updatePayroll(req.params.id, req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Payroll updated successfully");
});

exports.deletePayroll = asyncHandler(async (req, res) => {
  const response = await deletePayroll(req.params.id);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, null, response.message);
});

exports.getEmployeePayrollInfo = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { month, year } = req.query;
  const response = await getEmployeePayrollInfo({ userId, month, year });
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Payrolls retrieved successfully");
});