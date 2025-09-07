const Joi = require("joi");

exports.createJobSchema = Joi.object({
  title: Joi.string()
    .trim()
    .min(3)
    .max(30)
    .required()
    .pattern(/^[a-zA-Z\s]+$/)
    .messages({
      "string.empty": "Job title is required",
      "string.min": "Job title should have at least 3 characters",
      "string.max": "Job title should not exceed 30 characters",
      "string.pattern.base":
        "Job title should not contain numbers or special characters",
    }),
  departmentId: Joi.string().hex().length(24).required().messages({
    "string.empty": "Department ID is required",
    "string.hex": "Department is required",
    "string.length": "Department ID must be 24 characters long",
  }),
  designationId: Joi.string().hex().length(24).required().messages({
    "string.empty": "Designation is required",
    "string.hex": "Designation is required",
    "string.length": "Designation ID must be 24 characters long",
  }),
  type: Joi.string()
    .valid("Full-time", "Part-time", "Internship", "Freelance")
    .required()
    .messages({
      "any.only":
        "Job type must be one of Full-time, Part-time, Internship or Freelance",
      "any.required": "Job type is required",
    }),
  location: Joi.string().trim().min(2).max(100).required().messages({
    "string.empty": "Location is required",
    "string.min": "Location should have at least 2 characters",
    "string.max": "Location should not exceed 100 characters",
  }),
  description: Joi.string().trim().min(10).max(2000).required().messages({
    "string.empty": "Description is required",
    "string.min": "Description should have at least 10 characters",
    "string.max": "Description should not exceed 2000 characters",
  }),
  requirements: Joi.string().trim().min(10).max(2000).required().messages({
    "string.empty": "Requirements are required",
    "string.min": "Requirements should have at least 10 characters",
    "string.max": "Requirements should not exceed 2000 characters",
  }),
  totalPosition: Joi.number().integer().min(1).required().messages({
    "number.base": "Total position must be a number",
    "number.integer": "Total position must be an integer",
    "number.min": "Total position must be at least 1",
    "any.required": "Total position is required",
  }),
  totalSelected: Joi.number().integer().min(0).default(0).messages({
    "number.base": "Total selected must be a number",
    "number.integer": "Total selected must be an integer",
    "number.min": "Total selected cannot be negative",
  }),
  postedDate: Joi.date().required().messages({
    "date.base": "Posted date must be a valid date",
    "any.required": "Posted date is required",
  }),
  status: Joi.string().valid("Active", "Draft").default("Draft").messages({
    "any.only": "Status must be one of Active, or Draft",
  }),
});

exports.updateJobSchema = Joi.object({
  title: Joi.string()
    .trim()
    .min(3)
    .max(30)
    .optional()
    .pattern(/^[a-zA-Z\s]+$/)
    .messages({
      "string.empty": "Job title is required",
      "string.min": "Job title should have at least 3 characters",
      "string.max": "Job title should not exceed 30 characters",
      "string.pattern.base":
        "Job title should not contain numbers or special characters",
    }),
  departmentId: Joi.string().hex().length(24).optional().messages({
    "string.hex": "Department is required",
    "string.length": "Department ID must be 24 characters long",
  }),
  designationId: Joi.string().hex().length(24).optional().messages({
    "string.hex": "Designation is required",
    "string.length": "Designation ID must be 24 characters long",
  }),
  type: Joi.string()
    .valid("Full-time", "Part-time", "Internship", "Freelance")
    .optional()
    .messages({
      "any.only":
        "Job type must be one of Full-time, Part-time, Internship or Freelance",
    }),
  location: Joi.string().trim().min(2).max(100).optional().messages({
    "string.empty": "Location is required",
    "string.min": "Location should have at least 2 characters",
    "string.max": "Location should not exceed 100 characters",
  }),
  description: Joi.string().trim().min(10).max(2000).optional().messages({
    "string.empty": "Description is required",
    "string.min": "Description should have at least 10 characters",
    "string.max": "Description should not exceed 2000 characters",
  }),
  requirements: Joi.string().trim().min(10).max(2000).optional().messages({
    "string.empty": "Requirements are required",
    "string.min": "Requirements should have at least 10 characters",
    "string.max": "Requirements should not exceed 2000 characters",
  }),
  totalPosition: Joi.number().integer().min(1).optional().messages({
    "number.base": "Total position must be a number",
    "number.integer": "Total position must be an integer",
    "number.min": "Total position must be at least 1",
  }),
  totalSelected: Joi.number().integer().min(0).optional().messages({
    "number.base": "Total selected must be a number",
    "number.integer": "Total selected must be an integer",
    "number.min": "Total selected cannot be negative",
  }),
  postedDate: Joi.date().optional().messages({
    "date.base": "Posted date must be a valid date",
  }),
  status: Joi.string().valid("Active", "Closed", "Draft").optional().messages({
    "any.only": "Status must be one of Active, Closed, or Draft",
  }),
}).min(1);
