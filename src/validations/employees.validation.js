const Joi = require("joi");

const updateEmployeeSchema = Joi.object({
  phone: Joi.string().optional().min(10).max(17).messages({
    "string.max": "Phone number must not exceed 17 characters",
    "string.min": "Phone number must be at least 10 characters long",
  }),
  personalDetails: Joi.object({
    dob: Joi.date().iso().allow(null, "").messages({
      "date.format": `"dob" must be in YYYY-MM-DD format`,
    }),
    gender: Joi.string().valid("Male", "Female", "Other").allow(null),
    bloodGroup: Joi.string()
      .valid("A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-")
      .allow(null),
    address: Joi.string().allow(null),
    city: Joi.string()
      .pattern(/^[A-Za-z\s]*$/, "letters and spaces")
      .messages({
        "string.pattern.name":
          "City must contain only letters and spaces, no numbers",
      })
      .allow(null),
    state: Joi.string()
      .pattern(/^[A-Za-z\s]*$/, "letters and spaces")
      .messages({
        "string.pattern.name":
          "State must contain only letters and spaces, no numbers",
      })
      .allow(null),
    country: Joi.string()
      .pattern(/^[A-Za-z\s]*$/, "letters and spaces")
      .messages({
        "string.pattern.name":
          "Country must contain only letters and spaces, no numbers",
      })
      .allow(null),
    pincode: Joi.string().max(6).allow(null),
  }).optional(),

  contactDetails: Joi.object({
    personalEmail: Joi.string().email().allow(null),
  }).optional(),
  bankDetails: Joi.object({
    accountNumber: Joi.string()
      .min(9)
      .max(18)
      .pattern(/^[A-Za-z0-9]+$/, "alphanumeric account number")
      .messages({
        "string.min": "Account number must be at least 9 characters",
        "string.max": "Account number must not exceed 18 characters",
        "string.pattern.name": "Account number must be alphanumeric",
      })
      .allow(null),
    bankName: Joi.string()
      .trim()
      .min(2)
      .max(20)
      .pattern(/^[A-Za-z\s]+$/)
      .messages({
        "string.min": "Bank name should have at least 2 characters",
        "string.max": "Bank name should not exceed 20 characters",
        "string.pattern.base": "Bank name can only contain letters and spaces",
      })
      .allow(null),
    ifsc: Joi.string()
      .allow(null)
      .pattern(/^[A-Z]{4}0[A-Z0-9]{6}$/),
    panNumber: Joi.string()
      .allow(null)
      .pattern(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/),
  }).optional(),

  documents: Joi.array()
    .items(
      Joi.object({
        type: Joi.string(),
        url: Joi.string().uri(),
      })
    )
    .optional(),
});

const updateEmployeeByAdminSchema = updateEmployeeSchema
  .keys({
    probationPeriod: Joi.number().integer().optional().min(0).max(6).messages({
      "number.base": "Probation period must be a number",
      "number.min": "Probation period must be at least 0 months",
      "number.max": "Probation period must be at most 6 months",
    }),
    internshipPeriod: Joi.number()
      .integer()
      .optional()
      .min(0)
      .max(12)
      .messages({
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
    // departmentId: Joi.string().optional().trim(),
    // designationId: Joi.string().optional().trim(),
    dateOfJoining: Joi.date().iso().optional().messages({
      "date.base": "Date of joining must be a valid date",
    }),
    employmentType: Joi.string()
      .valid("Full-Time", "Part-Time", "Intern", "Freelance")
      .optional()
      .messages({
        "any.only":
          "Employment type must be one of Full-Time, Part-Time, Intern or Freelance",
      }),
    fullName: Joi.string()
      .optional()
      .trim()
      .min(3)
      .max(30)
      .regex(/^[a-zA-Z\s]+$/)
      .messages({
        "string.min": "Full name should have at least 3 characters",
        "string.max": "Full name should not exceed 30 characters",
        "string.pattern.base": "Full name must contain only letters and spaces",
        "string.empty": "Full name is required",
      }),
    email: Joi.string().optional().email().max(50).messages({
      "string.email": "Please provide a valid email",
      "string.max": "Email must not exceed 50 characters",
    }),
    phone: Joi.string().optional().min(10).max(17).messages({
      "string.max": "Phone number must not exceed 17 characters",
      "string.min": "Phone number must be at least 10 characters long",
    }),
    role: Joi.string().valid("admin", "employee", "hr").optional(),
    availableLeaves: Joi.number().optional().min(0).messages({
      "number.base": "Available leaves must be a number",
      "number.min": "Available leaves must be at least 0",
    }),
    isTaskMandatory: Joi.boolean().optional(),
    status: Joi.boolean().optional(),
    managerId: Joi.string()
      .empty("")
      .messages({
        "string.base": "Manager ID must be a string",
        "any.empty": "Manager ID is not allowed to be empty",
      })
      .optional(),
    employeeId: Joi.number().optional().min(1).max(999999).messages({
      "number.base": "Employee ID must be a number",
      "number.min": "Employee ID must be at least 1 digit",
      "number.max": "Employee ID length must not exceed 6 digits",
    }),
    earnLeave: Joi.number().optional(),
    salary: Joi.number().optional().min(0).messages({
      "number.base": "Salary must be a number",
      "number.min": "Salary must be at least 0",
    }),
    dateOfLeaving: Joi.date().iso().optional().messages({
      "date.base": "Date of leaving must be a valid date",
    }),
    salaryNote: Joi.string()
      .optional()
      .allow("")
      .custom((value, helpers) => {
        if (value && value.trim()) {
          // Remove all whitespace and count words by splitting on word boundaries
          const wordsOnly = value.replace(/\s+/g, "");
          const wordCount = value
            .trim()
            .split(/\s+/)
            .filter((word) => word.length > 0).length;

          if (wordCount > 50) {
            return helpers.error("string.maxWords");
          }
        }
        return value;
      })
      .messages({
        "string.base": "Salary note must be a string",
        "string.maxWords": "Salary note must not exceed 50 words",
      }),
    incrementPercentage: Joi.number().optional().messages({
      "number.base": "Increment percentage must be a number",
    }),
    salaryHistoryId: Joi.string()
      .optional()
      .pattern(/^[0-9a-fA-F]{24}$/)
      .messages({
        "string.pattern.base": "Salary history ID must be a valid ObjectId",
      }),
    previousSalary: Joi.number()
      .optional()
      .min(0)
      .when("salaryHistoryId", {
        is: Joi.exist(),
        then: Joi.required(),
        otherwise: Joi.optional(),
      })
      .messages({
        "number.base": "Previous salary must be a number",
        "number.min": "Previous salary must be at least 0",
        "any.required":
          "Previous salary is required when updating salary history",
      }),
    performance: Joi.object()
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
              "any.required":
                "Month is required when performance status is true",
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
              "any.required":
                "Year is required when performance status is true",
            }),
          notes: Joi.string()
            .trim()
            .max(100)
            .when("status", {
              is: true,
              then: Joi.required(),
              otherwise: Joi.optional(),
            })
            .messages({
              "string.max": "Performance notes cannot exceed 100 characters",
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
    utility: Joi.object()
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
          notes: Joi.string()
            .trim()
            .max(100)
            .when("status", {
              is: true,
              then: Joi.required(),
              otherwise: Joi.optional(),
            })
            .messages({
              "string.max": "Utility notes cannot exceed 100 characters",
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

    guarantee: Joi.object()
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
          notes: Joi.string()
            .trim()
            .max(100)
            .when("status", {
              is: true,
              then: Joi.required(),
              otherwise: Joi.optional(),
            })
            .messages({
              "string.max": "Guarantee notes cannot exceed 100 characters",
              "any.required":
                "Notes are required when guarantee status is true",
            }),
        });

        const { error, value: validatedValue } =
          guaranteeSchema.validate(value);
        if (error) {
          return helpers.error("any.invalid", {
            message: error.details[0].message,
          });
        }
        return validatedValue;
      }),
  })
  .custom((value, helpers) => {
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

const evaluationUpdateSchema = Joi.object({
  performance: Joi.object()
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
          .max(100)
          .when("status", {
            is: true,
            then: Joi.required(),
            otherwise: Joi.optional(),
          })
          .messages({
            "string.max": "Performance notes cannot exceed 100 characters",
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
  utility: Joi.object()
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
          .max(100)
          .when("status", {
            is: true,
            then: Joi.required(),
            otherwise: Joi.optional(),
          })
          .messages({
            "string.max": "Utility notes cannot exceed 100 characters",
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

  guarantee: Joi.object()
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
          .max(100)
          .when("status", {
            is: true,
            then: Joi.required(),
            otherwise: Joi.optional(),
          })
          .messages({
            "string.max": "Guarantee notes cannot exceed 100 characters",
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
});

const bonusHistorySchema = Joi.object({
  status: Joi.boolean().default(false),
  month: Joi.number().integer().min(1).max(12).required().messages({
    "number.base": "Month must be a number",
    "number.min": "Month must be between 1 and 12",
    "number.max": "Month must be between 1 and 12",
    "any.required": "Month is required",
  }),
  year: Joi.number()
    .integer()
    .min(2018)
    .max(new Date().getFullYear() + 1)
    .required()
    .messages({
      "number.base": "Year must be a number",
      "number.min": "Year must be 2018 or later",
      "number.max": `Year cannot be more than ${new Date().getFullYear() + 1}`,
      "any.required": "Year is required",
    }),
  type: Joi.string()
    .valid("Performance", "Utility", "Guarantee")
    .required()
    .messages({
      "any.only": "Type must be one of Performance, Utility, or Guarantee",
      "any.required": "Type is required",
    }),
  amount: Joi.number().required().min(0).messages({
    "number.base": "Amount must be a number",
    "number.min": "Amount must be at least 0",
    "any.required": "Amount is required",
  }),
  notes: Joi.string().required().trim().max(100).messages({
    "string.max": "Notes cannot exceed 100 characters",
    "any.required": "Notes are required",
  }),
});

const deleteEmployeeSchema = Joi.object({
  type: Joi.string().trim().required().messages({
    "string.base": "Type must be a string",
    "string.empty": "Type cannot be empty",
    "any.required": "Type is required",
  }),
  reason: Joi.string().trim().required().messages({
    "string.base": "Type must be a string",
    "string.empty": "Type cannot be empty",
    "any.required": "Type is required",
  }),
  date: Joi.date().required().messages({
    "date.base": "Date must be a valid date",
    "any.required": "Date is required",
  }),
});

const designationDepartmentSchema = Joi.object({
  designationId: Joi.string()
    .pattern(/^[0-9a-fA-F]{24}$/)
    .required()
    .messages({
      "string.pattern.base": "Designation ID must be a valid ObjectId",
      "any.required": "Designation ID is required",
    }),
  departmentId: Joi.string()
    .pattern(/^[0-9a-fA-F]{24}$/)
    .required()
    .messages({
      "string.pattern.base": "Department ID must be a valid ObjectId",
      "any.required": "Department ID is required",
    }),
  startDate: Joi.date().required().messages({
    "date.base": "Start date must be a valid date",
    "any.required": "Start date is required",
  }),
});

const updateDesignationDepartmentSchema = Joi.object({
  historyId: Joi.string()
    .pattern(/^[0-9a-fA-F]{24}$/)
    .required()
    .messages({
      "string.pattern.base": "History ID must be a valid ObjectId",
      "any.required": "History ID is required",
    }),
  designationId: Joi.string()
    .pattern(/^[0-9a-fA-F]{24}$/)
    .required()
    .messages({
      "string.pattern.base": "Designation ID must be a valid ObjectId",
      "any.required": "Designation ID is required",
    }),
  departmentId: Joi.string()
    .pattern(/^[0-9a-fA-F]{24}$/)
    .required()
    .messages({
      "string.pattern.base": "Department ID must be a valid ObjectId",
      "any.required": "Department ID is required",
    }),
  startDate: Joi.date().required().messages({
    "date.base": "Start date must be a valid date",
    "any.required": "Start date is required",
  }),
});

module.exports = {
  updateEmployeeSchema,
  updateEmployeeByAdminSchema,
  evaluationUpdateSchema,
  bonusHistorySchema,
  deleteEmployeeSchema,
  designationDepartmentSchema,
  updateDesignationDepartmentSchema,
};
