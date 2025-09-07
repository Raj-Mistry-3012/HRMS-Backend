const Joi = require("joi");

const createNotificationSchema = Joi.object({
  userId: Joi.array()
    .items(
      Joi.string()
        .pattern(/^[0-9a-fA-F]{24}$/)
        .messages({
          "string.pattern.base": "Invalid user ID format",
        })
    )
    .min(1)
    .required()
    .messages({
      "array.min": "At least one user ID is required",
      "any.required": "User IDs array is required",
    }),
  title: Joi.string().trim().min(1).max(200).required().messages({
    "string.min": "Title must be at least 1 character long",
    "string.max": "Title cannot exceed 200 characters",
    "any.required": "Title is required",
  }),
  message: Joi.string().min(1).max(1000).required().messages({
    "string.min": "Message must be at least 1 character long",
    "string.max": "Message cannot exceed 1000 characters",
    "any.required": "Message is required",
  }),
  type: Joi.string()
    .valid(
      "leave",
      "payroll",
      "announcement",
      "reminder",
      "holiday",
      "working_weekend"
    )
    .required()
    .messages({
      "any.only": "Type must be one of: leave, payroll, announcement, reminder",
      "any.required": "Type is required",
    }),
  isRead: Joi.boolean().default(false),
  isDeleted: Joi.boolean().default(false),
});

const updateNotificationSchema = Joi.object({
  title: Joi.string().trim().min(1).max(200).messages({
    "string.min": "Title must be at least 1 character long",
    "string.max": "Title cannot exceed 200 characters",
  }),
  message: Joi.string().min(1).max(1000).messages({
    "string.min": "Message must be at least 1 character long",
    "string.max": "Message cannot exceed 1000 characters",
  }),
  type: Joi.string()
    .valid("leave", "payroll", "announcement", "reminder")
    .messages({
      "any.only": "Type must be one of: leave, payroll, announcement, reminder",
    }),
  isRead: Joi.boolean(),
  isDeleted: Joi.boolean(),
}).min(1);

module.exports = {
  createNotificationSchema,
  updateNotificationSchema,
};
