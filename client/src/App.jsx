import React, { useState, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import AdminDashboard from './pages/AdminDashboard'
import StudentDashboard from './pages/StudentDashboard'
import ProfilePage from './pages/ProfilePage'

function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const readAuthFromStorage = () => {
      const token = localStorage.getItem('token')
      const userData = localStorage.getItem('user')
      console.log('App useEffect - Token:', token ? 'Present' : 'Missing')
      console.log('App useEffect - UserData:', userData ? 'Present' : 'Missing')
      if (token && userData) {
        try {
          const parsedUser = JSON.parse(userData)
          const normalized = { ...parsedUser, role: (parsedUser.role || '').toLowerCase() }
          console.log('App useEffect - Parsed User:', normalized)
          setUser(normalized)
        } catch (error) {
          console.error('App useEffect - Error parsing user data:', error)
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          setUser(null)
        }
      } else {
        setUser(null)
      }
      setLoading(false)
    }

    // Initial read
    readAuthFromStorage()

    // Listen for auth changes (same tab)
    const onAuthChanged = () => readAuthFromStorage()
    window.addEventListener('auth:changed', onAuthChanged)

    // Listen for storage changes (other tabs)
    const onStorage = (e) => {
      if (e.key === 'token' || e.key === 'user') {
        readAuthFromStorage()
      }
    }
    window.addEventListener('storage', onStorage)

    return () => {
      window.removeEventListener('auth:changed', onAuthChanged)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading...</p>
      </div>
    )
  }

  return (
    <Router>
      <div className="App">
        <Routes>
          <Route 
            path="/" 
            element={
              user ? (
                <Navigate to={user.role === 'admin' ? '/admin' : '/student'} replace />
              ) : (
                <Navigate to="/login" replace />
              )
            } 
          />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
          <Route 
            path="/admin" 
            element={
              user && user.role === 'admin' ? (
                <AdminDashboard />
              ) : (
                <Navigate to="/login" replace />
              )
            } 
          />
          <Route 
            path="/student" 
            element={
              user && user.role === 'student' ? (
                <StudentDashboard />
              ) : (
                <Navigate to="/login" replace />
              )
            } 
          />
          <Route 
            path="/profile" 
            element={
              user ? (
                <ProfilePage />
              ) : (
                <Navigate to="/login" replace />
              )
            } 
          />
        </Routes>
      </div>
    </Router>
  )
}

export default App

