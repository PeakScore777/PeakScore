import { PLAYER, moveWithCollisions } from "../room-layout";

/** First-person body: position, look and jump. No DOM here, so it can be tested. */
export type PlayerInput = { forward: number; strafe: number; run: boolean; jump: boolean };

export class PlayerBody {
  x: number = PLAYER.start.x;
  z: number = PLAYER.start.z;
  /** Height of the feet. */
  y = 0;
  yaw: number = PLAYER.start.yaw;
  pitch = 0;
  private vx = 0;
  private vz = 0;
  private vy = 0;
  private stride = 0;
  /** Seconds since the player last moved or looked around on purpose. */
  idle = 0;
  /** True on the frame a foot lands: the stage plays the step. */
  stepped = false;

  look(dx: number, dy: number, sensitivity: number) {
    this.yaw -= dx * 0.0022 * sensitivity;
    this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch - dy * 0.0022 * sensitivity));
    if (dx || dy) this.idle = 0;
  }

  update(dt: number, input: PlayerInput) {
    dt = Math.min(dt, 0.1);
    this.stepped = false;
    this.idle += dt;
    const len = Math.hypot(input.forward, input.strafe);
    const n = len > 1 ? 1 / len : 1;
    const speed = PLAYER.speed * (input.run ? 1.55 : 1);
    const f = input.forward * n * speed;
    const s = input.strafe * n * speed;
    // yaw 0 looks toward -z
    const wx = -Math.sin(this.yaw) * f + Math.cos(this.yaw) * s;
    const wz = -Math.cos(this.yaw) * f - Math.sin(this.yaw) * s;
    const k = 1 - Math.exp(-dt * (len > 0.01 ? 11 : 14));
    this.vx += (wx - this.vx) * k;
    this.vz += (wz - this.vz) * k;
    if (len > 0.01) this.idle = 0;
    const next = moveWithCollisions({ x: this.x, z: this.z }, this.vx * dt, this.vz * dt, PLAYER.radius);
    const moved = Math.hypot(next.x - this.x, next.z - this.z);
    this.x = next.x;
    this.z = next.z;
    if (input.jump && this.y <= 0) this.vy = 3.1;
    this.vy -= 9.8 * dt;
    this.y = Math.max(0, this.y + this.vy * dt);
    if (this.y === 0) {
      if (this.vy < -2.4) this.stepped = true;
      this.vy = Math.max(0, this.vy);
      const before = Math.floor(this.stride / 0.72);
      this.stride += moved;
      if (Math.floor(this.stride / 0.72) !== before) this.stepped = true;
    }
  }

  /** Eye height, with a restrained head bob that follows real distance walked. */
  get eyeY(): number {
    const speed = Math.min(1, Math.hypot(this.vx, this.vz) / PLAYER.speed);
    return PLAYER.eyeHeight + this.y + Math.sin((this.stride / 0.72) * Math.PI * 2) * 0.014 * speed;
  }

  /** Turns gently toward a point; used only while the player is not using the controls. */
  assist(tx: number, ty: number, tz: number, dt: number, strength: number) {
    const dx = tx - this.x;
    const dz = tz - this.z;
    const yaw = Math.atan2(-dx, -dz);
    const pitch = Math.atan2(ty - this.eyeY, Math.hypot(dx, dz));
    const d = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
    const k = 1 - Math.exp(-dt * strength);
    this.yaw += d * k;
    this.pitch += (pitch - this.pitch) * k;
  }
}
