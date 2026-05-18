import React, { useEffect, useRef } from 'react';

export type Direction = "UP" | "DOWN" | "LEFT" | "RIGHT";

export interface Point {
  x: number;
  y: number;
}

export interface LineData {
  id: number;
  direction: Direction;
  color: string;
  path: Point[];
}

export interface GameLine extends LineData {
  state: 'IDLE' | 'SHAKING' | 'EXITING';
  shakeTimer: number;
  hasExited: boolean;
}

export interface GameCanvasProps {
  cols: number;
  rows: number;
  levelData: LineData[];
  mask?: boolean[][];
  onLevelComplete: () => void;
  onWrongMove?: () => void;
  onRightMove?: () => void;
  zoom?: number;
}

function distToSegmentSquared(p: Point, v: Point, w: Point) {
  let l2 = Math.pow(w.x - v.x, 2) + Math.pow(w.y - v.y, 2);
  if (l2 === 0) return Math.pow(p.x - v.x, 2) + Math.pow(p.y - v.y, 2);
  let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.pow(p.x - (v.x + t * (w.x - v.x)), 2) + Math.pow(p.y - (v.y + t * (w.y - v.y)), 2);
}

function findClickedLine(px: number, py: number, lines: GameLine[]) {
  let thresholdSq = 0.4 * 0.4; // 0.4 grid units squared
  for (let line of lines) {
    if (line.hasExited) continue;
    for (let i = 0; i < line.path.length - 1; i++) {
      let d2 = distToSegmentSquared({x: px, y: py}, line.path[i], line.path[i+1]);
      if (d2 <= thresholdSq) {
        return line;
      }
    }
  }
  return null;
}

function isOnSegment(p: Point, v: Point, w: Point) {
  const isHorizontal = Math.abs(v.y - w.y) < 1e-4;
  const isVertical = Math.abs(v.x - w.x) < 1e-4;

  if (isHorizontal && Math.abs(p.y - v.y) < 1e-4) {
    return p.x >= Math.min(v.x, w.x) - 1e-4 && p.x <= Math.max(v.x, w.x) + 1e-4;
  }
  if (isVertical && Math.abs(p.x - v.x) < 1e-4) {
    return p.y >= Math.min(v.y, w.y) - 1e-4 && p.y <= Math.max(v.y, w.y) + 1e-4;
  }
  return false;
}

function isBlocked(line: GameLine, allLines: GameLine[], cols: number, rows: number) {
  const head = line.path[line.path.length - 1];
  let dx = 0, dy = 0;
  if (line.direction === 'RIGHT') dx = 1;
  if (line.direction === 'LEFT')  dx = -1;
  if (line.direction === 'UP')    dy = -1;
  if (line.direction === 'DOWN')  dy = 1;

  let curr = { x: head.x + dx, y: head.y + dy };
  
  while(curr.x >= -2 && curr.x <= cols + 2 && curr.y >= -2 && curr.y <= rows + 2) {
    for (let other of allLines) {
      if (other.id === line.id) continue;
      if (other.hasExited) continue;
      
      for(let i = 0; i < other.path.length - 1; i++) {
        if (isOnSegment(curr, other.path[i], other.path[i+1])) {
          return true;
        }
      }
    }
    curr.x += dx;
    curr.y += dy;
  }
  return false;
}

export default function GameCanvas({ cols, rows, levelData, mask, onLevelComplete, onWrongMove, onRightMove, zoom = 1 }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const cellSize = 50; 
  const canvasWidth = cols * cellSize;
  const canvasHeight = rows * cellSize;
  const dotRadius = 3;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvasWidth * dpr;
    canvas.height = canvasHeight * dpr;
    ctx.scale(dpr, dpr);

    // Optimize background by pre-rendering it
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = canvasWidth * dpr;
    bgCanvas.height = canvasHeight * dpr;
    const bgCtx = bgCanvas.getContext('2d');
    if (bgCtx) {
      bgCtx.scale(dpr, dpr);
      bgCtx.fillStyle = '#F3EFE6';
      bgCtx.fillRect(0, 0, canvasWidth, canvasHeight);

      bgCtx.fillStyle = '#DCD3C3';
      const actualDotRadius = Math.max(1.5, cellSize * 0.08);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          if (mask && !mask[x][y]) continue;
          bgCtx.beginPath();
          bgCtx.arc((x + 0.5) * cellSize, (y + 0.5) * cellSize, actualDotRadius, 0, Math.PI * 2);
          bgCtx.fill();
        }
      }
    }

    let animationFrameId: number | null = null;
    let lines: GameLine[] = levelData.map(l => ({
      ...l,
      path: l.path.map(p => ({...p})), 
      state: 'IDLE' as const,
      shakeTimer: 0,
      hasExited: false
    }));

    const speed = 0.25;

    const render = () => {
      let activeLines = 0;
      let needsNextFrame = false;

      for (let i = 0; i < lines.length; i++) {
        let line = lines[i];
        if (line.hasExited) continue;
        activeLines++;

        if (line.state === 'SHAKING') {
          if (line.shakeTimer > 0) line.shakeTimer--;
          if (line.shakeTimer <= 0) line.state = 'IDLE';
          needsNextFrame = true;
        }

        if (line.state === 'EXITING') {
          needsNextFrame = true;
          let path = line.path;
          if (path.length >= 2) {
            let head = path[path.length - 1];
            let dx = line.direction === 'RIGHT' ? 1 : line.direction === 'LEFT' ? -1 : 0;
            let dy = line.direction === 'DOWN' ? 1 : line.direction === 'UP' ? -1 : 0;
            
            head.x += dx * speed;
            head.y += dy * speed;

            let distanceToRemove = speed;
            while (distanceToRemove > 0 && path.length >= 2) {
              let p0 = path[0];
              let p1 = path[1];
              let segDist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
              if (segDist <= distanceToRemove) {
                distanceToRemove -= segDist;
                path.shift();
              } else {
                let ratio = distanceToRemove / segDist;
                p0.x += (p1.x - p0.x) * ratio;
                p0.y += (p1.y - p0.y) * ratio;
                distanceToRemove = 0;
              }
            }
          }

          if (path.length < 2) {
            line.hasExited = true;
          } else {
            let tail = path[0];
            if (line.direction === 'RIGHT' && tail.x > cols + 1) line.hasExited = true;
            if (line.direction === 'LEFT' && tail.x < -1) line.hasExited = true;
            if (line.direction === 'DOWN' && tail.y > rows + 1) line.hasExited = true;
            if (line.direction === 'UP' && tail.y < -1) line.hasExited = true;
          }
        }
      }

      if (bgCanvas) {
        ctx.drawImage(bgCanvas, 0, 0, canvasWidth, canvasHeight);
      } else {
        ctx.fillStyle = '#F3EFE6';
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      }

      for (let line of lines) {
        if (line.hasExited || line.path.length < 2) continue;

        ctx.save();
        let shakeOffsetX = 0;
        let shakeOffsetY = 0;
        
        if (line.state === 'SHAKING') {
          const shakeVal = Math.sin(line.shakeTimer * 1.5) * 6;
          if (line.direction === 'UP' || line.direction === 'DOWN') shakeOffsetX = shakeVal;
          else shakeOffsetY = shakeVal;
        }
        
        ctx.beginPath();
        const drawColor = line.state === 'EXITING' ? '#D32F2F' : line.color;
        ctx.strokeStyle = drawColor;
        ctx.lineWidth = Math.max(2, cellSize * 0.12);
        ctx.lineCap = 'square';
        ctx.lineJoin = 'miter';
        ctx.miterLimit = 2;

        const getPixelXY = (p: Point) => ({
          x: (p.x + 0.5) * cellSize + shakeOffsetX,
          y: (p.y + 0.5) * cellSize + shakeOffsetY
        });

        const startPt = getPixelXY(line.path[0]);
        ctx.moveTo(startPt.x, startPt.y);

        for (let i = 1; i < line.path.length; i++) {
          const pt = getPixelXY(line.path[i]);
          ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();

        const headPt = getPixelXY(line.path[line.path.length - 1]);
        
        ctx.save();
        ctx.translate(headPt.x, headPt.y);
        
        let angle = 0;
        switch (line.direction) {
          case 'UP': angle = -Math.PI / 2; break;
          case 'DOWN': angle = Math.PI / 2; break;
          case 'LEFT': angle = Math.PI; break;
          case 'RIGHT': angle = 0; break;
        }
        ctx.rotate(angle);

        ctx.beginPath();
        ctx.fillStyle = drawColor;
        const halfLine = ctx.lineWidth / 2;
        const arrowBaseX = halfLine - 1;
        const arrowHalfWidth = ctx.lineWidth * 2.0; 
        const tipX = arrowBaseX + cellSize * 0.25;

        ctx.moveTo(arrowBaseX, -arrowHalfWidth);
        ctx.lineTo(tipX, 0); 
        ctx.lineTo(arrowBaseX, arrowHalfWidth);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
        ctx.restore();
      }

      if (activeLines === 0 && lines.length > 0) {
         if (animationFrameId !== null) cancelAnimationFrame(animationFrameId);
         onLevelComplete();
         return;
      }

      if (needsNextFrame) {
         animationFrameId = requestAnimationFrame(render);
      } else {
         animationFrameId = null; // render will be woken up by a click
      }
    };

    render();

    const handleClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const cssCellWidth = rect.width / cols;
      const cssCellHeight = rect.height / rows;
      
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const gridX = mouseX / cssCellWidth - 0.5;
      const gridY = mouseY / cssCellHeight - 0.5;

      let clickedLine = findClickedLine(gridX, gridY, lines);
      if (clickedLine && clickedLine.state === 'IDLE') {
        let changed = false;
        if (isBlocked(clickedLine, lines, cols, rows)) {
          clickedLine.state = 'SHAKING';
          clickedLine.shakeTimer = 10;
          changed = true;
          if (onWrongMove) onWrongMove();
        } else {
          clickedLine.state = 'EXITING';
          changed = true;
          if (onRightMove) onRightMove();
        }
        if (changed && animationFrameId === null) {
           animationFrameId = requestAnimationFrame(render);
        }
      }
    };

    canvas.addEventListener('mousedown', handleClick);
    
    // Support touch
    const handleTouch = (e: TouchEvent) => {
      e.preventDefault();
      const touch = e.touches[0];
      const rect = canvas.getBoundingClientRect();
      const cssCellWidth = rect.width / cols;
      const cssCellHeight = rect.height / rows;
      
      const mouseX = touch.clientX - rect.left;
      const mouseY = touch.clientY - rect.top;

      const gridX = mouseX / cssCellWidth - 0.5;
      const gridY = mouseY / cssCellHeight - 0.5;

      let clickedLine = findClickedLine(gridX, gridY, lines);
      if (clickedLine && clickedLine.state === 'IDLE') {
        let changed = false;
        if (isBlocked(clickedLine, lines, cols, rows)) {
          clickedLine.state = 'SHAKING';
          clickedLine.shakeTimer = 10;
          changed = true;
          if (onWrongMove) onWrongMove();
        } else {
          clickedLine.state = 'EXITING';
          changed = true;
          if (onRightMove) onRightMove();
        }
        if (changed && animationFrameId === null) {
           animationFrameId = requestAnimationFrame(render);
        }
      }
    }
    canvas.addEventListener('touchstart', handleTouch, { passive: false });

    return () => {
      cancelAnimationFrame(animationFrameId);
      canvas.removeEventListener('mousedown', handleClick);
      canvas.removeEventListener('touchstart', handleTouch);
    };
  }, [cols, rows, levelData, canvasWidth, canvasHeight, cellSize, onLevelComplete]);

  return (
    <div className="flex flex-col items-center p-2 lg:p-4 min-w-max relative overflow-visible">
       <canvas 
         ref={canvasRef} 
         className="cursor-pointer"
         style={{
           width: `${canvasWidth * zoom}px`,
           height: `${canvasHeight * zoom}px`,
           maxWidth: "none"
         }}
       />
    </div>
  );
}
