// TV Cricket Broadcast Director Engine (ICC World Feed / Star Sports Production Rules)
// Maps live match state + active speaker into exact camera positions & transitions

import { CAMERA_PRESETS, HALF_PITCH } from './cricketConstants.js'

export function getDirectorShot({
  phase,
  ballPos,
  hitFollowDelay,
  runAnimTimer,
  voiceRole,
  voiceLabel,
  umpireSignalTimer,
  wicketTimer,
  wicketType,
  catchPos,
  runOutTimer,
  victoryMode,
  spotlight,
  cameraPreset,
}) {
  if (victoryMode) {
    return {
      shotName: 'VICTORY CEREMONY',
      pos: [0, 8, 22],
      target: [0, 2.5, 0],
      speed: 3.5,
    }
  }

  if (runOutTimer > 0) {
    return {
      shotName: 'THIRD UMPIRE / STUMPS HUDDLE',
      pos: [4.5, 2.1, -6.2],
      target: [0, 1.3, -9.8],
      speed: 5.5,
    }
  }

  if (wicketTimer > 0) {
    // First 1.6s: Dramatic Stump-Cam (bowled/stumped) or Catcher Close-up (caught)
    if (wicketTimer > 1.9) {
      if (wicketType === 'caught' && catchPos) {
        return {
          shotName: 'CAUGHT! FIELDER CATCH CAM',
          pos: [catchPos.x * 0.72 + 2.4, 2.25, catchPos.z * 0.72 + 2.8],
          target: [catchPos.x, 1.35, catchPos.z],
          speed: 7.5,
        }
      }
      return {
        shotName: 'TIMBER! STUMPS FLYING CAM',
        pos: [2.1, 1.15, -13.2],
        target: [0, 0.55, -10.06],
        speed: 9.0,
      }
    }
    // Next 1.9s: Cut straight to Umpire raising the OUT finger!
    return {
      shotName: 'UMPIRE OUT SIGNAL',
      pos: [2.1, 1.75, 7.6],
      target: [0, 1.45, 11.4],
      speed: 9.0,
    }
  }

  if (spotlight && phase === 'idle') {
    return {
      shotName: 'PLAYER SPOTLIGHT',
      pos: [2.6, 1.85, -5.0],
      target: [0.25, 1.35, -8.6],
      speed: 5.0,
    }
  }

  // Active Ball Play Cuts
  if (phase === 'flight' && ballPos && ballPos.z <= -3.0) {
    return {
      shotName: 'BATSMAN IMPACT',
      pos: [2.8, 1.9, -5.2],
      target: [0.1, 1.25, -9.0],
      speed: 7.5,
    }
  }

  if (phase === 'hit' && hitFollowDelay > 0) {
    return {
      shotName: 'SHOT FOLLOW-THROUGH',
      pos: [2.8, 1.9, -5.2],
      target: [0.1, 1.25, -9.0],
      speed: 6.5,
    }
  }

  if (phase === 'hit' && ballPos) {
    return {
      shotName: 'BALL FLIGHT TRACKING',
      pos: [0, 14, 34],
      target: [ballPos.x * 0.72, Math.max(1.0, ballPos.y * 0.65), ballPos.z * 0.72],
      speed: 4.5,
    }
  }

  if (phase === 'runup' || phase === 'flight') {
    return {
      shotName: 'BOWLER RUN-UP & DELIVERY',
      pos: [0.8, 14, 34],
      target: [0, 1.2, -2],
      speed: 4.5,
    }
  }

  if (runAnimTimer > 0) {
    return {
      shotName: 'PITCH RUNNING CAM',
      pos: [16, 4.8, 0],
      target: [0, 1.2, 0],
      speed: 5.0,
    }
  }

  // Post-ball Voice-Synced Cuts (strictly aligned to who is speaking!)
  if (voiceRole === 'umpire' || (umpireSignalTimer > 0 && !voiceRole)) {
    return {
      shotName: 'UMPIRE SIGNAL CAM',
      pos: [1.8, 2.0, HALF_PITCH - 0.8],
      target: [0, 1.35, HALF_PITCH + 2.5],
      speed: 5.5,
    }
  }

  if (voiceRole === 'player' && voiceLabel && voiceLabel.includes('Dugout')) {
    return {
      shotName: 'DUGOUT REACTION CAM',
      pos: [26, 3.6, -50],
      target: [36, 2.5, -66],
      speed: 4.5,
    }
  }

  if (voiceRole === 'player') {
    return {
      shotName: 'ON-PITCH PLAYER TALK',
      pos: [4.2, 1.9, 0.2],
      target: [-0.3, 1.25, 0],
      speed: 5.0,
    }
  }

  if (voiceRole === 'crowd') {
    return {
      shotName: 'CROWD STANDS REACTION',
      pos: [44, 9.5, 44],
      target: [64, 6.5, 64],
      speed: 4.5,
    }
  }

  if (voiceRole === 'commentator') {
    const preset = CAMERA_PRESETS[cameraPreset] || CAMERA_PRESETS.broadcast
    return {
      shotName: 'BROADCAST OVERVIEW',
      pos: preset.position,
      target: preset.target,
      speed: 3.5,
    }
  }

  return null
}
