const API_BASE_URL = 'http://localhost:4000/api';

export const api = {
  // Auth endpoints
  login: `${API_BASE_URL}/auth/login`,
  register: `${API_BASE_URL}/auth/register`,
  
  // Task endpoints
  tasks: `${API_BASE_URL}/tasks`,
  students: `${API_BASE_URL}/students`,
  
  // Submission endpoints
  submissions: `${API_BASE_URL}/submissions`,
  mySubmissions: `${API_BASE_URL}/submissions/my`,
  
  // Dashboard endpoints
  dashboardStats: `${API_BASE_URL}/dashboard/stats`,
  analytics: `${API_BASE_URL}/dashboard/stats/analytics`,
  progress: `${API_BASE_URL}/dashboard/stats/progress`,
  
  // Task management endpoints
  overdueTasks: `${API_BASE_URL}/tasks/overdue`,
  extendDeadline: (taskId) => `${API_BASE_URL}/tasks/${taskId}/extend-deadline`,
  sendReminder: (taskId) => `${API_BASE_URL}/tasks/${taskId}/send-reminder`,
  
  // Submission review endpoints
  reviewSubmission: (submissionId) => `${API_BASE_URL}/submissions/${submissionId}/review`,
  
  // Profile endpoints
  profile: `${API_BASE_URL}/profile`,
  profilePassword: `${API_BASE_URL}/profile/password`,
  profileStats: `${API_BASE_URL}/profile/stats`,
  allUsers: `${API_BASE_URL}/profile/all-users`,
  
  // Group management endpoints
  groups: `${API_BASE_URL}/profile/groups`,
  groupUsers: (groupId) => `${API_BASE_URL}/profile/groups/${groupId}/users`,
  removeUserFromGroup: (groupId, userId) => `${API_BASE_URL}/profile/groups/${groupId}/users/${userId}`,
  
  // Notification endpoints
  notifications: `${API_BASE_URL}/notifications/stream`,
  
  // Helper function to get headers with auth token
  getHeaders: (includeAuth = true) => {
    const headers = {
      'Content-Type': 'application/json'
    };
    
    if (includeAuth) {
      const token = localStorage.getItem('token');
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }
    
    return headers;
  }
};

export default api;

