# 🎓 Classroom Task Management System

A comprehensive Google Classroom-like web application built with the MERN stack (MongoDB, Express.js, React, Node.js) for managing classroom tasks, student assignments, and submissions.

## ✨ Features

### 👩‍🏫 Teacher (Admin) Features
- **Task Management**: Create, edit, and delete tasks with detailed descriptions
- **Student Assignment**: Assign tasks to specific students or groups
- **Submission Review**: Review, grade, and provide feedback on student submissions
- **Analytics Dashboard**: Comprehensive analytics with charts and performance metrics
- **Progress Tracking**: Monitor student progress and completion rates
- **Overdue Management**: Track and manage overdue tasks with reminder system
- **Group Management**: Create and manage student groups
- **Real-time Notifications**: Receive instant notifications for submissions and updates

### 🎓 Student Features
- **Task Viewing**: View assigned tasks with deadlines and descriptions
- **Submission System**: Submit text answers or upload files
- **Progress Tracking**: Monitor personal progress and completion status
- **Feedback Review**: View grades and feedback from teachers
- **Status Tracking**: Track task completion status (Pending/Submitted/Graded)
- **Search & Filter**: Find tasks by priority, status, or keywords
- **Real-time Notifications**: Receive updates on task assignments and grades

### 🎨 UI/UX Features
- **Modern Design**: Google Classroom-inspired interface
- **Dark/Light Theme**: Toggle between themes
- **Responsive Layout**: Works on desktop, tablet, and mobile
- **Real-time Updates**: Live notifications and status updates
- **Interactive Charts**: Visual analytics with Chart.js
- **File Upload**: Support for various file types
- **Search & Filter**: Advanced filtering capabilities

## 🚀 Getting Started

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (local or cloud)
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd classroom-task-management
   ```

2. **Install server dependencies**
   ```bash
   cd server
   npm install
   ```

3. **Install client dependencies**
   ```bash
   cd ../client
   npm install
   ```

4. **Environment Setup**
   Create a `.env` file in the server directory:
   ```env
   MONGODB_URI=mongodb://localhost:27017/taskmanagement
   JWT_SECRET=your-secret-key
   PORT=4000
   EMAIL_HOST=smtp.gmail.com
   EMAIL_PORT=587
   EMAIL_USER=your-email@gmail.com
   EMAIL_PASS=your-app-password
   ```

5. **Start the application**
   
   **Terminal 1 - Start the server:**
   ```bash
   cd server
   npm run dev
   ```
   
   **Terminal 2 - Start the client:**
   ```bash
   cd client
   npm run dev
   ```

6. **Access the application**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:4000

## 📁 Project Structure

```
classroom-task-management/
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/     # Reusable components
│   │   │   ├── AnalyticsDashboard.jsx
│   │   │   ├── ChartDashboard.jsx
│   │   │   ├── GroupManager.jsx
│   │   │   ├── NotificationSystem.jsx
│   │   │   ├── OverdueTaskManager.jsx
│   │   │   ├── ProgressTracker.jsx
│   │   │   ├── SearchAndFilter.jsx
│   │   │   └── ThemeToggle.jsx
│   │   ├── pages/          # Page components
│   │   │   ├── AdminDashboard.jsx
│   │   │   ├── StudentDashboard.jsx
│   │   │   ├── LoginPage.jsx
│   │   │   ├── RegisterPage.jsx
│   │   │   └── ProfilePage.jsx
│   │   ├── config/         # Configuration files
│   │   │   └── api.js
│   │   └── index.css       # Global styles
│   └── package.json
├── server/                 # Express backend
│   ├── models/             # MongoDB models
│   │   ├── User.js
│   │   ├── Task.js
│   │   └── Submission.js
│   ├── middleware/         # Custom middleware
│   │   ├── auth.js
│   │   └── upload.js
│   ├── data/              # Sample data
│   ├── uploads/           # File uploads
│   ├── index.js           # Main server file
│   └── package.json
└── README.md
```

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/forgot-password` - Password reset request
- `POST /api/auth/reset-password/:token` - Password reset

### Tasks
- `GET /api/tasks` - Get all tasks
- `POST /api/tasks` - Create new task
- `PUT /api/tasks/:id` - Update task
- `GET /api/tasks/overdue` - Get overdue tasks
- `PUT /api/tasks/:id/extend-deadline` - Extend task deadline
- `POST /api/tasks/:id/send-reminder` - Send reminder email

### Submissions
- `GET /api/submissions` - Get all submissions (admin)
- `GET /api/submissions/my` - Get user's submissions
- `POST /api/submissions` - Submit task solution
- `PUT /api/submissions/:id/review` - Review submission

### Analytics & Dashboard
- `GET /api/dashboard/stats` - Basic dashboard stats
- `GET /api/dashboard/stats/analytics` - Advanced analytics
- `GET /api/dashboard/stats/progress` - Progress tracking

### User Management
- `GET /api/students` - Get all students
- `GET /api/profile` - Get user profile
- `PUT /api/profile` - Update profile
- `PUT /api/profile/password` - Change password

### Groups
- `GET /api/profile/groups` - Get all groups
- `POST /api/profile/groups` - Create group
- `DELETE /api/profile/groups/:id` - Delete group
- `POST /api/profile/groups/:id/users` - Add user to group
- `DELETE /api/profile/groups/:id/users/:userId` - Remove user from group

### Notifications
- `GET /api/notifications/stream` - SSE notification stream

## 🎯 Key Components

### AdminDashboard
- Comprehensive task management interface
- Student assignment with multi-select
- Submission review system with grading
- Analytics and progress tracking
- Overdue task management
- Group management

### StudentDashboard
- Task viewing with filtering
- Submission system with file upload
- Personal progress tracking
- Notification system
- Search and filter capabilities

### AnalyticsDashboard
- Performance metrics and statistics
- Task completion rates
- Student performance rankings
- Submission trends visualization

### ChartDashboard
- Interactive charts using Chart.js
- Bar charts for task priorities
- Doughnut charts for submission status
- Line charts for trends
- Real-time data visualization

## 🔐 Authentication & Security

- JWT-based authentication
- Role-based access control (Admin/Student)
- Password hashing with bcrypt
- Protected routes and API endpoints
- File upload security

## 📊 Database Schema

### User Model
```javascript
{
  email: String (unique),
  password: String (hashed),
  role: String (admin/student),
  firstName: String,
  lastName: String,
  studentId: String (for students),
  groups: [String],
  isActive: Boolean
}
```

### Task Model
```javascript
{
  title: String,
  description: String,
  deadline: Date,
  assignedTo: [String], // student IDs
  statusByStudent: Map,
  priority: String,
  createdAt: Date
}
```

### Submission Model
```javascript
{
  taskId: ObjectId,
  studentId: ObjectId,
  code: String,
  fileName: String,
  filePath: String,
  status: String,
  score: Number,
  feedback: String,
  submittedAt: Date,
  reviewedAt: Date,
  reviewedBy: ObjectId
}
```

## 🎨 Styling & Themes

- CSS custom properties for theming
- Dark/light mode support
- Responsive design with CSS Grid and Flexbox
- Modern UI components with hover effects
- Consistent color scheme and typography

## 🚀 Deployment

### Frontend (Vercel/Netlify)
1. Build the React app: `npm run build`
2. Deploy the `dist` folder to your hosting service

### Backend (Heroku/Railway)
1. Set environment variables
2. Deploy the server directory
3. Configure MongoDB connection

### Database (MongoDB Atlas)
1. Create a MongoDB Atlas cluster
2. Update the `MONGODB_URI` in your environment variables

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📝 License

This project is licensed under the MIT License.

## 🙏 Acknowledgments

- Google Classroom for design inspiration
- Chart.js for data visualization
- React and Express.js communities
- MongoDB for database support

## 📞 Support

For support and questions, please open an issue in the repository or contact the development team.

---

**Built with ❤️ using the MERN stack**
"# Fullstack" 
