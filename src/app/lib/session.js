// Persists the JWT pair so the session survives reloads and the magic-link landing page.
const ACCESS_KEY = 'accessToken';
const REFRESH_KEY = 'refreshToken';

const writeItem = (key, value) => {
  if (value) window.localStorage.setItem(key, value);
  else window.localStorage.removeItem(key);
};

export const readSession = () => ({
  accessToken: window.localStorage.getItem(ACCESS_KEY),
  refreshToken: window.localStorage.getItem(REFRESH_KEY),
});

export const writeSession = ({ accessToken, refreshToken }) => {
  writeItem(ACCESS_KEY, accessToken);
  writeItem(REFRESH_KEY, refreshToken);
};
