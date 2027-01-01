import { expect } from 'chai';
import mongoose from 'mongoose';
import User from '../../src/app/api/models/User';

const USER_ID = '507f1f77bcf86cd799439011';
const requestWith = (token) => ({ headers: { get: () => (token ? `Bearer ${token}` : null) } });

describe('authenticated user', () => {
  let auth;

  beforeAll(() => {
    process.env.JWT_SECRET = 'test-secret-that-is-long-enough-for-hs256';
    auth = require('../../src/app/api/lib/auth');
  });

  it('is identified by an id that Mongoose can query with', () => {
    const token = auth.generateAccessToken(new mongoose.Types.ObjectId(USER_ID));
    const userId = auth.getUserFromRequest(requestWith(token));

    expect(userId).to.equal(USER_ID);
    expect(() => User.findById(userId).cast()).to.not.throw();
  });

  it('is null without a valid token', () => {
    expect(auth.getUserFromRequest(requestWith(null))).to.equal(null);
    expect(auth.getUserFromRequest(requestWith('nope'))).to.equal(null);
  });

  it('keeps the account state when suspended or deleted', () => {
    const user = User.hydrate({ _id: USER_ID, email: 'a@b.co' });
    user.status = 'suspended';
    user.suspendedReason = 'break';

    expect(user.$__delta()[1].$set).to.include({ status: 'suspended', suspendedReason: 'break' });
  });
});
