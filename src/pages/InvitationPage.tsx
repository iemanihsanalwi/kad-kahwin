import { useCallback, useRef, useState } from 'react';
import type { WeddingConfig } from '../types/config';
import { createInitialMotionState, type StageMotionState } from '../types/stage';
import { StageCanvas } from '../components/StageCanvas';
import { SceneOverlays } from '../components/SceneOverlays';
import { useMasterTimeline } from '../hooks/useMasterTimeline';
import { useBackgroundAudio } from '../hooks/useBackgroundAudio';
import { AudioToggle } from '../components/AudioToggle';
import { ProgressScrubber } from '../components/ProgressScrubber';
import { BottomDock, type DockTabId } from '../components/BottomDock';
import { DockDrawers } from '../components/DockDrawers';

interface InvitationPageProps {
  config: WeddingConfig;
}

export function InvitationPage({ config }: InvitationPageProps) {
  const [stageReady, setStageReady] = useState(false);
  const [activeTab, setActiveTab] = useState<DockTabId | null>(null);

  const motionStateRef = useRef<StageMotionState>(createInitialMotionState());
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const { seek, replay } = useMasterTimeline({
    containerRef: overlayRef,
    motionStateRef,
    progressBarRef,
    autoPlay: true,
    ready: stageReady,
  });

  const audio = useBackgroundAudio();

  const handleStageReady = useCallback(() => {
    setStageReady(true);
  }, []);

  const handleSelectTab = useCallback((tab: DockTabId) => {
    setActiveTab((prev) => (prev === tab ? null : tab));
  }, []);

  return (
    <div className="min-h-[100dvh] w-full bg-[#EAE7E2] flex items-center justify-center">
      <main className="stage-frame max-w-[430px] w-full h-[100dvh] mx-auto relative overflow-hidden bg-[#FAF9F7]">
        <StageCanvas
          motionStateRef={motionStateRef}
          onReady={handleStageReady}
          dpr={[1, 2]}
          enablePostprocessing
        />

        <ProgressScrubber
          barRef={progressBarRef}
          onSeek={(sec) => seek(sec)}
        />

        <AudioToggle
          isPlaying={audio.isPlaying}
          isMuted={audio.isMuted}
          isAvailable={audio.isAvailable}
          onToggle={audio.toggleMute}
        />

        <SceneOverlays
          config={config}
          containerRef={overlayRef}
          onReplay={replay}
        />

        <DockDrawers
          activeTab={activeTab}
          config={config}
          onClose={() => setActiveTab(null)}
        />

        <BottomDock
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
        />
      </main>
    </div>
  );
}
