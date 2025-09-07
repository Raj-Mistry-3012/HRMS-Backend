const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const User = require("../models/users.model");
const { googleOAuthConfig } = require("./appConfig");

// Serialize user for session
passport.serializeUser((user, done) => {
  done(null, user._id);
});

// Deserialize user from session
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id).select("-password");
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

// Google OAuth Strategy
passport.use(
  new GoogleStrategy(
    {
      clientID: googleOAuthConfig.clientId,
      clientSecret: googleOAuthConfig.clientSecret,
      callbackURL: googleOAuthConfig.callbackUrl,
      prompt: "select_account", // Forces account selection
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const googleId = profile.id;
        const email = profile.emails[0].value;
        let emailQuery;
        if (email.includes("@thebilions.com")) {
          const baseEmail = email.replace("@thebilions.com", "");
          emailQuery = {
            $or: [
              { email: `${baseEmail}@thebilions.com` },
              { email: `${baseEmail}@bilions.co` },
            ],
          };
        } else if (email.includes("@bilions.co")) {
          const baseEmail = email.replace("@bilions.co", "");
          emailQuery = {
            $or: [
              { email: `${baseEmail}@thebilions.com` },
              { email: `${baseEmail}@bilions.co` },
            ],
          };
        } else {
          emailQuery = { email };
        }

        // Check if user already exists with Google email
        let user = await User.findOne({ ...emailQuery, status: true }).select(
          "-password"
        );

        if (user) {
          // User exists, set Google ID if not already set
          if (!user.googleId) {
            user.googleId = googleId;
            try {
              await user.save();
            } catch (saveError) {
              console.error("Error saving Google ID:", saveError);
              // Continue anyway, don't fail authentication
            }
          }

          return done(null, user);
        } else {
          // User doesn't exist, return error since we only want existing users to login
          // return done(null, false, {
          //   message: 'No account found with this Google email. Please contact administrator.'
          // });
          return done(null, false, {
            message: "User account not found",
          });
        }
      } catch (error) {
        console.error("Google OAuth error:", error);
        return done(error, null);
      }
    }
  )
);

module.exports = passport;
