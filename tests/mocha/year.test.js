import { expect } from 'chai';
import { getWrappedYear, yearNumber, yearString } from '../../src/app/lib/constants/year.js';

describe('Year constants', () => {
  it('uses the year before the given date', () => {
    expect(getWrappedYear(new Date('2027-01-01T00:00:00Z'))).to.equal(2026);
    expect(getWrappedYear(new Date('2027-12-31T23:59:59Z'))).to.equal(2026);
    expect(getWrappedYear(new Date('2028-01-01T00:00:00Z'))).to.equal(2027);
  });

  it('exposes the same year as a number and as a string', () => {
    expect(yearNumber).to.equal(getWrappedYear());
    expect(yearString).to.equal(String(yearNumber));
  });
});
