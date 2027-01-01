'use client';

import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { ThemeProvider } from '../../contexts/ThemeProvider';
import authFetch from '../../lib/authFetch';
import Spinner from '../components/Spinner/Spinner';
import WrappedContainer from '../features/wrapped/components/WrappedContainer/WrappedContainer';
import * as Slides from '../features/wrapped/slides';

const SLIDES = [
  ({ userName, year }) => <Slides.S01_Opening userName={userName} year={year} />,
  () => <Slides.S02_YouWatched />,
  ({ data }) => <Slides.S03_TotalMinutes totalMinutes={data.totalMinutesWatched || 0} />,
  () => <Slides.S04_GenresIntro />,
  ({ data }) => <Slides.S05_GenresCount genresCount={data.genresBreakdown?.length || 0} />,
  ({ data }) => <Slides.S06_TopGenres topGenres={data.genresBreakdown || []} />,
  ({ data, year }) => <Slides.S07_GenresCard topGenres={data.genresBreakdown || []} year={year} />,
  () => <Slides.S08_AgeIntro />,
  ({ data }) => <Slides.S09_OtakuAge weightedYear={data.weightedYear || 2020} />,
  ({ data }) => <Slides.S10_EpisodesTotal totalEpisodes={data.totalEpisodesWatched || 0} />,
  ({ data }) => <Slides.S11_TopSeriesReveal topSeries={data.topAnimeByMinutes} />,
  ({ data }) => <Slides.S12_TopSeriesList topSeries={data.topSeries || []} />,
  () => <Slides.S13_ClubIntro />,
  ({ data }) => <Slides.S14_ClubReveal club={data.club} />,
  ({ year }) => <Slides.S15_ThankYou year={year} />,
  ({ data, year, onComplete }) => (
    <Slides.S16_Summary wrappedData={data} year={year} onComplete={onComplete} />
  ),
];

const saveProgress = (progress) =>
  authFetch('/api/wrapped', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(progress),
  });

const WrappedClient = () => {
  const router = useRouter();
  const locale = useLocale();
  const isSessionRestored = useSelector((state) => state.UserReducer.isSessionRestored);
  const hasSession = useSelector((state) => Boolean(state.UserReducer.accessToken));
  const [wrapped, setWrapped] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const year = wrapped?.year;
  const dashboardPath = `/${locale}/user`;

  useEffect(() => {
    if (!isSessionRestored) return;
    if (!hasSession) {
      router.push(`/${locale}`);
      return;
    }

    const fetchWrappedData = async () => {
      try {
        const response = await authFetch('/api/wrapped');

        if (!response.ok) {
          throw new Error('Failed to fetch progress');
        }

        setWrapped(await response.json());
      } catch (err) {
        console.error('Error fetching wrapped data:', err);
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };

    fetchWrappedData();
  }, [isSessionRestored, hasSession, locale, router]);

  const handleProgress = useCallback(
    async (slideIndex) => {
      try {
        // Reaching the summary completes the Wrapped, even if its button is never pressed
        const status = slideIndex === SLIDES.length - 1 ? 'completed' : 'in_progress';
        await saveProgress({ year, status, lastSlideIndex: slideIndex });
      } catch (err) {
        console.error('Error updating progress:', err);
      }
    },
    [year]
  );

  const handleComplete = useCallback(async () => {
    try {
      await saveProgress({ year, status: 'completed', lastSlideIndex: SLIDES.length - 1 });
    } catch (err) {
      console.error('Error completing wrapped:', err);
    }
    router.push(dashboardPath);
  }, [year, dashboardPath, router]);

  const slides = useMemo(() => {
    if (!wrapped?.wrappedData) return [];

    const props = {
      data: wrapped.wrappedData,
      userName: wrapped.userName,
      year: wrapped.year,
      onComplete: handleComplete,
    };
    return SLIDES.map((render) => () => render(props));
  }, [wrapped, handleComplete]);

  if (isLoading) {
    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100vh',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        }}
      >
        <Spinner />
      </div>
    );
  }

  if (error || !wrapped?.wrappedData) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100vh',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: 'white',
          padding: '2rem',
          textAlign: 'center',
        }}
      >
        <h1>Oops!</h1>
        <p>
          {wrapped && !error
            ? `No encontramos actividad de anime de ${wrapped.year} para tu Wrapped.`
            : 'No pudimos cargar tu Wrapped.'}
        </p>
        <button
          onClick={() => router.push(dashboardPath)}
          style={{
            marginTop: '2rem',
            padding: '1rem 2rem',
            background: 'white',
            color: '#667eea',
            border: 'none',
            borderRadius: '24px',
            fontWeight: 'bold',
            cursor: 'pointer',
          }}
          type="button"
        >
          Ir a mi panel
        </button>
      </div>
    );
  }

  const canSkip = wrapped.status === 'completed';

  return (
    <ThemeProvider year={year}>
      <WrappedContainer
        slides={slides}
        onComplete={handleComplete}
        onProgress={handleProgress}
        initialSlide={Math.min(wrapped.lastSlideIndex, slides.length - 1)}
        canSkip={canSkip}
      />
    </ThemeProvider>
  );
};

export default WrappedClient;
