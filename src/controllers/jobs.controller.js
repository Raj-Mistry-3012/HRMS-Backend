const {
  createJob,
  getAllJobs,
  updateJob,
  deleteJob,
  getJobTitles,
  getJobById,
  repostJob,
} = require("../services/jobs.service");
const { asyncHandler } = require("../utils/asyncHandler");

exports.createJob = asyncHandler(async (req, res) => {
  const response = await createJob(req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(201, response.data, "Job created successfully");
});

exports.getAllJobs = asyncHandler(async (req, res) => {
  const response = await getAllJobs(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(
    200,
    { data: response.data, pagination: response.pagination },
    "Jobs fetched successfully"
  );
});

exports.updateJob = asyncHandler(async (req, res) => {
  const jobId = req.params.id;
  const updateData = req.body;

  const response = await updateJob(jobId, updateData);

  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(
    200,
    response.data,
    "Job details updated successfully"
  );
});

exports.deleteJob = asyncHandler(async (req, res) => {
  const jobId = req.params.id;
  const response = await deleteJob(jobId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, null, "Job deleted successfully");
});

exports.getJobTitles = asyncHandler(async (req, res) => {
  const response = await getJobTitles();
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Job titles retrieved successfully");
});

exports.getJobById = asyncHandler(async (req, res) => {
  const jobId = req.params.id;
  const response = await getJobById(jobId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Job retrieved successfully");
});

exports.repostJob = asyncHandler(async (req, res) => {
  const jobId = req.params.id;
  const repostData = req.body;

  const response = await repostJob(jobId, repostData);

  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }

  return res.success(201, response.data,"Job reposted successfully");
});