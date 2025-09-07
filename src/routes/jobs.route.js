const { Router } = require("express");
const {
  createJob,
  getAllJobs,
  updateJob,
  deleteJob,
  getJobTitles,
  getJobById,
} = require("../controllers/jobs.controller");
const { checkRole, verifyJWT } = require("../middlewares/auth.middleware");

const jobRoutes = Router();

jobRoutes.post("/create", checkRole(["admin", "hr"]), createJob);
jobRoutes.get("/all", verifyJWT, getAllJobs);
jobRoutes.put("/update/:id", checkRole(["admin", "hr"]), updateJob);
jobRoutes.delete("/delete/:id", checkRole(["admin", "hr"]), deleteJob);
jobRoutes.get("/job-titles", getJobTitles);
jobRoutes.get("/id/:id", verifyJWT, getJobById);

module.exports = jobRoutes;