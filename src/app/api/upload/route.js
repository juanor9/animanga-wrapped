import crypto from 'crypto';
import { put } from '@vercel/blob';
import { NextResponse } from 'next/server';
import { getUserFromRequest } from '../lib/auth';
import connectDB from '../lib/db';
import User from '../models/User';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const PNG_SIGNATURE = '89504e470d0a1a0a';

export async function POST(request) {
  try {
    // Verify authentication
    const userId = getUserFromRequest(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    const user = await User.findById(userId).select('anilistId status');
    if (!user || user.status !== 'active') {
      return NextResponse.json({ error: 'Account is not active' }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get('image');
    const type = formData.get('type');

    // Validate type
    if (type !== 'media' && type !== 'stats') {
      return NextResponse.json(
        { error: "Invalid upload type. Must be 'media' or 'stats'" },
        { status: 400 }
      );
    }

    if (!file || typeof file === 'string') {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: 'File is too large' }, { status: 413 });
    }

    // The app only uploads PNG captures. Check the content, not the client's label.
    const header = Buffer.from(await file.slice(0, 8).arrayBuffer()).toString('hex');
    if (header !== PNG_SIGNATURE) {
      return NextResponse.json({ error: 'Only PNG images are allowed' }, { status: 415 });
    }

    // Nothing in the path comes from the request
    const pathname = `${type}/${user.anilistId}/${Date.now()}-${crypto.randomUUID()}.png`;

    // Upload to Vercel Blob
    const blob = await put(pathname, file, {
      access: 'public',
      addRandomSuffix: false,
      contentType: 'image/png',
      // The store is configured with the AMW_ prefix; undefined falls back to
      // the SDK default (BLOB_READ_WRITE_TOKEN).
      token: process.env.AMW_READ_WRITE_TOKEN,
    });

    return NextResponse.json({
      secure_url: blob.url,
      url: blob.url,
      pathname: blob.pathname,
    });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}
