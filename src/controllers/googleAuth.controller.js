const {
  handleGoogleAuthSuccess,
  handleGoogleAuthFailure
} = require("../services/googleAuth.service");
const { asyncHandler } = require("../utils/asyncHandler");

// Google OAuth success callback
exports.googleAuthSuccess = asyncHandler(async (req, res) => {
  // Check if authentication failed (user is false)
  if (!req.user) {
    const response = await handleGoogleAuthFailure(req.authInfo);
    return res.redirect(`${process.env.FRONTEND_URL}/login?error=${encodeURIComponent(response.message)}`);
  }

  const response = await handleGoogleAuthSuccess(req.user);
  
  if (!response.success) {
    // Redirect to frontend with error
    return res.redirect(`${process.env.FRONTEND_URL}/login?error=${encodeURIComponent(response.message)}`);
  }

  // Redirect to frontend with success and token
  const { accessToken, user } = response.data;
  res.redirect(`${process.env.FRONTEND_URL}/auth/callback?token=${accessToken}&user=${encodeURIComponent(JSON.stringify(user))}`);
});

// Google OAuth failure callback
exports.googleAuthFailure = asyncHandler(async (req, res) => {
  const response = await handleGoogleAuthFailure(req.authInfo);
  
  // Redirect to frontend with error
  res.redirect(`${process.env.FRONTEND_URL}/login?error=${encodeURIComponent(response.message)}`);
});