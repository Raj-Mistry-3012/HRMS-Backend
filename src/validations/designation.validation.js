const Joi = require("joi");
const mongoose = require("mongoose");

const createDesignationSchema = Joi.object({
  title: Joi.string()
    .pattern(/^[a-zA-Z0-9\s]+$/)
    .custom((value, helpers) => {
      // Must contain at least one letter
      if (!/[a-zA-Z]/.test(value)) {
        return helpers.message(`"title" must contain at least one letter`);
      }
      return value;
    })
    .trim()
    .min(2)
    .max(30)
    .required()
    .messages({
      "string.base": `"title" should be a type of 'text'`,
      "string.pattern.base": `"title" should only contain letters, numbers and spaces`,
      "string.empty": `"title" cannot be an empty field`,
      "string.min": `"title" should have a minimum length of {#limit}`,
      "string.max": `"title" should have a maximum length of {#limit}`,
      "any.required": `"title" is a required field`,
    }),

  departmentId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error("any.invalid");
      }
      return value;
    }, "ObjectId Validation")
    .required()
    .messages({
      "string.base": `"departmentId" should be a string`,
      "any.invalid": `"department" is required`,
      "any.required": `"departmentId" is a required field`,
    }),
  managerId: Joi.string()
    .custom((value, helpers) => {
      if (value && !mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error("any.invalid");
      }
      return value;
    }, "ObjectId Validation")
    .optional()
    .messages({
      "string.base": `"managerId" should be a string`,
      "any.invalid": `"manager" is required`,
    }),
});

const updateDesignationSchema = Joi.object({
  title: Joi.string()
    .pattern(/^[a-zA-Z0-9\s]+$/)
    .custom((value, helpers) => {
      // Must contain at least one letter
      if (!/[a-zA-Z]/.test(value)) {
        return helpers.message(`"title" must contain at least one letter`);
      }
      return value;
    })
    .trim()
    .min(2)
    .max(30)
    .optional()
    .messages({
      "string.base": `"title" should be a type of 'text'`,
      "string.pattern.base": `"title" should only contain letters, numbers and spaces`,
      "string.empty": `"title" cannot be an empty field`,
      "string.min": `"title" should have a minimum length of {#limit}`,
      "string.max": `"title" should have a maximum length of {#limit}`,
    }),

  departmentId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error("any.invalid");
      }
      return value;
    }, "ObjectId Validation")
    .optional()
    .messages({
      "string.base": `"departmentId" should be a string`,
      "any.invalid": `"department" is required`,
    }),
  managerId: Joi.string()
    .custom((value, helpers) => {
      if (value && !mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error("any.invalid");
      }
      return value;
    }, "ObjectId Validation")
    .optional()
    .messages({
      "string.base": `"managerId" should be a string`,
      "any.invalid": `"manager" is required`,
    }),
});

module.exports = { createDesignationSchema, updateDesignationSchema };
