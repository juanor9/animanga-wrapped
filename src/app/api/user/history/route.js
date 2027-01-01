import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { getUserFromRequest } from '../../lib/auth';
import connectDB from '../../lib/db';
import User from '../../models/User';

/**
 * GET /api/user/history
 * Get user's anime and manga history grouped by year
 */
export async function GET(request) {
  try {
    await connectDB();

    const userId = await getUserFromRequest(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Check if account is deleted
    if (user.status === 'deleted') {
      return NextResponse.json({ error: 'Account has been deleted' }, { status: 410 });
    }

    // user.lists holds one entry per year: { year, animeList, mangaList } of AniList
    // activities. Keep one activity per title so the counts are titles, not updates.
    const uniqueByMedia = (activities = []) => [
      ...new Map(activities.map((activity) => [activity.media?.id, activity])).values(),
    ];

    // Most recent first
    const history = (user.lists || [])
      .map((list) => ({
        year: Number(list.year),
        anime: uniqueByMedia(list.animeList),
        manga: uniqueByMedia(list.mangaList),
      }))
      .sort((a, b) => b.year - a.year);

    return NextResponse.json(
      {
        history,
        totalYears: history.length,
        totalAnime: history.reduce((sum, year) => sum + year.anime.length, 0),
        totalManga: history.reduce((sum, year) => sum + year.manga.length, 0),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error fetching user history:', error);
    return NextResponse.json({ error: 'Failed to fetch user history' }, { status: 500 });
  }
}
