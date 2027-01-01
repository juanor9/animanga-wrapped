'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale } from 'next-intl';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { logout, setTokens } from '../../../../redux/features/user';
import getPostLoginPath from '../../../lib/postLogin';

function VerifyContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const locale = useLocale();
  const dispatch = useDispatch();
  // Magic links are single use, so the token must only be sent once
  const verifiedToken = useRef(null);
  const [status, setStatus] = useState('verifying'); // verifying, success, error
  const [error, setError] = useState('');

  useEffect(() => {
    const token = searchParams.get('token');

    if (!token) {
      setStatus('error');
      setError('No verification token provided');
      return;
    }

    if (verifiedToken.current === token) return;
    verifiedToken.current = token;

    const verifyToken = async () => {
      try {
        const response = await fetch(
          `/api/auth/magic-link/verify?token=${encodeURIComponent(token)}`
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Verification failed');
        }

        // Drop any previous session before starting the new one
        dispatch(logout());
        dispatch(
          setTokens({
            accessToken: data.accessToken,
            refreshToken: data.refreshToken,
          })
        );

        setStatus('success');

        router.push(await getPostLoginPath(locale));
      } catch (err) {
        setStatus('error');
        setError(err.message);
      }
    };

    verifyToken();
  }, [searchParams, router, locale, dispatch]);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        padding: '20px',
        textAlign: 'center',
      }}
    >
      {status === 'verifying' && (
        <>
          <div
            className="spinner"
            style={{
              border: '4px solid #f3f3f3',
              borderTop: '4px solid #e43543',
              borderRadius: '50%',
              width: '50px',
              height: '50px',
              animation: 'spin 1s linear infinite',
              marginBottom: '20px',
            }}
          />
          <h1>Verifying your magic link...</h1>
          <p>Please wait while we log you in.</p>
        </>
      )}

      {status === 'success' && (
        <>
          <div style={{ fontSize: '64px', marginBottom: '20px' }}>✅</div>
          <h1>Login Successful!</h1>
          <p>Redirecting you...</p>
        </>
      )}

      {status === 'error' && (
        <>
          <div style={{ fontSize: '64px', marginBottom: '20px' }}>❌</div>
          <h1>Verification Failed</h1>
          <p style={{ color: '#e43543', marginBottom: '20px' }}>{error}</p>
          <button
            onClick={() => router.push(`/${locale}`)}
            style={{
              background: '#e43543',
              color: 'white',
              padding: '12px 24px',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '16px',
            }}
          >
            Back to Login
          </button>
        </>
      )}

      {/* eslint-disable-next-line react/no-unknown-property */}
      <style jsx>{`
        @keyframes spin {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
}

export default function VerifyMagicLink() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <VerifyContent />
    </Suspense>
  );
}
