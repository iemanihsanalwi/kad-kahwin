import { useCallback, useEffect, useRef, useState } from 'react';

const BGM_SRC = '/audio/wedding-bgm.mp3?v=3';

export interface BackgroundAudioState {
  isPlaying: boolean;
  isAvailable: boolean;
  errorMessage: string | null;
  toggleAudio: () => void;
}

export function useBackgroundAudio(): BackgroundAudioState {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isAvailable, setIsAvailable] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const audio = new Audio();
    audio.src = BGM_SRC;
    audio.loop = true;
    audio.preload = 'none';
    audio.volume = 0.55;
    audioRef.current = audio;

    let disposed = false;

    const onError = () => {
      if (!disposed) {
        setIsAvailable(false);
        setIsPlaying(false);
        setErrorMessage('Muzik latar tidak tersedia.');
      }
    };

    const onPlay = () => {
      if (!disposed) {
        setIsPlaying(true);
        setErrorMessage(null);
      }
    };

    const onPause = () => {
      if (!disposed) setIsPlaying(false);
    };

    audio.addEventListener('error', onError);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);

    return () => {
      disposed = true;
      audio.removeEventListener('error', onError);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audioRef.current = null;
    };
  }, []);

  const toggleAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !isAvailable) return;

    if (audio.paused) {
      audio.muted = false;
      audio
        .play()
        .then(() => {
          setIsPlaying(true);
          setErrorMessage(null);
        })
        .catch(() => {
          setIsPlaying(false);
          setErrorMessage('Tidak dapat memainkan muzik latar.');
        });
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [isAvailable]);

  return { isPlaying, isAvailable, errorMessage, toggleAudio };
}
