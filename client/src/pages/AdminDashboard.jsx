import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../config/api'
import AnalyticsDashboard from '../components/AnalyticsDashboard'
import ChartDashboard from '../components/ChartDashboard'
import GroupManager from '../components/GroupManager'
import NotificationSystem from '../components/NotificationSystem'
import OverdueTaskManager from '../components/OverdueTaskManager'
import ProgressTracker from '../components/ProgressTracker'
import SearchAndFilter from '../components/SearchAndFilter'
import ThemeToggle from '../components/ThemeToggle'

function AdminDashboard() {
  const [tasks, setTasks] = useState([])
  const [filteredTasks, setFilteredTasks] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [students, setStudents] = useState([])
  const [newTask, setNewTask] = useState({ 
    title: '', 
    description: '', 
    deadline: '',
    priority: 'Medium',
    assignedTo: []
  })
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('tasks')
  const [searchTerm, setSearchTerm] = useState('')
  const [filters, setFilters] = useState({
    priority: '',
    status: ''
  })
  const [selectedSubmission, setSelectedSubmission] = useState(null)
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [studentSubmissions, setStudentSubmissions] = useState([])
  const [reviewData, setReviewData] = useState({
    status: 'Approved',
    score: '',
    feedback: ''
  })
  const navigate = useNavigate()

  const toggleStudentAssignment = (roll) => {
    const rollStr = String(roll)
    const current = new Set(newTask.assignedTo.map(String))
    if (current.has(rollStr)) {
      current.delete(rollStr)
    } else {
      current.add(rollStr)
    }
    setNewTask({ ...newTask, assignedTo: Array.from(current) })
  }

  const toggleSelectAllStudents = () => {
    if (newTask.assignedTo.length === students.length) {
      setNewTask({ ...newTask, assignedTo: [] })
    } else {
      const allRolls = students.map(s => String(s.studentId))
      setNewTask({ ...newTask, assignedTo: allRolls })
    }
  }

  // Check authentication
  useEffect(() => {
    const token = localStorage.getItem('token')
    const user = JSON.parse(localStorage.getItem('user') || '{}')
    
    if (!token || user.role !== 'admin') {
      navigate('/login')
      return
    }
    
    fetchData()
  }, [navigate])

  const fetchData = async () => {
    await Promise.all([
      fetchStudents(),
      fetchTasks(),
      fetchSubmissions()
    ])
  }

  const fetchStudents = async () => {
    try {
      const response = await fetch(api.students, {
        headers: api.getHeaders()
      })
      const data = await response.json()
      setStudents(data)
    } catch (error) {
      console.error('Error fetching students:', error)
    }
  }

  const fetchTasks = async () => {
    try {
      const response = await fetch(api.tasks, {
        headers: api.getHeaders()
      })
      const data = await response.json()
      setTasks(data)
      setFilteredTasks(data)
    } catch (error) {
      console.error('Error fetching tasks:', error)
    }
  }

  const fetchSubmissions = async () => {
    try {
      const response = await fetch(api.submissions, {
        headers: api.getHeaders()
      })
      const data = await response.json()
      setSubmissions(data)
    } catch (error) {
      console.error('Error fetching submissions:', error)
    }
  }

  const fetchStudentSubmissions = async (studentId) => {
    try {
      const response = await fetch(`/api/submissions?studentId=${encodeURIComponent(studentId)}`, {
        headers: api.getHeaders()
      })
      const data = await response.json()
      setStudentSubmissions(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error('Error fetching student submissions:', error)
    }
  }

  // Quiz UI removed per request

  const createTask = async (e) => {
    e.preventDefault()
    if (!newTask.title.trim() || !newTask.description.trim() || !newTask.deadline || newTask.assignedTo.length === 0) {
      alert('Please fill title, description, deadline and select at least one student')
      return
    }

    setLoading(true)
    try {
      // Build payload without empty strings for optional fields
      const payload = {
        title: newTask.title.trim(),
        description: newTask.description.trim(),
        deadline: newTask.deadline,
        priority: newTask.priority,
        assignedTo: newTask.assignedTo,
      }

      const response = await fetch(api.tasks, {
        method: 'POST',
        headers: api.getHeaders(),
        body: JSON.stringify(payload)
      })
      
      if (response.ok) {
        setNewTask({ title: '', description: '', deadline: '', priority: 'Medium', assignedTo: [] })
        fetchTasks()
        alert('Task created and assigned successfully!')
      } else {
        let message = 'Failed to create task'
        try {
          const errorData = await response.json()
          if (errorData && errorData.error) message = errorData.error
        } catch {}
        alert(message)
      }
    } catch (error) {
      console.error('Error creating task:', error)
      alert('Error creating task')
    } finally {
      setLoading(false)
    }
  }

  // Quiz creation removed per request

  const reviewSubmission = async (e) => {
    e.preventDefault()
    if (!selectedSubmission || !reviewData.status) return

    setLoading(true)
    try {
      const response = await fetch(`/api/submissions/${selectedSubmission.id}/review`, {
        method: 'PUT',
        headers: api.getHeaders(),
        body: JSON.stringify(reviewData)
      })
      
      if (response.ok) {
        setSelectedSubmission(null)
        setReviewData({ status: 'Approved', score: '', feedback: '' })
        fetchSubmissions()
        alert('Submission reviewed successfully!')
      } else {
        const errorData = await response.json()
        alert(errorData.error || 'Failed to review submission')
      }
    } catch (error) {
      console.error('Error reviewing submission:', error)
      alert('Error reviewing submission')
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = (term) => {
    setSearchTerm(term)
    applyFilters(term, filters)
  }

  const handleFilterChange = (filterType, value) => {
    const newFilters = { ...filters, [filterType]: value }
    setFilters(newFilters)
    applyFilters(searchTerm, newFilters)
  }

  const handleStudentClick = async (student) => {
    setSelectedStudent(student)
    // Prefer filtering by roll since /api/students doesn't include _id in the list
    try {
      const response = await fetch(`/api/submissions?studentRoll=${encodeURIComponent(student.studentId)}`, {
        headers: api.getHeaders()
      })
      const data = await response.json()
      setStudentSubmissions(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error('Error fetching student submissions:', error)
      setStudentSubmissions([])
    }
  }

  const downloadFile = async (filePath, fileName) => {
    try {
      const baseName = (filePath || '').split(/[\\/]/).pop()
      const response = await fetch(`http://localhost:4000/api/files/download/${encodeURIComponent(baseName || '')}` , {
        headers: api.getHeaders()
      })
      
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = fileName
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } else {
        alert('Error downloading file')
      }
    } catch (error) {
      console.error('Error downloading file:', error)
      alert('Error downloading file')
    }
  }

  const applyFilters = (term, currentFilters) => {
    let filtered = [...tasks]

    // Apply search term
    if (term) {
      filtered = filtered.filter(task =>
        task.title.toLowerCase().includes(term.toLowerCase()) ||
        task.description.toLowerCase().includes(term.toLowerCase())
      )
    }

    // Apply priority filter
    if (currentFilters.priority) {
      filtered = filtered.filter(task => task.priority === currentFilters.priority)
    }

    setFilteredTasks(filtered)
  }

  // Update filtered tasks when tasks, search, or filters change
  useEffect(() => {
    applyFilters(searchTerm, filters)
  }, [tasks, searchTerm, filters])

  const logout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    navigate('/login')
  }

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getPriorityClass = (priority) => {
    switch (priority) {
      case 'Critical': return 'priority-critical'
      case 'High': return 'priority-high'
      case 'Medium': return 'priority-medium'
      case 'Low': return 'priority-low'
      default: return 'priority-medium'
    }
  }

  // Compute per-task progress from actual submissions
  const getTaskSubmissionStats = (task) => {
    const totalAssigned = task.assignedTo?.length || 0
    const taskSubs = submissions.filter(s => String(s.taskId?._id || s.taskId?.id || s.taskId) === String(task.id))
    const approved = taskSubs.filter(s => s.status === 'Approved').length
    const pending = taskSubs.filter(s => s.status === 'Pending' || s.status === 'Needs Improvement' || s.status === 'Submitted').length
    const submitted = taskSubs.length
    const notSubmitted = Math.max(totalAssigned - submitted, 0)
    return { totalAssigned, submitted, approved, pending, notSubmitted }
  }

  return (
    <div className="admin-dashboard">
      <header className="dashboard-header">
        <h1>📚 Admin</h1>
        <div className="header-actions">
          <ThemeToggle />
          <NotificationSystem />
          <span>Welcome, {JSON.parse(localStorage.getItem('user') || '{}').firstName}</span>
          <button onClick={() => navigate('/profile')} className="btn btn-secondary">Profile</button>
          <button onClick={logout} className="btn btn-secondary">Logout</button>
        </div>
      </header>

      <nav className="dashboard-nav">
        <button 
          className={activeTab === 'tasks' ? 'active' : ''}
          onClick={() => setActiveTab('tasks')}
        >
          📋 Tasks
        </button>
        <button 
          className={activeTab === 'submissions' ? 'active' : ''}
          onClick={() => setActiveTab('submissions')}
        >
          📝 Submissions ({submissions.length})
        </button>
        <button 
          className={activeTab === 'students' ? 'active' : ''}
          onClick={() => setActiveTab('students')}
        >
          👨‍🎓 Students ({students.length})
        </button>
      </nav>

      <div className="dashboard-content">
        {activeTab === 'tasks' && (
          <div className="tasks-section">
            <h2>📝 Task Management</h2>
            
            <SearchAndFilter
              onSearch={handleSearch}
              onFilterChange={handleFilterChange}
              categories={['Low', 'Medium', 'High', 'Critical']}
              showStatusFilter={false}
            />
            
            <div className="card">
              <h3>Create New Task</h3>
              <form onSubmit={createTask}>
                <div className="form-row">
                  <div className="form-group">
                    <label>Title</label>
                    <input
                      type="text"
                      value={newTask.title}
                      onChange={(e) => setNewTask({...newTask, title: e.target.value})}
                      placeholder="Enter task title"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Priority</label>
                    <select
                      value={newTask.priority}
                      onChange={(e) => setNewTask({...newTask, priority: e.target.value})}
                    >
                      <option value="Low">🟢 Low</option>
                      <option value="Medium">🟡 Medium</option>
                      <option value="High">🟠 High</option>
                      <option value="Critical">🔴 Critical</option>
                    </select>
                  </div>
                </div>
                
                <div className="form-group">
                  <label>Description</label>
                  <textarea
                    value={newTask.description}
                    onChange={(e) => setNewTask({...newTask, description: e.target.value})}
                    placeholder="Enter task description"
                    rows="4"
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label>Deadline</label>
                  <input
                    type="datetime-local"
                    value={newTask.deadline}
                    onChange={(e) => setNewTask({...newTask, deadline: e.target.value})}
                    required
                  />
                </div>

                {/* Regular tasks do not have start/end times */}
              
                <div className="form-group">
                  <label>Assign To Students</label>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <small>Selected: {newTask.assignedTo.length} / {students.length}</small>
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={toggleSelectAllStudents}
                    >
                      {newTask.assignedTo.length === students.length ? 'Unselect All' : 'Select All'}
                    </button>
                  </div>
                  <div className="student-assignment-grid">
                    {students.length === 0 && (
                      <div style={{ color: '#c62828' }}>
                        No students loaded. Ensure backend is running and seeding completed.
                      </div>
                    )}
                    {students.map(student => {
                      const roll = String(student.studentId)
                      const isSelected = newTask.assignedTo.map(String).includes(roll)
                      return (
                        <label
                          key={roll}
                          className={`student-chip ${isSelected ? 'selected' : ''}`}
                          onClick={(e) => {
                            if (e.target && e.target.tagName.toLowerCase() !== 'input') {
                              toggleStudentAssignment(roll)
                            }
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleStudentAssignment(roll)}
                          />
                          <span>{roll} - {student.firstName} {student.lastName}</span>
                        </label>
                      )
                    })}
                  </div>
                  <small>Selected: {newTask.assignedTo.length} students</small>
                </div>
                
                <button type="submit" className="btn btn-primary" disabled={loading || newTask.assignedTo.length === 0}>
                  {loading ? 'Creating...' : 'Create & Assign Task'}
                </button>
              </form>
            </div>

            {/* Quiz/Test UI removed per request */}

            <div className="card">
              <h3>📊 All Tasks ({filteredTasks.length})</h3>
              {filteredTasks.length === 0 ? (
                <p>No tasks created yet.</p>
              ) : (
                <div className="task-list">
                  {filteredTasks.map(task => {
                    const progress = getTaskSubmissionStats(task)
                    const isOverdue = new Date(task.deadline) < new Date()
                    
                    return (
                      <div key={task.id} className={`task-item ${isOverdue ? 'overdue' : ''}`}>
                        <div className="task-header">
                          <div className="task-title-section">
                            <h4>Task: {task.title}</h4>
                            <div className="task-badges">
                              <span className={`priority-badge ${getPriorityClass(task.priority)}`}>
                                {task.priority}
                              </span>
                              {isOverdue && <span className="overdue-badge">⚠️ Overdue</span>}
                            </div>
                          </div>
                          <div className="task-meta">
                            <span>📅 Due: {formatDate(task.deadline)}</span>
                            <span>👥 Assigned: {progress.totalAssigned} students</span>
                            <span>
                              📊 Progress: {progress.completed}/{progress.totalAssigned} completed · {progress.pending} pending · {progress.notSubmitted} not submitted
                            </span>
                          </div>
                        </div>
                        
                        <p>{task.description}</p>
                        
                        <div className="progress-section">
                          <div className="progress-stats">
                            <div className="progress-item completed">
                              <span className="count">{progress.submitted}</span>
                              <span className="label">✅ Submitted</span>
                            </div>
                            <div className="progress-item in-progress">
                              <span className="count">{progress.approved}</span>
                              <span className="label">🎯 Approved</span>
                            </div>
                            <div className="progress-item not-started">
                              <span className="count">{progress.notSubmitted}</span>
                              <span className="label">⏳ Not Submitted</span>
                            </div>
                          </div>
                          
                          <div className="progress-bar">
                            <div 
                              className="progress-fill" 
                              style={{ width: `${progress.totalAssigned > 0 ? (progress.submitted / progress.totalAssigned) * 100 : 0}%` }}
                            ></div>
                          </div>
                          <div className="progress-text">
                            {progress.submitted}/{progress.totalAssigned} submitted ({progress.totalAssigned > 0 ? Math.round((progress.submitted / progress.totalAssigned) * 100) : 0}%) · {progress.approved} approved · {progress.notSubmitted} not submitted
                          </div>
                        </div>
                        
                        <div className="assigned-students">
                          <strong>Assigned Students:</strong>
                          <div className="student-list">
                            {task.assignedTo?.map((assigned) => {
                              const roll = typeof assigned === 'string' ? assigned : assigned.studentId
                              const student = typeof assigned === 'object' ? assigned : students.find(s => s.studentId === roll)
                              const sub = submissions.find(s => String(s.taskId?._id || s.taskId?.id || s.taskId) === String(task.id) && s.studentId?.studentId === roll)
                              const status = sub ? (sub.status === 'Approved' ? 'approved' : 'in-progress') : 'pending'
                              return (
                                <span key={roll} className={`student-status ${status}`}>
                                  {student ? `${student.firstName} ${student.lastName}` : roll}
                                  <span className="status-indicator">
                                    {status === 'approved' ? '✅' : status === 'in-progress' ? '🔄' : '⏳'}
                                  </span>
                                </span>
                              )
                            })}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'submissions' && (
          <div className="submissions-section">
            <h2>📝 All Submissions ({submissions.length})</h2>
            {submissions.length === 0 ? (
              <p>No submissions yet.</p>
            ) : (
              <div className="submission-list">
                {submissions.map(submission => (
                  <div key={submission.id} className="submission-item">
                    <div className="submission-header">
                      <h4>{submission.taskId?.title}</h4>
                      <div className={`status ${submission.status?.toLowerCase()}`}>
                        {submission.status}
                        {submission.score !== null && ` - ${submission.score}/100`}
                      </div>
                    </div>
                    
                    <div className="submission-details">
                      <p><strong>Student:</strong> {submission.studentId?.firstName} {submission.studentId?.lastName} ({submission.studentId?.studentId})</p>
                      <p><strong>Submitted:</strong> {formatDate(submission.submittedAt)}</p>
                      {submission.reviewedAt && (
                        <p><strong>Reviewed:</strong> {formatDate(submission.reviewedAt)}</p>
                      )}
                    </div>
                    
                    {submission.code && (
                      <div className="code-submission">
                        <h5>Code Submission:</h5>
                        <pre>{submission.code}</pre>
                      </div>
                    )}
                    
                    {submission.fileName && (
                      <div className="file-submission">
                        <h5>File Submission:</h5>
                        <p><strong>File:</strong> {submission.fileName}</p>
                        <a href={`/uploads/${submission.filePath?.split('/').pop()}`} target="_blank" rel="noopener noreferrer">
                          Download File
                        </a>
                      </div>
                    )}
                    
                    {submission.feedback && (
                      <div className="feedback">
                        <h5>Feedback:</h5>
                        <p>{submission.feedback}</p>
                      </div>
                    )}
                    
                    {submission.status === 'Pending' && (
                      <div className="submission-actions">
                        <button 
                          className="btn btn-primary"
                          onClick={() => setSelectedSubmission(submission)}
                        >
                          Review Submission
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'students' && (
          <div className="students-section">
            <h2>👥 All Students ({students.length})</h2>
            
            {!selectedStudent ? (
              <div className="students-grid">
                {students.map(student => (
                  <div 
                    key={student.studentId} 
                    className="student-card clickable"
                    onClick={() => handleStudentClick(student)}
                  >
                    <div className="student-info">
                      <div className="student-avatar">
                        {student.firstName?.[0]}{student.lastName?.[0]}
                      </div>
                      <div>
                        <h4>{student.firstName} {student.lastName}</h4>
                        <p className="student-id">{student.studentId}</p>
                        <p className="student-email">{student.email}</p>
                      </div>
                    </div>
                    <div className="student-stats">
                      <span>Click to view work</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="student-details">
                <div className="student-header">
                  <button 
                    className="btn btn-secondary"
                    onClick={() => setSelectedStudent(null)}
                  >
                    ← Back to Students
                  </button>
                  <h3>{selectedStudent.firstName} {selectedStudent.lastName}</h3>
                  <p className="student-id">{selectedStudent.studentId}</p>
                </div>

                <div className="student-work-section">
                  <h4>📝 Student Work ({studentSubmissions.length} submissions)</h4>
                  
                  {studentSubmissions.length === 0 ? (
                    <p>No submissions yet.</p>
                  ) : (
                    <div className="submission-list">
                      {studentSubmissions.map(submission => (
                        <div key={submission.id} className="submission-item">
                          <div className="submission-header">
                            <h5>{submission.taskId?.title}</h5>
                            <div className={`status ${submission.status?.toLowerCase()}`}>
                              {submission.status}
                              {submission.score !== null && ` - ${submission.score}/100`}
                            </div>
                          </div>
                          
                          <div className="submission-details">
                            <p><strong>Submitted:</strong> {formatDate(submission.submittedAt)}</p>
                            {submission.reviewedAt && (
                              <p><strong>Reviewed:</strong> {formatDate(submission.reviewedAt)}</p>
                            )}
                          </div>
                          
                          {submission.code && (
                            <div className="code-submission">
                              <h6>Code Submission:</h6>
                              <pre>{submission.code}</pre>
                            </div>
                          )}
                          
                          {submission.fileName && (
                            <div className="file-submission">
                              <h6>File Submission:</h6>
                              <p><strong>File:</strong> {submission.fileName}</p>
                              <button 
                                className="btn btn-primary"
                                onClick={() => downloadFile(submission.filePath, submission.fileName)}
                              >
                                📥 Download File
                              </button>
                            </div>
                          )}
                          
                          {submission.feedback && (
                            <div className="feedback">
                              <h6>Feedback:</h6>
                              <p>{submission.feedback}</p>
                            </div>
                          )}
                          
                          {submission.status === 'Pending' && (
                            <div className="submission-actions">
                              <button 
                                className="btn btn-primary"
                                onClick={() => setSelectedSubmission(submission)}
                              >
                                Review Submission
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Submission Review Modal */}
      {selectedSubmission && (
        <div className="modal-overlay">
          <div className="modal">
            <h3>Review Submission: {selectedSubmission.taskId?.title}</h3>
            <div className="submission-preview">
              <p><strong>Student:</strong> {selectedSubmission.studentId?.firstName} {selectedSubmission.studentId?.lastName}</p>
              <p><strong>Submitted:</strong> {formatDate(selectedSubmission.submittedAt)}</p>
              
              {selectedSubmission.code && (
                <div className="code-submission">
                  <h5>Code Submission:</h5>
                  <pre>{selectedSubmission.code}</pre>
                </div>
              )}
              
              {selectedSubmission.fileName && (
                <div className="file-submission">
                  <h5>File Submission:</h5>
                  <p><strong>File:</strong> {selectedSubmission.fileName}</p>
                  <button 
                    className="btn btn-primary"
                    onClick={() => downloadFile(selectedSubmission.filePath, selectedSubmission.fileName)}
                  >
                    📥 Download File
                  </button>
                </div>
              )}
            </div>
            
            <form onSubmit={reviewSubmission}>
              <div className="form-group">
                <label>Status</label>
                <select
                  value={reviewData.status}
                  onChange={(e) => setReviewData({...reviewData, status: e.target.value})}
                  required
                >
                  <option value="Approved">✅ Approved</option>
                  <option value="Needs Improvement">⚠️ Needs Improvement</option>
                  <option value="Rejected">❌ Rejected</option>
                </select>
              </div>
              
              <div className="form-group">
                <label>Score (0-100)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={reviewData.score}
                  onChange={(e) => setReviewData({...reviewData, score: e.target.value})}
                  placeholder="Enter score"
                />
              </div>
              
              <div className="form-group">
                <label>Feedback</label>
                <textarea
                  value={reviewData.feedback}
                  onChange={(e) => setReviewData({...reviewData, feedback: e.target.value})}
                  placeholder="Enter feedback for the student..."
                  rows="4"
                />
              </div>
              
              <div className="modal-actions">
                <button 
                  type="submit" 
                  className="btn btn-primary" 
                  disabled={loading}
                >
                  {loading ? 'Reviewing...' : 'Submit Review'}
                </button>
                <button 
                  type="button" 
                  className="btn btn-secondary"
                  onClick={() => {
                    setSelectedSubmission(null)
                    setReviewData({ status: 'Approved', score: '', feedback: '' })
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminDashboard