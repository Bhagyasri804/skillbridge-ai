/**
 * Authentication Service
 * Communicates with real Express backend authentication endpoints.
 * Automatically handles HTTP-only cookie sessions with credentials: 'include'.
 */

const API_BASE = '/api/auth';

function validUser(user) {
  return user !== null && typeof user === 'object' && !Array.isArray(user) &&
    (typeof user.id === 'string' && user.id.length > 0 || Number.isSafeInteger(user.id)) &&
    typeof user.role === 'string' && user.role.length > 0;
}

async function readJsonResponse(response) {
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json') && !contentType.includes('+json')) {
    return null;
  }

  try {
    return await response.json();
  } catch {
    return null;
  }
}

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

    let response;
    try {
      response = await fetch(`${API_BASE}/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
    } catch {
      throw new Error('Unable to connect to the registration service. Check that the backend is running and try again.');
    }

    const data = await readJsonResponse(response);

    if (!response.ok) {
      throw new Error(
        data?.message ||
        `Registration service returned an unexpected response (HTTP ${response.status}). Check the backend connection and try again.`
      );
    }

    if (!validUser(data?.user)) {
      throw new Error('Registration service returned an invalid response. Please try again later.');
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

    let response;
    try { response = await fetch(`${API_BASE}/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(payload),
    });

    } catch (error) {
      throw new Error('Unable to connect to the login service.', { cause: error });
    }
    const data = await readJsonResponse(response);
    if (!response.ok) throw new Error(data?.message || `Login failed (HTTP ${response.status}).`);
    if (!validUser(data?.user)) throw new Error('Login service returned an invalid response.');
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
      const data = await readJsonResponse(response);
      if (!response.ok || data?.success !== true) return { success: false };
      return data;
    } catch {
      return { success: false };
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
      const data = await readJsonResponse(response);
      throw new Error(data?.message || 'Failed to fetch current user.');
    }

    const data = await readJsonResponse(response);
    if (!validUser(data?.user)) throw new Error('Session service returned an invalid response.');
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
    const data = await readJsonResponse(response);
    return Array.isArray(data?.institutions) ? data.institutions : [];
  }
};

export default authService;
