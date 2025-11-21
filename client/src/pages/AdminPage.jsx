import React, { useState, useEffect } from 'react'

function AdminPage() {
  const [tasks, setTasks] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [newTask, setNewTask] = useState({ title: '', description: '' })
  const [loading, setLoading] = useState(false)

  // Fetch tasks and submissions
  useEffect(() => {
    fetchTasks()
    fetchSubmissions()
  }, [])

  const fetchTasks = async () => {
    try {
      const response = await fetch('/api/tasks')
      const data = await response.json()
      setTasks(data)
    } catch (error) {
      console.error('Error fetching tasks:', error)
    }
  }

  const fetchSubmissions = async () => {
    try {
      const response = await fetch('/api/submissions')
      const data = await response.json()
      setSubmissions(data)
    } catch (error) {
      console.error('Error fetching submissions:', error)
    }
  }

  const createTask = async (e) => {
    e.preventDefault()
    if (!newTask.title.trim() || !newTask.description.trim()) return

    setLoading(true)
    try {
      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newTask)
      })
      
      if (response.ok) {
        setNewTask({ title: '', description: '' })
        fetchTasks()
      }
    } catch (error) {
      console.error('Error creating task:', error)
    } finally {
      setLoading(false)
    }
  }

  const gradeSubmission = async (submissionId, score) => {
    try {
      const response = await fetch(`/api/submissions/${submissionId}/grade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ score })
      })
      
      if (response.ok) {
        fetchSubmissions()
      }
    } catch (error) {
      console.error('Error grading submission:', error)
    }
  }

  const getTaskTitle = (taskId) => {
    const task = tasks.find(t => t.id === taskId)
    return task ? task.title : 'Unknown Task'
  }

  return (
    <div>
      <h1>Admin Dashboard</h1>
      
      {/* Create Task Form */}
      <div className="card">
        <h2>Create New Task</h2>
        <form onSubmit={createTask}>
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
            <label>Description</label>
            <textarea
              value={newTask.description}
              onChange={(e) => setNewTask({...newTask, description: e.target.value})}
              placeholder="Enter task description"
              required
            />
          </div>
          <button type="submit" className="btn" disabled={loading}>
            {loading ? 'Creating...' : 'Create Task'}
          </button>
        </form>
      </div>

      {/* All Submissions */}
      <div className="card">
        <h2>All Submissions</h2>
        {submissions.length === 0 ? (
          <p>No submissions yet.</p>
        ) : (
          <div>
            {submissions.map(submission => (
              <div key={submission.id} className="submission-item">
                <h4>{getTaskTitle(submission.taskId)}</h4>
                <div className={`status ${submission.status.toLowerCase()}`}>
                  {submission.status}
                  {submission.score !== null && ` - Score: ${submission.score}`}
                </div>
                <p><strong>Student ID:</strong> {submission.studentId}</p>
                <p><strong>Submitted:</strong> {new Date(submission.createdAt).toLocaleString()}</p>
                <div className="code-block">{submission.code}</div>
                {submission.status === 'Submitted' && (
                  <div>
                    <label>Grade (0-100): </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          const score = parseInt(e.target.value)
                          if (!isNaN(score) && score >= 0 && score <= 100) {
                            gradeSubmission(submission.id, score)
                            e.target.value = ''
                          }
                        }
                      }}
                      placeholder="Enter score and press Enter"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default AdminPage
