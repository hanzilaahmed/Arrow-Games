import { Direction, LineData, Point } from '../components/GameCanvas';

export function generateLevel(levelIndex: number): { cols: number, rows: number, lines: LineData[] } {
  // We want the grid size to match the dense reference image
  // The reference image has around 10-14 rows/cols.
  const cols = Math.min(6 + Math.floor(levelIndex * 0.4), 14);
  const rows = Math.min(8 + Math.floor(levelIndex * 0.5), 18);
  
  const lines: LineData[] = [];
  const grid: boolean[][] = Array(cols).fill(false).map(() => Array(rows).fill(false));

  const colors = ["#6B4E31"];

  // Re-run until no valid heads can be found
  let passes = 0;
  while (passes < 1000) {
    passes++;
    
    // Find all valid empty cells that can cast a ray out
    let validHeads: {x: number, y: number, dx: number, dy: number, dir: Direction}[] = [];
    
    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        if (!grid[x][y]) {
          const dirs = [
            { dx: 1, dy: 0, d: 'RIGHT' as Direction },
            { dx: -1, dy: 0, d: 'LEFT' as Direction },
            { dx: 0, dy: 1, d: 'DOWN' as Direction },
            { dx: 0, dy: -1, d: 'UP' as Direction }
          ];
          for (let dir of dirs) {
            let clear = true;
            let cx = x + dir.dx;
            let cy = y + dir.dy;
            while (cx >= 0 && cx < cols && cy >= 0 && cy < rows) {
              if (grid[cx][cy]) { clear = false; break; }
              cx += dir.dx; cy += dir.dy;
            }
            if (clear) validHeads.push({ x, y, dx: dir.dx, dy: dir.dy, dir: dir.d });
          }
        }
      }
    }
    
    if (validHeads.length === 0) {
      break; 
    }
    
    let head = validHeads[Math.floor(Math.random() * validHeads.length)];
    let path: Point[] = [{ x: head.x, y: head.y }];
    grid[head.x][head.y] = true;
    
    let curr = { x: head.x, y: head.y };
    // The snake should go randomly, making deep dense paths
    let targetLen = 3 + Math.floor(Math.random() * (5 + levelIndex));
    
    let lastDx = -head.dx; 
    let lastDy = -head.dy; 
    
    for (let step = 1; step < targetLen; step++) {
       let neighbors = [
         {x: curr.x+1, y: curr.y, dx: 1, dy: 0},
         {x: curr.x-1, y: curr.y, dx: -1, dy: 0},
         {x: curr.x, y: curr.y+1, dx: 0, dy: 1},
         {x: curr.x, y: curr.y-1, dx: 0, dy: -1}
       ].filter(n => n.x >= 0 && n.x < cols && n.y >= 0 && n.y < rows && !grid[n.x][n.y]);
       
       if (neighbors.length === 0) break;
       
       let next;
       let straight = neighbors.find(n => n.dx === lastDx && n.dy === lastDy);
       if (straight && Math.random() < 0.8) {
          next = straight;
       } else {
          next = neighbors[Math.floor(Math.random() * neighbors.length)];
       }
       
       path.push({x: next.x, y: next.y});
       grid[next.x][next.y] = true;
       curr = {x: next.x, y: next.y};
       lastDx = next.dx;
       lastDy = next.dy;
    }
    
    path.reverse(); 
    
    lines.push({
      id: lines.length + 1,
      direction: head.dir,
      color: colors[0],
      path: path,
    });
  }
  
  return { cols, rows, lines };
}
