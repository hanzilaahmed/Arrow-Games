import React, { useState, useEffect, useCallback, useRef } from 'react';
import GameCanvas from './components/GameCanvas';
import LevelMenu from './components/LevelMenu';
import * as levelFiles from './levels';
import { ArrowLeft, Settings, Palette, Lightbulb, Menu, ZoomIn, ZoomOut } from 'lucide-react';
import { LineData } from './components/GameCanvas';

type ViewState = 'SPLASH' | 'MAIN_MENU' | 'MENU' | 'GAME';

export default function App() {
  const [view, setView] = useState<ViewState>('SPLASH');
  const [level, setLevel] = useState(1);
  const [levelData, setLevelData] = useState<{ cols: number, rows: number, lines: LineData[], mask?: boolean[][] } | null>(null);
  const [showNextLevel, setShowNextLevel] = useState(false);
  const [zoom, setZoom] = useState(1);
  const mainRef = useRef<HTMLDivElement>(null);

  // Pinch-to-zoom and wheel zoom
  useEffect(() => {
    const mainEl = mainRef.current;
    if (!mainEl) return;
    
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const zoomDelta = Math.exp(-e.deltaY * 0.005);
      setZoom(z => Math.max(0.2, Math.min(5, z * zoomDelta)));
    };

    let initialDist = 0;
    let initialZoom = 1;

    const handleTouchStart = (e: TouchEvent) => {
       if (e.touches.length === 2) {
         setZoom(z => {
           initialZoom = z;
           return z;
         });
         const dx = e.touches[0].clientX - e.touches[1].clientX;
         const dy = e.touches[0].clientY - e.touches[1].clientY;
         initialDist = Math.sqrt(dx * dx + dy * dy);
       }
    };

    const handleTouchMove = (e: TouchEvent) => {
       if (e.touches.length === 2 && initialDist > 0) {
         e.preventDefault();
         const dx = e.touches[0].clientX - e.touches[1].clientX;
         const dy = e.touches[0].clientY - e.touches[1].clientY;
         const dist = Math.sqrt(dx * dx + dy * dy);
         const scale = dist / initialDist;
         setZoom(Math.max(0.2, Math.min(5, initialZoom * scale)));
       }
    };
    
    mainEl.addEventListener('wheel', handleWheel, { passive: false });
    mainEl.addEventListener('touchstart', handleTouchStart, { passive: false });
    mainEl.addEventListener('touchmove', handleTouchMove, { passive: false });
    
    return () => {
       mainEl.removeEventListener('wheel', handleWheel);
       mainEl.removeEventListener('touchstart', handleTouchStart);
       mainEl.removeEventListener('touchmove', handleTouchMove);
    };
  }, []);

  // New states
  const [lives, setLives] = useState(4);
  const [showOutOfLives, setShowOutOfLives] = useState(false);
  const [showHintModal, setShowHintModal] = useState(false);
  const [motivation, setMotivation] = useState<string | null>(null);

  useEffect(() => {
    if (view === 'SPLASH') {
      const timer = setTimeout(() => {
        setView('MAIN_MENU');
      }, 2500); // Wait 2.5 seconds
      return () => clearTimeout(timer);
    }
  }, [view]);

  useEffect(() => {
    if (motivation) {
      const timer = setTimeout(() => {
        setMotivation(null);
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [motivation]);

  const loadLevel = useCallback((lvl: number) => {
     setLevelData(null); 
     setShowNextLevel(false);
     setTimeout(() => {
        // Load the level from the dynamically generated level files
        const key = `level${lvl}` as keyof typeof levelFiles;
        const data = levelFiles[key];
        if (data) {
           setLevelData(data);
        }
     }, 50);
  }, []);

  useEffect(() => {
    if (view === 'GAME') {
      loadLevel(level);
    }
  }, [level, view, loadLevel]);

  const handleLevelComplete = useCallback(() => {
    setTimeout(() => {
       setShowNextLevel(true);
    }, 500);
  }, []);

  const handleWrongMove = useCallback(() => {
    setLives((prev) => {
      const nextLives = prev - 1;
      if (nextLives <= 0) {
        setShowOutOfLives(true);
      }
      return nextLives;
    });
  }, []);

  const handleRightMove = useCallback(() => {
    const quotes = ["Nice move! 🔥", "Eagle eyes! 🦅", "Great job! ✨", "Keep going! 🚀"];
    setMotivation(quotes[Math.floor(Math.random() * quotes.length)]);
  }, []);

  if (view === 'SPLASH') {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#F3EFE6] text-[#AE6129]">
        <div className="relative">
          <svg viewBox="0 0 100 100" className="w-32 h-32 animate-bounce">
            <path d="M50 10 L80 40 L60 40 L60 90 L40 90 L40 40 L20 40 Z" fill="currentColor" />
          </svg>
        </div>
        <h1 className="text-4xl font-extrabold mt-6 tracking-wider animate-pulse">Arrow Maze.io</h1>
      </div>
    );
  }

  if (view === 'MAIN_MENU') {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#F3EFE6] text-[#6B4E31]">
        <div className="font-extrabold text-5xl mb-12 text-[#AE6129]">Arrow Maze.io</div>
        <div className="flex flex-col gap-6 w-64">
           <button 
             onClick={() => { setLevel(level || 1); setView('GAME'); setLives(4); }}
             className="bg-[#2BA6E1] hover:bg-[#1C8AC2] text-white font-bold py-4 px-8 rounded-full shadow-lg transition-transform hover:scale-105 active:scale-95 flex justify-center w-full text-xl"
           >
             Play Now
           </button>
           <button 
             onClick={() => setView('MENU')}
             className="bg-white hover:bg-[#EBE2D3] text-[#AE6129] font-bold py-4 px-8 rounded-full shadow-lg transition-transform hover:scale-105 active:scale-95 flex justify-center w-full text-xl border-2 border-[#AE6129]"
           >
             Levels
           </button>
        </div>
      </div>
    );
  }

  if (view === 'MENU') {
    return (
      <LevelMenu 
        currentLevel={level} 
        onSelectLevel={(l) => { setLevel(l); setView('GAME'); setLives(4); }} 
        onBack={() => setView('MAIN_MENU')}
      />
    );
  }

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#F3EFE6] text-[#6B4E31] font-sans">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-[#DCD3C3]/50 shrink-0">
         <div className="flex items-center gap-2">
           <button className="p-2 hover:bg-[#EBE2D3] rounded-full transition-colors" onClick={() => setView('MENU')} title="Level Menu">
             <Menu size={24} />
           </button>
           <button className="p-2 hover:bg-[#EBE2D3] rounded-full transition-colors" onClick={() => setLevel(l => Math.max(1, l - 1))} title="Previous Level">
             <ArrowLeft size={24} />
           </button>
         </div>
         
         <div className="flex flex-col items-center">
            <h1 className="text-xl flex items-center gap-2 font-bold tracking-wide text-[#AE6129] cursor-pointer" onClick={() => setView('MENU')}>
               Level {level}
               <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                  <polyline points="6 9 12 15 18 9"></polyline>
               </svg>
            </h1>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#8C6A48]/70 mt-0.5">
              {level <= 10 ? 'Easy' : level <= 30 ? 'Medium' : level <= 45 ? 'Hard' : 'Expert'}
            </p>
         </div>

         <div className="flex items-center gap-4">
           <button 
             className="p-2 hover:bg-[#EBE2D3] rounded-full transition-colors text-[#2BA6E1]" 
             title="Hint"
             onClick={() => setShowHintModal(true)}
           >
              <Lightbulb size={24} />
           </button>
           <button className="p-2 hover:bg-[#EBE2D3] rounded-full transition-colors">
              <Settings size={24} />
           </button>
         </div>
      </header>

      {/* Subheader / Lives */}
      <div className="flex items-center justify-between px-8 py-3 shrink-0">
          <div className="flex gap-2 text-[#D32F2F]">
            {[...Array(4)].map((_, i) => (
              <svg key={i} viewBox="0 0 24 24" fill={i < lives ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" className="w-8 h-8">
                 <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
              </svg>
            ))}
          </div>
      </div>

      {/* Game Area */}
      <main 
        ref={mainRef}
        className="flex-1 flex flex-col items-center justify-start p-2 lg:p-4 overflow-auto relative min-h-0 bg-[#F3EFE6]"
      >
         {levelData ? (
           <GameCanvas 
             cols={levelData.cols} 
             rows={levelData.rows} 
             levelData={levelData.lines} 
             mask={levelData.mask}
             onLevelComplete={handleLevelComplete}
             onWrongMove={handleWrongMove}
             onRightMove={handleRightMove}
             zoom={zoom}
           />
         ) : (
           <div className="flex items-center justify-center w-full h-full text-[#8C6A48]/50 animate-pulse text-lg tracking-widest uppercase font-bold">
             Loading Level {level}...
           </div>
         )}
         
         {/* Motivation Overlay */}
         {motivation && (
           <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-40 bg-transparent">
             <div className="animate-float-up text-[#AE6129] text-3xl sm:text-4xl font-black italic tracking-wide drop-shadow-lg text-nowrap text-center">
               {motivation}
             </div>
           </div>
         )}

         {/* Hint Modal */}
         {showHintModal && (
           <div className="absolute inset-0 bg-[#F3EFE6]/90 backdrop-blur-sm flex flex-col items-center justify-center z-50">
             <div className="bg-white p-8 rounded-3xl shadow-2xl flex flex-col items-center max-w-sm w-full mx-4 text-center">
                <h2 className="text-3xl font-bold text-[#AE6129] mb-4 tracking-wide">Need a Hint?</h2>
                <p className="text-[#8C6A48]/80 font-medium mb-8">Watch a short ad to reveal the next move.</p>
                <div className="flex flex-col gap-4 w-full">
                  <button 
                    onClick={() => setShowHintModal(false)}
                    className="bg-[#2BA6E1] hover:bg-[#1C8AC2] text-white font-bold py-4 px-10 rounded-full w-full flex items-center justify-center gap-2 transition-transform hover:scale-105 active:scale-95 shadow-md text-lg"
                  >
                    Watch Ad
                  </button>
                  <button 
                    onClick={() => setShowHintModal(false)}
                    className="bg-[#EBE2D3] hover:bg-[#DCD3C3] text-[#AE6129] font-bold py-4 px-10 rounded-full w-full flex items-center justify-center gap-2 transition-transform hover:scale-105 active:scale-95 text-lg"
                  >
                    Cancel
                  </button>
                </div>
             </div>
           </div>
         )}

         {/* Out of Lives Modal */}
         {showOutOfLives && (
           <div className="absolute inset-0 bg-[#F3EFE6]/90 backdrop-blur-sm flex flex-col items-center justify-center z-50">
             <div className="bg-white p-8 rounded-3xl shadow-2xl flex flex-col items-center max-w-sm w-full mx-4 text-center">
                <h2 className="text-3xl font-bold text-[#D32F2F] mb-4 tracking-wide">Out of Lives!</h2>
                <p className="text-[#8C6A48]/80 font-medium mb-8">You made too many wrong moves.</p>
                <div className="flex flex-col gap-4 w-full">
                  <button 
                    onClick={() => {
                       setShowOutOfLives(false);
                       setLives(4);
                    }}
                    className="bg-[#2BA6E1] hover:bg-[#1C8AC2] text-white font-bold py-4 px-10 rounded-full w-full flex items-center justify-center gap-2 transition-transform hover:scale-105 active:scale-95 shadow-md text-lg"
                  >
                    Watch Ad for +4 Lives
                  </button>
                  <button 
                    onClick={() => {
                       setShowOutOfLives(false);
                       setLives(4);
                       loadLevel(level); // basic restart
                    }}
                    className="bg-[#EBE2D3] hover:bg-[#DCD3C3] text-[#AE6129] font-bold py-4 px-10 rounded-full w-full flex items-center justify-center gap-2 transition-transform hover:scale-105 active:scale-95 text-lg"
                  >
                    Restart Level
                  </button>
                </div>
             </div>
           </div>
         )}

         {/* Next Level Overlay */}
         {showNextLevel && (
           <div className="absolute inset-0 bg-[#F3EFE6]/90 backdrop-blur-sm flex flex-col items-center justify-center z-50">
             <div className="bg-white p-8 rounded-3xl shadow-2xl flex flex-col items-center max-w-sm w-full mx-4 text-center">
                <h2 className="text-3xl font-bold text-[#AE6129] mb-2 tracking-wide">Level Cleared!</h2>
                <div className="flex gap-2 my-4 text-[#2BA6E1]">
                   <svg viewBox="0 0 24 24" fill="currentColor" className="w-10 h-10 drop-shadow"><path d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0z"/></svg>
                   <svg viewBox="0 0 24 24" fill="currentColor" className="w-10 h-10 drop-shadow"><path d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0z"/></svg>
                   <svg viewBox="0 0 24 24" fill="currentColor" className="w-10 h-10 drop-shadow"><path d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0z"/></svg>
                </div>
                <p className="text-[#8C6A48]/80 font-medium mb-8">Excellent work completing level {level}.</p>
                <button 
                  onClick={() => {
                     setLevel(l => Math.min(100, l + 1));
                     setShowNextLevel(false);
                  }}
                  className="bg-[#2BA6E1] hover:bg-[#1C8AC2] text-white font-bold py-4 px-10 rounded-full w-full flex items-center justify-center gap-2 transition-transform hover:scale-105 active:scale-95 shadow-md text-lg"
                >
                  <svg dangerouslySetInnerHTML={{__html: '<polygon points="5 3 19 12 5 21 5 3"></polygon>'}} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6"></svg>
                  Next Level
                </button>
             </div>
           </div>
         )}
      </main>
    </div>
  );
}
