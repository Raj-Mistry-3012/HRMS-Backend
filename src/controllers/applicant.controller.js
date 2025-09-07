const {
  createApplicant,
  getAllApplicants,
  getApplicantById,
  updateApplicant,
  deleteApplicant,
} = require("../services/applicants.service");

const { asyncHandler } = require("../utils/asyncHandler");

exports.createApplicant = asyncHandler(async (req, res) => {
  const response = await createApplicant(req.body, req.file);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(201, response.data, "Applicant created successfully");
});

exports.getAllApplicants = asyncHandler(async (req, res) => {
  const response = await getAllApplicants(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(
    200,
    { data: response.data, pagination: response.pagination },
    "Applicants retrieved successfully"
  );
});

exports.getApplicantById = asyncHandler(async (req, res) => {
  const response = await getApplicantById(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Applicant retrieved successfully");
});

exports.updateApplicant = asyncHandler(async (req, res) => {
  const { applicantId } = req.params;
  const response = await updateApplicant(applicantId, req.body, req.file);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Applicant updated successfully");
});

exports.deleteApplicant = asyncHandler(async (req, res) => {
  const { applicantId } = req.params;
  const response = await deleteApplicant(applicantId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Applicant deleted successfully");
});