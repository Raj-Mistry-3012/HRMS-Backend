const mongoose = require('mongoose');

const workingWeekendSchema = new mongoose.Schema({
  date: {
    type: Date,
    required: true,
    unique: true,
  },
  reason: {
    type: String,
    default: 'Weekend marked as working day',
  },
  status:{
    type:Boolean,
    default: true,
  },
}, {
  timestamps: true,
  versionKey: false,
});

module.exports = mongoose.model('WorkingWeekend', workingWeekendSchema);
