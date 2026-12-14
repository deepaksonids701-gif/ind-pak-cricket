import { BOUNDARY_RADIUS, HALF_PITCH, POPPING_CREASE_OFFSET } from './cricketConstants.js'

export const DELIVERY_TYPES = {
  pace: { id: 'pace', label: 'Fast (Good Length)', speedZ: -33, releaseY: 2.05, bounceZ: -4.2, spinX: 0.4 },
  yorker: { id: 'yorker', label: 'Fast Yorker', speedZ: -36, releaseY: 2.0, bounceZ: -8.6, spinX: -0.2 },
  bouncer: { id: 'bouncer', label: 'Short Bouncer', speedZ: -34, releaseY: 2.1, bounceZ: 1.5, spinX: 0.2 },
  spin: { id: 'spin', label: 'Off-Spin', speedZ: -22, releaseY: 1.95, bounceZ: -5.0, spinX: 3.8 },
}

export const SHOT_TYPES = {
  drive: { id: 'drive', label: 'Straight Drive (W)', dirX: 0.12, loftY: 4.5, power: 27 },
  loft: { id: 'loft', label: 'Lofted Six (Space)', dirX: -0.08, loftY: 16.5, power: 31 },
  pull: { id: 'pull', label: 'Pull Shot (A)', dirX: -0.78, loftY: 10.5, power: 29 },
  cut: { id: 'cut', label: 'Square Cut (D)', dirX: 0.82, loftY: 7.2, power: 26 },
}

export const GRAVITY = -9.8

export function computeBallRelease(deliveryKey) {
  const d = DELIVERY_TYPES[deliveryKey] || DELIVERY_TYPES.pace
  const startPos = { x: 0.45, y: d.releaseY, z: HALF_PITCH - 0.5 }
  const targetZ = d.bounceZ
  const flightTime = (startPos.z - targetZ) / Math.abs(d.speedZ)
  // Solve y(t) = y0 + vy*t + 0.5*g*t^2 = 0.045 at t = flightTime
  const vy = (0.045 - startPos.y - 0.5 * GRAVITY * flightTime * flightTime) / flightTime
  const vx = (-0.32 - startPos.x) / flightTime

  return {
    pos: { ...startPos },
    vel: { x: vx, y: vy, z: d.speedZ },
    spinX: d.spinX,
    bounced: false,
  }
}

export function evaluateShotHit(ballPos, shotKey) {
  const strikerZ = -HALF_PITCH + POPPING_CREASE_OFFSET
  const distToBat = Math.abs(ballPos.z - strikerZ)
  if (distToBat > 1.75 || ballPos.y > 2.35) {
    return null // Missed!
  }

  const timingQuality = distToBat < 0.55 ? 1.0 : distToBat < 1.1 ? 0.82 : 0.6
  const shot = SHOT_TYPES[shotKey] || SHOT_TYPES.drive
  const speed = shot.power * timingQuality
  const angle = Math.atan2(shot.dirX, 1)

  return {
    timingLabel: timingQuality === 1.0 ? 'PERFECT!' : timingQuality > 0.75 ? 'GOOD' : 'LATE/EARLY',
    vel: {
      x: Math.sin(angle) * speed,
      y: shot.loftY * timingQuality,
      z: Math.cos(angle) * speed,
    },
  }
}

export function classifyOutcome(ballPos, hitInfo, bouncedAfterHit) {
  const radialDist = Math.hypot(ballPos.x, ballPos.z)
  if (radialDist >= BOUNDARY_RADIUS) {
    if (!bouncedAfterHit) {
      return { runs: 6, isWicket: false, badge: '6! MAXIMUM!' }
    }
    return { runs: 4, isWicket: false, badge: '4! FOUR!' }
  }
  if (hitInfo) {
    const runs = radialDist > 38 ? 2 : radialDist > 18 ? 1 : 0
    return { runs, isWicket: false, badge: runs === 0 ? 'DOT BALL' : `${runs} RUN${runs > 1 ? 'S' : ''}` }
  }
  return { runs: 0, isWicket: false, badge: 'DOT BALL' }
}
