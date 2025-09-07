const Joi = require("joi");

exports.createWorkingWeekendSchema = Joi.object({
  date: Joi.date().required().messages({
    "date.base": "Date must be a valid date",
    "any.required": "Date is required",
  }),
  reason: Joi.string().trim().max(100).optional().messages({
    "string.max": "Reason should not exceed 100 characters",
  }),
});

exports.updateWorkingWeekendSchema = Joi.object({
  date: Joi.date().optional().messages({
    "date.base": "Date must be a valid date",
  }),
  reason: Joi.string().trim().max(100).optional().messages({
    "string.max": "Reason should not exceed 100 characters",
  }),
  status: Joi.boolean().optional().messages({
    "boolean.base": "Status must be a boolean value",
  }),
});
