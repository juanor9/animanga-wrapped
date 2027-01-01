import { NextResponse } from 'next/server';
import { yearNumber } from '../../lib/constants/year';
import { buildWrappedData } from '../../lib/wrappedDataProcessor';
import { getUserFromRequest } from '../lib/auth';
import connectDB from '../lib/db';
import User from '../models/User';
import WrappedProgress from '../models/WrappedProgress';

export const dynamic = 'force-dynamic';

const fail = (error, status) => ({ response: NextResponse.json({ error }, { status }) });

// The wrapped always belongs to whoever owns the token, never to an id sent by the client.
const getSessionUser = async (request) => {
  const userId = getUserFromRequest(request);
  if (!userId) return fail('Unauthorized', 401);

  await connectDB();
  const user = await User.findById(userId).select('anilistId anilistUsername lists status');

  if (!user) return fail('User not found', 404);
  if (user.status === 'deleted') return fail('Account has been deleted', 410);
  if (user.status === 'suspended') return fail('Account suspended', 403);
  return { user };
};

const resolveYear = (value) => Number(value) || yearNumber || new Date().getFullYear();

/**
 * GET /api/wrapped
 * Returns the cached wrapped, generating it on the first visit.
 */
export async function GET(request) {
  try {
    const { user, response } = await getSessionUser(request);
    if (response) return response;

    const year = resolveYear(new URL(request.url).searchParams.get('year'));
    const filter = { anilistId: user.anilistId, year };
    let progress = await WrappedProgress.findOne(filter);

    if (!progress?.wrappedData?.totalEpisodesWatched) {
      const wrappedData = buildWrappedData(user.lists, year);

      if (wrappedData) {
        progress = await WrappedProgress.findOneAndUpdate(
          filter,
          { $set: { userId: user._id, wrappedData, updatedAt: new Date() } },
          { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
        );
      }
    }

    const hasData = Boolean(progress?.wrappedData?.totalEpisodesWatched);

    return NextResponse.json({
      year,
      userName: user.anilistUsername,
      status: progress?.status || 'not_started',
      lastSlideIndex: progress?.lastSlideIndex || 0,
      wrappedData: hasData ? progress.toObject().wrappedData : null,
    });
  } catch (error) {
    console.error('Error fetching wrapped progress:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * POST /api/wrapped
 * Saves how far the user got. The statistics are only written by GET.
 */
export async function POST(request) {
  try {
    const { user, response } = await getSessionUser(request);
    if (response) return response;

    const { year, status, lastSlideIndex } = await request.json();

    if (status !== 'in_progress' && status !== 'completed') {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }

    const filter = { anilistId: user.anilistId, year: resolveYear(year) };
    const update = { userId: user._id, updatedAt: new Date() };

    if (Number.isInteger(lastSlideIndex) && lastSlideIndex >= 0) {
      update.lastSlideIndex = lastSlideIndex;
    }

    if (status === 'completed') {
      update.status = status;
      update.completedAt = new Date();
    } else {
      // Rewatching a finished wrapped must not mark it as unfinished again
      const current = await WrappedProgress.findOne(filter);
      if (current?.status !== 'completed') update.status = status;
    }

    const progress = await WrappedProgress.findOneAndUpdate(
      filter,
      { $set: update },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );

    return NextResponse.json({
      status: progress.status,
      lastSlideIndex: progress.lastSlideIndex,
    });
  } catch (error) {
    console.error('Error updating wrapped progress:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
