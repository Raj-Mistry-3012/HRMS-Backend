const { google } = require("googleapis");
const appConfig = require("../config/appConfig");
const SCOPES = ["https://www.googleapis.com/auth/drive"];

const auth = new google.auth.GoogleAuth({
  credentials: appConfig.googleCredentials,
  scopes: SCOPES,
});

module.exports = google.drive({ version: "v3", auth: auth });
