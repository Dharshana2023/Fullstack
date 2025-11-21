import React, { useState, useEffect } from 'react'
import api from '../config/api'

function GroupManager() {
  const [groups, setGroups] = useState([])
  const [users, setUsers] = useState([])
  const [selectedGroup, setSelectedGroup] = useState(null)
  const [newGroupName, setNewGroupName] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    await Promise.all([
      fetchGroups(),
      fetchUsers()
    ])
  }

  const fetchGroups = async () => {
    try {
      const response = await fetch('/api/profile/groups', {
        headers: api.getHeaders()
      })
      const data = await response.json()
      setGroups(data)
    } catch (error) {
      console.error('Error fetching groups:', error)
    }
  }

  const fetchUsers = async () => {
    try {
      const response = await fetch('/api/profile/all-users', {
        headers: api.getHeaders()
      })
      const data = await response.json()
      setUsers(data)
    } catch (error) {
      console.error('Error fetching users:', error)
    }
  }

  const createGroup = async (e) => {
    e.preventDefault()
    if (!newGroupName.trim()) return

    setLoading(true)
    try {
      const response = await fetch('/api/profile/groups', {
        method: 'POST',
        headers: api.getHeaders(),
        body: JSON.stringify({ name: newGroupName })
      })
      
      if (response.ok) {
        setNewGroupName('')
        fetchGroups()
        alert('Group created successfully!')
      } else {
        const errorData = await response.json()
        alert(errorData.error || 'Failed to create group')
      }
    } catch (error) {
      console.error('Error creating group:', error)
      alert('Error creating group')
    } finally {
      setLoading(false)
    }
  }

  const deleteGroup = async (groupId) => {
    if (!window.confirm('Are you sure you want to delete this group?')) return

    try {
      const response = await fetch(`/api/profile/groups/${groupId}`, {
        method: 'DELETE',
        headers: api.getHeaders()
      })
      
      if (response.ok) {
        fetchGroups()
        if (selectedGroup && selectedGroup._id === groupId) {
          setSelectedGroup(null)
        }
        alert('Group deleted successfully!')
      } else {
        const errorData = await response.json()
        alert(errorData.error || 'Failed to delete group')
      }
    } catch (error) {
      console.error('Error deleting group:', error)
      alert('Error deleting group')
    }
  }

  const addUserToGroup = async (userId) => {
    if (!selectedGroup) return

    try {
      const response = await fetch(`/api/profile/groups/${selectedGroup._id}/users`, {
        method: 'POST',
        headers: api.getHeaders(),
        body: JSON.stringify({ userId })
      })
      
      if (response.ok) {
        fetchUsers()
        alert('User added to group successfully!')
      } else {
        const errorData = await response.json()
        alert(errorData.error || 'Failed to add user to group')
      }
    } catch (error) {
      console.error('Error adding user to group:', error)
      alert('Error adding user to group')
    }
  }

  const removeUserFromGroup = async (userId) => {
    if (!selectedGroup) return

    try {
      const response = await fetch(`/api/profile/groups/${selectedGroup._id}/users/${userId}`, {
        method: 'DELETE',
        headers: api.getHeaders()
      })
      
      if (response.ok) {
        fetchUsers()
        alert('User removed from group successfully!')
      } else {
        const errorData = await response.json()
        alert(errorData.error || 'Failed to remove user from group')
      }
    } catch (error) {
      console.error('Error removing user from group:', error)
      alert('Error removing user from group')
    }
  }

  const getGroupMembers = (groupName) => {
    return users.filter(user => user.groups?.includes(groupName))
  }

  const getAvailableUsers = (groupName) => {
    return users.filter(user => !user.groups?.includes(groupName))
  }

  return (
    <div className="group-manager">
      <div className="group-manager-header">
        <h2>👥 Group Management</h2>
        <div className="group-stats">
          <div className="stat-item">
            <span className="stat-number">{groups.length}</span>
            <span className="stat-label">Groups</span>
          </div>
          <div className="stat-item">
            <span className="stat-number">{users.length}</span>
            <span className="stat-label">Users</span>
          </div>
        </div>
      </div>

      <div className="group-content">
        {/* Groups List Panel */}
        <div className="group-list-panel">
          <form onSubmit={createGroup} className="create-group-form">
            <h3>Create New Group</h3>
            <div className="form-group">
              <input
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Enter group name"
                required
              />
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Creating...' : 'Create'}
              </button>
            </div>
          </form>

          <div className="groups-list">
            <h3>All Groups</h3>
            {groups.length === 0 ? (
              <div className="empty-state">No groups created yet</div>
            ) : (
              <div className="group-cards">
                {groups.map(group => {
                  const members = getGroupMembers(group.name)
                  return (
                    <div 
                      key={group._id} 
                      className={`group-card ${selectedGroup?._id === group._id ? 'selected' : ''}`}
                      onClick={() => setSelectedGroup(group)}
                    >
                      <div className="group-card-header">
                        <h4>{group.name}</h4>
                        <button 
                          className="btn-danger btn-small"
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteGroup(group._id)
                          }}
                        >
                          Delete
                        </button>
                      </div>
                      <div className="group-card-stats">
                        <span>{members.length} members</span>
                      </div>
                      <div className="group-preview">
                        {members.slice(0, 3).map(member => (
                          <div key={member._id} className="user-avatar">
                            {member.firstName[0]}{member.lastName[0]}
                          </div>
                        ))}
                        {members.length > 3 && (
                          <div className="user-avatar more">+{members.length - 3}</div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Group Details Panel */}
        <div className="group-details-panel">
          {selectedGroup ? (
            <>
              <div className="group-details-header">
                <h3>{selectedGroup.name}</h3>
                <div className="group-actions">
                  <span>{getGroupMembers(selectedGroup.name).length} members</span>
                </div>
              </div>

              <div className="group-members">
                {/* Current Members */}
                <div className="members-section">
                  <h4>Current Members</h4>
                  <div className="members-list">
                    {getGroupMembers(selectedGroup.name).map(member => (
                      <div key={member._id} className="member-item">
                        <div className="member-info">
                          <div className="member-avatar">
                            {member.firstName[0]}{member.lastName[0]}
                          </div>
                          <div className="member-details">
                            <strong>{member.firstName} {member.lastName}</strong>
                            <div className="member-id">{member.studentId || member.email}</div>
                            <div className="member-email">{member.email}</div>
                          </div>
                        </div>
                        <button 
                          className="btn-danger btn-small"
                          onClick={() => removeUserFromGroup(member._id)}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Available Users */}
                <div className="available-users-section">
                  <h4>Available Users</h4>
                  <div className="available-users">
                    {getAvailableUsers(selectedGroup.name).map(user => (
                      <div key={user._id} className="available-user-item">
                        <div className="member-info">
                          <div className="member-avatar">
                            {user.firstName[0]}{user.lastName[0]}
                          </div>
                          <div className="member-details">
                            <strong>{user.firstName} {user.lastName}</strong>
                            <div className="member-id">{user.studentId || user.email}</div>
                            <div className="member-email">{user.email}</div>
                          </div>
                        </div>
                        <button 
                          className="btn btn-primary btn-small"
                          onClick={() => addUserToGroup(user._id)}
                        >
                          Add
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <h3>Select a Group</h3>
              <p>Choose a group from the list to view and manage its members.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default GroupManager