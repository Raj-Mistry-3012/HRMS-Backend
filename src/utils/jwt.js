const jwt = require("jsonwebtoken");
const {
  jwtSecret,
  tokenExpire,
} = require("../config/appConfig");

module.exports.generateToken = (user) => {
  const payload = {
    _id: user._id,
    fullName: user.fullName,
    email: user.email,
  };

  const accessToken = jwt.sign(payload, jwtSecret, { expiresIn: tokenExpire });

  return accessToken;
};

module.exports.decodeToken = async (token) => {
  return jwt.verify(token, jwtSecret);
};
