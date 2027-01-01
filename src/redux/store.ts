'use client';

import { configureStore } from '@reduxjs/toolkit';
import MALReducer from './features/MAL';
import UploadsReducer from './features/uploads';
import UserReducer from './features/user';
import userDataReducer from '../app/[locale]/features/user/reducer/userSlice';
import { writeSession } from '../app/lib/session';

export const store = configureStore({
  reducer: {
    MALReducer,
    UserReducer,
    UploadsReducer,
    userData: userDataReducer,
  },
  devTools: process.env.NODE_ENV !== 'production',
});

// Mirror token changes (login, refresh, logout) into localStorage.
let persisted = { accessToken: null, refreshToken: null };
store.subscribe(() => {
  const { accessToken, refreshToken } = store.getState().UserReducer;
  if (accessToken === persisted.accessToken && refreshToken === persisted.refreshToken) return;
  persisted = { accessToken, refreshToken };
  if (typeof window !== 'undefined') writeSession(persisted);
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
