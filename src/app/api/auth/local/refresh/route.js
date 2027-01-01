import { NextResponse } from 'next/server';
import { generateAccessToken, verifyToken } from '../../../lib/auth';
import connectDB from '../../../lib/db';
import User from '../../../models/User';

export async function POST(request) {
  try {
    const { refreshToken } = await request.json();

    if (!refreshToken) {
      return NextResponse.json({ error: 'Refresh token is required' }, { status: 400 });
    }

    // Verify refresh token
    const payload = verifyToken(refreshToken, 'refresh');
    const invalid = () =>
      NextResponse.json({ error: 'Invalid or expired refresh token' }, { status: 401 });

    if (!payload?.userId) {
      return invalid();
    }

    await connectDB();

    // Suspended accounts keep their session so that they can reactivate themselves
    const user = await User.findById(payload.userId).select('status');
    if (!user || user.status === 'deleted') {
      return invalid();
    }

    // Generate new access token
    const accessToken = generateAccessToken(payload.userId);

    return NextResponse.json({ accessToken });
  } catch (error) {
    console.error('Refresh token error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
