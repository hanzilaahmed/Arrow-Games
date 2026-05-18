import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface LevelMenuProps {
  currentLevel: number;
  onSelectLevel: (level: number) => void;
  onBack: () => void;
}

export default function LevelMenu({ currentLevel, onSelectLevel, onBack }: LevelMenuProps) {
  const levels = Array.from({ length: 100 }, (_, i) => i + 1);

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#F3EFE6] text-[#6B4E31] font-sans">
      <header className="flex items-center px-6 py-4 border-b border-[#DCD3C3]/50">
        <button 
          className="p-2 hover:bg-[#EBE2D3] rounded-full transition-colors mr-4" 
          onClick={onBack}
        >
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-xl font-bold tracking-wide text-[#AE6129]">Select Level</h1>
      </header>

      <main className="flex-1 p-6 overflow-y-auto">
        <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-8 gap-4 max-w-4xl mx-auto">
          {levels.map(level => {
            const isCurrent = level === currentLevel;
            const isPlayable = true; // In a real game, you'd lock future levels

            return (
              <button
                key={level}
                onClick={() => onSelectLevel(level)}
                className={`
                  aspect-square rounded-2xl flex items-center justify-center text-xl font-bold transition-all
                  ${isCurrent 
                    ? 'bg-[#AE6129] text-white shadow-lg scale-105' 
                    : isPlayable 
                      ? 'bg-white text-[#6B4E31] hover:bg-[#EBE2D3] hover:scale-105 shadow' 
                      : 'bg-[#DCD3C3]/30 text-[#8C6A48]/30 cursor-not-allowed'
                  }
                `}
              >
                {level}
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}
