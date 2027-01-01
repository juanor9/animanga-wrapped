import { expect } from 'chai';

import {
  buildWrappedData,
  parseEpisodesWatched,
  processWrappedData,
} from '../../src/app/lib/wrappedDataProcessor';

const activity = (progress, { id = 1, duration = 24, status = 'watched episode' } = {}) => ({
  status,
  progress,
  createdAt: Date.UTC(2025, 2, 10) / 1000,
  media: {
    id,
    duration,
    format: 'TV',
    genres: ['Action'],
    startDate: { year: 2020 },
    title: { userPreferred: `Series ${id}` },
    coverImage: { large: `cover-${id}.jpg` },
  },
});

describe('parseEpisodesWatched', () => {
  it('counts a single number as one episode and a range inclusively', () => {
    expect(parseEpisodesWatched('9')).to.equal(1);
    expect(parseEpisodesWatched('116 - 120')).to.equal(5);
    expect(parseEpisodesWatched(null)).to.equal(0);
    expect(parseEpisodesWatched('abc')).to.equal(0);
  });
});

describe('processWrappedData', () => {
  it('accumulates the activities of each series', () => {
    const data = processWrappedData(
      [activity('1 - 4'), activity('5'), activity('1', { id: 2 })],
      2025
    );

    expect(data.totalEpisodesWatched).to.equal(6);
    expect(data.totalMinutesWatched).to.equal(144);
    expect(data.totalSeries).to.equal(2);
    expect(data.topAnimeByMinutes).to.include({ id: 1, episodesWatched: 5, minutesWatched: 120 });
    expect(data.genresBreakdown).to.deep.equal([{ genre: 'Action', minutesWatched: 144 }]);
    expect(data.monthlyHighlights[0]).to.include({ month: 2, topSeriesTitle: 'Series 1' });
    expect(data.weightedYear).to.equal(2020);
    expect(data.club.name).to.be.a('string');
  });

  it('ignores manga, plans and entries without progress', () => {
    const data = processWrappedData(
      [
        activity('3', { duration: null }),
        activity(null, { status: 'plans to watch' }),
        activity(null, { status: 'completed' }),
      ],
      2025
    );

    expect(data).to.equal(null);
  });

  it('only reads the lists of the requested year', () => {
    const lists = [{ year: '2025', animeList: [activity('1')] }];

    expect(buildWrappedData(lists, 2025).totalEpisodesWatched).to.equal(1);
    expect(buildWrappedData(lists, 2024)).to.equal(null);
    expect(buildWrappedData(undefined, 2025)).to.equal(null);
  });
});
