'use client';

import { useEffect } from 'react';
import { Provider } from 'react-redux';
import { restoreSession } from '../../../../redux/features/user';
import { store } from '../../../../redux/store.ts';
import { readSession } from '../../../lib/session';
import './Provider.scss';

const ReduxProvider = ({ children }) => {
  useEffect(() => {
    store.dispatch(restoreSession(readSession()));
  }, []);

  return (
    <Provider store={store}>
      <div className="provider-wrapper">{children}</div>
    </Provider>
  );
};

export default ReduxProvider;
