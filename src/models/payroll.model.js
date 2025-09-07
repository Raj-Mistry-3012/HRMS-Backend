const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const payrollSchema = new mongoose.Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    employeeId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
    },
    totalDays: {
      type: Number,
      required: true,
    },
    totalMonthlySalary: {
      type: Number,
      required: true,
    },
     totalPayableSalary: {
      type: Number,
      required: true,
    },
    workingDays: {
      type: Number,
      required: true,
    },
    attendanceDays: {
      type: Number,
      required: true,
    },
    dailyWage: {
      type: Number,
      required: true,
    },
    LOP:{
      type: Number,
    },
    salaryAdjustments: [
      {
        title: {
          type: String,
          trim: true,
        },
        amount: {
          type: Number,
        },
      },
    ],
    totalNetPay: {
      type: Number,
      required: true,
    },
    comments: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

module.exports = mongoose.model("Payroll", payrollSchema);
