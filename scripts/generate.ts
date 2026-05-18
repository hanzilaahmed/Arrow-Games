import fs from 'fs';
import path from 'path';

// Seeded random number generator
class Alea {
  s0: number;
  s1: number;
  s2: number;
  c: number;

  constructor(seed: string | number) {
    this.s0 = 0;
    this.s1 = 0;
    this.s2 = 0;
    this.c = 1;
    this.seed(seed);
  }

  seed(seed: string | number) {
    let n = 0xefc8249d;
    const mash = (data: any) => {
      data = data.toString();
      for (let i = 0; i < data.length; i++) {
        n += data.charCodeAt(i);
        let h = 0.02519603282416938 * n;
        n = h >>> 0;
        h -= n;
        h *= n;
        n = h >>> 0;
        h -= n;
        n += h * 0x100000000; // 2^32
      }
      return (n >>> 0) * 2.3283064365386963e-10; // 2^-32
    };

    this.s0 = mash(' ');
    this.s1 = mash(' ');
    this.s2 = mash(' ');
    this.s0 -= mash(seed);
    if (this.s0 < 0) this.s0 += 1;
    this.s1 -= mash(seed);
    if (this.s1 < 0) this.s1 += 1;
    this.s2 -= mash(seed);
    if (this.s2 < 0) this.s2 += 1;
  }

  next() {
    const t = 2091639 * this.s0 + this.c * 2.3283064365386963e-10; // 2^-32
    this.s0 = this.s1;
    this.s1 = this.s2;
    return this.s2 = t - (this.c = t | 0);
  }
}

function generateStaticLevel(levelIndex: number, prng: Alea) {
  const shapeIdx = levelIndex % 6;
  const shapes = ['house', 'cross', 'diamond', 'triangle', 'rect', 'donut'];
  const shape = 'rect';

  const cols = Math.min(15 + Math.floor(levelIndex * 0.4), 45);
  const rows = Math.min(20 + Math.floor(levelIndex * 0.45), 50);
  
  const grid = Array(cols).fill(false).map(() => Array(rows).fill(false));
  const playable = Array(cols).fill(false).map(() => Array(rows).fill(false));
  
  let emptyCells = 0;
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) {
      let isPlayable = true;
      let cx = cols / 2;
      let cy = rows / 2;

      switch(shape) {
        case 'house':
           if (y < rows * 0.4) {
             const widthAtY = (y / (rows * 0.4)) * cols;
             if (x < cx - widthAtY / 2 || x > cx + widthAtY / 2) isPlayable = false;
           }
           break;
        case 'cross':
           if ((x < cols * 0.35 || x > cols * 0.65) && (y < rows * 0.35 || y > rows * 0.65)) isPlayable = false;
           break;
        case 'donut':
           {
             const dx = (x - cx) / (cols / 2);
             const dy = (y - cy) / (rows / 2);
             const dist = dx*dx + dy*dy;
             if (dist < 0.08 || dist > 1.2) isPlayable = false;
           }
           break;
        case 'triangle':
           {
             const wAtY = (y / rows) * cols;
             if (x < cx - wAtY/2 || x > cx + wAtY/2) isPlayable = false;
           }
           break;
        case 'diamond':
           {
             const ddx = Math.abs(x - cx) / (cols / 2);
             const ddy = Math.abs(y - cy) / (rows / 2);
             if (ddx + ddy > 1) isPlayable = false;
           }
           break;
        case 'rect':
        default:
           break; // all playable
      }
      
      playable[x][y] = isPlayable;
      if (isPlayable) emptyCells++;
    }
  }

  const lines = [];
  const colors = ['#222222']; // Dark charcoal, almost black for lines

  let passes = 0;
  let maxPasses = 500000;
  
  // Try to pack as much as possible
  while (passes < maxPasses && emptyCells > 0) {
    passes++;
    
    let validHeads = [];
    
    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        if (playable[x][y] && !grid[x][y]) {
          const dirs = [
            { dx: 1, dy: 0, d: 'RIGHT' },
            { dx: -1, dy: 0, d: 'LEFT' },
            { dx: 0, dy: 1, d: 'DOWN' },
            { dx: 0, dy: -1, d: 'UP' }
          ];
          for (let dir of dirs) {
            let clear = true;
            let tunnelLen = 0;
            let cx = x + dir.dx;
            let cy = y + dir.dy;
            while (cx >= 0 && cx < cols && cy >= 0 && cy < rows) {
              if (grid[cx][cy]) { clear = false; break; }
              if (playable[cx][cy]) tunnelLen++;
              cx += dir.dx; cy += dir.dy;
            }
            if (clear) validHeads.push({ x, y, dx: dir.dx, dy: dir.dy, dir: dir.d, tunnelLen });
          }
        }
      }
    }
    
    if (validHeads.length === 0) {
      break; 
    }
    
    // Sort to prioritize heads with MAXIMUM tunnel length to the edge!
    // This packs the lines from the inside-out, forcing deep centers to be filled first.
    validHeads.sort((a, b) => {
       if (a.tunnelLen !== b.tunnelLen) {
           return b.tunnelLen - a.tunnelLen;
       }
       // tie break randomly
       return prng.next() - 0.5;
    });

    // Pick from the top valid heads with the longest tunnel length
    // Get all heads that share the longest tunnel length (or close to it)
    let bestTunnelLen = validHeads[0].tunnelLen;
    let pool = validHeads.filter(h => h.tunnelLen >= bestTunnelLen - 1);
    const poolSize = Math.max(1, pool.length);
    let head = pool[Math.floor(prng.next() * poolSize)];
    let path = [{ x: head.x, y: head.y }];
    grid[head.x][head.y] = true;
    emptyCells--;
    
    // Protect the escape path so the tail doesn't overlap it
    let protectedCells = [];
    let px = head.x + head.dx;
    let py = head.y + head.dy;
    while (px >= 0 && px < cols && py >= 0 && py < rows) {
      if (!grid[px][py]) {
        grid[px][py] = true;
        protectedCells.push({x: px, y: py});
      }
      px += head.dx;
      py += head.dy;
    }

    let curr = { x: head.x, y: head.y };
    // Huge lines with many turns make extremely deep interlocking puzzles
    let targetLen = 15 + Math.floor(prng.next() * (35 + levelIndex * 4.0));
    
    let lastDx = -head.dx; 
    let lastDy = -head.dy; 
    
    for (let step = 1; step < targetLen; step++) {
       let neighbors = [
         {x: curr.x+1, y: curr.y, dx: 1, dy: 0},
         {x: curr.x-1, y: curr.y, dx: -1, dy: 0},
         {x: curr.x, y: curr.y+1, dx: 0, dy: 1},
         {x: curr.x, y: curr.y-1, dx: 0, dy: -1}
       ].filter(n => {
          if (n.x < 0 || n.x >= cols || n.y < 0 || n.y >= rows) return false;
          if (!playable[n.x][n.y]) return false; // Must stay within the mask
          if (grid[n.x][n.y]) return false; // Must not hit existing lines
          
          if (step === 1) {
             return n.dx === -head.dx && n.dy === -head.dy;
          }
          if (n.dx === -lastDx && n.dy === -lastDy) return false; // don't go back directly
          return true;
       });
       
       if (neighbors.length === 0) {
          if (step === 1) path = []; // Invalid start, discard path
          break;
       }
       
       // Score neighbors based on how many filled/invalid adjacent cells they have
       // to encourage "wall-hugging" and prevent chopping the board in half.
       let scoredNeighbors = neighbors.map(n => {
         let wallCount = 0;
         for (let nx = -1; nx <= 1; nx++) {
           for (let ny = -1; ny <= 1; ny++) {
              if (nx === 0 && ny === 0) continue;
              let checkX = n.x + nx;
              let checkY = n.y + ny;
              if (checkX < 0 || checkX >= cols || checkY < 0 || checkY >= rows || !playable[checkX][checkY] || grid[checkX][checkY]) {
                wallCount++;
              }
           }
         }
         // Small random value as tie-breaker
         return { ...n, score: wallCount + prng.next() };
       });

       // Sort so highest score (most walls to hug) is first
       scoredNeighbors.sort((a, b) => b.score - a.score);

       let next;
       // 85% chance to take the best "wall-hugging" neighbor, else pick randomly from top choices to keep some entropy
       if (prng.next() < 0.85) {
          next = scoredNeighbors[0];
       } else {
          let pool = Math.min(scoredNeighbors.length, 2);
          next = scoredNeighbors[Math.floor(prng.next() * pool)];
       }
       
       path.push({x: next.x, y: next.y});
       grid[next.x][next.y] = true;
       emptyCells--;
       curr = {x: next.x, y: next.y};
       lastDx = next.dx;
       lastDy = next.dy;
    }
    
    // Unprotect the escape path cells
    for (let p of protectedCells) {
      grid[p.x][p.y] = false;
    }

    if (path.length < 2) {
       for (let p of path) {
         grid[p.x][p.y] = false;
         emptyCells++;
       }
       continue;
    }
    
    path.reverse();
    
    lines.push({
      id: lines.length + 1,
      direction: head.dir,
      color: colors[lines.length % colors.length],
      path: path,
    });
  }
  
  return { cols, rows, lines, mask: playable };
}

fs.mkdirSync(path.join(process.cwd(), 'src/levels'), { recursive: true });

let indexExports = [];

for (let i = 1; i <= 100; i++) {
  const prng = new Alea(`arrow-puzzle-${i}`);
  const levelData = generateStaticLevel(i, prng);
  
  const fileContent = `// Auto-generated level ${i}\nimport { LineData } from '../components/GameCanvas';\n\nexport const level${i} = ${JSON.stringify(levelData, null, 2)} as { cols: number, rows: number, lines: LineData[], mask: boolean[][] };\n`;
  
  fs.writeFileSync(path.join(process.cwd(), `src/levels/level${i}.ts`), fileContent);
  indexExports.push(`export { level${i} } from './level${i}';`);
}

fs.writeFileSync(path.join(process.cwd(), `src/levels/index.ts`), indexExports.join('\n') + '\n');

console.log("Successfully generated 100 level files.");
