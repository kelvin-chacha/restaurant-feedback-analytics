import { useCallback, useEffect, useRef, useState } from 'react';
import client from '../api/client';

const SESSION_IDLE_MINUTES = 30;

export default function useIdleLogout(enabled, onExpire) {
  const [showWarning, setShowWarning] = useState(false);
  const onExpireRef = useRef(onExpire);
  const resetTimersRef = useRef(() => {});

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (!enabled) {
      setShowWarning(false);
      return undefined;
    }

    let warningTimer;
    let logoutTimer;
    let lastActivity = 0;
    const scheduleTimers = () => {
      window.clearTimeout(warningTimer);
      window.clearTimeout(logoutTimer);
      setShowWarning(false);
      warningTimer = window.setTimeout(
        () => setShowWarning(true),
        (SESSION_IDLE_MINUTES - 1) * 60 * 1000,
      );
      logoutTimer = window.setTimeout(
        () => onExpireRef.current(),
        SESSION_IDLE_MINUTES * 60 * 1000,
      );
    };
    const onActivity = () => {
      const now = Date.now();
      if (now - lastActivity < 1000) return;
      lastActivity = now;
      scheduleTimers();
    };
    const activityEvents = ['mousemove', 'keydown', 'touchstart'];

    resetTimersRef.current = scheduleTimers;
    scheduleTimers();
    activityEvents.forEach((eventName) => {
      window.addEventListener(eventName, onActivity, { passive: true });
    });

    return () => {
      window.clearTimeout(warningTimer);
      window.clearTimeout(logoutTimer);
      activityEvents.forEach((eventName) => {
        window.removeEventListener(eventName, onActivity);
      });
      resetTimersRef.current = () => {};
    };
  }, [enabled]);

  const staySignedIn = useCallback(async () => {
    await client.get('/api/auth/me/');
    resetTimersRef.current();
  }, []);

  return { showWarning, staySignedIn };
}
