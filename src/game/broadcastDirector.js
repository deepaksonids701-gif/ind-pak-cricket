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
  ballIndex = 0,
  autoProducer = true,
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
    if (autoProducer) {
      const slot = ballIndex % 6
      const runupAngles = [
        { shotName: 'CAM 1 • TV BROADCAST', pos: [0.8, 14, 34], target: [0, 1.2, -2], speed: 4.5 },
        { shotName: 'CAM 2 • SQUARE LEG BOUNCE', pos: [-44, 5.5, -5], target: [0, 1.2, -4], speed: 4.8 },
        { shotName: 'CAM 3 • SPIDERCAM SWOOP', pos: [-6, 19, 14], target: [0, 1.2, -4], speed: 4.5 },
        { shotName: 'CAM 4 • BOWLER OVER-SHOULDER', pos: [1.8, 2.6, 15.5], target: [0, 1.1, -9.5], speed: 5.2 },
        { shotName: 'CAM 5 • DEEP COVER ACTION', pos: [28, 7.5, 28], target: [0, 1.2, -4], speed: 4.8 },
        { shotName: 'CAM 6 • AERIAL DRONE OVER-END', pos: [0, 38, 30], target: [0, 0.5, 0], speed: 4.0 },
      ]
      return runupAngles[slot]
    }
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

// Self-Diagnostic Health Monitor: Auto-Producer reports missing assets, TTS voices, or sync gaps!
export function diagnoseBroadcastHealth({ storyBalls = [], ttsEnabled = true, isPlaying = false, cinemaMode = false, speed = 1 }) {
  const alerts = []
  if (typeof window !== 'undefined' && ttsEnabled && 'speechSynthesis' in window) {
    const hiVoices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('hi') || v.lang.toLowerCase().includes('en-in'))
    if (hiVoices.length === 0) {
      alerts.push('Browser Hindi voice not loaded yet — click anywhere or use Edge/Chrome hi-IN pack.')
    }
  }
  const missingComms = storyBalls.filter((b) => !b.commentatorTTS).length
  if (missingComms > 0) {
    alerts.push(`${missingComms} deliveries missing Hindi commentary line.`)
  }
  if (isPlaying && !cinemaMode) {
    alerts.push('Tip: Cinema Mode (V) recommended for clean YouTube/OBS capture.')
  }
  if (storyBalls.length > 200 && speed < 1.5) {
    alerts.push(`40-over match @ ${speed}x takes ~95 min; switch Speed to 1.5x–2x for a ~40-min cut.`)
  }
  return alerts
}
