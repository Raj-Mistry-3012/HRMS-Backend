const Joi = require("joi");

exports.createPayrollSchema = Joi.object({
  userId: Joi.string().required().messages({
    "string.empty": "User ID is required",
    "any.required": "User ID is required",
  }),
  month: Joi.number().integer().min(1).max(12).required().messages({
    "number.base": "Month must be a number",
    "number.integer": "Month must be an integer",
    "number.min": "Month must be between 1 and 12",
    "number.max": "Month must be between 1 and 12",
    "any.required": "Month is required",
  }),
  year: Joi.number().integer().min(2000).max(new Date().getFullYear() + 1).required().messages({
    "number.base": "Year must be a number",
    "number.integer": "Year must be an integer",
    "number.min": "Year must be at least 2000",
    "number.max": `Year cannot be more than ${new Date().getFullYear() + 1}`,
    "any.required": "Year is required",
  }),
  totalMonthlySalary: Joi.number().positive().required().messages({
    "number.base": "Total monthly salary must be a number",
    "number.positive": "Total monthly salary must be positive",
    "any.required": "Total monthly salary is required",
  }),
  totalPayableSalary : Joi.number().positive().required().messages({
    "number.base": "Total payable salary must be a number",
    "number.positive": "Total payable salary must be positive",
    "any.required": "Total payable salary is required",
  }),
  workingDays: Joi.number().integer().positive().max(31).required().messages({
    "number.base": "Working days must be a number",
    "number.integer": "Working days must be an integer",
    "number.positive": "Working days must be positive",
    "number.max": "Working days cannot exceed 31",
    "any.required": "Working days is required",
  }),
  attendanceDays: Joi.number().integer().min(0).max(31).required().messages({
    "number.base": "Attendance days must be a number",
    "number.integer": "Attendance days must be an integer",
    "number.min": "Attendance days cannot be negative",
    "number.max": "Attendance days cannot exceed 31",
    "any.required": "Attendance days is required",
  }),
  LOP: Joi.number().integer().min(0).max(31).optional().messages({
    "number.base": "LOP days must be a number",
    "number.integer": "LOP days must be an integer",
    "number.min": "LOP days cannot be negative",
    "number.max": "LOP days cannot exceed 31",
  }),
  salaryAdjustments: Joi.array().items(
    Joi.object({
      title: Joi.string().trim().min(1).max(100).required().messages({
        "string.empty": "Adjustment title is required",
        "string.min": "Adjustment title should have at least 1 character",
        "string.max": "Adjustment title should not exceed 100 characters",
        "any.required": "Adjustment title is required",
      }),
      amount: Joi.number().required().messages({
        "number.base": "Adjustment amount must be a number",
        "any.required": "Adjustment amount is required",
      }),
    })
  ).default([]),
  comments: Joi.string().trim().allow("").optional().max(500).messages({
    "string.max": "Comments should not exceed 500 characters",
  }),
}).custom((value, helpers) => {
  // Custom validation to ensure attendance days don't exceed working days
  if (value.attendanceDays > value.workingDays) {
    return helpers.error("custom.attendanceExceedsWorking");
  }
  return value;
}).messages({
  "custom.attendanceExceedsWorking": "Attendance days cannot exceed working days",
});

exports.updatePayrollSchema = Joi.object({
  userId: Joi.string().required().messages({
    "string.empty": "User ID is required",
    "any.required": "User ID is required",
  }),
  month: Joi.number().integer().min(1).max(12).optional().messages({
    "number.base": "Month must be a number",
    "number.integer": "Month must be an integer",
    "number.min": "Month must be between 1 and 12",
    "number.max": "Month must be between 1 and 12",
  }),
  year: Joi.number().integer().min(2000).max(new Date().getFullYear() + 1).optional().messages({
    "number.base": "Year must be a number",
    "number.integer": "Year must be an integer",
    "number.min": "Year must be at least 2000",
    "number.max": `Year cannot be more than ${new Date().getFullYear() + 1}`,
  }),
  totalMonthlySalary: Joi.number().positive().optional().messages({
    "number.base": "Total monthly salary must be a number",
    "number.positive": "Total monthly salary must be positive",
  }),
  totalPayableSalary : Joi.number().positive().optional().messages({
    "number.base": "Total payable salary must be a number",
    "number.positive": "Total payable salary must be positive",
  }),
  workingDays: Joi.number().integer().positive().max(31).optional().messages({
    "number.base": "Working days must be a number",
    "number.integer": "Working days must be an integer",
    "number.positive": "Working days must be positive",
    "number.max": "Working days cannot exceed 31",
  }),
  attendanceDays: Joi.number().integer().min(0).max(31).optional().messages({
    "number.base": "Attendance days must be a number",
    "number.integer": "Attendance days must be an integer",
    "number.min": "Attendance days cannot be negative",
    "number.max": "Attendance days cannot exceed 31",
  }),
  LOP: Joi.number().integer().min(0).max(31).optional().messages({
    "number.base": "LOP days must be a number",
    "number.integer": "LOP days must be an integer",
    "number.min": "LOP days cannot be negative",
    "number.max": "LOP days cannot exceed 31",
  }),
  salaryAdjustments: Joi.array().items(
    Joi.object({
      title: Joi.string().trim().min(1).max(100).required().messages({
        "string.empty": "Adjustment title is required",
        "string.min": "Adjustment title should have at least 1 character",
        "string.max": "Adjustment title should not exceed 100 characters",
        "any.required": "Adjustment title is required",
      }),
      amount: Joi.number().required().messages({
        "number.base": "Adjustment amount must be a number",
        "any.required": "Adjustment amount is required",
      }),
    })
  ).optional(),
  comments: Joi.string().trim().allow("").optional().max(500).messages({
    "string.max": "Comments should not exceed 500 characters",
  }),
}).custom((value, helpers) => {
  if (value.attendanceDays !== undefined && value.workingDays !== undefined) {
    if (value.attendanceDays > value.workingDays) {
      return helpers.error("custom.attendanceExceedsWorking");
    }
  }
  return value;
}).messages({
  "custom.attendanceExceedsWorking": "Attendance days cannot exceed working days",
});