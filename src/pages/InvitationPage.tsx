import { useCallback, useRef, useState } from 'react';
import type { WeddingConfig } from '../types/config';
import { StationeryStage } from '../components/StationeryStage';
import { SceneOverlays } from '../components/SceneOverlays';
import { PlaybackControls } from '../components/PlaybackControls';
import { BottomDock, type DockTabId } from '../components/BottomDock';
import { DockDrawers } from '../components/DockDrawers';
import { useStageTimeline } from '../hooks/useStageTimeline';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { useBackgroundAudio } from '../hooks/useBackgroundAudio';

interface InvitationPageProps {
  config: WeddingConfig;
}

export function InvitationPage({ config }: InvitationPageProps) {
  const [stageReady, setStageReady] = useState(false);
  const [activeTab, setActiveTab] = useState<DockTabId | null>(null);

  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Partial<Record<DockTabId, HTMLButtonElement | null>>>({});
  const lastTriggerTabRef = useRef<DockTabId | null>(null);

  const reducedMotion = usePrefersReducedMotion();

  const timeline = useStageTimeline({
    pausedExternally: Boolean(activeTab),
    reducedMotion,
    ready: stageReady,
    progressFillRef,
    sliderRef,
  });

  const audio = useBackgroundAudio();

  const setTabRef = useCallback((tab: DockTabId, el: HTMLButtonElement | null) => {
    tabRefs.current[tab] = el;
  }, []);

  const handleSelectTab = useCallback((tab: DockTabId) => {
    setActiveTab((prev) => {
      if (prev === tab) {
        return null;
      }
      lastTriggerTabRef.current = tab;
      return tab;
    });
  }, []);

  const restoreFocusTo = useCallback(() => {
    const key = lastTriggerTabRef.current;
    if (key) {
      tabRefs.current[key]?.focus({ preventScroll: true });
    }
  }, []);

  return (
    <div className="min-h-[100dvh] w-full bg-studio-bg flex items-center justify-center">
      <a
        href="#bottom-dock-nav"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-plum focus:px-4 focus:py-2.5 focus:font-sans focus:text-caption focus:font-semibold focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-plum"
      >
        Langkau ke menu utama
      </a>

      <main className="stage-frame max-w-[430px] w-full h-[100dvh] mx-auto relative overflow-hidden bg-card-bg">
        <div className="absolute inset-0" inert={Boolean(activeTab)}>
          <StationeryStage
            activeScene={timeline.activeScene}
            nextScene={timeline.nextScene}
            dissolveProgress={timeline.dissolveProgress}
            isPlaying={timeline.isPlaying}
            reducedMotion={reducedMotion}
            onActiveLoaded={() => setStageReady(true)}
          />

          <PlaybackControls
            activeScene={timeline.activeScene}
            currentTime={timeline.currentTime}
            isPlaying={timeline.isPlaying}
            reducedMotion={reducedMotion}
            progressFillRef={progressFillRef}
            sliderRef={sliderRef}
            onTogglePlay={timeline.togglePlay}
            onSeek={timeline.seek}
            onGoToScene={timeline.goToScene}
            audioPlaying={audio.isPlaying}
            audioAvailable={audio.isAvailable}
            onToggleAudio={audio.toggleAudio}
          />

          <SceneOverlays
            config={config}
            activeScene={timeline.activeScene}
            currentTime={timeline.currentTime}
            reducedMotion={reducedMotion}
            onReplay={timeline.replay}
          />

          <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className={
              audio.errorMessage
                ? 'pointer-events-none absolute top-[62px] left-1/2 -translate-x-1/2 z-30 rounded-full border border-plum bg-white/95 px-3.5 py-1.5 font-sans text-micro font-medium text-plum shadow-sm whitespace-nowrap'
                : 'sr-only'
            }
          >
            {audio.errorMessage ?? ''}
          </div>
        </div>

        <DockDrawers
          activeTab={activeTab}
          config={config}
          onClose={() => setActiveTab(null)}
          restoreFocusTo={restoreFocusTo}
        />

        <BottomDock
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          setTabRef={setTabRef}
        />
      </main>
    </div>
  );
}
