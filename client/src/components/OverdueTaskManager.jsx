import React, { useState, useEffect } from 'react'
import api from '../config/api'

function OverdueTaskManager() {
  const [overdueTasks, setOverdueTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [extendingTask, setExtendingTask] = useState(null)
  const [newDeadline, setNewDeadline] = useState('')

  useEffect(() => {
    fetchOverdueTasks()
  }, [])

  const fetchOverdueTasks = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/tasks/overdue', {
        headers: api.getHeaders()
      })
      
      if (response.ok) {
        const data = await response.json()
        setOverdueTasks(data)
      } else {
        setError('Failed to fetch overdue tasks')
      }
    } catch (error) {
      console.error('Error fetching overdue tasks:', error)
      setError('Error fetching overdue tasks')
    } finally {
      setLoading(false)
    }
  }

  const extendDeadline = async (taskId) => {
    if (!newDeadline) return

    try {
      const response = await fetch(`/api/tasks/${taskId}/extend-deadline`, {
        method: 'PUT',
        headers: api.getHeaders(),
        body: JSON.stringify({ deadline: newDeadline })
      })
      
      if (response.ok) {
        setNewDeadline('')
        setExtendingTask(null)
        fetchOverdueTasks()
        alert('Deadline extended successfully!')
      } else {
        const errorData = await response.json()
        alert(errorData.error || 'Failed to extend deadline')
      }
    } catch (error) {
      console.error('Error extending deadline:', error)
      alert('Error extending deadline')
    }
  }

  const sendReminder = async (taskId) => {
    try {
      const response = await fetch(`/api/tasks/${taskId}/send-reminder`, {
        method: 'POST',
        headers: api.getHeaders()
      })
      
      if (response.ok) {
        alert('Reminder sent successfully!')
      } else {
        const errorData = await response.json()
        alert(errorData.error || 'Failed to send reminder')
      }
    } catch (error) {
      console.error('Error sending reminder:', error)
      alert('Error sending reminder')
    }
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

  const getDaysOverdue = (deadline) => {
    const now = new Date()
    const deadlineDate = new Date(deadline)
    const diffTime = now - deadlineDate
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  }

  if (loading) {
    return (
      <div className="overdue-task-manager">
        <div className="loading">Loading overdue tasks...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="overdue-task-manager">
        <div className="error">{error}</div>
      </div>
    )
  }

  return (
    <div className="overdue-task-manager">
      <div className="overdue-header">
        <h2>⚠️ Overdue Task Manager</h2>
        <div className="overdue-stats">
          <span className="stat-badge">{overdueTasks.length} Overdue Tasks</span>
        </div>
      </div>

      {overdueTasks.length === 0 ? (
        <div className="no-overdue">
          <div className="success-icon">✅</div>
          <h3>No Overdue Tasks!</h3>
          <p>All tasks are up to date. Great job managing the classroom!</p>
        </div>
      ) : (
        <>
          <div className="overdue-list">
            {overdueTasks.map(task => {
              const daysOverdue = getDaysOverdue(task.deadline)
              const isCritical = daysOverdue > 7
              
              return (
                <div key={task._id} className="overdue-item">
                  <div className="overdue-content">
                    <div className="task-info">
                      <h4>{task.title}</h4>
                      <p className="task-description">{task.description}</p>
                    </div>
                    
                    <div className="overdue-details">
                      <div className="deadline-info">
                        <div className="deadline-date">
                          Due: {formatDate(task.deadline)}
                        </div>
                        <div className="overdue-badge ${isCritical ? 'critical' : 'warning'}">
                          {daysOverdue} days overdue
                        </div>
                      </div>
                      
                      <div className="submission-status">
                        <span className="submission-count">
                          {task.submissions?.length || 0} submissions
                        </span>
                        <span className="pending-review">
                          {task.submissions?.filter(s => s.status === 'Pending').length || 0} pending review
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="overdue-actions">
                    <div className="action-group">
                      <label>Extend Deadline</label>
                      <input
                        type="datetime-local"
                        value={newDeadline}
                        onChange={(e) => setNewDeadline(e.target.value)}
                        min={new Date().toISOString().slice(0, 16)}
                      />
                      <button 
                        className="btn btn-primary"
                        onClick={() => extendDeadline(task._id)}
                        disabled={!newDeadline}
                      >
                        Extend
                      </button>
                    </div>
                    
                    <div className="action-group">
                      <label>Send Reminder</label>
                      <button 
                        className="btn btn-warning"
                        onClick={() => sendReminder(task._id)}
                      >
                        Send Reminder Email
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Bulk Actions */}
          <div className="bulk-actions">
            <h3>Bulk Actions</h3>
            <div className="bulk-action-buttons">
              <button 
                className="btn btn-warning"
                onClick={() => {
                  const confirmed = window.confirm(`Send reminders to all ${overdueTasks.length} overdue tasks?`)
                  if (confirmed) {
                    overdueTasks.forEach(task => sendReminder(task._id))
                  }
                }}
              >
                Send All Reminders
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default OverdueTaskManager