'use client';

import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import Spinner from '../../../../components/Spinner/Spinner';
import UserStats from '../../../userStats/components/UserStats/UserStats';
import { getUserProfile } from '../../services/userPage';

const UserDisplay = () => {
  const router = useRouter();
  const locale = useLocale();
  const dispatch = useDispatch();
  const { user, isSessionRestored } = useSelector((state) => state.UserReducer);
  const hasSession = useSelector((state) => Boolean(state.UserReducer.accessToken));
  const [error, setError] = useState(null);

  // Right after registration the lists are already in the store
  const isLoaded = Boolean(user.lists && user.listUsername);

  useEffect(() => {
    if (!isSessionRestored) return;
    if (!hasSession) {
      router.push(`/${locale}`);
      return;
    }
    if (isLoaded) return;

    dispatch(getUserProfile()).then((result) => {
      if (!getUserProfile.rejected.match(result)) return;
      // The profile page explains suspended accounts and lets them reactivate
      if (result.payload.status === 403) router.push(`/${locale}/profile`);
      else setError(result.payload.error);
    });
  }, [isSessionRestored, hasSession, isLoaded, locale, router, dispatch]);

  if (error) return <p role="alert">{error}</p>;
  if (!isLoaded) return <Spinner />;

  return <UserStats lists={user.lists} />;
};
export default UserDisplay;
