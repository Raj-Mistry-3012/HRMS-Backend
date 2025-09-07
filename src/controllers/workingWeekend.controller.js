const {
  createWorkingWeekend,
  getAllWorkingWeekends,
  updateWorkingWeekend,
  deleteWorkingWeekend,
} = require("../services/workingWeekend.service");
const { asyncHandler } = require("../utils/asyncHandler");

exports.createWorkingWeekend = asyncHandler(async (req, res) => {
  const response = await createWorkingWeekend(req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(201, response.data, response.message);
});

exports.getAllWorkingWeekends = asyncHandler(async (req, res) => {
  const response = await getAllWorkingWeekends(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(
    200,
    { data: response.data, pagination: response.pagination },
    "Working weekends fetched successfully"
  );
});

exports.updateWorkingWeekend = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const response = await updateWorkingWeekend(id, req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, response.message);
});

exports.deleteWorkingWeekend = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const response = await deleteWorkingWeekend(id);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, null, response.message);
});
