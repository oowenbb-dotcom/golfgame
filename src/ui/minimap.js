import { dist2d } from '../utils/math.js';

/**
 * Top-down hole map drawn on a 2D canvas.
 * The hole is rotated so that "down the fairway" points up the map.
 */
export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  draw(hole, ball, aimDeg) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    const corridor = hole.corridor;
    const minX = Math.min(...corridor.map((c) => c.x), hole.green.x) - 30;
    const maxX = Math.max(...corridor.map((c) => c.x), hole.green.x) + 30;
    const minZ = Math.min(...corridor.map((c) => c.z), hole.tee.z) - 20;
    const maxZ = Math.max(...corridor.map((c) => c.z), hole.green.z) + 30;

    const spanZ = maxZ - minZ;
    const spanX = maxX - minX;
    const scale = Math.min((w - 24) / spanX, (h - 24) / spanZ);

    const toX = (x) => w / 2 + x * scale;
    const toY = (z) => h - 14 - (z - minZ) * scale;

    // fairway
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3d7a2b';
    ctx.lineWidth = Math.max(5, hole.width * scale);
    ctx.beginPath();
    corridor.forEach((p, i) => {
      const x = toX(p.x);
      const y = toY(p.z);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // water
    ctx.fillStyle = 'rgba(46,131,171,0.85)';
    for (const wt of hole.waters) {
      ctx.beginPath();
      ctx.ellipse(toX(wt.x), toY(wt.z), wt.rx * scale, wt.rz * scale, -wt.rot, 0, Math.PI * 2);
      ctx.fill();
    }

    // bunkers
    ctx.fillStyle = '#e0cf9c';
    for (const b of hole.bunkers) {
      ctx.beginPath();
      ctx.arc(toX(b.x), toY(b.z), Math.max(1.5, b.r * scale), 0, Math.PI * 2);
      ctx.fill();
    }

    // green
    ctx.fillStyle = '#7cc94e';
    ctx.beginPath();
    ctx.arc(toX(hole.green.x), toY(hole.green.z), Math.max(3, hole.green.radius * scale), 0, Math.PI * 2);
    ctx.fill();

    // pin
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(toX(hole.green.cup.x), toY(hole.green.cup.z));
    ctx.lineTo(toX(hole.green.cup.x), toY(hole.green.cup.z) - 9);
    ctx.stroke();
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath();
    ctx.arc(toX(hole.green.cup.x), toY(hole.green.cup.z), 2.4, 0, Math.PI * 2);
    ctx.fill();

    // tee
    ctx.fillStyle = '#f0cf6b';
    ctx.fillRect(toX(hole.tee.x) - 2.5, toY(hole.tee.z) - 2.5, 5, 5);

    // aim direction
    if (ball) {
      const rad = (aimDeg * Math.PI) / 180;
      const bx = toX(ball.x);
      const by = toY(ball.z);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.sin(rad) * 26, by - Math.cos(rad) * 26);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1b1b1b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}
