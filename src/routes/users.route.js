const { Router } = require("express");
const passport = require("passport");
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
//   createBulkUsers,
} = require("../controllers/users.controller");
const {
  googleAuthSuccess,
  googleAuthFailure,
} = require("../controllers/googleAuth.controller");
const { verifyJWT, checkRole } = require("../middlewares/auth.middleware");
const upload = require("../middlewares/multer.middleware");

const userRoutes = Router();

userRoutes.post(
  "/create",
  checkRole(["admin", "hr"]),
  upload.single("document"),
  createUser
);
// userRoutes.post("/creates", checkRole(["admin", "hr"]), createBulkUsers);
userRoutes.post("/login", loginUser);
userRoutes.post("/forgot-password", forgotPasswordRequest);
userRoutes.post("/verify-reset-token", verifyResetToken);
userRoutes.post("/reset-password", resetPassword);
userRoutes.get("/me", verifyJWT, getCurrentUser);
userRoutes.get("/allname", checkRole(["admin", "hr"]), getAllUserName);

// Google OAuth routes
userRoutes.get(
  "/auth/google",
  passport.authenticate("google", {
    scope: ["profile", "email"],
    prompt: "select_account", // Forces account selection
  })
);

userRoutes.get(
  "/auth/google/callback",
  (req, res, next) => {
    passport.authenticate("google", (err, user, info) => {
      if (err) {
        return next(err);
      }
      
      // Store user and authInfo in request
      req.user = user;
      req.authInfo = info;
      
      // Continue to success handler
      next();
    })(req, res, next);
  },
  googleAuthSuccess
);

userRoutes.get("/auth/failure", googleAuthFailure);

userRoutes.post("/change-password", verifyJWT, changePassword);
userRoutes.post("/regenerate-password", verifyJWT, checkRole(["admin", "hr"]), regeneratePassword);

module.exports = userRoutes;
