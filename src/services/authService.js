/**
 * Authentication Service
 * Communicates with real Express backend authentication endpoints.
 * Automatically handles HTTP-only cookie sessions with credentials: 'include'.
 */

const API_BASE = '/api/auth';

export const authService = {
  /**
   * Register a new user in the database.
   * Public registrations always default to STUDENT on the backend.
   */
  async register({ name, email, password, confirmPassword, inviteToken }) {
    const payload = { name, email, password, confirmPassword };
    if (inviteToken && inviteToken.trim()) {
      payload.inviteToken = inviteToken.trim();
    }

    const response = await fetch(`${API_BASE}/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Registration failed. Please try again.');
    }

    return data;
  },

  /**
   * Login user and establish HTTP-only session cookie
   */
  async login({ email, password, role }) {
    const payload = { email, password };
    if (role) {
      payload.role = role;
    }

    const response = await fetch(`${API_BASE}/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Invalid email or password.');
    }

    return data;
  },

  /**
   * Logout user and clear HTTP-only cookie on server
   */
  async logout() {
    try {
      const response = await fetch(`${API_BASE}/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
      });
      return await response.json();
    } catch (err) {
      console.error('Logout error:', err);
      return { success: true };
    }
  },

  /**
   * Fetch current authenticated user from session cookie
   */
  async getCurrentUser() {
    const response = await fetch(`${API_BASE}/me`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        return null;
      }
      const data = await response.json();
      throw new Error(data.message || 'Failed to fetch current user.');
    }

    const data = await response.json();
    return data.user;
  },

  /**
   * Fetch available institutions and departments for profile configuration
   */
  async getInstitutions() {
    const response = await fetch(`${API_BASE}/institutions`, {
      method: 'GET',
      credentials: 'include'
    });
    if (!response.ok) return [];
    const data = await response.json();
    return data.institutions || [];
  }
};

export default authService;
