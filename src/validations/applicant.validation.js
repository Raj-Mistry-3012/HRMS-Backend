const Joi = require("joi");

exports.createApplicantSchema = Joi.object({
  jobId: Joi.string().required().trim().messages({
    "string.empty": "Job ID is required",
    "any.required": "Job ID is required",
  }),
  fullName: Joi.string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z\s]+$/)
    .required()
    .messages({
      "string.empty": "Full name is required",
      "string.min": "Full name should have at least 3 characters",
      "string.max": "Full name should not exceed 30 characters",
      "any.required": "Full name is required",
      "string.pattern.base": "Full name must contain only letters and spaces",
    }),
  email: Joi.string().email().required().trim().max(50).messages({
    "string.empty": "Email is required",
    "string.email": "Please provide a valid email",
    "any.required": "Email is required",
    "string.max": "Email should not exceed 50 characters",
  }),
  phone: Joi.string()
    .required()
    .trim()
    .min(10)
    .max(17)
    .regex(/^[0-9\s\-()+]+$/)
    .messages({
      "string.empty": "Phone number is required",
      "string.pattern.base":
        "Phone number can only contain numbers, spaces, hyphens, parentheses, and plus signs",
      "string.min": "Phone number should have at least 10 characters",
      "string.max": "Phone number should not exceed 17 characters",
    }),
  status: Joi.string()
    .valid("Applied", "Interviewed", "Selected", "Rejected")
    .required()
    .messages({
      "any.only":
        "Status must be one of: Applied, Interviewed, Selected, Rejected",
      "any.required": "Status is required",
    }),
  resumeUrl: Joi.string().uri().messages({
    "string.uri": "Resume URL must be a valid URI",
  }),
  resumeName: Joi.string().trim().max(255).messages({
    "string.max": "Resume name should not exceed 255 characters",
  }),
  date: Joi.date().messages({
    "date.base": "Date must be a valid date",
    "any.required": "Date is required",
  }),
  time: Joi.string().trim().messages({
    "string.empty": "Time is required",
    "any.required": "Time is required",
  }),
  interviewers: Joi.string().trim().messages({
    "string.empty": "Interviewer ID is required",
    "any.required": "Interviewer ID is required",
  }),
  type: Joi.string().valid("office", "campus", "online").messages({
    "string.empty": "Interview type is required",
    "any.only": "Interview type must be one of: office, campus, online",
    "any.required": "Interview type is required",
  }),
  feedback: Joi.string().trim().max(255).messages({
    "string.empty": "Feedback cannot be empty",
    "string.max": "Feedback should not exceed 255 characters",
  }),
});

exports.updateApplicantSchema = Joi.object({
  jobId: Joi.string().trim().messages({
    "string.empty": "Job ID is required",
  }),
  fullName: Joi.string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z\s]+$/)
    .messages({
      "string.empty": "Full name is required",
      "string.min": "Full name should have at least 3 characters",
      "string.max": "Full name should not exceed 30 characters",
      "string.pattern.base": "Full name must contain only letters and spaces",
    }),
  email: Joi.string().email().trim().max(50).messages({
    "string.empty": "Email is required",
    "string.email": "Please provide a valid email",
    "string.max": "Email should not exceed 50 characters",
  }),
  phone: Joi.string()
    .trim()
    .min(10)
    .max(17)
    .regex(/^[0-9\s\-()+]+$/)
    .messages({
      "string.empty": "Phone number is required",
      "string.pattern.base":
        "Phone number can only contain numbers, spaces, hyphens, parentheses, and plus signs",
      "string.min": "Phone number should have at least 10 characters",
      "string.max": "Phone number should not exceed 17 characters",
    }),
  resumeUrl: Joi.string().uri().messages({
    "string.uri": "Resume URL must be a valid URI",
  }),
  resumeName: Joi.string().trim().max(255).messages({
    "string.max": "Resume name should not exceed 255 characters",
  }),
  status: Joi.string()
    .valid("Applied", "Interviewed", "Selected", "Rejected")
    .messages({
      "any.only":
        "Status must be one of: Applied, Interviewed, Selected, Rejected",
    }),
  date: Joi.date().messages({
    "date.base": "Date must be a valid date",
  }),
  time: Joi.string().trim().messages({
    "string.empty": "Time is required",
  }),
  interviewers: Joi.string().trim().messages({
    "string.empty": "Interviewer ID is required",
  }),
  type: Joi.string().valid("office", "campus", "online").messages({
    "string.empty": "Interview type is required",
    "any.only": "Interview type must be one of: office, campus, online",
  }),
  feedback: Joi.string().max(255).trim().messages({
    "string.empty": "Feedback cannot be empty",
    "string.max": "Feedback should not exceed 255 characters",
  }),
});
