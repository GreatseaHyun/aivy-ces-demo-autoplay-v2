import { useState } from 'react';
import { Header } from './components/Header/Header';
import { Sidebar } from './components/Sidebar/Sidebar';
import { PipelineView } from './components/Pipeline/PipelineView';
import { ConsoleCard } from './components/Console/ConsoleCard';
import { TelemetryPanel } from './components/Telemetry/TelemetryPanel';
import { QueryBanner } from './components/AutoPlay/QueryBanner';
import { useFullscreen } from './hooks/useFullscreen';
import { useAnimationSequence } from './hooks/useAnimationSequence';
import { useAutoPlay } from './hooks/useAutoPlay';
import { QUESTIONS } from './data/questions';
import './App.css';

export default function App() {
  const isFullscreen = useFullscreen();
  const [selectedQuestionIndex, setSelectedQuestionIndex] = useState<number | null>(null);
  const { activeNodes, activeConnections, consoleLines, isRunning, startSequence } = useAnimationSequence();

  const handleSubmit = () => {
    if (selectedQuestionIndex === null) return;
    startSequence(QUESTIONS[selectedQuestionIndex]);
  };

  const { isAutoPlaying, autoIndex } = useAutoPlay({
    isFullscreen,
    onSelect: setSelectedQuestionIndex,
    onRun: (i) => startSequence(QUESTIONS[i]),
  });

  return (
    <div className="app">
      <Header />
      <div className="app__body">
        {!isFullscreen && (
          <Sidebar
            selectedIndex={selectedQuestionIndex}
            onSelect={setSelectedQuestionIndex}
            onSubmit={handleSubmit}
            isRunning={isRunning}
          />
        )}
        <main className="app__main">
          {isFullscreen && <QueryBanner index={isAutoPlaying ? autoIndex : null} />}
          <PipelineView activeNodes={activeNodes} activeConnections={activeConnections} />
          <ConsoleCard lines={consoleLines} />
        </main>
        {isFullscreen && <TelemetryPanel />}
      </div>
      <div className="viewport-warning">Best viewed at 1920×1080</div>
    </div>
  );
}
