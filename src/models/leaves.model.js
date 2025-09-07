const { number, boolean } = require("joi");
const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const leaveSchema = new mongoose.Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    fromDate: {
      type: Date,
      required: true,
    },
    fromPeriod: {
      type: String,
      enum: ["AM", "PM"],
      default: "AM",
    },
    toDate: {
      type: Date,
      required: true,
    },
    toPeriod: {
      type: String,
      enum: ["AM", "PM"],
      default: "PM",
    },
    days: {
      type: Number,
      required: true,
    },
    paidLeave: {
      type: Number,
      required: true,
    },
    unpaidLeave: {
      type: Number,
      required: true,
    },
    futureLeaveUsed: {
      type: Number,
      required: true,
    },
    reason: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected", "Expired", "Cancelled"],
      default: "Pending",
    },
    appliedOn: {
      type: Date,
      default: Date.now,
    },
    actionedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    cancelStatus: {
      type: Boolean,
      default: false,
    },
    cancelReason: {
      type: String,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

module.exports = mongoose.model("Leave", leaveSchema);
