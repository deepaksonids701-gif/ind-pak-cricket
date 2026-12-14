// 360° Pre-Shot Action Pack — Deterministic directional shot presets for 40-over matches
// Covers all 360° cricket field zones: Straight, Covers, Point, Third Man, Fine Leg, Mid-Wicket, Long-On

export const SHOT_ACTION_PACK = {
  sixes: [
    { name: 'Lofted Straight Six', zone: 'Long-On', angleDeg: 10, hitVel: { x: 4, y: 18.2, z: 29 } },
    { name: 'Slog Sweep Six', zone: 'Deep Mid-Wicket', angleDeg: -55, hitVel: { x: -23, y: 17.5, z: 16 } },
    { name: 'Inside-Out Lofted Six', zone: 'Extra Cover', angleDeg: 52, hitVel: { x: 22, y: 17.2, z: 18 } },
    { name: 'Pick-Up Flick Six', zone: 'Deep Fine Leg', angleDeg: -130, hitVel: { x: -22, y: 16.8, z: -18 } },
    { name: 'Hook Shot Six', zone: 'Deep Square Leg', angleDeg: -95, hitVel: { x: -28, y: 16.5, z: -3 } },
    { name: 'Upper Cut Six', zone: 'Third Man', angleDeg: 135, hitVel: { x: 20, y: 16.8, z: -20 } },
  ],
  fours: [
    { name: 'Classic Cover Drive', zone: 'Extra Cover', angleDeg: 48, hitVel: { x: 21, y: 4.2, z: 20 } },
    { name: 'Square Cut', zone: 'Deep Point', angleDeg: 90, hitVel: { x: 28, y: 4.0, z: 1 } },
    { name: 'On-Drive', zone: 'Long-On', angleDeg: -15, hitVel: { x: -7, y: 3.8, z: 27 } },
    { name: 'Pull Shot', zone: 'Mid-Wicket', angleDeg: -72, hitVel: { x: -26, y: 5.0, z: 9 } },
    { name: 'Leg Glance', zone: 'Fine Leg', angleDeg: -140, hitVel: { x: -18, y: 3.6, z: -21 } },
    { name: 'Late Cut', zone: 'Third Man', angleDeg: 130, hitVel: { x: 21, y: 3.8, z: -18 } },
  ],
  singles: [
    { name: 'Push to Long-Off', zone: 'Long-Off', angleDeg: 18, hitVel: { x: 6, y: 3.2, z: 18 } },
    { name: 'Work to Mid-Wicket', zone: 'Mid-Wicket', angleDeg: -60, hitVel: { x: -14, y: 3.4, z: 9 } },
    { name: 'Dab to Third Man', zone: 'Third Man', angleDeg: 125, hitVel: { x: 13, y: 3.0, z: -10 } },
    { name: 'Tap to Point', zone: 'Point', angleDeg: 85, hitVel: { x: 15, y: 3.0, z: 2 } },
    { name: 'Clip to Square Leg', zone: 'Square Leg', angleDeg: -95, hitVel: { x: -15, y: 3.2, z: -2 } },
  ],
  dots: [
    { name: 'Forward Defense', zone: 'Pitch / Mid-Off', angleDeg: 5, hitVel: { x: 1.5, y: 1.4, z: 5.5 } },
    { name: 'Leave / Keeper Take', zone: 'Wicketkeeper', angleDeg: 180, hitVel: null },
  ],
}

export function pickShotFromPack(runs, isWicket, seedIndex = 0) {
  if (isWicket) {
    return { name: 'Wicket / Edge', zone: 'Infield', angleDeg: 35, hitVel: { x: 9, y: 11.5, z: 9 } }
  }
  if (runs >= 6) {
    return SHOT_ACTION_PACK.sixes[seedIndex % SHOT_ACTION_PACK.sixes.length]
  }
  if (runs >= 4) {
    return SHOT_ACTION_PACK.fours[seedIndex % SHOT_ACTION_PACK.fours.length]
  }
  if (runs >= 1) {
    return SHOT_ACTION_PACK.singles[seedIndex % SHOT_ACTION_PACK.singles.length]
  }
  return SHOT_ACTION_PACK.dots[seedIndex % SHOT_ACTION_PACK.dots.length]
}
