import { NextResponse } from 'next/server';
import getAniListViewer from '../lib/anilistViewer';
import { generateAccessToken, generateRefreshToken } from '../lib/auth';
import connectDB from '../lib/db';
import isRateLimited, { getClientIp } from '../lib/rateLimit';
import User from '../models/User';

const MAX_REGISTRATIONS_PER_IP = 10;
const REGISTRATION_WINDOW_MS = 60 * 60 * 1000;

export async function POST(request) {
  try {
    await connectDB();

    const limitKey = `register:${getClientIp(request)}`;
    if (await isRateLimited(limitKey, MAX_REGISTRATIONS_PER_IP, REGISTRATION_WINDOW_MS)) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 }
      );
    }

    const {
      // AniList OAuth data. Only the token is read: the identity comes from AniList.
      anilistAccessToken,
      // User-provided data
      email,
      country,
      isAdult,
      // Consents
      termsAccepted,
      privacyAccepted,
      // Lists preference
      lists,
    } = await request.json();

    // Validate required fields
    if (!anilistAccessToken || !email || !country) {
      return NextResponse.json(
        { error: 'AniList connection, email, and country are required' },
        { status: 400 }
      );
    }

    // Validate age
    if (!isAdult) {
      return NextResponse.json(
        { error: 'You must be 18 or older to use this service' },
        { status: 403 }
      );
    }

    // Validate consents
    if (!termsAccepted || !privacyAccepted) {
      return NextResponse.json(
        { error: 'You must accept the Terms and Privacy Policy' },
        { status: 400 }
      );
    }

    // Validate email format
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Invalid email format' }, { status: 400 });
    }

    // Prove that whoever registers owns the AniList account
    let viewer;
    try {
      viewer = await getAniListViewer(anilistAccessToken);
    } catch (error) {
      console.error('AniList verification error:', error);
      return NextResponse.json(
        { error: 'AniList is not responding. Please try again in a few minutes.' },
        { status: 503 }
      );
    }

    if (!viewer) {
      return NextResponse.json(
        { error: 'Your AniList session is not valid. Connect your account again.' },
        { status: 401 }
      );
    }

    const anilistId = viewer.id;

    // Check if user already exists (by anilistId or email)
    const existingUser = await User.findOne({
      $or: [{ anilistId }, { email: email.toLowerCase() }],
    });

    if (existingUser) {
      if (existingUser.anilistId === anilistId) {
        return NextResponse.json(
          { error: 'An account with this AniList profile already exists' },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 409 }
      );
    }

    // Create user
    const now = new Date();
    const userDataToCreate = {
      anilistId,
      anilistUsername: viewer.name,
      anilistAvatar: viewer.avatar?.large || null,
      email: email.toLowerCase(),
      country,
      isAdult,
      consents: {
        termsAccepted,
        termsAcceptedAt: now,
        privacyAccepted,
        privacyAcceptedAt: now,
      },
      lists: lists || [],
    };

    const user = await User.create(userDataToCreate);

    // Generate JWT tokens
    const accessToken = generateAccessToken(user._id.toString());
    const refreshToken = generateRefreshToken(user._id.toString());

    // Return user data
    const userResponse = {
      id: user._id.toString(),
      anilistId: user.anilistId,
      anilistUsername: user.anilistUsername,
      anilistAvatar: user.anilistAvatar,
      email: user.email,
      country: user.country,
      emailVerified: user.emailVerified,
      lists: user.lists,
    };

    return NextResponse.json(
      {
        accessToken,
        refreshToken,
        user: userResponse,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating user:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
