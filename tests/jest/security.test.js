import { put } from '@vercel/blob';
import { expect } from 'chai';
import { GET as getImage } from '../../src/app/api/al/sources/[...path]/route';
import { POST as sendLink } from '../../src/app/api/auth/magic-link/send/route';
import { sendMagicLink } from '../../src/app/api/lib/email';
import isRateLimited from '../../src/app/api/lib/rateLimit';
import MagicLink from '../../src/app/api/models/MagicLink';
import User from '../../src/app/api/models/User';
import { POST as upload } from '../../src/app/api/upload/route';
import { POST as register } from '../../src/app/api/users/route';

jest.mock('@vercel/blob', () => ({ put: jest.fn() }));
jest.mock('../../src/app/api/lib/db', () => jest.fn());
jest.mock('../../src/app/api/lib/email', () => ({ sendMagicLink: jest.fn() }));
jest.mock('../../src/app/api/lib/rateLimit', () => ({
  __esModule: true,
  default: jest.fn(),
  getClientIp: () => '127.0.0.1',
}));
// The token module reads the secret as soon as it is imported
jest.mock('../../src/app/api/lib/auth', () => {
  process.env.JWT_SECRET = 'test-secret-that-is-long-enough-for-hs256';
  return jest.requireActual('../../src/app/api/lib/auth');
});

const auth = require('../../src/app/api/lib/auth');

const USER_ID = '507f1f77bcf86cd799439011';
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
const jsonRequest = (body) => ({ headers: new Headers(), json: async () => body });
const bearer = (token) => ({ headers: new Headers({ authorization: `Bearer ${token}` }) });

beforeEach(() => {
  jest.restoreAllMocks();
  isRateLimited.mockReset().mockResolvedValue(false);
  sendMagicLink.mockReset();
  put.mockReset().mockResolvedValue({ url: 'https://blob/x.png', pathname: 'x.png' });
});

describe('session tokens', () => {
  it('cannot be used in place of each other', () => {
    const access = auth.generateAccessToken(USER_ID);
    const refresh = auth.generateRefreshToken(USER_ID);

    expect(auth.getUserFromRequest(bearer(access))).to.equal(USER_ID);
    expect(auth.getUserFromRequest(bearer(refresh))).to.equal(null);
    expect(auth.verifyToken(access, 'refresh')).to.equal(null);
    expect(auth.verifyToken(refresh, 'refresh').userId).to.equal(USER_ID);
  });
});

describe('registration', () => {
  const body = {
    anilistId: 999,
    anilistUsername: 'someone-else',
    anilistAccessToken: 'token',
    email: 'A@b.co',
    country: 'CO',
    isAdult: true,
    termsAccepted: true,
    privacyAccepted: true,
  };

  it('takes the identity from AniList and does not keep its token', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(Response.json({ data: { Viewer: { id: 7, name: 'owner' } } }));
    jest.spyOn(User, 'findOne').mockResolvedValue(null);
    const create = jest.spyOn(User, 'create').mockImplementation(async (data) => ({
      ...data,
      _id: USER_ID,
    }));

    expect((await register(jsonRequest(body))).status).to.equal(201);
    expect(create.mock.calls[0][0]).to.include({ anilistId: 7, anilistUsername: 'owner' });
    expect(create.mock.calls[0][0]).to.not.have.property('anilistAccessToken');
  });

  it('refuses a token that AniList rejects', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response('{}', { status: 400 }));
    const create = jest.spyOn(User, 'create');

    expect((await register(jsonRequest(body))).status).to.equal(401);
    expect(create.mock.calls).to.have.length(0);
  });
});

describe('magic link', () => {
  const ask = async () => {
    const response = await sendLink(jsonRequest({ email: 'a@b.co' }));
    return [response.status, await response.json()];
  };

  it('answers the same whether or not the account exists, even if delivery fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(MagicLink, 'deleteMany').mockResolvedValue({});
    jest.spyOn(MagicLink, 'create').mockResolvedValue({});
    const findOne = jest.spyOn(User, 'findOne').mockResolvedValue(null);
    const unknown = await ask();

    findOne.mockResolvedValue({ email: 'a@b.co' });
    sendMagicLink.mockRejectedValue(new Error('provider down'));

    expect(await ask()).to.deep.equal(unknown);
    expect(unknown[0]).to.equal(200);
    expect(sendMagicLink.mock.calls).to.have.length(1);
  });

  it('stops before looking anything up once over the limit', async () => {
    isRateLimited.mockResolvedValue(true);
    const findOne = jest.spyOn(User, 'findOne');

    expect((await ask())[0]).to.equal(429);
    expect(findOne.mock.calls).to.have.length(0);
  });
});

describe('upload', () => {
  const uploadRequest = (bytes, status = 'active') => {
    jest.spyOn(User, 'findById').mockReturnValue({
      select: async () => ({ anilistId: 7, status }),
    });
    const form = new FormData();
    form.append('image', new Blob([bytes], { type: 'image/png' }), 'card.html');
    form.append('type', 'stats');
    form.append('username', '../someone-else');
    return { ...bearer(auth.generateAccessToken(USER_ID)), formData: async () => form };
  };

  it('chooses the path on the server and always stores a PNG', async () => {
    expect((await upload(uploadRequest(PNG))).status).to.equal(200);

    const [pathname, , options] = put.mock.calls[0];
    expect(pathname).to.match(/^stats\/7\/\d+-[0-9a-f-]+\.png$/);
    expect(options.contentType).to.equal('image/png');
  });

  it('refuses other content and inactive accounts', async () => {
    expect((await upload(uploadRequest('<script></script>'))).status).to.equal(415);
    expect((await upload(uploadRequest(PNG, 'suspended'))).status).to.equal(403);
    expect(put.mock.calls).to.have.length(0);
  });
});

describe('image proxy', () => {
  const proxy = async (contentType) => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response('x', { headers: { 'content-type': contentType } }));
    return (await getImage({}, { params: { path: ['a.img'] } })).status;
  };

  it('only passes raster images through', async () => {
    expect(await proxy('image/jpeg')).to.equal(200);
    expect(await proxy('image/svg+xml')).to.equal(415);
    expect(await proxy('text/html; charset=utf-8')).to.equal(415);
  });
});

describe('rate limit', () => {
  it('is over once the shared counter passes the limit', async () => {
    const actual = jest.requireActual('../../src/app/api/lib/rateLimit');
    const RateLimit = jest.requireActual('../../src/app/api/models/RateLimit').default;
    const update = jest.spyOn(RateLimit, 'findOneAndUpdate').mockResolvedValue({ count: 3 });

    expect(await actual.default('magic-email:a@b.co', 3, 1000)).to.equal(false);
    expect(await actual.default('magic-email:a@b.co', 2, 1000)).to.equal(true);
    expect(update.mock.calls[0][0].key).to.not.include('a@b.co');
  });
});
