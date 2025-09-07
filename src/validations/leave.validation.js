const Joi = require("joi");

exports.leaveValidationSchema = Joi.object({
  fromDate: Joi.date().required(),
  fromPeriod: Joi.string().valid("AM", "PM").optional().default("AM"),
  toDate: Joi.date().required(),
  toPeriod: Joi.string().valid("AM", "PM").optional().default("PM"),
  reason: Joi.string().min(3).required(),
});

exports.leaveUpdateValidationSchema = Joi.object({
  fromDate: Joi.date().required(),
  fromPeriod: Joi.string().valid("AM", "PM").optional(),
  toDate: Joi.date().required(),
  toPeriod: Joi.string().valid("AM", "PM").optional(),
  reason: Joi.string().min(3).optional(),
});

exports.cancelLeaveSchema = Joi.object({
  cancelReason: Joi.string().trim().min(6).max(200).required().messages({
    "string.empty": "Cancel description cannot be empty",
    "string.min": "Cancel description must be at least 6 characters long",
    "string.max": "Cancel description must not exceed 200 characters",
  }),
  cancelStatus: Joi.boolean().optional().messages({
    "boolean.base": "Cancel status must be a boolean value",
  }),
});
