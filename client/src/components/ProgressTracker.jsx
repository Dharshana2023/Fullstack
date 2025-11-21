import React, { useState, useEffect } from 'react'
import api from '../config/api'

function ProgressTracker({ compact = false }) {
  const [progressData, setProgressData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedUserId, setSelectedUserId] = useState('')

  useEffect(() => {
    fetchProgressData()
  }, [selectedUserId])

  const fetchProgressData = async () => {
    try {
      setLoading(true)
      const url = selectedUserId 
        ? `/api/dashboard/stats/progress?userId=${selectedUserId}`
        : '/api/dashboard/stats/progress'
      
      const response = await fetch(url, {
        headers: api.getHeaders()
      })
      
      if (response.ok) {
        const data = await response.json()
        setProgressData(data)
      } else {
        setError('Failed to fetch progress data')
      }
    } catch (error) {
      console.error('Error fetching progress data:', error)
      setError('Error fetching progress data')
    } finally {
      setLoading(false)
    }
  }

  const getProgressColor = (percentage) => {
    if (percentage >= 80) return '#10b981'
    if (percentage >= 60) return '#f59e0b'
    if (percentage >= 40) return '#f97316'
    return '#ef4444'
  }

  const getProgressInsight = (percentage) => {
    if (percentage >= 90) return { type: 'success', message: 'Excellent progress! Keep up the great work!' }
    if (percentage >= 75) return { type: 'good', message: 'Good progress! You\'re on track to meet your goals.' }
    if (percentage >= 50) return { type: 'warning', message: 'Moderate progress. Consider focusing on pending tasks.' }
    return { type: 'danger', message: 'Low progress. Immediate attention needed for overdue tasks.' }
  }

  if (loading) {
    return (
      <div className={`progress-tracker ${compact ? 'compact' : ''}`}>
        <div className="progress-loading">Loading progress data...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={`progress-tracker ${compact ? 'compact' : ''}`}>
        <div className="error">{error}</div>
      </div>
    )
  }

  if (!progressData) {
    return (
      <div className={`progress-tracker ${compact ? 'compact' : ''}`}>
        <div className="error">No progress data available</div>
      </div>
    )
  }

  const insight = getProgressInsight(progressData.completionRate)

  return (
    <div className={`progress-tracker ${compact ? 'compact' : ''}`}>
      <div className="progress-header">
        <h3>📈 Progress Tracking</h3>
        {!compact && (
          <div className="user-selector">
            <label>Filter by User:</label>
            <select 
              value={selectedUserId} 
              onChange={(e) => setSelectedUserId(e.target.value)}
            >
              <option value="">All Users</option>
              {/* This would be populated with actual users in a real implementation */}
            </select>
          </div>
        )}
      </div>

      {/* Progress Stats */}
      <div className="progress-stats">
        <div className="progress-stat-card">
          <div className="stat-icon completed">✅</div>
          <div className="stat-content">
            <h4>{progressData.completedTasks}</h4>
            <p>Completed</p>
          </div>
        </div>
        
        <div className="progress-stat-card">
          <div className="stat-icon pending">⏳</div>
          <div className="stat-content">
            <h4>{progressData.pendingTasks}</h4>
            <p>Pending</p>
          </div>
        </div>
        
        <div className="progress-stat-card">
          <div className="stat-icon overdue">⚠️</div>
          <div className="stat-content">
            <h4>{progressData.overdueTasks}</h4>
            <p>Overdue</p>
          </div>
        </div>
        
        <div className="progress-stat-card">
          <div className="stat-icon total">📊</div>
          <div className="stat-content">
            <h4>{progressData.totalTasks}</h4>
            <p>Total</p>
          </div>
        </div>
      </div>

      {/* Progress Bars */}
      <div className="progress-bars">
        <div className="progress-item">
          <div className="progress-info">
            <span className="progress-label">Overall Completion</span>
            <span className="progress-value">{Math.round(progressData.completionRate)}%</span>
          </div>
          <div className="progress-bar large">
            <div 
              className="progress-fill animated" 
              style={{ 
                width: `${progressData.completionRate}%`,
                backgroundColor: getProgressColor(progressData.completionRate)
              }}
            ></div>
          </div>
        </div>

        <div className="progress-item">
          <div className="progress-info">
            <span className="progress-label">Completed Tasks</span>
            <span className="progress-value">{progressData.completedTasks}/{progressData.totalTasks}</span>
          </div>
          <div className="progress-bar">
            <div 
              className="progress-fill" 
              style={{ 
                width: `${progressData.totalTasks > 0 ? (progressData.completedTasks / progressData.totalTasks) * 100 : 0}%`,
                backgroundColor: '#10b981'
              }}
            ></div>
          </div>
        </div>

        <div className="progress-item">
          <div className="progress-info">
            <span className="progress-label">Pending Tasks</span>
            <span className="progress-value">{progressData.pendingTasks}/{progressData.totalTasks}</span>
          </div>
          <div className="progress-bar">
            <div 
              className="progress-fill" 
              style={{ 
                width: `${progressData.totalTasks > 0 ? (progressData.pendingTasks / progressData.totalTasks) * 100 : 0}%`,
                backgroundColor: '#f59e0b'
              }}
            ></div>
          </div>
        </div>

        <div className="progress-item">
          <div className="progress-info">
            <span className="progress-label">Overdue Tasks</span>
            <span className="progress-value">{progressData.overdueTasks}/{progressData.totalTasks}</span>
          </div>
          <div className="progress-bar">
            <div 
              className={`progress-fill ${progressData.overdueTasks > 0 ? 'warning' : ''}`}
              style={{ 
                width: `${progressData.totalTasks > 0 ? (progressData.overdueTasks / progressData.totalTasks) * 100 : 0}%`,
                backgroundColor: '#ef4444'
              }}
            ></div>
          </div>
        </div>
      </div>

      {/* Weekly Progress */}
      {progressData.weeklyProgress && (
        <div className="weekly-progress">
          <h4>Weekly Progress (Last 4 Weeks)</h4>
          <div className="weekly-chart">
            {progressData.weeklyProgress.map((week, index) => (
              <div key={index} className="week-item">
                <div className="week-bar">
                  <div 
                    className="week-fill" 
                    style={{ 
                      height: `${week.total > 0 ? (week.completed / week.total) * 100 : 0}%`,
                      backgroundColor: getProgressColor(week.percentage)
                    }}
                  ></div>
                </div>
                <div className="week-label">Week {week.week}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Progress Insights */}
      <div className="progress-insights">
        <h4>📊 Progress Insights</h4>
        <div className="insights-list">
          <div className={`insight ${insight.type}`}>
            <span>💡</span>
            <span>{insight.message}</span>
          </div>
          
          {progressData.completionRate >= 80 && (
            <div className="insight success">
              <span>🎉</span>
              <span>Outstanding performance! You're exceeding expectations.</span>
            </div>
          )}
          
          {progressData.overdueTasks > 0 && (
            <div className="insight danger">
              <span>⚠️</span>
              <span>You have {progressData.overdueTasks} overdue task(s) that need immediate attention.</span>
            </div>
          )}
          
          {progressData.pendingTasks > progressData.completedTasks && (
            <div className="insight warning">
              <span>📝</span>
              <span>Focus on completing pending tasks to improve your completion rate.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default ProgressTracker