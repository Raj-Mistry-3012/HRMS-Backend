const Employee = require("../models/employees.model");
const {
  getEmployeeInfoData,
  updateEmployeeInfo,
  getAllEmployeeInfo,
  uploadDocumentToDrive,
  deleteDocument,
  updateDocument,
  deleteEmployee,
  getEmployeesUnderManagerService,
  getAllEmployeeForChart,
  getAllEmployeeEvaluation,
  updateEmployeeEvaluationStatus,
  UpdateEvaluation,
  addBonusHistory,
  addDesignationDepartment,
  updateDesignationDepartment,
} = require("../services/employee.service");
const { asyncHandler } = require("../utils/asyncHandler");
const mongoose = require("mongoose");

exports.getEmployeeInfo = asyncHandler(async (req, res) => {
  const response = await getEmployeeInfoData(req.params.id);

  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }

  res.success(200, response.data, "Employee data fetched successfully");
});

exports.getAllEmployeeInfo = asyncHandler(async (req, res) => {
  const response = await getAllEmployeeInfo(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(
    200,
    { data: response.data, pagination: response.pagination },
    "Employee data fetched successfully"
  );
});

exports.getAllEmployeeEvaluation = asyncHandler(async (req, res) => {
  const response = await getAllEmployeeEvaluation(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(
    200,
    { data: response.data, pagination: response.pagination },
    "Employee data fetched successfully"
  );
});

exports.updateEmployeeInfo = asyncHandler(async (req, res) => {
  const userId = req.params.id;
  const updateData = req.body;

  const response = await updateEmployeeInfo(req.user, userId, updateData);

  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }

  return res.success(
    200,
    response.data,
    "Employee details updated successfully"
  );
});

exports.updateEmployeeEvaluationStatus = asyncHandler(async (req, res) => {
  const userId = req.params.id;
  const bonusId = req.body.bonusId;
  const amount = req.body.amount;

  const response = await updateEmployeeEvaluationStatus(
    userId,
    bonusId,
    amount
  );

  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }

  return res.success(
    200,
    response.data,
    "Employee details updated successfully"
  );
});

exports.uploadDocument = asyncHandler(async (req, res) => {
  const userId = req.params.id;
  if (!userId) {
    return res.error(400, "User id is required");
  }
  const employee = await Employee.findOne({ userId });
  if (!employee) {
    return res.error(404, "Employee not found");
  }
  const result = await uploadDocumentToDrive(req?.file);
  await employee.updateOne({
    $push: {
      documents: {
        type: req?.body?.documentType || "",
        url: result.data.fileUrl,
        uploadedAt: new Date(),
      },
    },
  });
  if (!result.success) {
    return res.error(result.statusCode, result.message);
  }
  return res.success(200, result.data, "Document uploaded successfully");
});

exports.updateDocument = asyncHandler(async (req, res) => {
  const userId = req.params.id;
  const documentId = req.params.documentId;
  const response = await updateDocument(userId, documentId, req.file);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Document updated successfully");
});

exports.deleteDocument = asyncHandler(async (req, res) => {
  const userId = req.params.id;
  const documentId = req.params.documentId;
  const response = await deleteDocument(userId, documentId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Document deleted successfully");
});

exports.deleteEmployee = asyncHandler(async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const userId = req.params.id;
    const response = await deleteEmployee(userId, req.body, session);
    if (!response.success) {
      await session.abortTransaction();
      return res.error(response.statusCode, response.message);
    }
    await session.commitTransaction();
    return res.success(200, response.data, "Employee deleted successfully");
  } catch (error) {
    await session.abortTransaction();
    return res.error(500, "Internal server error");
  } finally {
    session.endSession();
  }
});

exports.getEmployeesUnderManager = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const response = await getEmployeesUnderManagerService(userId);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "Employee retrive successfully");
});

exports.getAllEmployeeForChart = asyncHandler(async (req, res) => {
  const response = await getAllEmployeeForChart(req);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(
    200,
    response.data,
    "Employee data for chart fetched successfully"
  );
});

exports.updateEvaluation = asyncHandler(async (req, res) => {
  const userId = req.params.id;
  const response = await UpdateEvaluation(userId, req.body);

  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }

  return res.success(200, response.data, response.message);
});

exports.addBonusHistory = asyncHandler(async (req, res) => {
  const userId = req.params.id;
  const response = await addBonusHistory(userId, req.body);

  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }

  return res.success(200, response.data, response.message);
});

exports.addDesignationDepartment = asyncHandler(async (req, res) => {
  const userId = req.params.id;
  const response = await addDesignationDepartment(userId, req.body);

  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }

  return res.success(200, response.data, response.message);
});

exports.updateDesignationDepartment = asyncHandler(async (req, res) => {
  const userId = req.params.id;
  const response = await updateDesignationDepartment(userId, req.body);

  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }

  return res.success(200, response.data, response.message);
});
