const { date } = require("joi");
const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const employeeSchema = new mongoose.Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    employeeId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    departmentId: {
      type: Schema.Types.ObjectId,
      ref: "Department",
    },
    designationId: {
      type: Schema.Types.ObjectId,
      ref: "Designation",
    },
    dateOfJoining: {
      type: Date,
      required: true,
    },
    status: {
      type: Boolean,
      default: true,
    },
    endDateOfProbation: {
      type: Date,
    },
    probationPeriod: {
      type: Number,
    },
    probationStatus: {
      type: Boolean,
      default: false,
    },
    endDateOfInternship: {
      type: Date,
    },
    internshipPeriod: {
      type: Number,
    },
    internshipStatus: {
      type: Boolean,
      default: false,
    },
    performance: {
      status: {
        type: Boolean,
        default: false,
      },
      month: {
        type: Number,
        min: 1,
        max: 12,
      },
      year: {
        type: Number,
        min: 2018,
        max: new Date().getFullYear() + 1,
      },
      repeatDiff: {
        type: Number,
      },
      repeatCount: {
        type: Number,
      },
      notes: {
        type: String,
        maxlength: 100,
        trim: true,
      },
      bonusIds: [],
    },
    utility: {
      status: {
        type: Boolean,
        default: false,
      },
      month: {
        type: Number,
        min: 1,
        max: 12,
      },
      year: {
        type: Number,
        min: 2018,
        max: new Date().getFullYear() + 1,
      },
      repeatDiff: {
        type: Number,
      },
      repeatCount: {
        type: Number,
      },
      notes: {
        type: String,
        maxlength: 100,
        trim: true,
      },
      bonusIds: [],
    },
    guarantee: {
      status: {
        type: Boolean,
        default: false,
      },
      month: {
        type: Number,
        min: 1,
        max: 12,
      },
      year: {
        type: Number,
        min: 2018,
        max: new Date().getFullYear() + 1,
      },
      repeatDiff: {
        type: Number,
      },
      repeatCount: {
        type: Number,
      },
      notes: {
        type: String,
        maxlength: 100,
        trim: true,
      },
      bonusIds: [],
    },
    bonusHistory: [
      {
        status: {
          type: Boolean,
          default: false,
        },
        month: {
          type: Number,
          min: 1,
          max: 12,
        },
        year: {
          type: Number,
          min: 2018,
          max: new Date().getFullYear() + 1,
        },
        type: {
          type: String,
          enum: ["Performance", "Utility", "Guarantee"],
        },
        amount: {
          type: Number,
        },
        notes: {
          type: String,
        },
      },
    ],
    salary: {
      type: Number,
    },
    endDateOfBond: {
      type: Date,
    },
    bond: {
      type: Number,
    },
    bondStatus: {
      type: Boolean,
      default: false,
    },
    employmentType: {
      type: String,
      enum: ["Full-Time", "Part-Time", "Intern", "Freelance"],
      required: true,
    },
    managerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    isTaskMandatory: {
      type: Boolean,
      default: true,
    },
    personalDetails: {
      dob: Date,
      gender: String,
      bloodGroup: String,
      address: String,
      city: String,
      state: String,
      country: String,
      pincode: String,
    },
    contactDetails: {
      emergencyContact: String,
      personalEmail: String,
      phone: String,
    },
    bankDetails: {
      accountNumber: String,
      bankName: String,
      ifsc: String,
      panNumber: String,
    },
    availableLeaves: {
      type: Number,
      default: 0,
    },
    futureLeaves: {
      type: Number,
      default: 0,
    },
    unpaidLeaves: [
      {
        month: Number,
        year: Number,
        totalLeave: Number,
      },
    ],
    earnLeave: {
      type: Number,
      default: 1.25,
    },
    leaving: {
      type: {
        type: String,
      },
      reasonForLeaving: {
        type: String,
      },
      dateOfLeaving: {
        type: Date,
      },
    },
    documents: [
      {
        type: {
          type: String,
        },
        url: {
          type: String,
        },
        uploadedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    designationHistory: [
      {
        designation: {
          type: String,
          required: true,
        },
        department: {
          type: String,
          required: true,
        },
        startDate: {
          type: Date,
          default: Date.now,
        },
        endDate: {
          type: Date,
        },
        duration: {
          type: String,
          default: "Ongoing",
        },
      },
    ],
    salaryHistory: [
      {
        salary: {
          type: Number,
          required: true,
        },
        previousSalary: {
          type: Number,
          required: true,
        },
        incrementPercentage: {
          type: Number,
          required: true,
        },
        note: {
          type: String,
          default: "",
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

module.exports = mongoose.model("Employee", employeeSchema);
