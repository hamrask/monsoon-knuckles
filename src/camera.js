// A simple camera: turns world points into screen points.
export const NEAR = 0.7;

export class Camera {
  constructor() { Object.assign(this, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, f: 500, cx: 0, cy: 0 }); }

  set(x, y, z, yaw, pitch) {
    this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.pitch = pitch;
    this.cosY = Math.cos(yaw); this.sinY = Math.sin(yaw);
    this.cosP = Math.cos(pitch); this.sinP = Math.sin(pitch);
  }

  /** f: focal length in pixels. cx, cy: where the middle of the view lands on screen. */
  lens(f, cx, cy) { this.f = f; this.cx = cx; this.cy = cy; }

  /** Returns [screenX, screenY, pixelsPerMetre, depth]. Depth is clamped so near points stay finite. */
  project(wx, wy, wz) {
    const dx = wx - this.x, dy = wy - this.y, dz = wz - this.z;
    const right = dx * this.cosY + dz * this.sinY;
    const ahead = dx * this.sinY - dz * this.cosY;
    let depth = ahead * this.cosP + dy * this.sinP;
    const up = dy * this.cosP - ahead * this.sinP;
    const scale = this.f / Math.max(depth, NEAR);
    return [this.cx + right * scale, this.cy - up * scale, scale, depth];
  }
}

/**
 * A little coordinate frame stuck to something on the road (a bike, a lorry, a falling rider).
 * Returns place(right, up, forward) -> screen point.
 */
export function frameAt(cam, origin, yaw, pitch, roll, size = 1) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const { x: ox, y: oy, z: oz } = origin;
  return (r, u, f) => {
    r *= size; u *= size; f *= size;
    // roll (positive leans right), then pitch (positive nose up), then yaw
    const r1 = r * cr + u * sr, u1 = -r * sr + u * cr;
    const u2 = u1 * cp + f * sp, f2 = f * cp - u1 * sp;
    return cam.project(ox + r1 * cy + f2 * sy, oy + u2, oz + r1 * sy - f2 * cy);
  };
}
