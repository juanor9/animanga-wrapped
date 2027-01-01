'use client';

import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import getPostLoginPath from '../../../../../lib/postLogin';
import { sendMagicLink } from '../../services/users';

const UserLogin = () => {
  const t = useTranslations('auth');
  const tCommon = useTranslations('common');
  const dispatch = useDispatch();
  const router = useRouter();
  const locale = useLocale();
  const { error, magicLinkSent, magicLinkEmail, userToken, loading } = useSelector(
    (state) => state.userData
  );

  const [email, setEmail] = useState('');

  useEffect(() => {
    if (!userToken) return;

    getPostLoginPath(locale).then((path) => router.push(path));
  }, [userToken, locale, router]);

  const handleEmailChange = (event) => {
    setEmail(event.target.value);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (email) {
      dispatch(sendMagicLink(email));
    }
  };

  return (
    <section className="user-registration">
      {magicLinkSent ? (
        <div className="user-registration__success">
          <h3 className="user-registration__success-title">{t('checkYourEmail')}</h3>
          <p className="user-registration__success-text">
            {t('magicLinkSent', { email: magicLinkEmail })}
          </p>
          <p className="user-registration__success-help">{t('magicLinkHelp')}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="user-registration__form">
          <p className="user-registration__instructions">{t('loginDescription')}</p>

          <label htmlFor="email" className="user-registration__label">
            {tCommon('email')}
            <input
              className="user-registration__input"
              id="email"
              name="email"
              onChange={handleEmailChange}
              type="email"
              value={email}
              placeholder="your@email.com"
              required
              disabled={loading}
            />
          </label>

          {error && <p className="user-registration__error">{error}</p>}

          <button type="submit" className="user-registration__button" disabled={!email || loading}>
            {loading ? tCommon('loading') : t('sendMagicLink')}
          </button>
        </form>
      )}
    </section>
  );
};

export default UserLogin;
