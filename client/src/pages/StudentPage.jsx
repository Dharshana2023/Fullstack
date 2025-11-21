import React, { useState, useEffect } from 'react'

function StudentPage() {
  const [tasks, setTasks] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [studentId, setStudentId] = useState('')
  const [selectedTask, setSelectedTask] = useState(null)
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)

  // Fetch tasks
  useEffect(() => {
    fetchTasks()
  }, [])

  // Fetch submissions when studentId changes
  useEffect(() => {
    if (studentId) {
      fetchSubmissions()
    }
  }, [studentId])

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
    if (!studentId) return
    
    try {
      const response = await fetch(`/api/submissions/${studentId}`)
      const data = await response.json()
      setSubmissions(data)
    } catch (error) {
      console.error('Error fetching submissions:', error)
    }
  }

  const submitSolution = async (e) => {
    e.preventDefault()
    if (!selectedTask || !code.trim() || !studentId) return

    setLoading(true)
    try {
      const response = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId: selectedTask.id,
          studentId: studentId,
          code: code
        })
      })
      
      if (response.ok) {
        setCode('')
        setSelectedTask(null)
        fetchSubmissions()
        alert('Solution submitted successfully!')
      }
    } catch (error) {
      console.error('Error submitting solution:', error)
      alert('Error submitting solution')
    } finally {
      setLoading(false)
    }
  }

  const getSubmissionStatus = (taskId) => {
    const submission = submissions.find(s => s.taskId === taskId)
    if (!submission) return null
    return {
      status: submission.status,
      score: submission.score,
      submittedAt: submission.createdAt
    }
  }

  return (
    <div>
      <h1>Student Dashboard</h1>
      
      {/* Student ID Input */}
      <div className="card">
        <h2>Enter Student ID</h2>
        <div className="form-group">
          <input
            type="text"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            placeholder="Enter your student ID"
          />
        </div>
      </div>

      {studentId && (
        <>
          {/* Available Tasks */}
          <div className="card">
            <h2>Available Tasks</h2>
            {tasks.length === 0 ? (
              <p>No tasks available.</p>
            ) : (
              <div className="task-list">
                {tasks.map(task => {
                  const submissionInfo = getSubmissionStatus(task.id)
                  return (
                    <div key={task.id} className="task-item">
                      <h3>{task.title}</h3>
                      <p>{task.description}</p>
                      {submissionInfo ? (
                        <div>
                          <div className={`status ${submissionInfo.status.toLowerCase()}`}>
                            {submissionInfo.status}
                            {submissionInfo.score !== null && ` - Score: ${submissionInfo.score}`}
                          </div>
                          <p><small>Submitted: {new Date(submissionInfo.submittedAt).toLocaleString()}</small></p>
                        </div>
                      ) : (
                        <button 
                          className="btn"
                          onClick={() => setSelectedTask(task)}
                        >
                          Submit Solution
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Submit Solution Modal */}
          {selectedTask && (
            <div className="card">
              <h2>Submit Solution for: {selectedTask.title}</h2>
              <form onSubmit={submitSolution}>
                <div className="form-group">
                  <label>Your Code Solution</label>
                  <textarea
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="Enter your code solution here..."
                    rows="10"
                    required
                  />
                </div>
                <div>
                  <button type="submit" className="btn" disabled={loading}>
                    {loading ? 'Submitting...' : 'Submit Solution'}
                  </button>
                  <button 
                    type="button" 
                    className="btn btn-secondary"
                    onClick={() => {
                      setSelectedTask(null)
                      setCode('')
                    }}
                    style={{ marginLeft: '10px' }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* My Submissions */}
          <div className="card">
            <h2>My Submissions</h2>
            {submissions.length === 0 ? (
              <p>No submissions yet.</p>
            ) : (
              <div>
                {submissions.map(submission => {
                  const task = tasks.find(t => t.id === submission.taskId)
                  return (
                    <div key={submission.id} className="submission-item">
                      <h4>{task ? task.title : 'Unknown Task'}</h4>
                      <div className={`status ${submission.status.toLowerCase()}`}>
                        {submission.status}
                        {submission.score !== null && ` - Score: ${submission.score}`}
                      </div>
                      <p><strong>Submitted:</strong> {new Date(submission.createdAt).toLocaleString()}</p>
                      {submission.gradedAt && (
                        <p><strong>Graded:</strong> {new Date(submission.gradedAt).toLocaleString()}</p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

export default StudentPage

