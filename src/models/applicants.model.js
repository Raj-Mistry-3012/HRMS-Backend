const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const applicantSchema = new mongoose.Schema(
  {
    jobId: {
      type: Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 50,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    resumeUrl: {
      type: String,
    },
    resumeName: {
      type: String,
    },
    status: {
      type: String,
      enum: ["Applied", "Interviewed", "Selected", "Rejected"],
      default: "Applied",
    },
    date: {
      type: Date,
    },
    time: {
      type: String,
    },
    interviewers: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    type: {
      type: String,
      enum: ["office", "campus", "online"],
    },
    feedback: {
      type: String,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

module.exports = mongoose.model("Applicant", applicantSchema);
