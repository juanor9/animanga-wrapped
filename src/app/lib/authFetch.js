import { logout, setAccessToken } from '../../redux/features/user';
import { store } from '../../redux/store';

const refreshAccessToken = async () => {
  const { refreshToken } = store.getState().UserReducer;

  if (!refreshToken) {
    store.dispatch(logout());
    throw new Error('Session expired. No refresh token found.');
  }

  const response = await fetch('/api/auth/local/refresh', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ refreshToken }),
  });
  const data = await response.json();

  if (!response.ok) {
    store.dispatch(logout());
    throw new Error(data.error || 'Failed to refresh access token.');
  }

  store.dispatch(setAccessToken(data.accessToken));
  return data.accessToken;
};

const authFetch = async (url, options = {}) => {
  const { accessToken } = store.getState().UserReducer;
  const headers = { ...options.headers };

  // Add authorization header if token exists
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  // Make the initial request
  let response = await fetch(url, { ...options, headers });

  // If the request fails with 401 Unauthorized, try to refresh the token
  if (response.status === 401) {
    try {
      headers.Authorization = `Bearer ${await refreshAccessToken()}`;

      // Retry the request with the new token
      response = await fetch(url, { ...options, headers });
    } catch (error) {
      // If refreshing the token fails, the user is logged out
      // and we throw an error to stop the application flow.
      console.error('Session refresh failed:', error);
      window.location.href = '/';
      throw error;
    }
  }

  return response;
};

export default authFetch;
