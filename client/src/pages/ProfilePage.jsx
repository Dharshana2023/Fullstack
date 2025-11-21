import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../config/api'

function ProfilePage() {
  const [profile, setProfile] = useState({})
  const [stats, setStats] = useState({})
  const [editMode, setEditMode] = useState(false)
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: ''
  })
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) {
      navigate('/login')
      return
    }
    
    fetchProfile()
    fetchStats()
  }, [navigate])

  const fetchProfile = async () => {
    try {
      const response = await fetch(api.profile, {
        headers: api.getHeaders()
      })
      const data = await response.json()
      
      if (response.ok) {
        setProfile(data)
        setFormData({
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email
        })
      }
    } catch (error) {
      console.error('Error fetching profile:', error)
    }
  }

  const fetchStats = async () => {
    try {
      const response = await fetch(api.profileStats, {
        headers: api.getHeaders()
      })
      const data = await response.json()
      
      if (response.ok) {
        setStats(data)
      }
    } catch (error) {
      console.error('Error fetching stats:', error)
    }
  }

  const handleFormChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    })
  }

  const handlePasswordChange = (e) => {
    setPasswordData({
      ...passwordData,
      [e.target.name]: e.target.value
    })
  }

  const updateProfile = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(api.profile, {
        method: 'PUT',
        headers: api.getHeaders(),
        body: JSON.stringify(formData)
      })

      const data = await response.json()

      if (response.ok) {
        setProfile(data)
        setEditMode(false)
        setSuccess('Profile updated successfully!')
        
        // Update localStorage user data
        const currentUser = JSON.parse(localStorage.getItem('user') || '{}')
        localStorage.setItem('user', JSON.stringify({ ...currentUser, ...data }))
      } else {
        setError(data.error || 'Failed to update profile')
      }
    } catch (error) {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const updatePassword = async (e) => {
    e.preventDefault()
    
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setError('New passwords do not match')
      return
    }

    setLoading(true)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(api.profilePassword, {
        method: 'PUT',
        headers: api.getHeaders(),
        body: JSON.stringify({
          currentPassword: passwordData.currentPassword,
          newPassword: passwordData.newPassword
        })
      })

      const data = await response.json()

      if (response.ok) {
        setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' })
        setShowPasswordForm(false)
        setSuccess('Password updated successfully!')
      } else {
        setError(data.error || 'Failed to update password')
      }
    } catch (error) {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const goBack = () => {
    const user = JSON.parse(localStorage.getItem('user') || '{}')
    if (user.role === 'admin') {
      navigate('/admin')
    } else {
      navigate('/student')
    }
  }

  return (
    <div className="profile-page">
      <div className="profile-container">
        <div className="profile-header">
          <button onClick={goBack} className="btn btn-secondary">← Back to Dashboard</button>
          <h1>My Profile</h1>
        </div>

        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}

        <div className="profile-content">
          <div className="profile-section">
            <div className="section-header">
              <h2>Personal Information</h2>
              {!editMode && (
                <button 
                  onClick={() => setEditMode(true)} 
                  className="btn btn-primary"
                >
                  Edit Profile
                </button>
              )}
            </div>

            {editMode ? (
              <form onSubmit={updateProfile}>
                <div className="form-group">
                  <label htmlFor="firstName">First Name</label>
                  <input
                    type="text"
                    id="firstName"
                    name="firstName"
                    value={formData.firstName}
                    onChange={handleFormChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="lastName">Last Name</label>
                  <input
                    type="text"
                    id="lastName"
                    name="lastName"
                    value={formData.lastName}
                    onChange={handleFormChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="email">Email</label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    value={formData.email}
                    onChange={handleFormChange}
                    required
                  />
                </div>

                <div className="form-actions">
                  <button type="submit" className="btn btn-primary" disabled={loading}>
                    {loading ? 'Updating...' : 'Save Changes'}
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setEditMode(false)} 
                    className="btn btn-secondary"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="profile-info">
                <div className="info-item">
                  <label>Name:</label>
                  <span>{profile.firstName} {profile.lastName}</span>
                </div>
                <div className="info-item">
                  <label>Email:</label>
                  <span>{profile.email}</span>
                </div>
                <div className="info-item">
                  <label>Role:</label>
                  <span>{profile.role}</span>
                </div>
                {profile.studentId && (
                  <div className="info-item">
                    <label>Student ID:</label>
                    <span>{profile.studentId}</span>
                  </div>
                )}
                <div className="info-item">
                  <label>Member since:</label>
                  <span>{new Date(profile.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            )}
          </div>

          <div className="profile-section">
            <div className="section-header">
              <h2>Account Security</h2>
              {!showPasswordForm && (
                <button 
                  onClick={() => setShowPasswordForm(true)} 
                  className="btn btn-primary"
                >
                  Change Password
                </button>
              )}
            </div>

            {showPasswordForm && (
              <form onSubmit={updatePassword}>
                <div className="form-group">
                  <label htmlFor="currentPassword">Current Password</label>
                  <input
                    type="password"
                    id="currentPassword"
                    name="currentPassword"
                    value={passwordData.currentPassword}
                    onChange={handlePasswordChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="newPassword">New Password</label>
                  <input
                    type="password"
                    id="newPassword"
                    name="newPassword"
                    value={passwordData.newPassword}
                    onChange={handlePasswordChange}
                    required
                    minLength={6}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="confirmPassword">Confirm New Password</label>
                  <input
                    type="password"
                    id="confirmPassword"
                    name="confirmPassword"
                    value={passwordData.confirmPassword}
                    onChange={handlePasswordChange}
                    required
                    minLength={6}
                  />
                </div>

                <div className="form-actions">
                  <button type="submit" className="btn btn-primary" disabled={loading}>
                    {loading ? 'Updating...' : 'Update Password'}
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setShowPasswordForm(false)} 
                    className="btn btn-secondary"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="profile-section">
            <h2>Statistics</h2>
            <div className="stats-grid">
              {profile.role === 'student' ? (
                <>
                  <div className="stat-item">
                    <h3>{stats.totalSubmissions || 0}</h3>
                    <p>Total Submissions</p>
                  </div>
                  <div className="stat-item">
                    <h3>{stats.approvedSubmissions || 0}</h3>
                    <p>Approved</p>
                  </div>
                  <div className="stat-item">
                    <h3>{stats.pendingSubmissions || 0}</h3>
                    <p>Pending Review</p>
                  </div>
                  <div className="stat-item">
                    <h3>{Math.round(stats.averageScore || 0)}%</h3>
                    <p>Average Score</p>
                  </div>
                  <div className="stat-item">
                    <h3>{stats.completionRate || 0}%</h3>
                    <p>Completion Rate</p>
                  </div>
                </>
              ) : (
                <>
                  <div className="stat-item">
                    <h3>{stats.totalTasksCreated || 0}</h3>
                    <p>Tasks Created</p>
                  </div>
                  <div className="stat-item">
                    <h3>{stats.totalReviewsGiven || 0}</h3>
                    <p>Reviews Given</p>
                  </div>
                  <div className="stat-item">
                    <h3>{stats.totalStudents || 0}</h3>
                    <p>Active Students</p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ProfilePage