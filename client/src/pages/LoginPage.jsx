import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../config/api'

function LoginPage() {
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const response = await fetch(api.login, {
        method: 'POST',
        headers: api.getHeaders(false),
        body: JSON.stringify(formData)
      })

      const data = await response.json()

      if (response.ok) {
        console.log('Login successful - Data:', data)
        const normalizedUser = {
          ...data.user,
          role: (data.user?.role || '').toLowerCase()
        }
        localStorage.setItem('token', data.token)
        localStorage.setItem('user', JSON.stringify(normalizedUser))
        
        console.log('Stored token:', data.token)
        console.log('Stored user:', normalizedUser)
        // Notify app to re-read auth
        window.dispatchEvent(new Event('auth:changed'))
        
        // Redirect based on role
        if (normalizedUser.role === 'admin') {
          console.log('Redirecting to admin dashboard')
          navigate('/admin')
        } else {
          console.log('Redirecting to student dashboard')
          navigate('/student')
        }
      } else {
        console.error('Login failed - Response:', response.status, data)
        setError(data.error || 'Login failed')
      }
    } catch (error) {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1>Login</h1>
        <p>Sign in to your account</p>
        
        {error && <div className="error-message">{error}</div>}
        
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
              placeholder="Enter your email"
            />
          </div>
          
          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              required
              placeholder="Enter your password"
            />
          </div>
          
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
        
        <div className="auth-links">
          <p>Don't have an account? <Link to="/register">Sign up here</Link></p>
          <p><Link to="/forgot-password">Forgot your password?</Link></p>
        </div>
      </div>
    </div>
  )
}

export default LoginPage
