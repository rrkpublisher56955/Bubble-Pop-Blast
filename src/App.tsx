import React from 'react';
import GameBoard from './components/GameBoard';
import { Gamepad2, Info, ChevronRight, Activity, Globe } from 'lucide-react';

export default function App() {
  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-between relative overflow-hidden">
      
      {/* Decorative ambient background lights */}
      <div className="absolute top-[-100px] left-[-105px] w-[350px] h-[350px] bg-sky-500/10 rounded-full blur-[110px] pointer-events-none" />
      <div className="absolute bottom-[-150px] right-[-150px] w-[450px] h-[450px] bg-pink-500/10 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute top-[30%] left-[60%] w-[300px] h-[300px] bg-violet-600/5 rounded-full blur-[100px] pointer-events-none" />

      {/* HEADER BANNER */}
      <header className="border-b border-slate-900 bg-slate-950/80 backdrop-blur-md relative z-10 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-tr from-sky-400 to-pink-500 rounded-xl shadow-md shadow-pink-500/10 flex items-center justify-center animate-pulse">
            <Gamepad2 className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <div className="text-xs font-mono font-bold tracking-widest text-sky-400">
              ANTIGRAVITY SYSTEM V2.4
            </div>
            <div className="text-sm font-bold text-slate-200 tracking-tight leading-none mt-0.5">
              BUBBLE POP BLAST
            </div>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-4 text-xs font-mono text-slate-400">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800">
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            <span>RENDER CORE: CANVAS 2D</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800">
            <Globe className="w-3.5 h-3.5 text-pink-400" />
            <span>LATENCY: LIVE-DYNAMIC</span>
          </div>
        </div>
      </header>

      {/* MAIN GAME CONTAINER */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-8 md:py-12 flex items-center justify-center relative z-10">
        <GameBoard />
      </main>

      {/* FOOTER */}
      <footer className="border-t border-slate-900/60 bg-slate-950/40 py-4 px-6 relative z-10 mt-auto">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-xs font-mono text-slate-500">
          
          <div className="flex items-center gap-2">
            <Info className="w-3.5 h-3.5 text-slate-400" />
            <span>SYSTEM CONSOLE: NO ADVERTISEMENTS • PURE INTERMEDIATE CLIENT PHYSICS</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span>STABLE EMULATION REGISTERED</span>
            <ChevronRight className="w-3 h-3 text-emerald-400" />
            <span className="text-emerald-400 font-bold">2026</span>
          </div>

        </div>
      </footer>

    </div>
  );
}

