const User = require("../models/users.model");
const Employee = require("../models/employees.model");
const { serviceHandler } = require("../utils/asyncHandler");
const { generateToken } = require("../utils/jwt");
const crypto = require("crypto");
const { sendPasswordResetEmail } = require("./email.service");
const {
  createUserSchema,
  loginUserSchema,
  forgotPasswordRequestSchema,
  resetPasswordSchema,
  verifyResetTokenSchema,
  changePasswordSchema,
  regeneratePasswordSchema,
} = require("../validations/users.validation");
const { default: mongoose } = require("mongoose");

exports.createUser = serviceHandler(async (data, options = {}) => {
  const { error } = createUserSchema.validate(data);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }
  const { fullName, email, phone, password, role, status } = data;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return { success: false, statusCode: 400, message: "Email already exists" };
  }
  const existingPhone = await User.findOne({ phone });
  if (existingPhone) {
    return { success: false, statusCode: 400, message: "Phone already exists" };
  }

  const user = new User({
    fullName,
    email,
    phone,
    password,
    role,
    status,
  });
  await user.save(options);

  const userData = user.toObject();
  delete userData.password;

  return { success: true, statusCode: 201, data: userData };
});

exports.loginUser = serviceHandler(async ({ email, password }) => {
  const { error } = loginUserSchema.validate({ email, password });
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }
  let emailQuery;
  if (email.includes('@thebilions.com')) {
    const baseEmail = email.replace('@thebilions.com', '');
    emailQuery = {
      $or: [
        { email: `${baseEmail}@thebilions.com` },
        { email: `${baseEmail}@bilions.co` }
      ]
    };
  } else if (email.includes('@bilions.co')) {
    const baseEmail = email.replace('@bilions.co', '');
    emailQuery = {
      $or: [
        { email: `${baseEmail}@thebilions.com` },
        { email: `${baseEmail}@bilions.co` }
      ]
    };
  } else {
    emailQuery = { email };
  }
  
  const user = await User.findOne({ ...emailQuery, status: true }).select("+password");

  if (!user) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid email or password",
    };
  }
  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    return {
      success: false,
      statusCode: 400,
      message: "Invalid email or password",
    };
  }
  // Check if user exists and joiningDate is today or in the past
  const employee = await Employee.findOne({ userId: user?._id });
  if (
    !employee ||
    !employee.dateOfJoining ||
    new Date(employee.dateOfJoining) > new Date()
  ) {
    return {
      success: false,
      statusCode: 400,
      message: "You are not allowed to login before your joining date",
    };
  }

  const employeeUnderMe = await Employee.findOne({ managerId: user?._id,status:true });
  const isManager = employeeUnderMe ? true : false;

  const accessToken = generateToken(user);
  if (!accessToken) {
    return {
      success: false,
      statusCode: 400,
      message: "Failed to generate access token",
    };
  }

  const userData = user.toObject();
  delete userData.password;
  userData.isManager = isManager;

  return {
    success: true,
    statusCode: 200,
    data: { user: userData, accessToken },
  };
});

exports.getCurrentUser = serviceHandler(async (userId) => {
  const user = await User.findOne({ _id: userId,status:true }).select("-password");
  const employeeUnderMe = await Employee.findOne({ managerId: user?._id,status:true });
  const isManager = employeeUnderMe ? true : false;
  const userData = user.toObject();
  userData.isManager = isManager;

  if (!user) {
    return { success: false, statusCode: 404, message: "User not found" };
  }

  return { success: true, statusCode: 200, data: userData };
});

async function getAllSubordinateUserIds(managerId) {
  const subordinateUserIds = [];

  async function fetchSubordinates(id) {
    const subordinates = await Employee.find({ managerId: id }).select(
      "userId"
    );

    const userIds = subordinates.map((sub) => sub.userId.toString());
    subordinateUserIds.push(...userIds);

    for (const sub of subordinates) {
      await fetchSubordinates(sub.userId);
    }
  }

  await fetchSubordinates(managerId);
  return subordinateUserIds;
}

exports.getAllUserName = serviceHandler(async (req) => {
  const role = req?.query?.role;
  const currentUserId = req?.query?.EmployeeId;
  let roleFilter = {};
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  if (role === "admin") {
    roleFilter = { role: "admin" };
  } else if (role === "hr") {
    roleFilter = { role: { $in: ["admin", "hr"] } };
  } else if (role === "employee") {
    roleFilter = {};
  }
  const filter = {
    status: true,
    ...roleFilter,
  };

  if (currentUserId) {
    const subordinateUserIds = await getAllSubordinateUserIds(currentUserId);

    if (subordinateUserIds.length > 0) {
      filter._id = {
        $nin: subordinateUserIds.map((id) => new mongoose.Types.ObjectId(id)),
      };
    }
  }

  const employees = await Employee.find({ dateOfJoining: { $lte: today } })
    .populate({
      path: "userId",
      match: filter,
      select: "fullName role",
    })
    .lean();

  // Filter out documents where user is null
  const validEmployees = employees.filter((employee) => employee.userId);

  if (!validEmployees || validEmployees.length === 0) {
    return { success: false, statusCode: 404, message: "No users found" };
  }

  // Transform to return only user data
  const users = validEmployees.map((employee) => ({
    _id: employee.userId._id,
    fullName: employee.userId.fullName,
    role: employee.userId.role,
  }));

  return { success: true, statusCode: 200, data: users };
});

// Request password reset
exports.forgotPasswordRequest = serviceHandler(async (data) => {
  const { error } = forgotPasswordRequestSchema.validate(data);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  const { email } = data;

  // Check if user exists
  const user = await User.findOne({ email });
  if (!user) {
    return {
      success: false,
      statusCode: 404,
      message: "User with this email does not exist",
    };
  }

  // Check if user is active
  if (!user.status) {
    return {
      success: false,
      statusCode: 400,
      message: "User account is inactive",
    };
  }

  // Generate reset token
  const resetToken = user.createPasswordResetToken();
  await user.save({ validateBeforeSave: false });

  try {
    // Send password reset email
    await sendPasswordResetEmail(user.email, resetToken);

    return {
      success: true,
      statusCode: 200,
      message: "Password reset link has been sent to your email address",
    };
  } catch (error) {
    // If email sending fails, remove the reset token
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save({ validateBeforeSave: false });

    return {
      success: false,
      statusCode: 500,
      message: "Error sending email. Please try again later.",
    };
  }
});

// Verify reset token
exports.verifyResetToken = serviceHandler(async (data) => {
  const { error } = verifyResetTokenSchema.validate(data);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  const { token } = data;

  // Hash the token to compare with stored hash
  const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

  // Find user with valid reset token
  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() },
  });

  if (!user) {
    return {
      success: false,
      statusCode: 400,
      message: "Token is invalid or has expired",
    };
  }

  return {
    success: true,
    statusCode: 200,
    message: "Token is valid",
    data: { email: user.email },
  };
});

// Reset password with token
exports.resetPassword = serviceHandler(async (data) => {
  const { error } = resetPasswordSchema.validate(data);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  const { token, newPassword } = data;

  // Hash the token to compare with stored hash
  const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

  // Find user with valid reset token and include password for comparison
  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() },
  }).select("+password");

  if (!user) {
    return {
      success: false,
      statusCode: 400,
      message: "Token is invalid or has expired",
    };
  }

  // Check if new password is same as current password
  const isSamePassword = await user.comparePassword(newPassword);
  if (isSamePassword) {
    return {
      success: false,
      statusCode: 400,
      message: "New password cannot be the same as your current password",
    };
  }

  // Update password and clear reset token
  user.password = newPassword;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();

  return {
    success: true,
    statusCode: 200,
    message: "Password has been reset successfully",
  };
});

exports.changePassword = serviceHandler(
  async (userId, oldPassword, newPassword) => {
    const { error } = changePasswordSchema.validate({
      oldPassword,
      newPassword,
    });
    if (error) {
      return { success: false, statusCode: 400, message: error.message };
    }
    const user = await User.findById(userId).select("+password");
    if (!user) {
      return {
        success: false,
        statusCode: 404,
        message: "User not found",
      };
    }
    const isMatch = await user.comparePassword(oldPassword);
    if (!isMatch) {
      return {
        success: false,
        statusCode: 400,
        message: "Old password is incorrect",
      };
    }
    if (oldPassword === newPassword) {
      return {
        success: false,
        statusCode: 400,
        message: "Old and new password must be different",
      };
    }
    user.password = newPassword;
    await user.save();
    return {
      success: true,
      statusCode: 200,
      message: "Password changed successfully",
    };
  }
);

// Regenerate password - Remove email sending
exports.regeneratePassword = serviceHandler(async (data) => {
  const { error } = regeneratePasswordSchema.validate(data);
  if (error) {
    return { success: false, statusCode: 400, message: error.message };
  }

  const { email, password } = data;

  // Check if user exists
  const user = await User.findOne({ email });
  if (!user) {
    return {
      success: false,
      statusCode: 404,
      message: "User with this email does not exist",
    };
  }

  // Check if user is active
  if (!user.status) {
    return {
      success: false,
      statusCode: 400,
      message: "User account is inactive",
    };
  }

  try {
    // Update user password
    user.password = password;
    await user.save();

    return {
      success: true,
      statusCode: 200,
      message: "Password regenerated successfully",
      data: {
        email: user.email,
        newPassword: password, // Return password instead of sending email
      },
    };
  } catch (error) {
    console.error("Error regenerating password:", error);
    return {
      success: false,
      statusCode: 500,
      message: "Error regenerating password. Please try again later.",
    };
  }
});
