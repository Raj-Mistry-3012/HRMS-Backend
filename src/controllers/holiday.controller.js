const {
  createHoliday,
  getAllHolidays,
  updateHoliday,
  deleteHoliday,
} = require("../services/holiday.service");
const { asyncHandler } = require("../utils/asyncHandler");

exports.createHoliday = asyncHandler(async (req, res) => {
  const response = await createHoliday(req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(201, response.data, "Holiday created successfully");
});

exports.getAllHolidays = asyncHandler(async (req, res) => {
  const response = await getAllHolidays(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(
    200,
    { data: response.data, pagination: response.pagination },
    "Holidays fetched successfully"
  );
});

exports.updateHoliday = asyncHandler(async (req, res) => {
  const holidayId = req.params.id;
  const updateData = req.body;

  const response = await updateHoliday(holidayId, updateData);

  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(
    200,
    response.data,
    "Holiday details updated successfully"
  );
});

exports.deleteHoliday = asyncHandler(async (req, res) => {
  const holidayId = req.params.id;
  const response = await deleteHoliday(holidayId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, null, "Holiday deleted successfully");
});
