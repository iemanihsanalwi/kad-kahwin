import { useCallback, useEffect, useRef, useState } from 'react';

const BGM_SRC = '/audio/wedding-bgm.mp3?v=3';

export interface BackgroundAudioState {
  isPlaying: boolean;
  isMuted: boolean;
  isAvailable: boolean;
  toggleMute: () => void;
}

export function useBackgroundAudio(): BackgroundAudioState {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isAvailable, setIsAvailable] = useState(true);

  useEffect(() => {
    const audio = new Audio(BGM_SRC);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0.55;
    audioRef.current = audio;

    let disposed = false;
    let waitingFirstGesture = false;

    const cleanupGesture = () => {
      if (!waitingFirstGesture) return;
      waitingFirstGesture = false;
      window.removeEventListener('pointerdown', handleFirstTap);
      window.removeEventListener('touchstart', handleFirstTap);
    };

    const handleFirstTap = () => {
      cleanupGesture();
      if (disposed || audio.muted) return;
      audio
        .play()
        .then(() => {
          if (!disposed) setIsPlaying(true);
        })
        .catch(() => {
          // Stay silent without throwing if file unavailable or blocked
        });
    };

    const onError = () => {
      if (!disposed) {
        setIsAvailable(false);
        setIsPlaying(false);
      }
    };

    const onPlay = () => {
      if (!disposed) setIsPlaying(true);
    };

    const onPause = () => {
      if (!disposed) setIsPlaying(false);
    };

    audio.addEventListener('error', onError);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);

    audio
      .play()
      .then(() => {
        if (!disposed) setIsPlaying(true);
      })
      .catch((err: unknown) => {
        if (disposed) return;
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError') {
          waitingFirstGesture = true;
          window.addEventListener('pointerdown', handleFirstTap, { passive: true, once: true });
          window.addEventListener('touchstart', handleFirstTap, { passive: true, once: true });
        }
      });

    return () => {
      disposed = true;
      cleanupGesture();
      audio.removeEventListener('error', onError);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.pause();
      audio.src = '';
      audioRef.current = null;
    };
  }, []);

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.muted || audio.paused) {
      audio.muted = false;
      setIsMuted(false);
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      audio.muted = true;
      setIsMuted(true);
      setIsPlaying(false);
    }
  }, []);

  return { isPlaying, isMuted, isAvailable, toggleMute };
}
