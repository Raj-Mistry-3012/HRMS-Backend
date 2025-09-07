const Joi = require("joi");

const createDepartmentSchema = Joi.object({
  name: Joi.string().trim().min(2).max(30).required().messages({
    "string.base": `"name" should be a type of 'text'`,
    "string.empty": `"name" cannot be an empty field`,
    "string.min": `"name" should have a minimum length of {#limit}`,
    "string.max": `"name" should have a maximum length of {#limit}`,
    "any.required": `"name" is a required field`,
  }),

  description: Joi.string().trim().max(255).optional().messages({
    "string.base": `"description" should be a type of 'text'`,
    "string.max": `"description" should have a maximum length of {#limit}`,
  }),
});

const updateDepartmentSchema = Joi.object({
  name: Joi.string().trim().min(2).max(30).optional().messages({
    "string.base": `"name" should be a type of 'text'`,
    "string.empty": `"name" cannot be an empty field`,
    "string.min": `"name" should have a minimum length of {#limit}`,
    "string.max": `"name" should have a maximum length of {#limit}`,
    "any.required": `"name" is a required field`,
  }),

  description: Joi.string().trim().max(255).optional().messages({
    "string.base": `"description" should be a type of 'text'`,
    "string.max": `"description" should have a maximum length of {#limit}`,
  }),
});

module.exports = { createDepartmentSchema, updateDepartmentSchema };
