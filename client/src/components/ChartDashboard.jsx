import React, { useState, useEffect } from 'react'
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, PointElement, LineElement } from 'chart.js'
import { Bar, Doughnut, Line } from 'react-chartjs-2'
import api from '../config/api'

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement
)

function ChartDashboard() {
  const [chartData, setChartData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetchChartData()
  }, [])

  const fetchChartData = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/dashboard/stats/analytics', {
        headers: api.getHeaders()
      })
      
      if (response.ok) {
        const data = await response.json()
        setChartData(data)
      } else {
        setError('Failed to fetch chart data')
      }
    } catch (error) {
      console.error('Error fetching chart data:', error)
      setError('Error fetching chart data')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="chart-dashboard">
        <div className="loading">Loading charts...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="chart-dashboard">
        <div className="error">{error}</div>
      </div>
    )
  }

  if (!chartData) {
    return (
      <div className="chart-dashboard">
        <div className="error">No chart data available</div>
      </div>
    )
  }

  // Prepare chart data
  const tasksByPriorityData = {
    labels: chartData.tasksByPriority?.map(item => item._id) || [],
    datasets: [{
      label: 'Tasks by Priority',
      data: chartData.tasksByPriority?.map(item => item.count) || [],
      backgroundColor: [
        'rgba(16, 185, 129, 0.8)',
        'rgba(245, 158, 11, 0.8)',
        'rgba(249, 115, 22, 0.8)',
        'rgba(239, 68, 68, 0.8)'
      ],
      borderColor: [
        'rgba(16, 185, 129, 1)',
        'rgba(245, 158, 11, 1)',
        'rgba(249, 115, 22, 1)',
        'rgba(239, 68, 68, 1)'
      ],
      borderWidth: 1
    }]
  }

  const submissionsByStatusData = {
    labels: chartData.submissionsByStatus?.map(item => item._id) || [],
    datasets: [{
      label: 'Submissions by Status',
      data: chartData.submissionsByStatus?.map(item => item.count) || [],
      backgroundColor: [
        'rgba(59, 130, 246, 0.8)',
        'rgba(16, 185, 129, 0.8)',
        'rgba(245, 158, 11, 0.8)',
        'rgba(239, 68, 68, 0.8)'
      ],
      borderColor: [
        'rgba(59, 130, 246, 1)',
        'rgba(16, 185, 129, 1)',
        'rgba(245, 158, 11, 1)',
        'rgba(239, 68, 68, 1)'
      ],
      borderWidth: 1
    }]
  }

  const weeklyTrendsData = {
    labels: chartData.weeklyTrends?.map(item => item._id) || [],
    datasets: [{
      label: 'Submissions',
      data: chartData.weeklyTrends?.map(item => item.count) || [],
      borderColor: 'rgba(59, 130, 246, 1)',
      backgroundColor: 'rgba(59, 130, 246, 0.1)',
      tension: 0.1,
      fill: true
    }]
  }

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
      },
      title: {
        display: true,
        text: 'Task Management Analytics'
      }
    }
  }

  return (
    <div className="chart-dashboard">
      <div className="charts-header">
        <h2>📈 Analytics Charts</h2>
      </div>

      <div className="charts-grid">
        {/* Metrics Overview */}
        <div className="chart-card metrics">
          <h3>📊 Key Metrics</h3>
          <div className="chart-container">
            <div className="metrics-grid">
              <div className="metric-item">
                <div className="metric-number">{chartData.totalUsers || 0}</div>
                <div className="metric-label">Total Users</div>
              </div>
              <div className="metric-item">
                <div className="metric-number">{chartData.completionRate || 0}%</div>
                <div className="metric-label">Completion Rate</div>
              </div>
              <div className="metric-item">
                <div className="metric-number">{chartData.overdueTasks || 0}</div>
                <div className="metric-label">Overdue Tasks</div>
              </div>
              <div className="metric-item">
                <div className="metric-number">{chartData.completedTasks || 0}</div>
                <div className="metric-label">Completed Tasks</div>
              </div>
            </div>
          </div>
        </div>

        {/* Tasks by Priority */}
        <div className="chart-card">
          <h3>📋 Tasks by Priority</h3>
          <div className="chart-container">
            <Bar data={tasksByPriorityData} options={chartOptions} />
          </div>
        </div>

        {/* Submissions by Status */}
        <div className="chart-card">
          <h3>📝 Submissions by Status</h3>
          <div className="chart-container">
            <Doughnut data={submissionsByStatusData} options={chartOptions} />
          </div>
        </div>

        {/* Weekly Trends */}
        <div className="chart-card large">
          <h3>📈 Weekly Submission Trends</h3>
          <div className="chart-container">
            <Line data={weeklyTrendsData} options={chartOptions} />
          </div>
        </div>

        {/* Task Performance */}
        <div className="chart-card large">
          <h3>🎯 Task Performance Overview</h3>
          <div className="chart-container">
            <div className="task-performance-overview">
              {chartData.taskStats?.slice(0, 8).map((task, index) => (
                <div key={index} className="performance-item">
                  <div className="task-title">{task.title}</div>
                  <div className="task-stats">
                    <span className="stat">Total: {task.totalSubmissions}</span>
                    <span className="stat success">Approved: {task.approvedSubmissions}</span>
                    <span className="stat warning">Pending: {task.pendingSubmissions}</span>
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
        </div>
      </div>
    </div>
  )
}

export default ChartDashboard