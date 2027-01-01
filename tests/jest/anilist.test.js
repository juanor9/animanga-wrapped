import { expect } from 'chai';
import getClient from '../../src/app/lib/apollo-client';
import { getAnimeList, getMangaList } from '../../src/app/lib/anilist';

jest.mock('../../src/app/lib/apollo-client', () => jest.fn());

const LAST_PAGE = 3;
const query = jest.fn(async ({ variables: { page } }) => ({
  data: {
    Page: {
      activities: [page],
      pageInfo: { lastPage: LAST_PAGE, hasNextPage: page < LAST_PAGE },
    },
  },
}));

describe('AniList pagination', () => {
  beforeAll(() => {
    getClient.mockReturnValue({ query });
  });

  it.each([
    ['anime', getAnimeList],
    ['manga', getMangaList],
  ])('fetches every page of the %s list', async (_name, getList) => {
    expect(await getList(1)).to.deep.equal([1, 2, 3]);
  });
});
