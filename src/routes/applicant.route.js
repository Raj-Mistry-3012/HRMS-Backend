const { Router } = require("express");
const {
  createApplicant,
  getAllApplicants,
  getApplicantById,
  updateApplicant,
  deleteApplicant,
} = require("../controllers/applicant.controller");
const applicantRoutes = Router();
const { checkRole, verifyJWT } = require("../middlewares/auth.middleware");
const upload = require("../middlewares/multer.middleware");

applicantRoutes.post("/create",upload.single("resume"), createApplicant);
applicantRoutes.get("/all-applicants", verifyJWT, getAllApplicants);
applicantRoutes.get("/id/:id", verifyJWT, getApplicantById);
applicantRoutes.put("/update/:applicantId", upload.single("resume"), updateApplicant);
applicantRoutes.delete("/delete/:applicantId",upload.single("resume"), deleteApplicant);

module.exports = applicantRoutes;