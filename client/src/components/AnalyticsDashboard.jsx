import React, { useState, useEffect } from 'react'
import api from '../config/api'

function AnalyticsDashboard() {
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetchAnalytics()
  }, [])

  const fetchAnalytics = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/dashboard/stats/analytics', {
        headers: api.getHeaders()
      })
      
      if (response.ok) {
        const data = await response.json()
        setAnalytics(data)
      } else {
        setError('Failed to fetch analytics data')
      }
    } catch (error) {
      console.error('Error fetching analytics:', error)
      setError('Error fetching analytics data')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="analytics-dashboard">
        <div className="loading">Loading analytics...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="analytics-dashboard">
        <div className="error">{error}</div>
      </div>
    )
  }

  if (!analytics) {
    return (
      <div className="analytics-dashboard">
        <div className="error">No analytics data available</div>
      </div>
    )
  }

  return (
    <div className="analytics-dashboard">
      <h2>📊 Analytics Dashboard</h2>
      
      {/* Overview Stats */}
      <div className="analytics-section">
        <h3>📈 Overview</h3>
        <div className="stats-grid">
          <div className="stat-card">
            <h4>Active Students</h4>
            <div className="stat-value">{analytics.overview?.activeStudents || 0}</div>
          </div>
          <div className="stat-card">
            <h4>Active Tasks</h4>
            <div className="stat-value">{analytics.overview?.activeTasks || 0}</div>
          </div>
          <div className="stat-card">
            <h4>Average Score</h4>
            <div className="stat-value">{analytics.overview?.averageScore || 0}%</div>
          </div>
          <div className="stat-card">
            <h4>Completion Rate</h4>
            <div className="stat-value">{analytics.overview?.completionRate || 0}%</div>
          </div>
        </div>
      </div>

      {/* Task Performance */}
      <div className="analytics-section">
        <h3>📋 Task Performance</h3>
        <div className="task-performance-list">
          {analytics.taskStats?.slice(0, 5).map((task, index) => (
            <div key={index} className="task-performance-item">
              <div className="task-info">
                <h4>{task.title}</h4>
                <p>Created: {new Date(task.createdAt).toLocaleDateString()}</p>
              </div>
              <div className="task-metrics">
                <div className="metric">
                  <span className="metric-label">Total Submissions</span>
                  <span className="metric-value">{task.totalSubmissions}</span>
                </div>
                <div className="metric">
                  <span className="metric-label">Approved</span>
                  <span className="metric-value success">{task.approvedSubmissions}</span>
                </div>
                <div className="metric">
                  <span className="metric-label">Pending</span>
                  <span className="metric-value warning">{task.pendingSubmissions}</span>
                </div>
              </div>
              <div className="progress-bar">
                <div 
                  className="progress-fill" 
                  style={{ 
                    width: `${task.totalSubmissions > 0 ? (task.approvedSubmissions / task.totalSubmissions) * 100 : 0}%` 
                  }}
                ></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Student Performance */}
      <div className="analytics-section">
        <h3>👨‍🎓 Top Performing Students</h3>
        <div className="performance-list">
          {analytics.studentPerformance?.slice(0, 10).map((student, index) => (
            <div key={index} className="performance-item">
              <div className="student-rank">#{index + 1}</div>
              <div className="student-info">
                <h4>{student.firstName} {student.lastName}</h4>
                <p>{student.studentId}</p>
              </div>
              <div className="performance-metrics">
                <div className="performance-badge">
                  Avg Score: {Math.round(student.averageScore || 0)}%
                </div>
                <div className="performance-badge">
                  Approved: {student.approvedSubmissions}/{student.totalSubmissions}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Submission Trends */}
      <div className="analytics-section">
        <h3>📊 Submission Trends (Last 7 Days)</h3>
        <div className="trends-chart">
          {analytics.submissionTrends?.map((trend, index) => (
            <div key={index} className="trend-item">
              <div className="trend-date">{trend._id}</div>
              <div className="trend-bar">
                <div 
                  className="trend-fill" 
                  style={{ 
                    height: `${Math.max(10, (trend.count / Math.max(...analytics.submissionTrends.map(t => t.count))) * 100)}%` 
                  }}
                ></div>
              </div>
              <div className="trend-count">{trend.count}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default AnalyticsDashboard