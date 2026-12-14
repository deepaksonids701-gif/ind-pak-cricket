import { useEffect, useRef } from 'react'
import {
  BATTING_PAIR,
  BOUNDARY_RADIUS,
  FIELDING_POSITIONS,
  HALF_PITCH,
  INNER_CIRCLE_RADIUS,
  UMPIRES,
} from '../game/cricketConstants.js'
import { classifyOutcome, computeBallRelease, evaluateShotHit, GRAVITY } from '../game/cricketEngine.js'

const CROWD_FANS = Array.from({ length: 180 }, (_, i) => {
  const angle = (i / 180) * Math.PI * 2
  const ring = i % 3
  const colors = ['#2563eb', '#3b82f6', '#16a34a', '#22c55e', '#facc15', '#f8fafc', '#f97316']
  return {
    angle,
    ring,
    color: colors[i % colors.length],
    phase: (i * 0.7) % (Math.PI * 2),
    hasFlag: i % 15 === 0,
    flagTeam: i % 30 === 0 ? 'IND' : 'PAK',
  }
})

export default function Cricket2DSample({
  battingTeam,
  bowlingTeam,
  deliveryRequest,
  shotRequest,
  replayRequest,
  playbackSpeed,
  onBallComplete,
  onStatusChange,
}) {
  const canvasRef = useRef(null)
  const simRef = useRef({
    phase: 'idle',
    bowlerZ: HALF_PITCH + 4.5,
    deliveryType: 'pace',
    scriptedBall: null,
    ballState: null,
    hitInfo: null,
    bouncedAfterHit: false,
    trailPoints: [],
    recordedFrames: [],
    replayIndex: 0,
    speed: 1,
    cheerBoost: 0,
  })
  const callbacksRef = useRef({ onBallComplete, onStatusChange })
  callbacksRef.current = { onBallComplete, onStatusChange }

  useEffect(() => {
    simRef.current.speed = playbackSpeed
  }, [playbackSpeed])

  useEffect(() => {
    if (!deliveryRequest || deliveryRequest.seq === 0) return
    const sim = simRef.current
    sim.phase = 'runup'
    sim.bowlerZ = HALF_PITCH + 4.5
    sim.deliveryType = deliveryRequest.type
    sim.scriptedBall = deliveryRequest.scriptedBall || null
    sim.hitInfo = null
    sim.bouncedAfterHit = false
    sim.trailPoints = []
    callbacksRef.current.onStatusChange?.(
      deliveryRequest.scriptedBall
        ? `${deliveryRequest.scriptedBall.overBall}: ${deliveryRequest.scriptedBall.bowler} running in...`
        : '2D Broadcast: Bowler running in...',
    )
  }, [deliveryRequest])

  useEffect(() => {
    if (!shotRequest || shotRequest.seq === 0) return
    const sim = simRef.current
    if (sim.phase === 'flight' && sim.ballState) {
      const hit = evaluateShotHit(sim.ballState.pos, shotRequest.type)
      if (hit) {
        sim.phase = 'hit'
        sim.hitInfo = hit
        sim.ballState.vel = { ...hit.vel }
        sim.cheerBoost = 2.0
        callbacksRef.current.onStatusChange?.(`SHOT: ${hit.timingLabel}`)
      }
    }
  }, [shotRequest])

  useEffect(() => {
    if (!replayRequest || replayRequest.seq === 0) return
    const sim = simRef.current
    if (sim.recordedFrames.length === 0) return
    sim.phase = 'replay'
    sim.replayIndex = 0
    callbacksRef.current.onStatusChange?.(`2D REPLAY (${playbackSpeed}x)`)
  }, [replayRequest])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')

    let lastTime = performance.now()
    let animId = 0

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = window.innerWidth * dpr
      canvas.height = window.innerHeight * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const draw = (now) => {
      animId = requestAnimationFrame(draw)
      const rawDt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now
      const tSec = now / 1000

      const sim = simRef.current
      const dt = rawDt * sim.speed
      sim.cheerBoost = Math.max(0, sim.cheerBoost - rawDt * 0.6)

      // Physics step
      if (sim.phase === 'runup') {
        sim.bowlerZ -= 6.5 * dt
        if (sim.bowlerZ <= HALF_PITCH - 0.3) {
          sim.phase = 'flight'
          sim.ballState = computeBallRelease(sim.deliveryType)
          sim.trailPoints = [{ ...sim.ballState.pos }]
          sim.recordedFrames = []
          callbacksRef.current.onStatusChange?.('Ball in flight — Press Space/W/A/D to Hit!')
        }
      } else if (sim.phase === 'flight' || sim.phase === 'hit') {
        const b = sim.ballState
        b.vel.y += GRAVITY * dt
        b.pos.x += b.vel.x * dt
        b.pos.y += b.vel.y * dt
        b.pos.z += b.vel.z * dt

        if (b.pos.y <= 0.045) {
          b.pos.y = 0.045
          b.vel.y = Math.abs(b.vel.y) * (sim.phase === 'flight' ? 0.72 : 0.62)
          if (sim.phase === 'flight' && !b.bounced) {
            b.bounced = true
            b.vel.x += b.spinX
          } else if (sim.phase === 'hit') {
            sim.bouncedAfterHit = true
            b.vel.x *= 0.88
            b.vel.z *= 0.88
          }
        }
        sim.trailPoints.push({ ...b.pos })
        if (sim.trailPoints.length > 180) sim.trailPoints.shift()
        sim.recordedFrames.push({ ballPos: { ...b.pos }, bowlerZ: sim.bowlerZ })

        if (sim.phase === 'flight' && sim.scriptedBall && b.pos.z <= -8.4) {
          const sb = sim.scriptedBall
          sim.scriptedBall = null
          if (sb.hitVel) {
            sim.phase = 'hit'
            sim.hitInfo = { timingLabel: sb.tag }
            b.vel = { ...sb.hitVel }
            sim.cheerBoost = 2.2
            callbacksRef.current.onStatusChange?.(`${sb.overBall} — ${sb.batter}: ${sb.tag}`)
          }
        }

        if (sim.phase === 'flight' && Math.abs(b.pos.z - -HALF_PITCH) < 0.45 && Math.abs(b.pos.x) < 0.22 && b.pos.y < 0.76) {
          sim.phase = 'idle'
          sim.cheerBoost = 2.5
          callbacksRef.current.onBallComplete?.({ runs: 0, isWicket: true, badge: 'BOWLED! WICKET!' })
        } else if (sim.phase === 'flight' && b.pos.z < -HALF_PITCH - 5.5) {
          sim.phase = 'idle'
          callbacksRef.current.onBallComplete?.({ runs: 0, isWicket: false, badge: 'DOT BALL (TAKEN)' })
        } else if (sim.phase === 'hit') {
          const radial = Math.hypot(b.pos.x, b.pos.z)
          const hSpeed = Math.hypot(b.vel.x, b.vel.z)
          if (radial >= BOUNDARY_RADIUS || (sim.bouncedAfterHit && hSpeed < 2.2)) {
            sim.phase = 'idle'
            const outcome = classifyOutcome(b.pos, sim.hitInfo, sim.bouncedAfterHit)
            if (outcome.runs >= 4) sim.cheerBoost = 3.0
            callbacksRef.current.onBallComplete?.(outcome)
          }
        }
      } else if (sim.phase === 'replay') {
        const frames = sim.recordedFrames
        const idx = Math.floor(sim.replayIndex)
        if (idx >= frames.length) {
          sim.phase = 'idle'
          callbacksRef.current.onStatusChange?.('2D Replay finished')
        } else {
          sim.ballState = { pos: { ...frames[idx].ballPos } }
          sim.trailPoints = frames.slice(0, idx + 1).map((x) => x.ballPos)
          sim.replayIndex += Math.max(0.2, sim.speed)
        }
      }

      // Render 2D Broadcast Stadium
      const w = window.innerWidth
      const h = window.innerHeight
      const cx = w / 2
      const cy = h / 2
      const scale = Math.min(w, h) / 185 // fits 68m boundary + crowd stands cleanly

      ctx.fillStyle = '#070f1d'
      ctx.fillRect(0, 0, w, h)

      // Stadium outer stands ring
      ctx.beginPath()
      ctx.arc(cx, cy, (BOUNDARY_RADIUS + 18) * scale, 0, Math.PI * 2)
      ctx.fillStyle = '#1e293b'
      ctx.fill()

      // Animated 2D Crowd (expressive cheering fans with flags!)
      CROWD_FANS.forEach((fan) => {
        const r = (BOUNDARY_RADIUS + 6.5 + fan.ring * 4.5) * scale
        const bounce = Math.sin(tSec * (4 + sim.cheerBoost * 3) + fan.phase) * (2.5 + sim.cheerBoost * 2.0)
        const fx = cx + Math.cos(fan.angle) * r
        const fy = cy + Math.sin(fan.angle) * r + bounce

        // Waving arms
        ctx.strokeStyle = '#f1c29b'
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.moveTo(fx - 7, fy - 7)
        ctx.lineTo(fx, fy)
        ctx.lineTo(fx + 7, fy - 7)
        ctx.stroke()

        // Jersey body
        ctx.fillStyle = fan.color
        ctx.beginPath()
        ctx.arc(fx, fy + 2, 6.5, 0, Math.PI * 2)
        ctx.fill()

        // Head
        ctx.fillStyle = '#f1c29b'
        ctx.beginPath()
        ctx.arc(fx, fy - 5.5, 4.2, 0, Math.PI * 2)
        ctx.fill()

        // Flag on select fans
        if (fan.hasFlag) {
          ctx.strokeStyle = '#ffffff'
          ctx.lineWidth = 1.6
          ctx.beginPath()
          ctx.moveTo(fx + 6, fy + 2)
          ctx.lineTo(fx + 6, fy - 18)
          ctx.stroke()
          ctx.fillStyle = fan.flagTeam === 'IND' ? '#2563eb' : '#16a34a'
          ctx.fillRect(fx + 6, fy - 18, 13, 8)
        }
      })

      // Outfield radial grass rings
      for (let r = BOUNDARY_RADIUS + 3; r > 0; r -= 7) {
        ctx.beginPath()
        ctx.arc(cx, cy, r * scale, 0, Math.PI * 2)
        ctx.fillStyle = Math.floor(r / 7) % 2 === 0 ? '#1f7a38' : '#19662e'
        ctx.fill()
      }

      // Boundary rope
      ctx.beginPath()
      ctx.arc(cx, cy, BOUNDARY_RADIUS * scale, 0, Math.PI * 2)
      ctx.strokeStyle = '#f59e0b'
      ctx.lineWidth = 3.5
      ctx.stroke()

      // 30-yard inner circle
      ctx.beginPath()
      ctx.arc(cx, cy, INNER_CIRCLE_RADIUS * scale, 0, Math.PI * 2)
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)'
      ctx.lineWidth = 1.5
      ctx.setLineDash([6, 5])
      ctx.stroke()
      ctx.setLineDash([])

      // 22-yard pitch (z maps to y on screen: -z is top/batsman, +z is bottom/bowler)
      const pitchW = 3.2 * scale
      const pitchH = (HALF_PITCH * 2 + 4) * scale
      ctx.fillStyle = '#d4b483'
      ctx.fillRect(cx - pitchW / 2, cy - pitchH / 2, pitchW, pitchH)

      // Crease lines & stumps
      ctx.strokeStyle = '#f8fafc'
      ctx.lineWidth = 1.4
      ;[-1, 1].forEach((dir) => {
        const sy = cy + dir * HALF_PITCH * scale
        ctx.beginPath()
        ctx.moveTo(cx - 2.2 * scale, sy)
        ctx.lineTo(cx + 2.2 * scale, sy)
        ctx.stroke()
        ctx.fillStyle = '#fbbf24'
        ctx.fillRect(cx - 2.5, sy - 2, 5, 4)
      })

      // Helper to draw crisp 2D player token
      const drawPlayer = (xM, zM, fill, label, number) => {
        const px = cx + xM * scale
        const py = cy + zM * scale
        ctx.beginPath()
        ctx.arc(px, py, 6.2, 0, Math.PI * 2)
        ctx.fillStyle = fill
        ctx.fill()
        ctx.lineWidth = 1.8
        ctx.strokeStyle = '#ffffff'
        ctx.stroke()

        ctx.fillStyle = '#ffffff'
        ctx.font = 'bold 8px system-ui, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(number || ''), px, py + 0.5)

        if (label) {
          ctx.fillStyle = 'rgba(248,250,252,0.88)'
          ctx.font = '600 9px system-ui, sans-serif'
          ctx.fillText(label, px, py + 12)
        }
      }

      const bowlColor = bowlingTeam === 'PAK' ? '#16a34a' : '#2563eb'
      const batColor = battingTeam === 'IND' ? '#2563eb' : '#16a34a'

      FIELDING_POSITIONS.forEach((f) => {
        const zPos = f.role === 'BOWLER' ? sim.bowlerZ : f.pos[2]
        drawPlayer(f.pos[0], zPos, bowlColor, f.role === 'BOWLER' || f.role === 'KEEPER' ? f.label : '', f.number)
      })

      BATTING_PAIR.forEach((b) => {
        drawPlayer(b.pos[0], b.pos[2], batColor, b.label, b.number)
      })

      UMPIRES.forEach((u) => {
        drawPlayer(u.pos[0], u.pos[2], '#f8fafc', '', '')
      })

      // Ball trail
      if (sim.trailPoints.length > 1) {
        ctx.beginPath()
        sim.trailPoints.forEach((p, idx) => {
          const bx = cx + p.x * scale
          const by = cy + p.z * scale - p.y * scale * 0.45
          if (idx === 0) ctx.moveTo(bx, by)
          else ctx.lineTo(bx, by)
        })
        ctx.strokeStyle = '#fbbf24'
        ctx.lineWidth = 2.4
        ctx.stroke()
      }

      // Cricket ball (scales slightly with height for 2.5D depth!)
      const bPos = sim.ballState?.pos || { x: 0.6, y: 1.15, z: sim.bowlerZ }
      const bx = cx + bPos.x * scale
      const by = cy + bPos.z * scale - bPos.y * scale * 0.45
      const bRadius = 3.5 + Math.min(4, bPos.y * 0.35)
      ctx.beginPath()
      ctx.arc(bx, by, bRadius, 0, Math.PI * 2)
      ctx.fillStyle = '#ef4444'
      ctx.fill()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 1
      ctx.stroke()
    }

    animId = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
    }
  }, [battingTeam, bowlingTeam])

  return <canvas ref={canvasRef} style={{ display: 'block', width: '100vw', height: '100vh' }} />
}
