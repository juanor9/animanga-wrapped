import crypto from 'crypto';
import { NextResponse } from 'next/server';
import connectDB from '../../../lib/db';
import { sendMagicLink } from '../../../lib/email';
import isRateLimited, { getClientIp } from '../../../lib/rateLimit';
import MagicLink from '../../../models/MagicLink';
import User from '../../../models/User';

const LIMIT_WINDOW_MS = 15 * 60 * 1000;
const MAX_LINKS_PER_EMAIL = 3;
const MAX_LINKS_PER_IP = 20;
// Hides whether an email had to be sent
const MIN_RESPONSE_MS = 1000;

const issueMagicLink = async (email) => {
  // Generate secure token
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

  // Delete any existing magic links for this email
  await MagicLink.deleteMany({ email });

  // Create new magic link
  await MagicLink.create({ email, token, expiresAt });

  // Send email
  await sendMagicLink(email, token);
};

export async function POST(request) {
  try {
    await connectDB();

    const { email } = await request.json();

    // Validate email
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Invalid email address' }, { status: 400 });
    }

    const address = email.toLowerCase();

    // Both limits apply whether or not the account exists
    const isLimited =
      (await isRateLimited(
        `magic-ip:${getClientIp(request)}`,
        MAX_LINKS_PER_IP,
        LIMIT_WINDOW_MS
      )) || (await isRateLimited(`magic-email:${address}`, MAX_LINKS_PER_EMAIL, LIMIT_WINDOW_MS));

    if (isLimited) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again in a few minutes.' },
        { status: 429 }
      );
    }

    const startedAt = Date.now();
    const user = await User.findOne({ email: address });

    if (user) {
      try {
        await issueMagicLink(address);
      } catch (error) {
        // Answering differently here would reveal that the account exists
        console.error('Magic link delivery error:', error);
      }
    }

    const remaining = MIN_RESPONSE_MS - (Date.now() - startedAt);
    await new Promise((resolve) => {
      setTimeout(resolve, Math.max(0, remaining));
    });

    return NextResponse.json({
      message: 'If an account exists for this email, we sent it a login link',
    });
  } catch (error) {
    console.error('Magic link send error:', error);
    return NextResponse.json({ error: 'Failed to send magic link' }, { status: 500 });
  }
}
