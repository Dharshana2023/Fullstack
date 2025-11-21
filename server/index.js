const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const Task = require('./models/Task.js');
const Submission = require('./models/Submission.js');
const User = require('./models/User.js');
const { authenticateToken, requireAdmin, requireStudent, JWT_SECRET } = require('./middleware/auth.js');
const upload = require('./middleware/upload.js');

const app = express();
const PORT = process.env.PORT || 4000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/taskmanagement';

// Email configuration
const emailConfig = {
  host: process.env.EMAIL_HOST || 'smtp.gmail.com',
  port: process.env.EMAIL_PORT || 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER || 'your-email@gmail.com',
    pass: process.env.EMAIL_PASS || 'your-app-password'
  }
};

const transporter = nodemailer.createTransport(emailConfig);

// Store SSE connections
const sseConnections = new Map();

app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:5173', 'http://127.0.0.1:5173'],
  credentials: true
}));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'uploads')));

// File download endpoint
app.get('/api/files/download/:filename', authenticateToken, async (req, res) => {
  try {
    const filename = req.params.filename;
    const filePath = path.join(__dirname, 'uploads', filename);
    
    // Check if file exists
    const fs = require('fs');
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }
    
    // Set appropriate headers for download
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/octet-stream');
    
    // Stream the file
    const fileStream = fs.createReadStream(filePath);
    fileStream.pipe(res);
    
    fileStream.on('error', (error) => {
      console.error('Error streaming file:', error);
      res.status(500).json({ error: 'Error downloading file' });
    });
  } catch (error) {
    console.error('Error in file download:', error);
    res.status(500).json({ error: 'Error downloading file' });
  }
});

// File view endpoint
app.get('/api/files/view/:filename', authenticateToken, async (req, res) => {
  try {
    const filename = req.params.filename;
    const filePath = path.join(__dirname, 'uploads', filename);
    
    // Check if file exists
    const fs = require('fs');
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }
    
    // Get file stats to determine content type
    const stats = fs.statSync(filePath);
    const ext = path.extname(filename).toLowerCase();
    
    let contentType = 'application/octet-stream';
    if (ext === '.pdf') contentType = 'application/pdf';
    else if (ext === '.txt') contentType = 'text/plain';
    else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
    else if (ext === '.png') contentType = 'image/png';
    else if (ext === '.gif') contentType = 'image/gif';
    else if (ext === '.doc') contentType = 'application/msword';
    else if (ext === '.docx') contentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    else if (ext === '.xls') contentType = 'application/vnd.ms-excel';
    else if (ext === '.xlsx') contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', stats.size);
    
    // Stream the file
    const fileStream = fs.createReadStream(filePath);
    fileStream.pipe(res);
    
    fileStream.on('error', (error) => {
      console.error('Error streaming file:', error);
      res.status(500).json({ error: 'Error viewing file' });
    });
  } catch (error) {
    console.error('Error in file view:', error);
    res.status(500).json({ error: 'Error viewing file' });
  }
});

// Debug middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Connect to MongoDB
async function connectDB() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');

    // Seed 62 students if not present
    const existingStudents = await User.countDocuments({ role: 'student' });
    if (existingStudents < 62) {
      const toCreate = [];
      for (let i = 1; i <= 62; i++) {
        const roll = `23ITR${String(i).padStart(3, '0')}`;
        const email = `${roll.toLowerCase()}@example.com`;
        const firstName = 'Student';
        const lastName = String(i).padStart(3, '0');
        toCreate.push({
          email,
          password: 'password123',
          role: 'student',
          firstName,
          lastName,
          studentId: roll
        });
      }
      // Insert only missing rolls
      for (const s of toCreate) {
        const exists = await User.findOne({ $or: [ { email: s.email }, { studentId: s.studentId } ] });
        if (!exists) {
          const u = new User(s);
          await u.save();
        }
      }
      console.log('Seeded student users (23ITR001-23ITR062).');
    }
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// SSE endpoint for real-time notifications
// Allow SSE auth via Authorization header or token query param for browsers (EventSource has no headers)
app.get('/api/notifications/stream', async (req, res) => {
  try {
    // Try to authenticate
    let userPayload = null;
    const auth = req.headers.authorization || '';
    const tokenFromHeader = auth.startsWith('Bearer ') ? auth.slice(7) : null;
    const token = tokenFromHeader || req.query.token;
    if (!token) return res.status(401).end();
    const jwt = require('jsonwebtoken');
    userPayload = jwt.verify(token, JWT_SECRET);
    // minimal user object
    req.user = { _id: userPayload.userId, role: userPayload.role };
  } catch (e) {
    return res.status(401).end();
  }
  // Set headers for SSE
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': req.headers.origin || '*',
    'Access-Control-Allow-Credentials': 'true'
  });

  const userId = req.user._id.toString();
  
  // Store connection
  sseConnections.set(userId, res);
  
  // Send initial connection confirmation
  res.write(`data: ${JSON.stringify({
    type: 'connected',
    message: 'Connected to notification stream'
  })}\n\n`);
  
  // Handle client disconnect
  req.on('close', () => {
    sseConnections.delete(userId);
  });
});

// Function to send notification to specific user
function sendNotification(userId, notification) {
  const connection = sseConnections.get(userId.toString());
  if (connection) {
    try {
      connection.write(`data: ${JSON.stringify(notification)}\n\n`);
    } catch (error) {
      console.error('Error sending notification:', error);
      sseConnections.delete(userId.toString());
    }
  }
}

// Function to broadcast notification to all students
async function broadcastToStudents(notification) {
  try {
    const students = await User.find({ role: 'student', isActive: true });
    students.forEach(student => {
      sendNotification(student._id, notification);
    });
  } catch (error) {
    console.error('Error broadcasting to students:', error);
  }
}

// Authentication routes
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, role, firstName, lastName, studentId } = req.body;
    
    if (!email || !password || !role || !firstName || !lastName) {
      return res.status(400).json({ error: 'All fields are required' });
    }
    
    if (role === 'student' && !studentId) {
      return res.status(400).json({ error: 'Student ID is required for student role' });
    }
    
    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: 'User already exists with this email' });
    }
    
    if (role === 'student') {
      const existingStudent = await User.findOne({ studentId });
      if (existingStudent) {
        return res.status(400).json({ error: 'Student ID already exists' });
      }
    }
    
    const user = new User({
      email,
      password,
      role,
      firstName,
      lastName,
      studentId: role === 'student' ? studentId : undefined
    });
    
    await user.save();
    
    // Generate JWT token
    const jwt = require('jsonwebtoken');
    const token = jwt.sign(
      { userId: user._id, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.status(201).json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
        studentId: user.studentId
      }
    });
  } catch (error) {
    console.error('Error registering user:', error);
    res.status(500).json({ error: 'Failed to register user' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    
    const user = await User.findOne({ email });
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    // Generate JWT token
    const jwt = require('jsonwebtoken');
    const token = jwt.sign(
      { userId: user._id, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
        studentId: user.studentId
      }
    });
  } catch (error) {
    console.error('Error logging in:', error);
    res.status(500).json({ error: 'Failed to login' });
  }
});

// Forgot Password
app.post('/api/auth/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }
    
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    
    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
    await user.save();
    
    // Send email
    const resetURL = `http://localhost:5173/reset-password/${resetToken}`;
    const message = `
      <h1>Password Reset Request</h1>
      <p>You have requested a password reset for your Task Management account.</p>
      <p>Please click the link below to reset your password:</p>
      <a href="${resetURL}" style="display: inline-block; padding: 10px 20px; background-color: #007bff; color: white; text-decoration: none; border-radius: 5px;">Reset Password</a>
      <p>This link will expire in 10 minutes.</p>
      <p>If you didn't request this, please ignore this email.</p>
    `;
    
    try {
      await transporter.sendMail({
        from: process.env.EMAIL_FROM || 'Task Management System <noreply@taskmanagement.com>',
        to: user.email,
        subject: 'Password Reset Request',
        html: message
      });
      
      res.json({ message: 'Password reset email sent' });
    } catch (emailError) {
      console.error('Email send error:', emailError);
      user.resetPasswordToken = undefined;
      user.resetPasswordExpires = undefined;
      await user.save();
      
      res.status(500).json({ error: 'Email could not be sent' });
    }
  } catch (error) {
    console.error('Error in forgot password:', error);
    res.status(500).json({ error: 'Failed to process forgot password request' });
  }
});

// Reset Password
app.post('/api/auth/reset-password/:token', async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;
    
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    
    // Hash the token to match stored token
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() }
    });
    
    if (!user) {
      return res.status(400).json({ error: 'Token is invalid or has expired' });
    }
    
    // Set new password
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();
    
    res.json({ message: 'Password has been reset successfully' });
  } catch (error) {
    console.error('Error resetting password:', error);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

// Tasks routes
app.get('/api/tasks', authenticateToken, async (req, res) => {
  try {
    const tasks = await Task.find({})
      .sort({ createdAt: -1 })
      .lean();

    // Expand assigned students and include status map
    const studentRolls = new Set();
    tasks.forEach(t => (t.assignedTo || []).forEach(r => studentRolls.add(r)));
    const students = await User.find({ role: 'student', studentId: { $in: Array.from(studentRolls) } })
      .select('firstName lastName email studentId')
      .lean();
    const rollToStudent = Object.fromEntries(students.map(s => [s.studentId, s]));

    const shaped = tasks.map(t => ({
      id: t._id,
      type: t.type || 'task',
      title: t.title,
      description: t.description,
      deadline: t.deadline,
      startAt: t.startAt || null,
      endAt: t.endAt || null,
      priority: t.priority,
      assignedTo: (t.assignedTo || []).map(r => rollToStudent[r] || { studentId: r }),
      statusByStudent: t.statusByStudent || {},
      createdAt: t.createdAt
    }));

    res.json(shaped);
  } catch (error) {
    console.error('Error fetching tasks:', error);
    res.status(500).json({ error: 'Failed to fetch tasks' });
  }
});

// ------- Dynamic Tests Helpers -------
function computeTestStatus(test, now = new Date()) {
  const start = test.startAt ? new Date(test.startAt) : null;
  const end = test.endAt ? new Date(test.endAt) : (test.deadline ? new Date(test.deadline) : null);
  if (start && now < start) return 'Upcoming';
  if (end && now > end) return 'Completed';
  return 'Active';
}

// ------- Dynamic Tests Endpoints -------
// Create test (JSON) with dynamic questions (no file upload)
app.post('/api/tests', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { title, description, startAt, endAt, durationMinutes, assignedTo, priority, questions } = req.body;
    if (!title || !description || !startAt || !endAt) {
      return res.status(400).json({ error: 'title, description, startAt, endAt are required' });
    }
    if (new Date(startAt) > new Date(endAt)) {
      return res.status(400).json({ error: 'startAt must be before endAt' });
    }
    if (!Array.isArray(assignedTo) || assignedTo.length === 0) {
      return res.status(400).json({ error: 'assignedTo[] is required' });
    }

    // Validate student rolls
    const students = await User.find({ role: 'student', studentId: { $in: assignedTo } }).select('studentId');
    const foundRolls = new Set(students.map(s => s.studentId));
    const missing = assignedTo.filter(r => !foundRolls.has(r));
    if (missing.length) {
      return res.status(400).json({ error: `Unknown student rolls: ${missing.join(', ')}` });
    }

    // Validate questions structure
    let totalMarks = 0;
    const normalizedQuestions = (questions || []).map((q, idx) => {
      const questionId = q.questionId || `${Date.now()}_${idx}`;
      const type = q.type === 'mcq' ? 'mcq' : 'short';
      const marks = Number.isFinite(q.marks) ? q.marks : 1;
      totalMarks += marks;
      const base = { questionId, type, text: (q.text || '').trim(), marks };
      if (type === 'mcq') {
        const options = Array.isArray(q.options) ? q.options.map(o => String(o)) : [];
        const correctOptionIndex = Number.isInteger(q.correctOptionIndex) ? q.correctOptionIndex : null;
        return { ...base, options, correctOptionIndex };
      }
      return base;
    });

    const statusByStudent = {};
    assignedTo.forEach(r => { statusByStudent[r] = 'pending'; });

    const task = new Task({
      type: 'test',
      title,
      description,
      startAt: new Date(startAt),
      endAt: new Date(endAt),
      deadline: new Date(endAt),
      durationMinutes: durationMinutes ? parseInt(durationMinutes) : null,
      priority: priority || 'Medium',
      assignedTo,
      statusByStudent,
      questions: normalizedQuestions
    });

    await task.save();
    res.status(201).json({ id: task._id, totalMarks, message: 'Test created' });
  } catch (error) {
    console.error('Error creating test:', error);
    res.status(500).json({ error: 'Failed to create test' });
  }
});

// Admin: list all tests with computed status
app.get('/api/tests', authenticateToken, requireAdmin, async (_req, res) => {
  try {
    const tests = await Task.find({ type: 'test' }).sort({ startAt: -1 }).lean();
    const now = new Date();
    const shaped = tests.map(t => ({
      id: t._id,
      title: t.title,
      description: t.description,
      startAt: t.startAt,
      endAt: t.endAt,
      durationMinutes: t.durationMinutes,
      priority: t.priority,
      assignedTo: t.assignedTo,
      totalQuestions: (t.questions || []).length,
      status: computeTestStatus(t, now)
    }));
    res.json(shaped);
  } catch (error) {
    console.error('Error fetching tests:', error);
    res.status(500).json({ error: 'Failed to fetch tests' });
  }
});

// Admin or Student: get a single test; hide correct answers for students
app.get('/api/tests/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const test = await Task.findById(id).lean();
    if (!test || test.type !== 'test') return res.status(404).json({ error: 'Test not found' });

    const isAdmin = req.user && req.user.role === 'admin';
    if (!isAdmin) {
      // ensure student is assigned
      const me = await User.findById(req.user._id).select('studentId role');
      if (!me || me.role !== 'student') return res.status(403).json({ error: 'Forbidden' });
      if (!test.assignedTo.includes(me.studentId)) return res.status(403).json({ error: 'Not assigned to this test' });
    }

    const now = new Date();
    const status = computeTestStatus(test, now);
    let questions = test.questions || [];
    if (!isAdmin) {
      // Hide correctOptionIndex for students
      questions = questions.map(q => ({
        questionId: q.questionId,
        type: q.type,
        text: q.text,
        marks: q.marks,
        options: q.type === 'mcq' ? q.options : undefined,
        correctOptionIndex: null
      }));
    }

    res.json({
      id: test._id,
      title: test.title,
      description: test.description,
      startAt: test.startAt,
      endAt: test.endAt,
      durationMinutes: test.durationMinutes,
      priority: test.priority,
      assignedTo: isAdmin ? test.assignedTo : undefined,
      questions,
      status
    });
  } catch (error) {
    console.error('Error fetching test:', error);
    res.status(500).json({ error: 'Failed to fetch test' });
  }
});

// Student: list assigned tests with status (no answers)
app.get('/api/tests-assigned', authenticateToken, requireStudent, async (req, res) => {
  try {
    const me = await User.findById(req.user._id).select('studentId');
    const tests = await Task.find({ type: 'test', assignedTo: me.studentId }).lean();
    const now = new Date();
    const shaped = tests.map(t => ({
      id: t._id,
      title: t.title,
      description: t.description,
      startAt: t.startAt,
      endAt: t.endAt,
      durationMinutes: t.durationMinutes,
      totalQuestions: (t.questions || []).length,
      status: computeTestStatus(t, now)
    }));
    res.json(shaped);
  } catch (error) {
    console.error('Error fetching assigned tests:', error);
    res.status(500).json({ error: 'Failed to fetch assigned tests' });
  }
});

// Student: submit answers for a test with auto-grading for MCQs
app.post('/api/tests/:id/submit', authenticateToken, requireStudent, async (req, res) => {
  try {
    const { id } = req.params;
    const { answers } = req.body;
    const test = await Task.findById(id).lean();
    if (!test || test.type !== 'test') return res.status(404).json({ error: 'Test not found' });

    const me = await User.findById(req.user._id).select('studentId');
    if (!test.assignedTo.includes(me.studentId)) return res.status(403).json({ error: 'Not assigned to this test' });

    // Enforce time window
    const now = new Date();
    if (test.startAt && now < new Date(test.startAt)) return res.status(403).json({ error: 'Test not started yet' });
    const end = test.endAt ? new Date(test.endAt) : new Date(test.deadline);
    if (now > end) return res.status(403).json({ error: 'Test has ended' });

    // Check existing submission
    const existing = await Submission.findOne({ taskId: id, studentId: req.user._id });
    if (existing) return res.status(400).json({ error: 'You have already submitted this test' });

    // Auto-grade MCQs
    const byId = new Map((test.questions || []).map(q => [String(q.questionId), q]));
    let score = 0;
    const gradedAnswers = (answers || []).map(a => {
      const q = byId.get(String(a.questionId));
      if (!q) return { ...a, awardedMarks: 0 };
      if (q.type === 'mcq') {
        const correct = Number.isInteger(q.correctOptionIndex) ? q.correctOptionIndex : null;
        const awarded = (correct !== null && a.selectedOptionIndex === correct) ? (q.marks || 1) : 0;
        score += awarded;
        return { questionId: String(q.questionId), type: 'mcq', selectedOptionIndex: a.selectedOptionIndex, textAnswer: null, awardedMarks: awarded };
      }
      // short answer: await manual grading
      return { questionId: String(q.questionId), type: 'short', selectedOptionIndex: null, textAnswer: (a.textAnswer || ''), awardedMarks: null };
    });

    // Compute total marks
    const totalMarks = (test.questions || []).reduce((sum, q) => sum + (Number.isFinite(q.marks) ? q.marks : 1), 0);
    const percent = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : score;

    const submission = new Submission({
      taskId: id,
      studentId: req.user._id,
      status: 'Submitted',
      score: percent,
      answers: gradedAnswers,
      submittedAt: new Date()
    });
    await submission.save();

    res.status(201).json({ id: submission._id, score: submission.score });
  } catch (error) {
    console.error('Error submitting test:', error);
    res.status(500).json({ error: 'Failed to submit test' });
  }
});

// Create a test (multipart to accept optional question file)
app.post('/api/tests', authenticateToken, requireAdmin, upload.single('questionFile'), async (req, res) => {
  try {
    const { title, description, startAt, endAt, durationMinutes } = req.body;
    let { assignedTo, priority } = req.body;

    if (!title || !description || !startAt || !endAt) {
      return res.status(400).json({ error: 'title, description, startAt, endAt are required' });
    }
    if (new Date(startAt) > new Date(endAt)) {
      return res.status(400).json({ error: 'startAt must be before endAt' });
    }

    // assignedTo may come as JSON string or CSV or array depending on FormData sender
    if (typeof assignedTo === 'string') {
      try {
        const parsed = JSON.parse(assignedTo);
        if (Array.isArray(parsed)) assignedTo = parsed; else assignedTo = assignedTo.split(',').map(s => s.trim()).filter(Boolean);
      } catch {
        assignedTo = assignedTo.split(',').map(s => s.trim()).filter(Boolean);
      }
    }
    if (!Array.isArray(assignedTo) || assignedTo.length === 0) {
      return res.status(400).json({ error: 'assignedTo[] is required' });
    }

    // Validate rolls exist
    const students = await User.find({ role: 'student', studentId: { $in: assignedTo } }).select('studentId');
    const foundRolls = new Set(students.map(s => s.studentId));
    const missing = assignedTo.filter(r => !foundRolls.has(r));
    if (missing.length) {
      return res.status(400).json({ error: `Unknown student rolls: ${missing.join(', ')}` });
    }

    const statusByStudent = {};
    assignedTo.forEach(r => { statusByStudent[r] = 'pending'; });

    const taskData = {
      type: 'test',
      title,
      description,
      startAt: new Date(startAt),
      endAt: new Date(endAt),
      deadline: new Date(endAt),
      durationMinutes: durationMinutes ? parseInt(durationMinutes) : null,
      priority: priority || 'Medium',
      assignedTo,
      statusByStudent
    };

    if (req.file) {
      taskData.questionFileName = req.file.originalname;
      taskData.questionFilePath = req.file.path;
      taskData.questionMimeType = req.file.mimetype;
    }

    const task = new Task(taskData);
    await task.save();
    res.status(201).json({ id: task._id, message: 'Test created' });
  } catch (error) {
    console.error('Error creating test:', error);
    res.status(500).json({ error: 'Failed to create test' });
  }
});

app.post('/api/tasks', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { title, description, deadline, startAt, endAt, priority, assignedTo } = req.body;
    
    if (!title || !description || !deadline || !Array.isArray(assignedTo) || assignedTo.length === 0) {
      return res.status(400).json({ error: 'title, description, deadline, and assignedTo[] are required' });
    }
    if (startAt && endAt && new Date(startAt) > new Date(endAt)) {
      return res.status(400).json({ error: 'startAt must be before endAt' });
    }
    // Validate all rolls exist
    const students = await User.find({ role: 'student', studentId: { $in: assignedTo } }).select('studentId');
    const foundRolls = new Set(students.map(s => s.studentId));
    const missing = assignedTo.filter(r => !foundRolls.has(r));
    if (missing.length) {
      return res.status(400).json({ error: `Unknown student rolls: ${missing.join(', ')}` });
    }

    const statusByStudent = {};
    assignedTo.forEach(r => { statusByStudent[r] = 'pending'; });

    const task = new Task({
      title,
      description,
      deadline: new Date(deadline),
      startAt: startAt ? new Date(startAt) : undefined,
      endAt: endAt ? new Date(endAt) : undefined,
      priority: priority || 'Medium',
      assignedTo,
      statusByStudent
    });

    await task.save();
    res.status(201).json({ id: task._id, message: 'Task created and assigned' });
  } catch (error) {
    console.error('Error creating task:', error);
    res.status(500).json({ error: 'Failed to create task' });
  }
});

// Students list (simple)
app.get('/api/students', authenticateToken, requireAdmin, async (_req, res) => {
  try {
    const students = await User.find({ role: 'student' })
      .select('firstName lastName email studentId')
      .sort({ studentId: 1 });
    res.json(students);
  } catch (error) {
    console.error('Error fetching students:', error);
    res.status(500).json({ error: 'Failed to fetch students' });
  }
});

app.put('/api/tasks/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, deadline, startAt, endAt, isActive } = req.body;
    
    const task = await Task.findByIdAndUpdate(
      id,
      { 
        title, 
        description, 
        deadline: deadline ? new Date(deadline) : undefined, 
        startAt: startAt ? new Date(startAt) : undefined,
        endAt: endAt ? new Date(endAt) : undefined,
        isActive 
      },
      { new: true }
    ).populate('createdBy', 'firstName lastName');
    
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    
    res.json(task);
  } catch (error) {
    console.error('Error updating task:', error);
    res.status(500).json({ error: 'Failed to update task' });
  }
});

// Overdue task management endpoints
app.get('/api/tasks/overdue', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const now = new Date();
    const overdueTasks = await Task.find({
      deadline: { $lt: now },
      isActive: true,
      $or: [
        { status: { $exists: false } },
        { status: { $ne: 'completed' } }
      ]
    })
    .populate('createdBy', 'firstName lastName')
    .populate('assignedTo', 'firstName lastName studentId')
    .populate({
      path: 'submissions',
      populate: {
        path: 'studentId',
        select: 'firstName lastName studentId'
      }
    })
    .sort({ deadline: 1 });

    res.json(overdueTasks);
  } catch (error) {
    console.error('Error fetching overdue tasks:', error);
    res.status(500).json({ error: 'Failed to fetch overdue tasks' });
  }
});

app.put('/api/tasks/:id/extend-deadline', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { deadline } = req.body;
    
    if (!deadline) {
      return res.status(400).json({ error: 'New deadline is required' });
    }
    
    const task = await Task.findByIdAndUpdate(
      id,
      { deadline: new Date(deadline) },
      { new: true }
    );
    
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    
    // Send notification to assigned users (if nodemailer is configured)
    if (task.assignedTo && task.assignedTo.length > 0) {
      const users = await User.find({ _id: { $in: task.assignedTo } });
      const emailPromises = users.map(user => {
        const mailOptions = {
          from: process.env.EMAIL_USER || 'admin@taskmanager.com',
          to: user.email,
          subject: `Task Deadline Extended: ${task.title}`,
          html: `
            <h2>Task Deadline Extended</h2>
            <p>Hello ${user.firstName},</p>
            <p>The deadline for the task "<strong>${task.title}</strong>" has been extended.</p>
            <p><strong>New Deadline:</strong> ${new Date(task.deadline).toLocaleString()}</p>
            <p>Please complete the task by the new deadline.</p>
            <p>Best regards,<br>Task Management System</p>
          `
        };
        
        return transporter.sendMail(mailOptions).catch(err => 
          console.error(`Failed to send deadline extension email to ${user.email}:`, err)
        );
      });
      
      await Promise.all(emailPromises);
    }
    
    res.json({ message: 'Deadline extended successfully', task });
  } catch (error) {
    console.error('Error extending deadline:', error);
    res.status(500).json({ error: 'Failed to extend deadline' });
  }
});

app.post('/api/tasks/:id/send-reminder', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const task = await Task.findById(id).populate('assignedTo', 'firstName lastName email');
    
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    
    if (!task.assignedTo || task.assignedTo.length === 0) {
      return res.status(400).json({ error: 'No users assigned to this task' });
    }
    
    // Send reminder emails
    const emailPromises = task.assignedTo.map(user => {
      const daysOverdue = Math.ceil((new Date() - new Date(task.deadline)) / (1000 * 60 * 60 * 24));
      
      const mailOptions = {
        from: process.env.EMAIL_USER || 'admin@taskmanager.com',
        to: user.email,
        subject: `⚠️ Overdue Task Reminder: ${task.title}`,
        html: `
          <div style="background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 20px; border-radius: 8px;">
            <h2 style="color: #856404;">⚠️ Overdue Task Reminder</h2>
            <p>Hello ${user.firstName},</p>
            <p>This is a reminder that the following task is now <strong>${daysOverdue} days overdue</strong>:</p>
            
            <div style="background-color: #ffffff; padding: 15px; border-radius: 5px; margin: 15px 0; border-left: 4px solid #f39c12;">
              <h3 style="margin-top: 0; color: #2c3e50;">${task.title}</h3>
              <p><strong>Description:</strong> ${task.description}</p>
              <p><strong>Original Deadline:</strong> ${new Date(task.deadline).toLocaleString()}</p>
              <p><strong>Category:</strong> ${task.category}</p>
              <p><strong>Priority:</strong> ${task.priority}</p>
            </div>
            
            <p><strong>Please complete this task as soon as possible.</strong></p>
            <p>If you're experiencing difficulties, please contact your administrator.</p>
            <p>Best regards,<br>Task Management System</p>
          </div>
        `
      };
      
      return transporter.sendMail(mailOptions).catch(err => 
        console.error(`Failed to send reminder email to ${user.email}:`, err)
      );
    });
    
    await Promise.all(emailPromises);
    
    res.json({ message: `Reminder sent to ${task.assignedTo.length} users` });
  } catch (error) {
    console.error('Error sending reminder:', error);
    res.status(500).json({ error: 'Failed to send reminder' });
  }
});

// Submissions routes
app.get('/api/submissions', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { studentId, studentRoll, taskId } = req.query;
    const query = {};
    if (studentId) {
      try {
        query.studentId = mongoose.Types.ObjectId(studentId);
      } catch {
        return res.status(400).json({ error: 'Invalid studentId' });
      }
    } else if (studentRoll) {
      const usr = await User.findOne({ studentId: String(studentRoll) }).select('_id');
      if (!usr) {
        return res.json([]);
      }
      query.studentId = usr._id;
    }
    if (taskId) {
      try {
        query.taskId = mongoose.Types.ObjectId(taskId);
      } catch {
        return res.status(400).json({ error: 'Invalid taskId' });
      }
    }

    const submissions = await Submission.find(query)
      .populate('taskId', 'title description deadline')
      .populate('studentId', 'firstName lastName studentId email')
      .populate('reviewedBy', 'firstName lastName')
      .sort({ submittedAt: -1 });
    res.json(submissions);
  } catch (error) {
    console.error('Error fetching submissions:', error);
    res.status(500).json({ error: 'Failed to fetch submissions' });
  }
});

app.get('/api/submissions/my', authenticateToken, requireStudent, async (req, res) => {
  try {
    const submissions = await Submission.find({ studentId: req.user._id })
      .populate('taskId', 'title description deadline')
      .populate('reviewedBy', 'firstName lastName')
      .sort({ submittedAt: -1 });
    res.json(submissions);
  } catch (error) {
    console.error('Error fetching student submissions:', error);
    res.status(500).json({ error: 'Failed to fetch submissions' });
  }
});

app.post('/api/submissions', authenticateToken, requireStudent, upload.single('file'), async (req, res) => {
  try {
    const { taskId, code } = req.body;
    
    if (!taskId) {
      return res.status(400).json({ error: 'taskId is required' });
    }
    
    if (!code && !req.file) {
      return res.status(400).json({ error: 'Either code or file is required' });
    }
    
    // Check if task exists and is not past deadline
    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    
    const now = new Date();
    // Enforce start window if set
    if (task.startAt && now < new Date(task.startAt)) {
      return res.status(403).json({ error: 'Submissions are not open yet for this task' });
    }
    // Enforce end window if set, else fall back to deadline
    const effectiveEnd = task.endAt ? new Date(task.endAt) : new Date(task.deadline);
    if (now > effectiveEnd) {
      return res.status(403).json({ error: 'Submission window has closed for this task' });
    }
    
    // Check if student already submitted for this task
    const existingSubmission = await Submission.findOne({
      taskId,
      studentId: req.user._id
    });
    
    if (existingSubmission) {
      return res.status(400).json({ error: 'You have already submitted for this task' });
    }
    
    const submissionData = {
      taskId,
      studentId: req.user._id,
      status: 'Pending'
    };
    
    if (code) {
      submissionData.code = code;
    }
    
    if (req.file) {
      submissionData.fileName = req.file.originalname;
      submissionData.filePath = req.file.path;
      submissionData.fileSize = req.file.size;
      submissionData.mimeType = req.file.mimetype;
    }
    
    const submission = new Submission(submissionData);
    await submission.save();
    
    // Update task submission count
    await Task.findByIdAndUpdate(taskId, {
      $inc: { totalSubmissions: 1 }
    });
    
    await submission.populate('taskId', 'title description deadline');
    res.status(201).json(submission);
  } catch (error) {
    console.error('Error creating submission:', error);
    res.status(500).json({ error: 'Failed to create submission' });
  }
});

app.put('/api/submissions/:id/review', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, score, feedback } = req.body;
    
    if (!status || !['Approved', 'Needs Improvement', 'Rejected'].includes(status)) {
      return res.status(400).json({ error: 'Valid status is required' });
    }
    
    const submission = await Submission.findByIdAndUpdate(
      id,
      { 
        status,
        score: score ? parseInt(score) : null,
        feedback,
        reviewedAt: new Date(),
        reviewedBy: req.user._id
      },
      { new: true }
    )
    .populate('taskId', 'title description')
    .populate('studentId', 'firstName lastName studentId email')
    .populate('reviewedBy', 'firstName lastName');
    
    if (!submission) {
      return res.status(404).json({ error: 'Submission not found' });
    }
    
    // Update task completion statistics
    const task = await Task.findById(submission.taskId._id);
    if (task) {
      const approvedCount = await Submission.countDocuments({
        taskId: task._id,
        status: 'Approved'
      });
      
      const completionPercentage = task.totalSubmissions > 0 
        ? Math.round((approvedCount / task.totalSubmissions) * 100)
        : 0;
      
      await Task.findByIdAndUpdate(task._id, {
        approvedSubmissions: approvedCount,
        completionPercentage
      });
    }
    
    // Send notification to student
    sendNotification(submission.studentId._id, {
      type: 'submission_reviewed',
      title: 'Submission Reviewed',
      message: `Your submission for "${submission.taskId.title}" has been reviewed`,
      data: {
        taskTitle: submission.taskId.title,
        status: status,
        score: score,
        feedback: feedback
      },
      timestamp: new Date().toISOString()
    });
    
    res.json(submission);
  } catch (error) {
    console.error('Error reviewing submission:', error);
    res.status(500).json({ error: 'Failed to review submission' });
  }
});

// Dashboard statistics
app.get('/api/dashboard/stats', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const totalTasks = await Task.countDocuments({ isActive: true });
    const totalSubmissions = await Submission.countDocuments();
    const pendingSubmissions = await Submission.countDocuments({ status: 'Pending' });
    const approvedSubmissions = await Submission.countDocuments({ status: 'Approved' });
    
    const recentSubmissions = await Submission.find()
      .populate('taskId', 'title')
      .populate('studentId', 'firstName lastName studentId')
      .sort({ submittedAt: -1 })
      .limit(5);
    
    res.json({
      totalTasks,
      totalSubmissions,
      pendingSubmissions,
      approvedSubmissions,
      recentSubmissions
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard statistics' });
  }
});

// Advanced analytics endpoint
app.get('/api/dashboard/stats/analytics', authenticateToken, requireAdmin, async (req, res) => {
  try {
    // Overview statistics
    const activeStudents = await User.countDocuments({ role: 'student', isActive: true });
    const activeTasks = await Task.countDocuments({ isActive: true });
    
    const averageScoreResult = await Submission.aggregate([
      { $match: { score: { $ne: null } } },
      { $group: { _id: null, avgScore: { $avg: '$score' } } }
    ]);
    const averageScore = averageScoreResult[0]?.avgScore || 0;
    
    const totalSubmissions = await Submission.countDocuments();
    const approvedSubmissions = await Submission.countDocuments({ status: 'Approved' });
    const completionRate = totalSubmissions > 0 ? Math.round((approvedSubmissions / totalSubmissions) * 100) : 0;
    
    // Task performance statistics
    const taskStats = await Task.aggregate([
      {
        $lookup: {
          from: 'submissions',
          localField: '_id',
          foreignField: 'taskId',
          as: 'submissions'
        }
      },
      {
        $addFields: {
          totalSubmissions: { $size: '$submissions' },
          approvedSubmissions: {
            $size: {
              $filter: {
                input: '$submissions',
                cond: { $eq: ['$$this.status', 'Approved'] }
              }
            }
          },
          pendingSubmissions: {
            $size: {
              $filter: {
                input: '$submissions',
                cond: { $eq: ['$$this.status', 'Pending'] }
              }
            }
          }
        }
      },
      {
        $project: {
          title: 1,
          createdAt: 1,
          totalSubmissions: 1,
          approvedSubmissions: 1,
          pendingSubmissions: 1
        }
      },
      { $sort: { createdAt: -1 } },
      { $limit: 10 }
    ]);
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const submissionTrends = await Submission.aggregate([
      { $match: { submittedAt: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$submittedAt" }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    const tasksByCategory = await Task.aggregate([
      {
        $group: {
          _id: '$category',
          total: { $sum: 1 },
          completed: {
            $sum: {
              $cond: [
                { $eq: ['$status', 'completed'] },
                1,
                0
              ]
            }
          }
        }
      }
    ]);

    const tasksByPriority = await Task.aggregate([
      {
        $group: {
          _id: '$priority',
          count: { $sum: 1 }
        }
      }
    ]);

    const submissionsByStatus = await Submission.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Calculate overdue tasks
    const now = new Date();
    const overdueTasks = await Task.countDocuments({
      deadline: { $lt: now },
      status: { $ne: 'completed' }
    });

    // Calculate task completion rate
    const totalTasksForCompletion = await Task.countDocuments();
    const completedTasksCount = await Task.countDocuments({ status: 'completed' });
    const taskCompletionRate = totalTasksForCompletion > 0 ? Math.round((completedTasksCount / totalTasksForCompletion) * 100) : 0;

    // Get submission status counts
    const approvedSubmissionsCount = await Submission.countDocuments({ status: 'Approved' });
    const pendingSubmissionsCount = await Submission.countDocuments({ status: 'Pending' });
    const needsImprovementCount = await Submission.countDocuments({ status: 'Needs Improvement' });
    const rejectedSubmissionsCount = await Submission.countDocuments({ status: 'Rejected' });

    // Weekly trends for line chart
    const weeklyTrends = await Submission.aggregate([
      { $match: { submittedAt: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$submittedAt" }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    
    // Top performing students
    const studentPerformance = await User.aggregate([
      { $match: { role: 'student', isActive: true } },
      {
        $lookup: {
          from: 'submissions',
          localField: '_id',
          foreignField: 'studentId',
          as: 'submissions'
        }
      },
      {
        $addFields: {
          totalSubmissions: { $size: '$submissions' },
          approvedSubmissions: {
            $size: {
              $filter: {
                input: '$submissions',
                cond: { $eq: ['$$this.status', 'Approved'] }
              }
            }
          },
          averageScore: {
            $avg: {
              $map: {
                input: {
                  $filter: {
                    input: '$submissions',
                    cond: { $ne: ['$$this.score', null] }
                  }
                },
                in: '$$this.score'
              }
            }
          }
        }
      },
      {
        $match: {
          totalSubmissions: { $gt: 0 }
        }
      },
      {
        $project: {
          firstName: 1,
          lastName: 1,
          studentId: 1,
          totalSubmissions: 1,
          approvedSubmissions: 1,
          averageScore: { $ifNull: ['$averageScore', 0] }
        }
      },
      { $sort: { averageScore: -1, approvedSubmissions: -1 } },
      { $limit: 10 }
    ]);
    
    res.json({
      // Basic overview data
      overview: {
        activeStudents,
        activeTasks,
        averageScore: Math.round(averageScore),
        completionRate
      },
      taskStats,
      submissionTrends,
      studentPerformance,
      
      // Enhanced chart data
      totalUsers: activeStudents,
      completionRate: taskCompletionRate,
      overdueTasks,
      completedTasks: completedTasksCount,
      pendingTasks: totalTasksForCompletion - completedTasksCount,
      
      // Submission status counts
      approvedSubmissions: approvedSubmissionsCount,
      pendingSubmissions: pendingSubmissionsCount,
      needsImprovementSubmissions: needsImprovementCount,
      rejectedSubmissions: rejectedSubmissionsCount,
      
      // Chart-specific data
      tasksByCategory,
      tasksByPriority,
      submissionsByStatus,
      weeklyTrends
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

// Progress tracking endpoint
app.get('/api/dashboard/stats/progress', authenticateToken, async (req, res) => {
  try {
    const { taskId, userId } = req.query;
    let matchStage = { isActive: true };
    
    // Filter by specific task or user if provided
    if (taskId) {
      matchStage._id = mongoose.Types.ObjectId(taskId);
    }
    
    if (userId && req.user.role === 'admin') {
      // Admin can view any user's progress
      const userTasks = await Task.find({
        $or: [
          { assignedTo: userId },
          { assignedGroups: { $in: await User.findById(userId).groups || [] } }
        ]
      }).select('_id');
      matchStage._id = { $in: userTasks.map(t => t._id) };
    } else if (req.user.role === 'student') {
      // Students can only view their own progress
      const userTasks = await Task.find({
        $or: [
          { assignedTo: req.user._id },
          { assignedGroups: { $in: req.user.groups || [] } }
        ]
      }).select('_id');
      matchStage._id = { $in: userTasks.map(t => t._id) };
    }
    
    // Get task counts
    const totalTasks = await Task.countDocuments(matchStage);
    
    // Get completed tasks (assuming a task is completed when it has approved submissions)
    const completedTaskIds = await Submission.distinct('taskId', { 
      status: 'Approved',
      ...(userId && { studentId: userId })
    });
    const completedTasks = await Task.countDocuments({
      ...matchStage,
      _id: { $in: completedTaskIds }
    });
    
    // Get overdue tasks
    const now = new Date();
    const overdueTasks = await Task.countDocuments({
      ...matchStage,
      deadline: { $lt: now },
      _id: { $nin: completedTaskIds }
    });
    
    const pendingTasks = totalTasks - completedTasks - overdueTasks;
    const completionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
    
    // Weekly progress (last 4 weeks)
    const fourWeeksAgo = new Date();
    fourWeeksAgo.setDate(fourWeeksAgo.getDate() - 28);
    
    const weeklyProgress = [];
    for (let i = 0; i < 4; i++) {
      const weekStart = new Date(fourWeeksAgo);
      weekStart.setDate(weekStart.getDate() + (i * 7));
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 7);
      
      const weekTasks = await Task.countDocuments({
        ...matchStage,
        createdAt: { $gte: weekStart, $lt: weekEnd }
      });
      
      const weekCompletedIds = await Submission.distinct('taskId', {
        status: 'Approved',
        submittedAt: { $gte: weekStart, $lt: weekEnd },
        ...(userId && { studentId: userId })
      });
      
      const weekCompleted = await Task.countDocuments({
        ...matchStage,
        _id: { $in: weekCompletedIds },
        createdAt: { $gte: weekStart, $lt: weekEnd }
      });
      
      weeklyProgress.push({
        week: i + 1,
        total: weekTasks,
        completed: weekCompleted,
        percentage: weekTasks > 0 ? (weekCompleted / weekTasks) * 100 : 0
      });
    }
    
    res.json({
      totalTasks,
      completedTasks,
      pendingTasks: Math.max(0, pendingTasks),
      overdueTasks,
      completionRate,
      weeklyProgress
    });
  } catch (error) {
    console.error('Error fetching progress:', error);
    res.status(500).json({ error: 'Failed to fetch progress data' });
  }
});

app.get('/api/profile/all-users', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const users = await User.find({ isActive: true })
      .select('firstName lastName email role studentId groups')
      .sort({ role: 1, firstName: 1 });
    res.json(users);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Group management endpoints
app.get('/api/profile/groups', authenticateToken, requireAdmin, async (req, res) => {
  try {
    // For simplicity, we'll use a predefined list of groups
    // In a real app, you might store these in a separate Groups collection
    const predefinedGroups = [
      { _id: '1', name: 'Frontend', description: 'Frontend Development Team' },
      { _id: '2', name: 'Backend', description: 'Backend Development Team' },
      { _id: '3', name: 'Full Stack', description: 'Full Stack Development Team' },
      { _id: '4', name: 'Mobile', description: 'Mobile Development Team' },
      { _id: '5', name: 'DevOps', description: 'DevOps Team' }
    ];
    
    res.json(predefinedGroups);
  } catch (error) {
    console.error('Error fetching groups:', error);
    res.status(500).json({ error: 'Failed to fetch groups' });
  }
});

app.post('/api/profile/groups', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Group name is required' });
    }
    
    // For this demo, we'll just return success
    // In a real app, you'd create the group in a Groups collection
    res.json({ message: 'Group created successfully', group: { name, _id: Date.now().toString() } });
  } catch (error) {
    console.error('Error creating group:', error);
    res.status(500).json({ error: 'Failed to create group' });
  }
});

app.delete('/api/profile/groups/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Remove users from this group
    await User.updateMany(
      { groups: id },
      { $pull: { groups: id } }
    );
    
    res.json({ message: 'Group deleted successfully' });
  } catch (error) {
    console.error('Error deleting group:', error);
    res.status(500).json({ error: 'Failed to delete group' });
  }
});

app.post('/api/profile/groups/:id/users', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.body;
    
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }
    
    // Get the group name (for this demo, we'll use predefined mapping)
    const groupMap = {
      '1': 'Frontend',
      '2': 'Backend', 
      '3': 'Full Stack',
      '4': 'Mobile',
      '5': 'DevOps'
    };
    
    const groupName = groupMap[id];
    if (!groupName) {
      return res.status(404).json({ error: 'Group not found' });
    }
    
    await User.findByIdAndUpdate(
      userId,
      { $addToSet: { groups: groupName } },
      { new: true }
    );
    
    res.json({ message: 'User added to group successfully' });
  } catch (error) {
    console.error('Error adding user to group:', error);
    res.status(500).json({ error: 'Failed to add user to group' });
  }
});

app.delete('/api/profile/groups/:id/users/:userId', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id, userId } = req.params;
    
    // Get the group name
    const groupMap = {
      '1': 'Frontend',
      '2': 'Backend', 
      '3': 'Full Stack',
      '4': 'Mobile',
      '5': 'DevOps'
    };
    
    const groupName = groupMap[id];
    if (!groupName) {
      return res.status(404).json({ error: 'Group not found' });
    }
    
    await User.findByIdAndUpdate(
      userId,
      { $pull: { groups: groupName } },
      { new: true }
    );
    
    res.json({ message: 'User removed from group successfully' });
  } catch (error) {
    console.error('Error removing user from group:', error);
    res.status(500).json({ error: 'Failed to remove user from group' });
  }
});

// Profile management routes
app.get('/api/profile', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    res.json(user);
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

app.put('/api/profile', authenticateToken, async (req, res) => {
  try {
    const { firstName, lastName, email } = req.body;
    
    if (!firstName || !lastName || !email) {
      return res.status(400).json({ error: 'All fields are required' });
    }
    
    // Check if email is already taken by another user
    const existingUser = await User.findOne({ 
      email, 
      _id: { $ne: req.user._id } 
    });
    
    if (existingUser) {
      return res.status(400).json({ error: 'Email already taken' });
    }
    
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { firstName, lastName, email },
      { new: true }
    ).select('-password');
    
    res.json(updatedUser);
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

app.put('/api/profile/password', authenticateToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new passwords are required' });
    }
    
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }
    
    const user = await User.findById(req.user._id);
    const isMatch = await user.comparePassword(currentPassword);
    
    if (!isMatch) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }
    
    user.password = newPassword;
    await user.save();
    
    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    console.error('Error updating password:', error);
    res.status(500).json({ error: 'Failed to update password' });
  }
});

app.get('/api/profile/stats', authenticateToken, async (req, res) => {
  try {
    if (req.user.role === 'student') {
      const totalSubmissions = await Submission.countDocuments({ studentId: req.user._id });
      const approvedSubmissions = await Submission.countDocuments({ 
        studentId: req.user._id, 
        status: 'Approved' 
      });
      const pendingSubmissions = await Submission.countDocuments({ 
        studentId: req.user._id, 
        status: 'Pending' 
      });
      const averageScore = await Submission.aggregate([
        { $match: { studentId: req.user._id, score: { $ne: null } } },
        { $group: { _id: null, avgScore: { $avg: '$score' } } }
      ]);
      
      res.json({
        totalSubmissions,
        approvedSubmissions,
        pendingSubmissions,
        averageScore: averageScore[0]?.avgScore || 0,
        completionRate: totalSubmissions > 0 ? Math.round((approvedSubmissions / totalSubmissions) * 100) : 0
      });
    } else {
      const totalTasksCreated = await Task.countDocuments({ createdBy: req.user._id });
      const totalReviewsGiven = await Submission.countDocuments({ reviewedBy: req.user._id });
      const totalStudents = await User.countDocuments({ role: 'student', isActive: true });
      
      res.json({
        totalTasksCreated,
        totalReviewsGiven,
        totalStudents
      });
    }
  } catch (error) {
    console.error('Error fetching profile stats:', error);
    res.status(500).json({ error: 'Failed to fetch profile statistics' });
  }
});

// Connect to database and start server
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}).catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});