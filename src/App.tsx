import React, { useCallback, useState } from 'react';
import App3D from './App3D';
import GameBoard from './components/GameBoard';

type GameEdition = '3d' | '2d';

function getInitialEdition(): GameEdition {
  if (typeof window === 'undefined') return '3d';
  try {
    const params = new URLSearchParams(window.location.search);
    const mode = (params.get('mode') || params.get('edition') || '').toLowerCase();
    if (mode === '2d' || mode === 'classic' || mode === 'arcade') return '2d';
    if (mode === '3d') return '3d';

    // Check basic WebGL availability so devices without WebGL gracefully open 2D Arcade
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return '2d';
  } catch {
    return '2d';
  }
  return '3d';
}

export default function App() {
  const [edition, setEdition] = useState<GameEdition>(getInitialEdition);

  const handleWebGLError = useCallback(() => {
    setEdition('2d');
  }, []);

  const suppressBrowserChrome = useCallback((e: React.SyntheticEvent) => {
    e.preventDefault();
  }, []);

  if (edition === '3d') {
    return (
      <div
        className="fixed inset-0 w-screen h-screen overflow-hidden select-none touch-none"
        onContextMenu={suppressBrowserChrome}
        onDragStart={suppressBrowserChrome}
      >
        <App3D
          onSwitchTo2D={() => setEdition('2d')}
          onWebGLError={handleWebGLError}
        />
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 w-screen h-screen bg-slate-950 flex items-center justify-center overflow-hidden select-none touch-none"
      onContextMenu={suppressBrowserChrome}
      onDragStart={suppressBrowserChrome}
    >
      {/* Ambient cabinet glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[45vw] h-[45vw] max-w-[500px] max-h-[500px] bg-sky-500/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[45vw] h-[45vw] max-w-[550px] max-h-[550px] bg-pink-500/10 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute top-[35%] left-[30%] w-[35vw] h-[35vw] max-w-[400px] max-h-[400px] bg-indigo-600/5 rounded-full blur-[100px] pointer-events-none" />

      {/* Edge-to-edge on mobile, arcade cabinet on desktop */}
      <main className="w-full h-full flex items-center justify-center p-0 sm:p-3 z-10">
        <GameBoard onSwitchTo3D={() => setEdition('3d')} />
      </main>
    </div>
  );
}
