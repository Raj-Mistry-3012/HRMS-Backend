const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const designationSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },
    departmentId: {
      type: Schema.Types.ObjectId,
      ref: "Department",
      required: true,
    },
    managerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

designationSchema.index({ title: 1, departmentId: 1 }, { unique: true });

module.exports = mongoose.model("Designation", designationSchema);
