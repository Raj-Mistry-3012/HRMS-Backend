const Joi = require("joi");

exports.createHolidaySchema = Joi.object({
  title: Joi.string().trim().min(3).max(50).required().messages({
    "string.empty": "Title is required",
    "string.min": "Title should have at least 3 characters",
    "string.max": "Title should not exceed 50 characters",
  }),
  date: Joi.date().required().messages({
    "date.base": "Date must be a valid date",
    "any.required": "Date is required",
  }),
  description: Joi.string().trim().allow("").optional(),
  recurring: Joi.boolean().default(false),
  isActive: Joi.boolean().default(true),
});

exports.updateHolidaySchema = Joi.object({
  title: Joi.string().trim().min(3).max(50).optional().messages({
    "string.empty": "Title is required",
    "string.min": "Title should have at least 3 characters",
    "string.max": "Title should not exceed 50 characters",
  }),
  date: Joi.date().optional().messages({
    "date.base": "Date must be a valid date",
    "any.required": "Date is required",
  }),
  description: Joi.string().trim().allow("").optional(),
  recurring: Joi.boolean().optional(),
  isActive: Joi.boolean().optional(),
});
