import React, { useState } from 'react'

function SearchAndFilter({ onSearch, onFilterChange, categories = [], showStatusFilter = false }) {
  const [searchTerm, setSearchTerm] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const handleSearchChange = (e) => {
    const value = e.target.value
    setSearchTerm(value)
    onSearch(value)
  }

  const handlePriorityChange = (e) => {
    const value = e.target.value
    setPriorityFilter(value)
    onFilterChange('priority', value)
  }

  const handleStatusChange = (e) => {
    const value = e.target.value
    setStatusFilter(value)
    onFilterChange('status', value)
  }

  const clearFilters = () => {
    setSearchTerm('')
    setPriorityFilter('')
    setStatusFilter('')
    onSearch('')
    onFilterChange('priority', '')
    onFilterChange('status', '')
  }

  return (
    <div className="search-and-filter">
      <div className="search-container">
        <div className="search-input-container">
          <input
            type="text"
            className="search-input"
            placeholder="Search tasks..."
            value={searchTerm}
            onChange={handleSearchChange}
          />
          <span className="search-icon">🔍</span>
        </div>
      </div>

      <div className="filters">
        <div className="filter-group">
          <label>Priority</label>
          <select value={priorityFilter} onChange={handlePriorityChange}>
            <option value="">All Priorities</option>
            {categories.map(category => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
        </div>

        {showStatusFilter && (
          <div className="filter-group">
            <label>Status</label>
            <select value={statusFilter} onChange={handleStatusChange}>
              <option value="">All Status</option>
              <option value="completed">Completed</option>
              <option value="pending">Pending Review</option>
              <option value="not-submitted">Not Submitted</option>
            </select>
          </div>
        )}

        <div className="filter-group">
          <button 
            type="button" 
            className="btn btn-secondary btn-small"
            onClick={clearFilters}
          >
            Clear Filters
          </button>
        </div>
      </div>
    </div>
  )
}

export default SearchAndFilter