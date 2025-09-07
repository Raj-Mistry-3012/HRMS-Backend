const { serviceHandler } = require("../utils/asyncHandler");
const { generateToken } = require("../utils/jwt");
const User = require("../models/users.model");

// Handle Google OAuth success
exports.handleGoogleAuthSuccess = serviceHandler(async (user) => {
  if (!user) {
    return {
      success: false,
      statusCode: 401,
      message: "Authentication failed"
    };
  }

  // Check if user is active
  if (!user.status) {
    return {
      success: false,
      statusCode: 401,
      message: "User account is inactive"
    };
  }

  // Generate JWT token
  const accessToken = generateToken(user);
  if (!accessToken) {
    return {
      success: false,
      statusCode: 500,
      message: "Failed to generate access token"
    };
  }

  const userData = user.toObject();
  delete userData.password;

  return {
    success: true,
    statusCode: 200,
    data: {
      user: userData,
      accessToken
    }
  };
});

// Handle Google OAuth failure
exports.handleGoogleAuthFailure = serviceHandler(async (info) => {
  // Extract the message from authInfo
  let message = "Authentication failed";
  
  if (info && info.message) {
    message = info.message;
  }
  
  return {
    success: false,
    statusCode: 401,
    message: message
  };
});