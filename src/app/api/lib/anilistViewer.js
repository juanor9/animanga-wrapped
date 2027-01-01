const ANILIST_API = 'https://graphql.anilist.co';
const VIEWER_QUERY = 'query { Viewer { id name avatar { large } } }';

/**
 * Ask AniList who owns an access token.
 * Returns null when AniList rejects the token and throws when it cannot answer.
 */
export default async function getAniListViewer(accessToken) {
  const response = await fetch(ANILIST_API, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: VIEWER_QUERY }),
    cache: 'no-store',
  });

  if (response.status === 429 || response.status >= 500) {
    throw new Error(`AniList is unavailable (${response.status})`);
  }

  if (!response.ok) {
    return null;
  }

  const { data } = await response.json();
  return data?.Viewer ?? null;
}
