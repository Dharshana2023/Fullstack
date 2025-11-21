import React, { useState, useEffect } from 'react'
import api from '../config/api'

function NotificationSystem() {
  const [notifications, setNotifications] = useState([])
  const [isOpen, setIsOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    // Initialize EventSource for real-time notifications
    // EventSource does not support custom headers in browsers, pass token via query
    const token = localStorage.getItem('token')
    // Always hit the backend base URL (4000), not the Vite dev server (5173)
    const eventSource = new EventSource(`${api.notifications}?token=${encodeURIComponent(token || '')}`)

    eventSource.onmessage = (event) => {
      try {
        const notification = JSON.parse(event.data)
        if (notification.type !== 'connected') {
          addNotification(notification)
              }
            } catch (error) {
        console.error('Error parsing notification:', error)
      }
    }

    eventSource.onerror = (error) => {
      console.error('EventSource error:', error)
    }

    // Load existing notifications
    loadNotifications()

    return () => {
        eventSource.close()
    }
  }, [])

  const loadNotifications = () => {
    // In a real app, this would fetch from an API
    const mockNotifications = [
      {
        id: 1,
        type: 'task_assigned',
        title: 'New Task Assigned',
        message: 'You have been assigned a new task: "React Component Development"',
        timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        read: false
      },
      {
        id: 2,
        type: 'submission_reviewed',
        title: 'Submission Reviewed',
        message: 'Your submission for "JavaScript Fundamentals" has been approved with a score of 95/100',
        timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
        read: false
      },
      {
        id: 3,
        type: 'deadline_reminder',
        title: 'Deadline Reminder',
        message: 'Task "Database Design" is due in 2 hours',
        timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
        read: true
      }
    ]
    
    setNotifications(mockNotifications)
    setUnreadCount(mockNotifications.filter(n => !n.read).length)
  }

  const addNotification = (notification) => {
    const newNotification = {
      id: Date.now(),
      ...notification,
      read: false
    }
    
    setNotifications(prev => [newNotification, ...prev])
    setUnreadCount(prev => prev + 1)
  }

  const markAsRead = (notificationId) => {
    setNotifications(prev => 
      prev.map(notification => 
        notification.id === notificationId 
          ? { ...notification, read: true }
          : notification
      )
    )
    setUnreadCount(prev => Math.max(0, prev - 1))
  }

  const markAllAsRead = () => {
    setNotifications(prev =>
      prev.map(notification => ({ ...notification, read: true }))
    )
    setUnreadCount(0)
  }

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'task_assigned': return '📋'
      case 'submission_reviewed': return '✅'
      case 'deadline_reminder': return '⏰'
      case 'grade_received': return '🎯'
      case 'feedback_received': return '💬'
      default: return '🔔'
    }
  }

  const formatTimeAgo = (timestamp) => {
    const now = new Date()
    const time = new Date(timestamp)
    const diffInMinutes = Math.floor((now - time) / (1000 * 60))
    
    if (diffInMinutes < 1) return 'Just now'
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`
    return `${Math.floor(diffInMinutes / 1440)}d ago`
  }

  return (
    <div className="notification-system">
      <button 
        className="notification-toggle"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications"
      >
          🔔
          {unreadCount > 0 && (
            <span className="notification-badge">{unreadCount}</span>
          )}
        </button>
        
      {isOpen && (
        <div className="notification-dropdown">
          <div className="notification-header">
            <h3>Notifications</h3>
            {unreadCount > 0 && (
              <button 
                className="btn btn-secondary btn-small"
                onClick={markAllAsRead}
              >
                Mark all read
              </button>
            )}
          </div>
          
          <div className="notification-list">
            {notifications.length === 0 ? (
              <div className="no-notifications">
                No notifications yet
              </div>
            ) : (
              notifications.map(notification => (
                <div
                  key={notification.id}
                  className={`notification-item ${!notification.read ? 'unread' : ''}`}
                  onClick={() => markAsRead(notification.id)}
                >
                  <div className="notification-type">
                    {getNotificationIcon(notification.type)}
                  </div>
                  <div className="notification-content">
                    <h4>{notification.title}</h4>
                    <p>{notification.message}</p>
                    <div className="notification-time">
                      {formatTimeAgo(notification.timestamp)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default NotificationSystem