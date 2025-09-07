const mongoose = require("mongoose");

const jobSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: true,
    },
    designationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Designation",
      required: true,
    },
    type: {
      type: String,
      enum: ["Full-time", "Part-time", "Internship", "Freelance"],
      required: true,
    },
    location: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    requirements: {
      type: String,
      required: true,
      trim: true,
    },
    totalPosition: {
      type: Number,
      required: true,
      min: 1,
    },
    totalSelected: {
      type: Number,
      default: 0,
      min: 0,
    },
    postedDate: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ["Active", "Closed", "Draft"],
      default: "Draft",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Job", jobSchema);
