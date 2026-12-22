import React, { useEffect, useRef, useState } from 'react';
import { useCustomerAuth } from '../../context/CustomerAuthContext';

const GIS_SCRIPT_ID = 'google-identity-services-script';
const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

function loadGoogleIdentityScript() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('No window'));
    if (window.google?.accounts?.id) return resolve(window.google);

    const existing = document.getElementById(GIS_SCRIPT_ID);
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In script.')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.id = GIS_SCRIPT_ID;
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google);
    script.onerror = () => reject(new Error('Failed to load Google Identity Services.'));
    document.head.appendChild(script);
  });
}

function GoogleGIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/**
 * Branded Sriyas Healthcare (Gold #C5A059 & Black #000000) "Sign in with Google" component
 * backed by Google Identity Services (GIS) OAuth 2.0 ID Tokens.
 */
export default function GoogleSignInButton({
  onSuccess,
  onError,
  compact = false,
  label = 'Sign in with Google'
}) {
  const { googleClientId, signInWithGoogleCredential } = useCustomerAuth();
  const gisContainerRef = useRef(null);
  const [signingIn, setSigningIn] = useState(false);
  const [gisReady, setGisReady] = useState(false);
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (!googleClientId || !gisContainerRef.current) return undefined;
    let cancelled = false;

    loadGoogleIdentityScript()
      .then(() => {
        if (cancelled || !window.google?.accounts?.id || !gisContainerRef.current) return;

        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: async (response) => {
            if (!response?.credential) {
              const msg = 'Google Sign-In did not return a credential.';
              setLocalError(msg);
              onError?.(msg);
              return;
            }
            try {
              setSigningIn(true);
              setLocalError('');
              const customer = await signInWithGoogleCredential(response.credential);
              onSuccess?.(customer);
            } catch (err) {
              const msg =
                err?.response?.data?.message ||
                err?.message ||
                'Unable to sign in with Google right now. Please try again.';
              setLocalError(msg);
              onError?.(msg);
            } finally {
              setSigningIn(false);
            }
          },
          auto_select: false,
          cancel_on_tap_outside: true
        });

        gisContainerRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(gisContainerRef.current, {
          type: 'standard',
          theme: 'filled_black',
          size: compact ? 'medium' : 'large',
          shape: 'pill',
          text: 'signin_with',
          logo_alignment: 'left',
          width: compact ? 240 : 280
        });
        setGisReady(true);
      })
      .catch((err) => {
        if (!cancelled) {
          setLocalError(err.message || 'Unable to load Google Sign-In.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [googleClientId, compact, signInWithGoogleCredential, onSuccess, onError]);

  const handleFallbackClick = () => {
    if (!googleClientId) {
      const msg =
        'Google Sign-In Client ID is not configured yet. Please set VITE_GOOGLE_CLIENT_ID / GOOGLE_CLIENT_ID in environment variables.';
      setLocalError(msg);
      onError?.(msg);
      return;
    }
    if (window.google?.accounts?.id) {
      window.google.accounts.id.prompt();
    }
  };

  return (
    <div className={`sriyas-google-signin-wrap ${compact ? 'is-compact' : ''}`}>
      {googleClientId ? (
        <div className="sriyas-gis-gold-frame" aria-busy={signingIn ? 'true' : 'false'}>
          <div ref={gisContainerRef} className="sriyas-gis-native-slot" />
          {!gisReady && (
            <button
              type="button"
              className="sriyas-google-brand-btn"
              onClick={handleFallbackClick}
              disabled={signingIn}
            >
              <GoogleGIcon />
              <span>{signingIn ? 'Signing in...' : label}</span>
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          className="sriyas-google-brand-btn"
          onClick={handleFallbackClick}
        >
          <GoogleGIcon />
          <span>{label}</span>
        </button>
      )}

      {signingIn && (
        <div className="sriyas-google-status" role="status">
          Verifying Google account...
        </div>
      )}

      {localError && (
        <div className="sriyas-google-error" role="alert">
          {localError}
        </div>
      )}
    </div>
  );
}
