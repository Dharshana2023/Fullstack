const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema({
  taskId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Task',
    required: true
  },
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  code: {
    type: String,
    trim: true
  },
  fileName: {
    type: String,
    trim: true
  },
  filePath: {
    type: String,
    trim: true
  },
  fileSize: {
    type: Number
  },
  mimeType: {
    type: String,
    trim: true
  },
  status: {
    type: String,
    enum: ['Pending', 'Submitted', 'Approved', 'Needs Improvement', 'Rejected', 'Missed'],
    default: 'Pending'
  },
  score: {
    type: Number,
    min: 0,
    max: 100,
    default: null
  },
  // For dynamic tests: per-question answers and awarded marks
  answers: [{
    questionId: { type: String, required: true },
    type: { type: String, enum: ['mcq', 'short'], required: true },
    selectedOptionIndex: { type: Number, default: null },
    textAnswer: { type: String, trim: true, default: null },
    awardedMarks: { type: Number, default: null }
  }],
  feedback: {
    type: String,
    trim: true
  },
  submittedAt: {
    type: Date,
    default: Date.now
  },
  reviewedAt: {
    type: Date,
    default: null
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Add virtual id field that returns _id as string
submissionSchema.virtual('id').get(function() {
  return this._id.toHexString();
});

module.exports = mongoose.model('Submission', submissionSchema);
