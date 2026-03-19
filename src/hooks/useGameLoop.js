import { useEffect, useRef } from 'react';

/**
 * A game loop hook using requestAnimationFrame.
 * Calls `callback(deltaTime)` each frame where deltaTime is seconds since last frame.
 * The loop only runs when `running` is true.
 */
export function useGameLoop(callback, running) {
  const callbackRef = useRef(callback);
  const rafRef = useRef(null);
  const lastTimeRef = useRef(null);

  // Keep callbackRef current without restarting the loop
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!running) {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastTimeRef.current = null;
      return;
    }

    const loop = (timestamp) => {
      if (lastTimeRef.current === null) {
        lastTimeRef.current = timestamp;
      }
      // Cap deltaTime to 100ms to avoid huge jumps after tab switch
      const delta = Math.min((timestamp - lastTimeRef.current) / 1000, 0.1);
      lastTimeRef.current = timestamp;

      callbackRef.current(delta);
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastTimeRef.current = null;
    };
  }, [running]);
}
