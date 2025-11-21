import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../config/api'
import NotificationSystem from '../components/NotificationSystem'
import ProgressTracker from '../components/ProgressTracker'
import SearchAndFilter from '../components/SearchAndFilter'
import ThemeToggle from '../components/ThemeToggle'

function StudentDashboard() {
  const [tasks, setTasks] = useState([])
  const [filteredTasks, setFilteredTasks] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [selectedTask, setSelectedTask] = useState(null)
  const [submissionData, setSubmissionData] = useState({
    code: '',
    file: null
  })
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('tasks')
  const [searchTerm, setSearchTerm] = useState('')
  const [filters, setFilters] = useState({
    priority: '',
    status: ''
  })
  const [stats, setStats] = useState({
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    overdueTasks: 0
  })
  const navigate = useNavigate()

  // Check authentication
  useEffect(() => {
    const token = localStorage.getItem('token')
    const user = JSON.parse(localStorage.getItem('user') || '{}')
    
    if (!token || user.role !== 'student') {
      navigate('/login')
      return
    }
    
    fetchData()
  }, [navigate])

  const fetchData = async () => {
    await Promise.all([
      fetchTasks(),
      fetchSubmissions()
    ])
    // stats will recompute in the effect below when state updates land
  }

  const calculateStats = () => {
    const now = new Date()
    const totalTasks = tasks.length
    const completedTasks = submissions.filter(s => s.status === 'Approved').length
    const pendingTasks = submissions.filter(s => s.status === 'Pending' || s.status === 'Submitted' || s.status === 'Needs Improvement').length
    const overdueTasks = tasks.filter(task => {
      const end = new Date(task.deadline)
      const taskIdStr = String(task.id)
      const hasApproved = submissions.some(s => String(s.taskId?._id || s.taskId?.id || s.taskId) === taskIdStr && s.status === 'Approved')
      return end < now && !hasApproved
    }).length

    setStats({
      totalTasks,
      completedTasks,
      pendingTasks,
      overdueTasks
    })
  }

  // Recalculate stats whenever tasks or submissions change
  useEffect(() => {
    calculateStats()
  }, [tasks, submissions])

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
      const response = await fetch(api.mySubmissions, {
        headers: api.getHeaders()
      })
      const data = await response.json()
      setSubmissions(data)
    } catch (error) {
      console.error('Error fetching submissions:', error)
    }
  }

  const submitSolution = async (e) => {
    e.preventDefault()
    if (!selectedTask || (!submissionData.code.trim() && !submissionData.file)) return

    setLoading(true)
    try {
      const formData = new FormData()
      formData.append('taskId', selectedTask.id)
      
      if (submissionData.code.trim()) {
        formData.append('code', submissionData.code)
      }
      
      if (submissionData.file) {
        formData.append('file', submissionData.file)
      }

      const response = await fetch(api.submissions, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      })
      
      if (response.ok) {
        setSelectedTask(null)
        setSubmissionData({ code: '', file: null })
        await fetchSubmissions()
        // Recompute stats after fresh submissions load
        calculateStats()
        alert('Solution submitted successfully!')
      } else {
        const errorData = await response.json()
        alert(errorData.error || 'Failed to submit solution')
      }
    } catch (error) {
      console.error('Error submitting solution:', error)
      alert('Error submitting solution')
    } finally {
      setLoading(false)
    }
  }

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    setSubmissionData({ ...submissionData, file })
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

  const downloadFile = async (filePath, fileName) => {
    try {
      const baseName = (filePath || '').split(/[\\/]/).pop()
      const response = await fetch(`http://localhost:4000/api/files/download/${baseName}`, {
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

  const viewFile = async (filePath, fileName) => {
    try {
      const baseName = (filePath || '').split(/[\\/]/).pop()
      const response = await fetch(`http://localhost:4000/api/files/view/${baseName}`, {
        headers: api.getHeaders()
      })
      
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        window.open(url, '_blank')
      } else {
        alert('Error viewing file')
      }
    } catch (error) {
      console.error('Error viewing file:', error)
      alert('Error viewing file')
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

    // Apply status filter
    if (currentFilters.status) {
      filtered = filtered.filter(task => {
        const submission = submissions.find(s => s.taskId.id === task.id)
        if (currentFilters.status === 'completed') {
          return submission && submission.status === 'Approved'
        } else if (currentFilters.status === 'pending') {
          return submission && submission.status === 'Pending'
        } else if (currentFilters.status === 'not-submitted') {
          return !submission
        }
        return true
      })
    }

    setFilteredTasks(filtered)
  }

  // Update filtered tasks when tasks change
  useEffect(() => {
    applyFilters(searchTerm, filters)
  }, [tasks])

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

  const getStatusClass = (status) => {
    switch (status) {
      case 'Approved': return 'status-approved'
      case 'Pending': return 'status-pending'
      case 'Needs Improvement': return 'status-needs-improvement'
      case 'Rejected': return 'status-rejected'
      default: return 'status-pending'
    }
  }

  const getSubmissionStatus = (taskId) => {
    const submission = submissions.find(s => s.taskId.id === taskId)
    return submission
  }

  const isTaskPastDeadline = (deadline) => {
    return new Date() > new Date(deadline)
  }

  const user = JSON.parse(localStorage.getItem('user') || '{}')

  return (
    <div className="student-dashboard">
      <header className="dashboard-header">
        <h1>🎓 Student Dashboard</h1>
        <div className="header-actions">
          <ThemeToggle />
          <NotificationSystem />
          <span>Welcome, {user.firstName} {user.lastName}</span>
          <span className="student-id">ID: {user.studentId}</span>
          <button onClick={() => navigate('/profile')} className="btn btn-secondary">Profile</button>
          <button onClick={logout} className="btn btn-secondary">Logout</button>
        </div>
      </header>

      {/* Stats Overview */}
      <div className="stats-grid">
        <div className="stat-card">
          <h3>{stats.totalTasks}</h3>
          <p>Total Tasks</p>
        </div>
        <div className="stat-card">
          <h3>{stats.completedTasks}</h3>
          <p>Completed</p>
        </div>
        <div className="stat-card">
          <h3>{stats.pendingTasks}</h3>
          <p>Pending Review</p>
        </div>
        <div className="stat-card">
          <h3>{stats.overdueTasks}</h3>
          <p>Overdue</p>
        </div>
      </div>

      <nav className="dashboard-nav">
        <button 
          className={activeTab === 'tasks' ? 'active' : ''}
          onClick={() => setActiveTab('tasks')}
        >
          📋 Available Tasks
        </button>
        <button 
          className={activeTab === 'submissions' ? 'active' : ''}
          onClick={() => setActiveTab('submissions')}
        >
          📝 My Submissions ({submissions.length})
        </button>
      </nav>

      <div className="dashboard-content">
        {activeTab === 'tasks' && (
          <div className="tasks-section">
            <h2>Available Tasks</h2>
            
            <SearchAndFilter
              onSearch={handleSearch}
              onFilterChange={handleFilterChange}
              categories={['Low', 'Medium', 'High', 'Critical']}
              showStatusFilter={true}
            />
            
            {filteredTasks.length === 0 ? (
              <p>{tasks.length === 0 ? 'No tasks available at the moment.' : 'No tasks match your search criteria.'}</p>
            ) : (
              <div className="task-list">
                {filteredTasks.map(task => {
                  const submission = getSubmissionStatus(task.id)
                  const now = new Date()
                  const startAt = task.startAt ? new Date(task.startAt) : null
                  const endAt = task.endAt ? new Date(task.endAt) : new Date(task.deadline)
                  const beforeStart = startAt && now < startAt
                  const afterEnd = now > endAt
                  
                  return (
                    <div key={task.id} className="task-item">
                      <div className="task-header">
                        <div className="task-title-section">
                          <h3>{task.title}</h3>
                          <div className="task-badges">
                            <span className={`difficulty-badge ${task.difficulty?.toLowerCase()}`}>
                              {task.difficulty}
                            </span>
                            <span className="category-badge">{task.category}</span>
                            {task.estimatedHours && (
                              <span className="time-badge">⏱️ {task.estimatedHours}h</span>
                            )}
                          </div>
                        </div>
                        <div className="task-meta">
                          <span>Deadline: {formatDate(endAt)}</span>
                          {beforeStart && (
                            <span className="deadline-passed" style={{ marginLeft: '8px' }}>Opens at {formatDate(startAt)}</span>
                          )}
                          {!beforeStart && afterEnd && (
                            <span className="deadline-passed" style={{ marginLeft: '8px' }}>Closed</span>
                          )}
                        </div>
                      </div>
                      
                      <p>{task.description}</p>
                      
                      {task.tags && task.tags.length > 0 && (
                        <div className="task-tags">
                          <strong>Tags:</strong>
                          {task.tags.map((tag, index) => (
                            <span key={index} className="tag">{tag}</span>
                          ))}
                        </div>
                      )}
                      
                      {submission ? (
                        <div className="submission-status">
                          <div className={`status ${getStatusClass(submission.status)}`}>
                            {submission.status}
                            {submission.score !== null && ` - Score: ${submission.score}/100`}
                          </div>
                          <p><small>Submitted: {formatDate(submission.submittedAt)}</small></p>
                          {submission.feedback && (
                            <div className="feedback">
                              <strong>Feedback:</strong> {submission.feedback}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="task-actions">
                          {beforeStart && (
                            <button className="btn btn-disabled" disabled>
                              Opens at {formatDate(startAt)}
                            </button>
                          )}
                          {!beforeStart && afterEnd && (
                            <button className="btn btn-disabled" disabled>
                              Closed at {formatDate(endAt)}
                            </button>
                          )}
                          {!beforeStart && !afterEnd && (
                            <button 
                              className="btn btn-primary"
                              onClick={() => setSelectedTask(task)}
                            >
                              Submit Solution
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'submissions' && (
          <div className="submissions-section">
            <h2>My Submissions</h2>
            {submissions.length === 0 ? (
              <p>No submissions yet.</p>
            ) : (
              <div className="submission-list">
                {submissions.map(submission => (
                  <div key={submission.id} className="submission-item">
                    <div className="submission-header">
                      <h4>{submission.taskId?.title}</h4>
                      <div className={`status ${getStatusClass(submission.status)}`}>
                        {submission.status}
                        {submission.score !== null && ` - ${submission.score}/100`}
                      </div>
                    </div>
                    
                    <div className="submission-details">
                      <p><strong>Submitted:</strong> {formatDate(submission.submittedAt)}</p>
                      {submission.reviewedAt && (
                        <p><strong>Reviewed:</strong> {formatDate(submission.reviewedAt)}</p>
                      )}
                      {submission.reviewedBy && (
                        <p><strong>Reviewed by:</strong> {submission.reviewedBy.firstName} {submission.reviewedBy.lastName}</p>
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
                        <div className="file-actions">
                          <button 
                            className="btn btn-primary"
                            onClick={() => downloadFile(submission.filePath, submission.fileName)}
                          >
                            📥 Download File
                          </button>
                          <button 
                            className="btn btn-secondary"
                            onClick={() => viewFile(submission.filePath, submission.fileName)}
                          >
                            👁️ View File
                          </button>
                        </div>
                      </div>
                    )}
                    
                    {submission.feedback && (
                      <div className="feedback">
                        <h5>Feedback:</h5>
                        <p>{submission.feedback}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Submission Modal */}
      {selectedTask && (
        <div className="modal-overlay">
          <div className="modal">
            <h3>Submit Solution for: {selectedTask.title}</h3>
            <form onSubmit={submitSolution}>
              <div className="form-group">
                <label>Code Solution (Optional)</label>
                <textarea
                  value={submissionData.code}
                  onChange={(e) => setSubmissionData({...submissionData, code: e.target.value})}
                  placeholder="Enter your code solution here..."
                  rows="10"
                />
              </div>
              
              <div className="form-group">
                <label>Upload File (Optional)</label>
                <input
                  type="file"
                  onChange={handleFileChange}
                  accept=".txt,.js,.py,.java,.cpp,.c,.html,.css,.json,.pdf,.jpg,.jpeg,.png,.gif"
                />
                <small>Accepted formats: Code files, documents, images (max 10MB)</small>
              </div>
              
              <div className="form-group">
                <p><strong>Note:</strong> You can submit either code, a file, or both. You can only submit once per task.</p>
              </div>
              
              <div className="modal-actions">
                <button 
                  type="submit" 
                  className="btn btn-primary" 
                  disabled={loading || (!submissionData.code.trim() && !submissionData.file)}
                >
                  {loading ? 'Submitting...' : 'Submit Solution'}
                </button>
                <button 
                  type="button" 
                  className="btn btn-secondary"
                  onClick={() => {
                    setSelectedTask(null)
                    setSubmissionData({ code: '', file: null })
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

export default StudentDashboard
