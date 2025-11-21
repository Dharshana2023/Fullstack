const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['task', 'test'],
    default: 'task'
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true,
    trim: true
  },
  deadline: {
    type: Date,
    required: true
  },
  // Optional time window when the task is accessible to students
  startAt: {
    type: Date,
    default: null
  },
  endAt: {
    type: Date,
    default: null
  },
  // Optional test duration in minutes
  durationMinutes: {
    type: Number,
    default: null
  },
  // Optional attached question file metadata
  questionFileName: {
    type: String,
    default: null
  },
  questionFilePath: {
    type: String,
    default: null
  },
  questionMimeType: {
    type: String,
    default: null
  },
  // Dynamic test questions (for type === 'test')
  questions: [{
    questionId: { type: String, required: false },
    type: { type: String, enum: ['mcq', 'short'], required: false },
    text: { type: String, trim: true },
    marks: { type: Number, default: 1 },
    // MCQ specific
    options: [{ type: String, trim: true }],
    correctOptionIndex: { type: Number, default: null }
  }],
  // New: store assigned students by roll number (e.g., 23ITR001)
  assignedTo: [{
    type: String,
    trim: true
  }],
  // New: per-student status map: { '23ITR001': 'pending' | 'approved' | 'rejected' | 'in-progress' }
  statusByStudent: {
    type: Map,
    of: String,
    default: undefined
  },
  priority: {
    type: String,
    enum: ['Low', 'Medium', 'High', 'Critical'],
    default: 'Medium'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
}, {
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Add virtual id field that returns _id as string
taskSchema.virtual('id').get(function() {
  return this._id.toHexString();
});

module.exports = mongoose.model('Task', taskSchema);
