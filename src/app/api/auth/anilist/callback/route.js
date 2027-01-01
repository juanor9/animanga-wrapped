import { NextResponse } from 'next/server';
import getAniListViewer from '../../../lib/anilistViewer';

export async function POST(request) {
  try {
    const { accessToken } = await request.json();

    if (!accessToken) {
      return NextResponse.json({ error: 'Access token is required' }, { status: 400 });
    }

    // Fetch user data from AniList
    const viewer = await getAniListViewer(accessToken);

    if (!viewer) {
      return NextResponse.json({ error: 'Failed to fetch AniList user data' }, { status: 401 });
    }

    // Calculate token expiry (AniList tokens last 1 year)
    const tokenExpiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

    return NextResponse.json({
      anilistId: viewer.id,
      anilistUsername: viewer.name,
      anilistAvatar: viewer.avatar?.large || null,
      anilistAccessToken: accessToken,
      anilistTokenExpiry: tokenExpiry,
    });
  } catch (error) {
    console.error('AniList callback error:', error);
    return NextResponse.json(
      { error: 'Failed to process AniList authentication' },
      { status: 500 }
    );
  }
}
