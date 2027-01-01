/**
 * Builds the Wrapped statistics from the AniList activity stored on the user
 * (`user.lists[].animeList`). See CLAUDE.md for the episode counting rules.
 */

// Same statuses the dashboard treats as "watched"
const WATCHED_STATUSES = new Set([
  'watched episode',
  'completed',
  'rewatched episode',
  'rewatched',
]);

// Club percentages are fixed values, they are not computed from real users.
const CLUBS = {
  marathon: {
    id: 'marathon',
    name: 'Club Maratón Nocturno',
    description: 'Tu club maratonea series largas y vive pegado a los opening y ending.',
  },
  explorer: {
    id: 'explorer',
    name: 'Club Explorador de Géneros',
    description: 'Nunca te quedas en un solo género. La variedad es tu lema.',
  },
  collector: {
    id: 'collector',
    name: 'Club Coleccionista',
    description: 'Terminas más series que la mayoría. Tu lista está siempre al día.',
  },
  seasonal: {
    id: 'seasonal',
    name: 'Club Seasonal',
    description: 'Siempre estás al día con lo último. Las temporadas no se te escapan.',
  },
};

const ROLES = {
  binge_watcher: {
    role: 'Maratonista',
    description: 'Ves muchos episodios seguidos de pocas series.',
  },
  variety_seeker: {
    role: 'Explorador de Géneros',
    description: 'Saltas entre géneros y formatos sin quedarte en tu zona de confort.',
  },
  completionist: {
    role: 'Coleccionista',
    description: 'Guardas todo en tu lista y terminas más series que la mayoría.',
  },
  trend_follower: {
    role: 'Seguidor de Tendencias',
    description: 'Te enfocas en lo nuevo y popular de cada temporada.',
  },
};

/**
 * Determines user's club based on viewing patterns
 */
function determineClub(stats, year) {
  const { totalSeries, totalEpisodesWatched, genresBreakdown, topSeries } = stats;

  const avgEpisodesPerSeries = totalSeries > 0 ? totalEpisodesWatched / totalSeries : 0;
  const genreCount = genresBreakdown.length;
  const hasLongSeries = topSeries.some((s) => s.episodesWatched > 50);

  if (hasLongSeries && avgEpisodesPerSeries > 30) {
    return {
      ...CLUBS.marathon,
      percentage: 23,
      role: ROLES.binge_watcher.role,
      roleDescription: ROLES.binge_watcher.description,
    };
  }

  if (genreCount >= 8) {
    return {
      ...CLUBS.explorer,
      percentage: 31,
      role: ROLES.variety_seeker.role,
      roleDescription: ROLES.variety_seeker.description,
    };
  }

  const recentSeriesCount = topSeries.filter((s) => s.startYear >= year - 1).length;

  if (recentSeriesCount >= topSeries.length * 0.6) {
    return {
      ...CLUBS.seasonal,
      percentage: 19,
      role: ROLES.trend_follower.role,
      roleDescription: ROLES.trend_follower.description,
    };
  }

  return {
    ...CLUBS.collector,
    percentage: 27,
    role: ROLES.completionist.role,
    roleDescription: ROLES.completionist.description,
  };
}

/**
 * Parses an AniList activity `progress` value into a number of episodes:
 * "9" is ONE episode (episode 9), "116 - 120" is five, empty is zero.
 */
export function parseEpisodesWatched(progress) {
  if (!progress) return 0;
  const parts = String(progress)
    .split(' - ')
    .map((part) => parseInt(part, 10));
  if (parts.some((part) => Number.isNaN(part))) return 0;
  if (parts.length === 1) return 1;
  const [start, end] = parts;
  return Math.max(end - start + 1, 0);
}

const addTo = (map, key, minutes) => map.set(key, (map.get(key) || 0) + minutes);

const toBreakdown = (map, keyName) =>
  Array.from(map, ([key, minutesWatched]) => ({ [keyName]: key, minutesWatched })).sort(
    (a, b) => b.minutesWatched - a.minutesWatched
  );

const byMinutes = (a, b) => b.minutesWatched - a.minutesWatched;

/**
 * @param {Array} activities AniList anime list activities
 * @param {number} year Wrapped year
 * @returns {Object|null} statistics, or null when there is nothing to show
 */
export function processWrappedData(activities = [], year) {
  let totalEpisodesWatched = 0;
  let totalMinutesWatched = 0;
  const series = new Map();
  const months = new Map();

  activities.forEach((activity) => {
    const { media } = activity;
    if (!media || !WATCHED_STATUSES.has(activity.status)) return;

    const duration = Number(media.duration);
    // Entries without duration (manga) have no watch time
    if (!Number.isFinite(duration) || duration <= 0) return;

    const episodes = parseEpisodesWatched(activity.progress);
    if (episodes === 0) return;

    const minutes = episodes * duration;
    totalEpisodesWatched += episodes;
    totalMinutesWatched += minutes;

    const entry = series.get(media.id) || {
      id: media.id,
      title: media.title?.userPreferred || media.title?.romaji || media.title?.english || 'Unknown',
      coverImage: media.coverImage?.large || media.coverImage?.medium || '',
      format: media.format || 'TV',
      episodesWatched: 0,
      minutesWatched: 0,
      media,
    };
    entry.episodesWatched += episodes;
    entry.minutesWatched += minutes;
    series.set(media.id, entry);

    if (activity.createdAt) {
      const month = new Date(activity.createdAt * 1000).getUTCMonth();
      if (!months.has(month)) months.set(month, new Map());
      addTo(months.get(month), media.id, minutes);
    }
  });

  if (series.size === 0) return null;

  const genres = new Map();
  const formats = new Map();
  const years = new Map();

  series.forEach(({ media, minutesWatched }) => {
    media.genres?.forEach((genre) => addTo(genres, genre, minutesWatched));
    if (media.format) addTo(formats, media.format, minutesWatched);
    if (media.startDate?.year) addTo(years, media.startDate.year, minutesWatched);
  });

  const topSeries = Array.from(series.values())
    .sort(byMinutes)
    .slice(0, 5)
    .map(({ media, ...entry }) => ({ ...entry, startYear: media.startDate?.year || 0 }));

  const monthlyHighlights = Array.from(months, ([month, minutesBySeries]) => {
    const [id, minutesWatched] = Array.from(minutesBySeries).sort((a, b) => b[1] - a[1])[0];
    const { title, coverImage } = series.get(id);
    return { month, topSeriesTitle: title, topSeriesCover: coverImage, minutesWatched };
  }).sort((a, b) => a.month - b.month);

  // Average release year, weighted by time spent, over series with a known year
  const datedMinutes = Array.from(years.values()).reduce((sum, minutes) => sum + minutes, 0);
  const weightedYear = datedMinutes
    ? Math.round(
        Array.from(years).reduce((sum, [startYear, minutes]) => sum + startYear * minutes, 0) /
          datedMinutes
      )
    : 0;

  const stats = {
    totalMinutesWatched,
    totalEpisodesWatched,
    totalSeries: series.size,
    topAnimeByMinutes: topSeries[0],
    topSeries,
    genresBreakdown: toBreakdown(genres, 'genre'),
    formatsBreakdown: toBreakdown(formats, 'format'),
    yearsBreakdown: toBreakdown(years, 'year').sort((a, b) => a.year - b.year),
    monthlyHighlights,
    weightedYear,
  };

  return { ...stats, club: determineClub(stats, year) };
}

/** Picks the anime activity of `year` out of `user.lists` and processes it */
export function buildWrappedData(lists, year) {
  const yearLists = lists?.find((list) => Number(list.year) === year);
  return yearLists?.animeList ? processWrappedData(yearLists.animeList, year) : null;
}
