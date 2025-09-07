const express = require("express");
const { createServer } = require("http");
const session = require("express-session");
const { port, sessionSecret } = require("./config/appConfig");
const cors = require("cors");
const connectDB = require("./config/database");
const mainRoutes = require("./routes/index");
const { ResponseEnhancer } = require("./utils/responseEnhancer");
const { initCronJobs } = require("./cronjob");
const passport = require("./config/passport");
const { socketHandler } = require("./utils/socket");
require("dotenv").config();

const app = express();

const httpServer = createServer(app);
socketHandler(httpServer);
connectDB();

app.use(cors());

// Session configuration
app.use(session({
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production', // Use secure cookies in production
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(ResponseEnhancer);

app.get("/", (req, res) => {
  res.send("HRMS running .... ");
});

mainRoutes(app);

app.use((req, res) => {
  return res.error(404, "Route not found");
});

httpServer.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});

initCronJobs();