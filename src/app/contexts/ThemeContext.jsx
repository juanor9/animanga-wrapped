'use client';

import { createContext } from 'react';
import { yearNumber } from '../lib/constants/year';

/**
 * Theme Context
 * Provides year configuration throughout the app (read-only)
 */
export const ThemeContext = createContext({
  year: yearNumber,
  config: null,
});
