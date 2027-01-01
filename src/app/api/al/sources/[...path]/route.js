import { NextResponse } from 'next/server';

// SVG is left out on purpose: it can run scripts on this origin
const IMAGE_TYPES = ['image/avif', 'image/gif', 'image/jpeg', 'image/png', 'image/webp'];

export async function GET(request, { params }) {
  try {
    // Reconstruct the path from the dynamic segments
    const path = params.path.join('/');
    const anilistUrl = `https://s4.anilist.co/${path}`;

    // Fetch the image from AniList
    const response = await fetch(anilistUrl);

    if (!response.ok) {
      return NextResponse.json({ error: 'Image not found on AniList' }, { status: 404 });
    }

    // Get the image buffer and content type
    const imageBuffer = await response.arrayBuffer();
    const contentType = response.headers.get('content-type') || 'image/png';

    if (!IMAGE_TYPES.includes(contentType.split(';')[0].trim().toLowerCase())) {
      return NextResponse.json({ error: 'Unsupported content type' }, { status: 415 });
    }

    // Return the image with appropriate headers
    return new NextResponse(imageBuffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable', // Cache for 1 year
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Proxy error:', error);
    return NextResponse.json({ error: 'Failed to fetch image from AniList' }, { status: 500 });
  }
}
