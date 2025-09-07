const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const attendanceSchema = new mongoose.Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    clockIn: [
      {
        type: Date,
      },
    ],
    clockOut: [
      {
        type: Date,
      },
    ],
    breaks: [
      {
        breakStart: {
          type: Date,
          required: true,
        },
        breakEnd: {
          type: Date,
          default: null,
        },
      },
    ],
    totalBreakTime: {
      type: String,
      default: null,
    },
    hoursWorked: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ["Present", "Absent", "Leave", "Half-Day"],
      default: "Absent",
    },
    currentBreakStatus: {
      type: String,
      enum: ["working", "on_break"],
      default: "working",
    },
    dailyLogs: [
      {
        type: String,
      },
    ],
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Create compound index for employee and date to ensure uniqueness
attendanceSchema.index({ userId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("Attendance", attendanceSchema);
