import React from 'react';
import GameBoard from './components/GameBoard';

export default function App() {
  return (
    <div className="fixed inset-0 w-screen h-screen bg-slate-950 flex items-center justify-center overflow-hidden select-none touch-none">
      {/* Ambient background glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[45vw] h-[45vw] max-w-[500px] max-h-[500px] bg-sky-500/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[45vw] h-[45vw] max-w-[550px] max-h-[550px] bg-pink-500/10 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute top-[35%] left-[30%] w-[35vw] h-[35vw] max-w-[400px] max-h-[400px] bg-indigo-600/5 rounded-full blur-[100px] pointer-events-none" />

      {/* Main Game Stage */}
      <main className="w-full h-full flex items-center justify-center p-2 sm:p-4 z-10">
        <GameBoard />
      </main>
    </div>
  );
}
