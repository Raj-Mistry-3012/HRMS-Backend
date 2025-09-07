const {
  createUser,
  loginUser,
  getCurrentUser,
  getAllUserName,
  forgotPasswordRequest,
  verifyResetToken,
  resetPassword,
  changePassword,
  regeneratePassword,
} = require("../services/users.service");
const {
  createEmployee,
  uploadDocumentToDrive,
} = require("../services/employee.service");
const mongoose = require("mongoose");
const { asyncHandler } = require("../utils/asyncHandler");

exports.createUser = asyncHandler(async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const response = await createUser(req.body, { session });
    if (!response.success) {
      await session.abortTransaction();
      return res.error(response.statusCode, response.message);
    }
    const employee = await createEmployee(response.data._id, req.body, {
      session,
    });
    if (!employee.success) {
      await session.abortTransaction();
      return res.error(employee.statusCode, employee.message);
    }
    if (req.file) {
      const file = await uploadDocumentToDrive(req.file);
      if (!file.success) {
        await session.abortTransaction();
        return res.error(file.statusCode, file.message);
      }
      if (!employee.data.documents) {
        employee.data.documents = [];
      }
      employee.data.documents.push({
        type: req.body.documentType || "",
        url: file.data.fileUrl,
        uploadedAt: new Date(),
      });
    }

    await employee.data.save({ session });
    await session.commitTransaction();
    return res.success(201, response.data, "User created successfully");
  } finally {
    session.endSession();
  }
});

exports.loginUser = asyncHandler(async (req, res, next) => {
  const response = await loginUser(req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, "User logged in successfully");
});

exports.getCurrentUser = asyncHandler(async (req, res, next) => {
  const response = await getCurrentUser(req.user._id);
  if (!response.success) {
    return res.error(404, "User not found");
  }
  return res.success(200, response.data, "User fetched successfully");
});

exports.getAllUserName = asyncHandler(async (req, res) => {
  const response = await getAllUserName(req);
  if (!response.success) {
    return res.error(404, "No users found");
  }
  return res.success(200, response.data, "Users fetched successfully");
});

// Request password reset
exports.forgotPasswordRequest = asyncHandler(async (req, res) => {
  const response = await forgotPasswordRequest(req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, null, response.message);
});

// Verify reset token
exports.verifyResetToken = asyncHandler(async (req, res) => {
  const response = await verifyResetToken(req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, response.message);
});

// Reset password
exports.resetPassword = asyncHandler(async (req, res) => {
  const response = await resetPassword(req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, null, response.message);
});

// Controller function
exports.createBulkUsers = asyncHandler(async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const users = req.body;

    if (!Array.isArray(users) || users.length === 0) {
      return res.error(400, "Request body must be an array of users");
    }

    const results = {
      success: [],
      failed: [],
    };

    // Process each user in the array
    for (const userData of users) {
      try {
        // Create user
        const userResponse = await createUser(userData, { session });

        if (!userResponse.success) {
          results.failed.push({
            data: userData,
            error: userResponse.message,
          });
          continue;
        }

        // Create employee
        const employeeResponse = await createEmployee(
          userResponse.data._id,
          userData,
          { session }
        );

        if (!employeeResponse.success) {
          results.failed.push({
            data: userData,
            error: employeeResponse.message,
          });
          continue;
        }

        // Add to successful results
        results.success.push({
          user: userResponse.data,
          employee: employeeResponse.data,
        });
      } catch (error) {
        results.failed.push({
          data: userData,
          error: error.message || "Unknown error occurred",
        });
      }
    }

    // If no users were created successfully, abort the transaction
    if (results.success.length === 0) {
      await session.abortTransaction();
      return res.error(400, "Failed to create any users", {
        failed: results.failed,
      });
    }

    // Commit the transaction if at least one user was created
    await session.commitTransaction();

    return res.success(
      201,
      {
        created: results.success.length,
        failed: results.failed.length,
        data: {
          success: results.success,
          failed: results.failed,
        },
      },
      "Users created successfully"
    );
  } catch (error) {
    await session.abortTransaction();
    return res.error(500, error.message || "Server error");
  } finally {
    session.endSession();
  }
});

exports.changePassword = asyncHandler(async (req, res) => {
  const response = await changePassword(
    req.user._id,
    req.body.oldPassword,
    req.body.newPassword
  );
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, null, "Password changed successfully");
});

// Regenerate password
exports.regeneratePassword = asyncHandler(async (req, res) => {
  const response = await regeneratePassword(req.body);
  if (!response.success) {
    return res.error(response.statusCode, response.message);
  }
  return res.success(200, response.data, response.message);
});