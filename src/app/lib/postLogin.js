import authFetch from './authFetch';

/** Where to go after logging in: the wrapped until it has been finished, then the dashboard. */
const getPostLoginPath = async (locale) => {
  try {
    const response = await authFetch('/api/wrapped');
    if (response.ok) {
      const { status, wrappedData } = await response.json();
      if (wrappedData && status !== 'completed') return `/${locale}/wrapped`;
    }
  } catch (error) {
    console.error('Error checking wrapped status:', error);
  }
  return `/${locale}/user`;
};

export default getPostLoginPath;
