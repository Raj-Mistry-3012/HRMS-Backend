const Joi = require("joi");

// Helper function to parse JSON string and validate
const parseAndValidateJSON = (value, helpers, fieldName) => {
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed;
    } catch (error) {
      return helpers.error("any.invalid", {
        message: `${fieldName} must be a valid JSON string or object`,
      });
    }
  }
  return value;
};

//  Define validation schema for user creation
exports.createUserSchema = Joi.object({
  fullName: Joi.string()
    .required()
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
  email: Joi.string().required().max(50).email().messages({
    "string.empty": "Email is required",
    "string.email": "Please provide a valid email",
    "string.max": "Full name should not exceed 50 characters",
  }),
  phone: Joi.string()
    .required()
    .min(10)
    .max(17)
    .pattern(/^[0-9\s\-()+]+$/)
    .messages({
      "string.empty": "Phone number is required",
      "string.pattern.base":
        "Phone number can only contain numbers, spaces, hyphens, parentheses, and plus signs",
      "string.min": "Phone number should have at least 10 characters",
      "string.max": "Phone number should not exceed 17 characters ",
    }),
  password: Joi.string()
    .required()
    .min(6)
    .pattern(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{6,}$/
    )
    .messages({
      "string.empty": "Password is required",
      "string.min": "Password should have at least 6 characters",
      "string.pattern.base":
        "Password must contain at least one uppercase letter, one lowercase letter, one number and one special character",
    }),
  role: Joi.string().valid("admin", "employee", "hr").default("employee"),
  status: Joi.boolean().default(true),
  departmentId: Joi.string().required().trim().messages({
    "string.empty": "Department ID is required",
  }),

  designationId: Joi.string().required().trim().messages({
    "string.empty": "Designation ID is required",
  }),

  dateOfJoining: Joi.date().iso().required().messages({
    "date.base": "Date of joining must be a valid date",
    "any.required": "Date of joining is required",
  }),

  probationPeriod: Joi.number().integer().optional().min(0).max(6).messages({
    "number.base": "Probation period must be a number",
    "number.min": "Probation period must be at least 0 months",
    "number.max": "Probation period must be at most 6 months",
  }),

  internshipPeriod: Joi.number().integer().optional().min(0).max(12).messages({
    "number.base": "Internship period must be a number",
    "number.min": "Internship period must be at least 0 months",
    "number.max": "Internship period must be at most 12 months",
  }),

  bond: Joi.number().optional().min(0).valid(6, 12, 18, 24, 30, 36).messages({
    "number.base": "Bond period must be a number",
    "number.min": "Bond period must be at least 0",
    "any.only":
      "Bond period must be one of: 6 months, 1 year, 1.5 years, 2 years, 2.5 years, or 3 years",
  }),

  employmentType: Joi.string()
    .valid("Full-Time", "Intern", "Part-Time", "Freelance")
    .required()
    .messages({
      "any.only":
        "Employment type must be one of Full-Time, Part-Time, Intern or Freelance",
      "string.empty": "Employment type is required",
    }),

  managerId: Joi.string().required().messages({
    "string.base": "Manager ID must be a string",
  }),
  employeeId: Joi.number().required().min(1).max(999999).messages({
    "number.base": "Employee ID must be a number",
    "number.min": "Employee ID must be at least 1 digit",
    "number.max": "Employee ID length must not exceed 6 digits",
  }),
  documentType: Joi.string().optional().trim(),
  salary: Joi.number().optional().min(0).messages({
    "number.base": "Salary must be a number",
    "number.min": "Salary must be at least 0",
  }),
  availableLeaves: Joi.number().optional().min(0).messages({
    "number.base": "Available leaves must be a number",
    "number.min": "Available leaves must be at least 0",
  }),

  // Performance, Utility, and Guarantee Objects with comprehensive validation
  // Can accept either JSON string or object
  performance: Joi.alternatives()
    .try(
      Joi.string().custom((value, helpers) => {
        return parseAndValidateJSON(value, helpers, "Performance");
      }),
      Joi.object()
    )
    .default({})
    .custom((value, helpers) => {
      // Ensure the final value is an object and validate its structure
      const performanceSchema = Joi.object({
        status: Joi.boolean().default(false),
        month: Joi.number()
          .integer()
          .min(1)
          .max(12)
          .when("status", {
            is: true,
            then: Joi.required(),
            otherwise: Joi.optional(),
          })
          .messages({
            "number.base": "Performance month must be a number",
            "number.min": "Month must be between 1 and 12",
            "number.max": "Month must be between 1 and 12",
            "any.required": "Month is required when performance status is true",
          }),
        year: Joi.number()
          .integer()
          .min(2018)
          .max(new Date().getFullYear() + 1)
          .when("status", {
            is: true,
            then: Joi.required(),
            otherwise: Joi.optional(),
          })
          .messages({
            "number.base": "Performance year must be a number",
            "number.min": "Year must be 2018 or later",
            "number.max": `Year cannot be more than ${
              new Date().getFullYear() + 1
            }`,
            "any.required": "Year is required when performance status is true",
          }),
        repeatDiff: Joi.number().integer().min(0).optional().messages({
          "number.base": "Repeat difference must be a number",
          "number.min": "Repeat difference must be at least 0",
        }),
        repeatCount: Joi.number().integer().min(0).optional().messages({
          "number.base": "Repeat count must be a number",
          "number.min": "Repeat count must be at least 0",
        }),
        notes: Joi.string()
          .trim()
          .max(500)
          .when("status", {
            is: true,
            then: Joi.required(),
            otherwise: Joi.optional(),
          })
          .messages({
            "string.max": "Performance notes cannot exceed 500 characters",
            "any.required":
              "Notes are required when performance status is true",
          }),
      });

      const { error, value: validatedValue } =
        performanceSchema.validate(value);
      if (error) {
        return helpers.error("any.invalid", {
          message: error.details[0].message,
        });
      }
      return validatedValue;
    }),

  utility: Joi.alternatives()
    .try(
      Joi.string().custom((value, helpers) => {
        return parseAndValidateJSON(value, helpers, "Utility");
      }),
      Joi.object()
    )
    .default({})
    .custom((value, helpers) => {
      const utilitySchema = Joi.object({
        status: Joi.boolean().default(false),
        month: Joi.number()
          .integer()
          .min(1)
          .max(12)
          .when("status", {
            is: true,
            then: Joi.required(),
            otherwise: Joi.optional(),
          })
          .messages({
            "number.base": "Utility month must be a number",
            "number.min": "Month must be between 1 and 12",
            "number.max": "Month must be between 1 and 12",
            "any.required": "Month is required when utility status is true",
          }),
        year: Joi.number()
          .integer()
          .min(2018)
          .max(new Date().getFullYear() + 1)
          .when("status", {
            is: true,
            then: Joi.required(),
            otherwise: Joi.optional(),
          })
          .messages({
            "number.base": "Utility year must be a number",
            "number.min": "Year must be 2018 or later",
            "number.max": `Year cannot be more than ${
              new Date().getFullYear() + 1
            }`,
            "any.required": "Year is required when utility status is true",
          }),
        repeatDiff: Joi.number().integer().min(0).optional().messages({
          "number.base": "Repeat difference must be a number",
          "number.min": "Repeat difference must be at least 0",
        }),
        repeatCount: Joi.number().integer().min(0).optional().messages({
          "number.base": "Repeat count must be a number",
          "number.min": "Repeat count must be at least 0",
        }),
        notes: Joi.string()
          .trim()
          .max(500)
          .when("status", {
            is: true,
            then: Joi.required(),
            otherwise: Joi.optional(),
          })
          .messages({
            "string.max": "Utility notes cannot exceed 500 characters",
            "any.required": "Notes are required when utility status is true",
          }),
      });

      const { error, value: validatedValue } = utilitySchema.validate(value);
      if (error) {
        return helpers.error("any.invalid", {
          message: error.details[0].message,
        });
      }
      return validatedValue;
    }),

  guarantee: Joi.alternatives()
    .try(
      Joi.string().custom((value, helpers) => {
        return parseAndValidateJSON(value, helpers, "Guarantee");
      }),
      Joi.object()
    )
    .default({})
    .custom((value, helpers) => {
      const guaranteeSchema = Joi.object({
        status: Joi.boolean().default(false),
        month: Joi.number()
          .integer()
          .min(1)
          .max(12)
          .when("status", {
            is: true,
            then: Joi.required(),
            otherwise: Joi.optional(),
          })
          .messages({
            "number.base": "Guarantee month must be a number",
            "number.min": "Month must be between 1 and 12",
            "number.max": "Month must be between 1 and 12",
            "any.required": "Month is required when guarantee status is true",
          }),
        year: Joi.number()
          .integer()
          .min(2018)
          .max(new Date().getFullYear() + 1)
          .when("status", {
            is: true,
            then: Joi.required(),
            otherwise: Joi.optional(),
          })
          .messages({
            "number.base": "Guarantee year must be a number",
            "number.min": "Year must be 2018 or later",
            "number.max": `Year cannot be more than ${
              new Date().getFullYear() + 1
            }`,
            "any.required": "Year is required when guarantee status is true",
          }),
        repeatDiff: Joi.number().integer().min(0).optional().messages({
          "number.base": "Repeat difference must be a number",
          "number.min": "Repeat difference must be at least 0",
        }),
        repeatCount: Joi.number().integer().min(0).optional().messages({
          "number.base": "Repeat count must be a number",
          "number.min": "Repeat count must be at least 0",
        }),
        notes: Joi.string()
          .trim()
          .max(500)
          .when("status", {
            is: true,
            then: Joi.required(),
            otherwise: Joi.optional(),
          })
          .messages({
            "string.max": "Guarantee notes cannot exceed 500 characters",
            "any.required": "Notes are required when guarantee status is true",
          }),
      });

      const { error, value: validatedValue } = guaranteeSchema.validate(value);
      if (error) {
        return helpers.error("any.invalid", {
          message: error.details[0].message,
        });
      }
      return validatedValue;
    }),
}).custom((value, helpers) => {
  const { internshipPeriod, bond } = value;

  if (internshipPeriod && bond) {
    // Both values are now in months, so direct comparison
    if (bond < internshipPeriod) {
      return helpers.message(
        "Bond period must be at least equal to or greater than internship period."
      );
    }
  }

  return value;
});
// User login validation schema
exports.loginUserSchema = Joi.object({
  email: Joi.string().required().email().max(50).messages({
    "string.empty": "Email is required",
    "string.email": "Please provide a valid email",
    "string.max": "Full name should not exceed 50 characters",
  }),
  password: Joi.string().required().messages({
    "string.empty": "Password is required",
  }),
});

// Forgot password request validation schema
exports.forgotPasswordRequestSchema = Joi.object({
  email: Joi.string().required().email().messages({
    "string.empty": "Email is required",
    "string.email": "Please provide a valid email",
  }),
});

// Reset password validation schema
exports.resetPasswordSchema = Joi.object({
  token: Joi.string().required().messages({
    "string.empty": "Reset token is required",
  }),
  newPassword: Joi.string()
    .required()
    .min(6)
    .pattern(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{6,}$/
    )
    .messages({
      "string.empty": "New password is required",
      "string.min": "New password should have at least 6 characters",
      "string.pattern.base":
        "New password must contain at least one uppercase letter, one lowercase letter, one number and one special character",
    }),
  confirmPassword: Joi.string()
    .required()
    .valid(Joi.ref("newPassword"))
    .messages({
      "string.empty": "Confirm password is required",
      "any.only": "Confirm password must match new password",
    }),
});

// Verify reset token validation schema
exports.verifyResetTokenSchema = Joi.object({
  token: Joi.string().required().messages({
    "string.empty": "Reset token is required",
  }),
});

exports.changePasswordSchema = Joi.object({
  oldPassword: Joi.string().required().messages({
    "string.empty": "Old password is required",
  }),
  newPassword: Joi.string()
    .required()
    .min(6)
    .pattern(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{6,}$/
    )
    .messages({
      "string.empty": "New password is required",
      "string.min": "New password should have at least 6 characters",
      "string.pattern.base":
        "New password must contain at least one uppercase letter, one lowercase letter, one number and one special character",
    }),
});

// Regenerate password validation schema
exports.regeneratePasswordSchema = Joi.object({
  email: Joi.string().required().email().messages({
    "string.empty": "Email is required",
    "string.email": "Please provide a valid email",
  }),
  password: Joi.string()
    .required()
    .min(6)
    .pattern(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{6,}$/
    )
    .messages({
      "string.empty": "Password is required",
      "string.min": "Password should have at least 6 characters",
      "string.pattern.base":
        "Password must contain at least one uppercase letter, one lowercase letter, one number and one special character",
    }),
});
