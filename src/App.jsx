import { useCallback, useEffect, useRef, useState } from 'react'
import CricketCanvas from './components/CricketCanvas.jsx'
import Cricket2DSample from './components/Cricket2DSample.jsx'
import ScoreboardHUD from './components/ScoreboardHUD.jsx'
import { MOMENT_PRESETS, PLAYER_CAREER_STATS } from './game/cricketConstants.js'
import {
  ASIA_CUP_2025_BALLS,
  ASIA_CUP_2025_START_STATE,
  MCG_2022_BALLS,
  MCG_2022_FIRST_OVER_BALLS,
  MCG_2022_FIRST_OVER_START,
  MCG_2022_START_STATE,
  PITCH_REPORT_SCENE,
  RUN_OUT_DRAMA_SCENE,
} from './game/authenticMatchData.js'
import { parseMatchJSON } from './game/matchImporter.js'
import { diagnoseBroadcastHealth } from './game/broadcastDirector.js'
import { speakBallSequence, speakPostBallSequence, speakSingleEvent, stopTTS } from './game/ttsEngine.js'

function clonePreset(id) {
  if (id === 'mcg_2022') return JSON.parse(JSON.stringify(MCG_2022_START_STATE))
  if (id === 'asia_cup_2025') return JSON.parse(JSON.stringify(ASIA_CUP_2025_START_STATE))
  const found = MOMENT_PRESETS.find((m) => m.id === id) || MOMENT_PRESETS[0]
  return JSON.parse(JSON.stringify(found))
}

function advanceOvers(oversStr) {
  const [ov, b] = oversStr.split('.').map(Number)
  if (b >= 5) return `${ov + 1}.0`
  return `${ov}.${b + 1}`
}

export default function App() {
  const [moment, setMoment] = useState(() => clonePreset('mcg_2022'))
  const [viewMode, setViewMode] = useState('3d')
  const [cameraPreset, setCameraPreset] = useState('broadcast')
  const [hudVisible, setHudVisible] = useState(true)
  const [cinemaMode, setCinemaMode] = useState(false)
  const [mysteryMode, setMysteryMode] = useState(false)
  const [deviceMode, setDeviceMode] = useState('auto')
  const [autoProducer, setAutoProducer] = useState(true)
  const [producerShot, setProducerShot] = useState('CAM 1 • TV BROADCAST')
  const [showProducerDiag, setShowProducerDiag] = useState(false)
  const [splitView, setSplitView] = useState(false)
  const [spotlightPlayer, setSpotlightPlayer] = useState(null)
  const [showLineup, setShowLineup] = useState(false)
  const [matchPhase, setMatchPhase] = useState('INNINGS_2')
  const [wagonShots, setWagonShots] = useState([])
  const [showWagon, setShowWagon] = useState(false)
  const [showDRS, setShowDRS] = useState(false)
  const [partnership, setPartnership] = useState({ runs: 84, balls: 55 })
  const [deliveryType, setDeliveryType] = useState('pace')
  const [playbackSpeed, setPlaybackSpeed] = useState(1)
  const [statusText, setStatusText] = useState('MCG 2022 Loaded — Press N for Real Ball or Enter to Bowl')
  const [hasReplay, setHasReplay] = useState(false)

  const [storyIndex, setStoryIndex] = useState(0)
  const [storyBalls, setStoryBalls] = useState(MCG_2022_BALLS)
  const [importedMatch, setImportedMatch] = useState(null)
  const [activeInningIdx, setActiveInningIdx] = useState(0)
  const [autoPlayStory, setAutoPlayStory] = useState(false)
  const [autoKickoff, setAutoKickoff] = useState(0)
  const [ttsEnabled, setTtsEnabled] = useState(true)
  const [subtitle, setSubtitle] = useState(null)
  const [celebration, setCelebration] = useState(null)
  const [telemetry, setTelemetry] = useState(null)
  const activeRealBallRef = useRef(null)
  const shotSpokenRef = useRef(false)
  const bowlerFiguresRef = useRef({})

  const [deliveryReq, setDeliveryReq] = useState({ seq: 0, type: 'pace', scriptedBall: null })
  const [shotReq, setShotReq] = useState({ seq: 0, type: 'loft' })
  const [replayReq, setReplayReq] = useState({ seq: 0 })
  const [runOutReq, setRunOutReq] = useState({ seq: 0 })

  const triggerBowl = useCallback(() => {
    activeRealBallRef.current = null
    setDeliveryReq((prev) => ({ seq: prev.seq + 1, type: deliveryType, scriptedBall: null }))
  }, [deliveryType])

  const triggerNextRealBall = useCallback(() => {
    if (storyIndex >= storyBalls.length) return
    const ball = storyBalls[storyIndex]
    activeRealBallRef.current = ball
    setStoryIndex((i) => i + 1)
    if (autoProducer && storyIndex === 0 && autoPlayStory) {
      setShowLineup(true)
      setTimeout(() => setShowLineup(false), 3000)
    }
    setMoment((prev) => ({
      ...prev,
      striker: prev.striker.name === ball.batter ? prev.striker : (prev.nonStriker.name === ball.batter ? prev.nonStriker : { name: ball.batter, runs: 0, balls: 0 }),
      nonStriker: prev.nonStriker.name === ball.nonStriker ? prev.nonStriker : (prev.striker.name === ball.nonStriker ? prev.striker : { name: ball.nonStriker || prev.nonStriker.name, runs: 0, balls: 0 }),
      bowler: prev.bowler.name === ball.bowler ? prev.bowler : (() => {
        const bf = bowlerFiguresRef.current[ball.bowler] || { balls: 0, runs: 0, wickets: 0 }
        return { name: ball.bowler, overs: `${Math.floor(bf.balls / 6)}.${bf.balls % 6}-0-${bf.runs}-${bf.wickets}` }
      })(),
    }))
    // Auto-show Player Profile Card when a new batter arrives at the crease
    if (ball.batter !== moment.striker.name && PLAYER_CAREER_STATS[ball.batter]) {
      setSpotlightPlayer(ball.batter)
      setTimeout(() => setSpotlightPlayer(null), 4200)
    }
    const delivMap = {
      pace: { length: 'Good Length (6.1m)', line: 'Off Stump', swing: '0.4° In-Swing' },
      yorker: { length: 'Yorker (1.4m)', line: 'Middle-Leg', swing: '0.2° Tail' },
      bouncer: { length: 'Back of Length (7.8m)', line: 'Body / Off', swing: 'Slower Cutter' },
      spin: { length: 'Full / Flighted (3.8m)', line: 'Leg-Middle', swing: '3.8° Turn' },
    }
    const calc = delivMap[ball.deliveryType] || delivMap.pace
    const shotZone = ball.hitVel
      ? (ball.hitVel.x < -6 ? 'LEG-SIDE SHOT' : ball.hitVel.x > 6 ? 'OFF-SIDE SHOT' : 'STRAIGHT SHOT')
      : null
    setTelemetry({
      speedKmh: ball.speedKmh || (ball.deliveryType === 'spin' ? 91 : 144),
      distanceM: ball.distanceM || null,
      length: calc.length,
      line: calc.line,
      swing: calc.swing,
      shotZone,
    })
    shotSpokenRef.current = false
    setDeliveryReq((prev) => ({ seq: prev.seq + 1, type: ball.deliveryType, scriptedBall: ball }))
    if (ttsEnabled) {
      const runupText = ball.runupTTS || `${ball.overBall}: ${ball.bowler} गेंद डालने आ रहे हैं, सामने ${ball.batter}।`
      speakSingleEvent(runupText, 'commentator', '🎙️ Live Run-Up', setSubtitle)
    } else {
      setSubtitle({ role: 'commentator', label: '🎙️ Commentator', text: ball.commentatorTTS })
    }
  }, [storyIndex, storyBalls, ttsEnabled])

  const handleShotHit = useCallback((ball) => {
    if (ttsEnabled && ball?.commentatorTTS) {
      shotSpokenRef.current = true
      // Queue shot call smoothly without cutting off the end of run-up commentary
      speakSingleEvent(ball.commentatorTTS, 'commentator', '🎙️ Shot & Direction', setSubtitle, false)
    }
  }, [ttsEnabled])

  const triggerShot = useCallback((type) => {
    setShotReq((prev) => ({ seq: prev.seq + 1, type }))
  }, [])

  const triggerReplay = useCallback(() => {
    setReplayReq((prev) => ({ seq: prev.seq + 1 }))
  }, [])

  const triggerRunOutDrama = useCallback(() => {
    setRunOutReq((prev) => ({ seq: prev.seq + 1 }))
    setCelebration({ text: '📺 THIRD UMPIRE • RUN-OUT?', bg: 'linear-gradient(135deg, #dc2626, #991b1b)' })
    setTimeout(() => setCelebration(null), 4000)
    if (ttsEnabled) {
      speakBallSequence(RUN_OUT_DRAMA_SCENE, setSubtitle)
    }
  }, [ttsEnabled])

  const loadInningState = useCallback((matchObj, innIdx) => {
    const inn = matchObj.innings[innIdx]
    if (!inn) return
    stopTTS()
    setAutoPlayStory(false)
    setSubtitle(null)
    setStoryIndex(0)
    activeRealBallRef.current = null
    bowlerFiguresRef.current = {}
    setPartnership({ runs: 0, balls: 0 })
    setWagonShots([])
    setMatchPhase(innIdx === 0 ? 'INNINGS_1' : 'INNINGS_2')
    setStoryBalls(inn.balls)
    setActiveInningIdx(innIdx)
    const firstBall = inn.balls[0]
    const inn1Total = innIdx === 1
      ? matchObj.innings[0].balls.reduce((sum, b) => sum + b.runs, 0) + 1
      : null
    setMoment({
      id: 'imported_match',
      title: matchObj.title,
      venue: matchObj.venue,
      battingTeam: inn.battingTeam,
      bowlingTeam: inn.bowlingTeam,
      runs: 0,
      wickets: 0,
      overs: '0.0',
      target: inn1Total,
      ballsLeft: 120,
      striker: { name: firstBall?.batter || 'Batter 1', runs: 0, balls: 0 },
      nonStriker: { name: firstBall?.nonStriker || 'Batter 2', runs: 0, balls: 0 },
      bowler: { name: firstBall?.bowler || 'Bowler', overs: '0.0-0-0-0' },
      recentBalls: ['-', '-', '-', '-', '-', '-'],
    })
    setHasReplay(false)
    setStatusText(`Loaded Inning ${innIdx + 1} (${inn.balls.length} balls) — Press N or Auto: ON`)
  }, [])

  const handleLoadFull40Over = useCallback(async () => {
    try {
      setStatusText('Loading Full 40-Over MCG 2022 JSON...')
      const res = await fetch(`${import.meta.env.BASE_URL}matches/ind_pak_mcg_2022.json`)
      if (!res.ok) throw new Error('Match file not found')
      const raw = await res.json()
      const parsed = parseMatchJSON(raw)
      setImportedMatch(parsed)
      loadInningState(parsed, 0)
    } catch (err) {
      setStatusText(`Load Error: ${err.message}`)
    }
  }, [loadInningState])

  const handleTogglePlayPause = useCallback(async () => {
    if (autoPlayStory) {
      stopTTS()
      setAutoPlayStory(false)
      setStatusText('Paused — Press Play to resume')
      return
    }
    if (!importedMatch && storyBalls.length <= 15) {
      // Auto-load the Full 40-Over MCG 2022 match and start playing!
      try {
        setStatusText('Loading Full 40-Over MCG 2022...')
        const res = await fetch(`${import.meta.env.BASE_URL}matches/ind_pak_mcg_2022.json`)
        if (res.ok) {
          const parsed = parseMatchJSON(await res.json())
          setImportedMatch(parsed)
          loadInningState(parsed, 0)
        }
      } catch {
        // Fallback to currently loaded balls
      }
    }
    setTtsEnabled(true)
    setAutoPlayStory(true)
    setAutoKickoff((k) => k + 1)
  }, [autoPlayStory, importedMatch, storyBalls.length, loadInningState])

  const handleUploadMatchJSON = useCallback(async (file) => {
    try {
      const text = await file.text()
      const parsed = parseMatchJSON(JSON.parse(text))
      setImportedMatch(parsed)
      loadInningState(parsed, 0)
    } catch (err) {
      setStatusText(`JSON Error: ${err.message}`)
    }
  }, [loadInningState])

  const handleSelectMoment = (id) => {
    stopTTS()
    setAutoPlayStory(false)
    setSubtitle(null)
    setStoryIndex(0)
    setImportedMatch(null)
    setWagonShots([])
    if (id === 'asia_cup_2025') {
      setStoryBalls(ASIA_CUP_2025_BALLS)
      setPartnership({ runs: 60, balls: 42 })
    } else {
      setStoryBalls(MCG_2022_BALLS)
      setPartnership({ runs: 84, balls: 55 })
    }
    activeRealBallRef.current = null
    setMoment(clonePreset(id))
    setHasReplay(false)
    setStatusText('Moment loaded — Press N for Real Ball or Enter to Bowl!')
  }

  const handleSelectPhase = useCallback((phaseId) => {
    stopTTS()
    setAutoPlayStory(false)
    setMatchPhase(phaseId)
    if (phaseId === 'PRE_MATCH') {
      setShowLineup(true)
      setCameraPreset('broadcast')
      setStatusText('PRE-MATCH PITCH REPORT: India won the toss & elected to field!')
      if (ttsEnabled) {
        speakBallSequence(PITCH_REPORT_SCENE, setSubtitle)
      }
    } else if (phaseId === 'INNINGS_1') {
      setShowLineup(false)
      setMoment({
        ...clonePreset('mcg_2022'),
        battingTeam: 'PAK',
        bowlingTeam: 'IND',
        runs: 159,
        wickets: 8,
        overs: '20.0',
        target: 160,
        ballsLeft: 0,
        striker: { name: 'Shan Masood', runs: 52, balls: 42 },
        nonStriker: { name: 'Haris Rauf', runs: 6, balls: 4 },
        bowler: { name: 'Arshdeep S.', overs: '4.0-0-32-3' },
        recentBalls: ['W', '1', '2', '0', '6', '1'],
      })
      setStatusText('1st Innings Complete: PAK 159/8 (20 Overs)')
    } else if (phaseId === 'INNINGS_BREAK') {
      setShowLineup(false)
      setCameraPreset('pavilion')
      setStatusText('INNINGS BREAK: India need 160 runs in 20 overs (RRR 8.00)')
    } else if (phaseId === 'INNINGS_2') {
      setShowLineup(false)
      setCameraPreset('broadcast')
      setMoment(clonePreset('mcg_2022'))
      setStoryIndex(0)
      setStatusText('2nd Innings: India Chase — Ready!')
    } else if (phaseId === 'CELEBRATION') {
      setShowLineup(false)
      setMoment({
        ...clonePreset('mcg_2022'),
        runs: 160,
        wickets: 6,
        overs: '20.0',
        ballsLeft: 0,
        striker: { name: 'R. Ashwin', runs: 1, balls: 1 },
        nonStriker: { name: 'V. Kohli', runs: 82, balls: 53 },
        bowler: { name: 'M. Nawaz', overs: '4.0-0-42-2' },
        recentBalls: ['NB+6', 'WD', '3B', 'W', 'WD', '1'],
      })
      setStatusText('🏆 INDIA WON BY 4 WICKETS! Trophy Celebration!')
    }
  }, [])

  const handlePlayOver = useCallback((overNum) => {
    stopTTS()
    setImportedMatch(null)
    activeRealBallRef.current = null
    if (overNum === 1) {
      setStoryBalls(MCG_2022_FIRST_OVER_BALLS)
      setMoment(JSON.parse(JSON.stringify(MCG_2022_FIRST_OVER_START)))
      setStoryIndex(0)
      setPartnership({ runs: 0, balls: 0 })
    } else if (overNum === 19) {
      setStoryBalls(MCG_2022_BALLS)
      setMoment(clonePreset('mcg_2022'))
      setStoryIndex(0)
    } else {
      setStoryBalls(MCG_2022_BALLS)
      setMoment({
        ...clonePreset('mcg_2022'),
        runs: 144,
        wickets: 4,
        overs: '19.0',
        ballsLeft: 6,
        striker: { name: 'H. Pandya', runs: 40, balls: 36 },
        nonStriker: { name: 'V. Kohli', runs: 70, balls: 47 },
        bowler: { name: 'M. Nawaz', overs: '3.0-0-26-0' },
        recentBalls: ['1', '1', '1', '1', '6', '6'],
      })
      setStoryIndex(6)
    }
    setAutoPlayStory(true)
    setAutoKickoff((k) => k + 1)
    setStatusText(`Playing Complete ${overNum}th Over...`)
  }, [])

  const autoPlayRef = useRef(false)
  autoPlayRef.current = autoPlayStory
  const storyIndexRef = useRef(0)
  storyIndexRef.current = storyIndex
  const triggerNextRef = useRef(null)
  triggerNextRef.current = triggerNextRealBall
  const storyBallsRef = useRef(storyBalls)
  storyBallsRef.current = storyBalls
  const ttsEnabledRef = useRef(ttsEnabled)
  ttsEnabledRef.current = ttsEnabled

  const handleBallComplete = useCallback((outcome) => {
    setHasReplay(true)
    const realBall = activeRealBallRef.current
    if (realBall) {
      activeRealBallRef.current = null
      setStatusText(`${realBall.overBall}: ${realBall.tag}`)
      if (realBall.runs >= 6 || realBall.isWicket || realBall.oversAfter === '20.0') {
        const text = realBall.oversAfter === '20.0'
          ? 'INDIA WINS AT MCG!'
          : realBall.isWicket
            ? (realBall.dismissalText || `${realBall.wicketKind?.toUpperCase() || 'WICKET'}! OUT!`)
            : realBall.tag === 'NB+6'
              ? 'NO BALL + SIX!'
              : 'MAXIMUM! SIX! 6'
        const bg = realBall.isWicket
          ? 'linear-gradient(135deg, #dc2626, #7f1d1d)'
          : 'linear-gradient(135deg, #f59e0b, #2563eb)'
        setCelebration({ text, bg })
        setTimeout(() => setCelebration(null), 2600)
      }
      if (realBall.hitVel && realBall.runs > 0) {
        setWagonShots((ws) => [...ws, { vx: realBall.hitVel.x, vz: realBall.hitVel.z, runs: realBall.runs }])
      }
      if (autoProducer) {
        if (realBall.isWicket) {
          setTimeout(() => {
            setShowDRS(true)
            setTimeout(() => setShowDRS(false), 2600)
          }, 1800)
        } else if (realBall.oversAfter?.endsWith('.0')) {
          const ovNum = parseInt(realBall.oversAfter, 10) || 0
          if (ovNum > 0 && ovNum % 2 === 0) {
            setShowWagon(true)
            setTimeout(() => setShowWagon(false), 2800)
          }
        }
      }
      setPartnership((p) => realBall.isWicket ? { runs: 0, balls: 0 } : { runs: p.runs + realBall.runs, balls: p.balls + (realBall.isValidBall ? 1 : 0) })
      setMoment((prev) => {
        let nextStriker = prev.striker
        let nextNonStriker = prev.nonStriker
        if (prev.striker.name === realBall.batter) {
          nextStriker = {
            ...prev.striker,
            runs: prev.striker.runs + realBall.runs,
            balls: prev.striker.balls + (realBall.isValidBall ? 1 : 0),
          }
        } else if (prev.nonStriker.name === realBall.batter) {
          nextStriker = {
            ...prev.nonStriker,
            runs: prev.nonStriker.runs + realBall.runs,
            balls: prev.nonStriker.balls + (realBall.isValidBall ? 1 : 0),
          }
          nextNonStriker = prev.striker
        } else {
          // New incoming batter (e.g. D. Karthik or R. Ashwin)
          nextStriker = {
            name: realBall.batter,
            runs: realBall.runs,
            balls: realBall.isValidBall ? 1 : 0,
          }
        }
        const bf = (bowlerFiguresRef.current[realBall.bowler] ||= { balls: 0, runs: 0, wickets: 0 })
        if (realBall.isValidBall) bf.balls += 1
        bf.runs += realBall.runs
        if (realBall.isWicket) bf.wickets += 1
        const bowlerOvers = `${Math.floor(bf.balls / 6)}.${bf.balls % 6}-0-${bf.runs}-${bf.wickets}`

        return {
          ...prev,
          runs: prev.runs + realBall.runs,
          wickets: realBall.isWicket ? Math.min(10, prev.wickets + 1) : prev.wickets,
          overs: realBall.oversAfter,
          ballsLeft: realBall.isValidBall ? Math.max(0, prev.ballsLeft - 1) : prev.ballsLeft,
          bowler: { name: realBall.bowler, overs: bowlerOvers },
          striker: nextStriker,
          nonStriker: nextNonStriker,
          recentBalls: [...prev.recentBalls.slice(1), realBall.tag],
        }
      })

      const finishAndAdvance = () => {
        if (autoPlayRef.current && storyIndexRef.current < storyBallsRef.current.length) {
          setTimeout(() => {
            if (autoPlayRef.current && !activeRealBallRef.current) {
              triggerNextRef.current?.()
            }
          }, 1200)
        }
      }
      if (ttsEnabledRef.current) {
        speakPostBallSequence(realBall, setSubtitle, !shotSpokenRef.current).then(finishAndAdvance)
      } else {
        setSubtitle({ role: 'commentator', label: '🎙️ Commentator', text: realBall.commentatorTTS })
        setTimeout(finishAndAdvance, 2500)
      }
      return
    }

    setStatusText(outcome.badge)
    setMoment((prev) => {
      const nextBallsLeft = Math.max(0, prev.ballsLeft - 1)
      const ballTag = outcome.isWicket ? 'W' : String(outcome.runs)
      return {
        ...prev,
        runs: prev.runs + outcome.runs,
        wickets: outcome.isWicket ? Math.min(10, prev.wickets + 1) : prev.wickets,
        overs: advanceOvers(prev.overs),
        ballsLeft: nextBallsLeft,
        striker: {
          ...prev.striker,
          runs: prev.striker.runs + outcome.runs,
          balls: prev.striker.balls + 1,
        },
        recentBalls: [...prev.recentBalls.slice(1), ballTag],
      }
    })
  }, [])

  // Kick off Auto-Play from any ball index when Auto: ON or Play 19th/20th Over is clicked
  useEffect(() => {
    if (!autoPlayStory || storyIndex >= storyBalls.length || activeRealBallRef.current) return
    const t = setTimeout(() => {
      if (!activeRealBallRef.current) triggerNextRealBall()
    }, 350)
    return () => clearTimeout(t)
  }, [autoPlayStory, autoKickoff])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'h' || e.key === 'H') setHudVisible((v) => !v)
      if (e.key === 'v' || e.key === 'V') setCinemaMode((v) => !v)
      if (e.key === 't' || e.key === 'T') setSplitView((v) => !v)
      if (e.key === 'p' || e.key === 'P') {
        setSpotlightPlayer((cur) => (cur ? null : moment.striker.name))
      }
      if (e.key === 'l' || e.key === 'L') setShowLineup((v) => !v)
      if (e.key === 'r' || e.key === 'R') triggerRunOutDrama()
      if (e.key === 'n' || e.key === 'N') triggerNextRealBall()
      if (e.key === '1') setCameraPreset('broadcast')
      if (e.key === '2') setCameraPreset('batsman')
      if (e.key === '3') setCameraPreset('aerial')
      if (e.key === '4') setCameraPreset('stump')
      if (e.key === '5') setCameraPreset('pavilion')
      if (e.key === '6') setCameraPreset('spidercam')
      if (e.key === '7') setCameraPreset('squareleg')
      if (e.key === '8') setCameraPreset('deepcam')
      if (e.key === 'Enter') triggerBowl()
      if (e.key === ' ') {
        e.preventDefault()
        triggerShot('loft')
      }
      if (e.key === 'w' || e.key === 'W') triggerShot('drive')
      if (e.key === 'a' || e.key === 'A') triggerShot('pull')
      if (e.key === 'd' || e.key === 'D') triggerShot('cut')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [triggerBowl, triggerNextRealBall, triggerRunOutDrama, triggerShot])

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      {viewMode === '3d' ? (
        <CricketCanvas
          cameraPreset={cameraPreset}
          battingTeam={moment.battingTeam}
          bowlingTeam={moment.bowlingTeam}
          deliveryRequest={deliveryReq}
          shotRequest={shotReq}
          replayRequest={replayReq}
          playbackSpeed={playbackSpeed}
          onBallComplete={handleBallComplete}
          onStatusChange={setStatusText}
          activeVoiceRole={subtitle?.role || null}
          activeVoiceLabel={subtitle?.label || null}
          splitView={splitView}
          spotlightPlayer={spotlightPlayer}
          runOutRequest={runOutReq}
          victoryMode={matchPhase === 'CELEBRATION'}
          onShotHit={handleShotHit}
          strikerName={moment.striker.name}
          nonStrikerName={moment.nonStriker.name}
          bowlerName={moment.bowler.name}
          autoDirectorLayout={false}
          autoProducer={autoProducer}
          ballIndex={storyIndex}
          onProducerShotChange={setProducerShot}
        />
      ) : (
        <Cricket2DSample
          battingTeam={moment.battingTeam}
          bowlingTeam={moment.bowlingTeam}
          deliveryRequest={deliveryReq}
          shotRequest={shotReq}
          replayRequest={replayReq}
          playbackSpeed={playbackSpeed}
          onBallComplete={handleBallComplete}
          onStatusChange={setStatusText}
          activeVoiceRole={subtitle?.role || null}
          activeVoiceLabel={subtitle?.label || null}
          splitView={splitView}
          spotlightPlayer={spotlightPlayer}
          runOutRequest={runOutReq}
          victoryMode={matchPhase === 'CELEBRATION'}
          onShotHit={handleShotHit}
          strikerName={moment.striker.name}
          nonStrikerName={moment.nonStriker.name}
          bowlerName={moment.bowler.name}
          autoDirectorLayout={false}
          autoProducer={autoProducer}
          ballIndex={storyIndex}
          onProducerShotChange={setProducerShot}
        />
      )}
      <ScoreboardHUD
        moment={moment}
        onSelectMoment={handleSelectMoment}
        cameraPreset={cameraPreset}
        onSelectCamera={setCameraPreset}
        hudVisible={hudVisible}
        onToggleHud={() => setHudVisible((v) => !v)}
        deliveryType={deliveryType}
        onSelectDelivery={setDeliveryType}
        onBowl={triggerBowl}
        onShot={triggerShot}
        onReplay={triggerReplay}
        playbackSpeed={playbackSpeed}
        onChangeSpeed={setPlaybackSpeed}
        statusText={statusText}
        hasReplay={hasReplay}
        viewMode={viewMode}
        onToggleViewMode={() => setViewMode((m) => (m === '3d' ? '2d' : '3d'))}
        storyIndex={storyIndex}
        storyTotal={storyBalls.length}
        onPlayNextRealBall={triggerNextRealBall}
        autoPlayStory={autoPlayStory}
        onToggleAutoPlay={() => setAutoPlayStory((v) => !v)}
        ttsEnabled={ttsEnabled}
        onToggleTTS={() => {
          if (ttsEnabled) stopTTS()
          setTtsEnabled((v) => !v)
        }}
        subtitle={subtitle}
        celebration={celebration}
        cinemaMode={cinemaMode}
        onToggleCinemaMode={() => setCinemaMode((v) => !v)}
        mysteryMode={mysteryMode}
        onToggleMysteryMode={() => setMysteryMode((v) => !v)}
        deviceMode={deviceMode}
        onChangeDeviceMode={() => setDeviceMode((m) => (m === 'auto' ? 'laptop' : m === 'laptop' ? 'mobile' : 'auto'))}
        telemetry={telemetry}
        onUploadMatchJSON={handleUploadMatchJSON}
        inningsList={importedMatch?.innings || null}
        activeInningIdx={activeInningIdx}
        onSelectInning={(idx) => importedMatch && loadInningState(importedMatch, idx)}
        splitView={splitView}
        onToggleSplitView={() => setSplitView((v) => !v)}
        spotlightPlayer={spotlightPlayer}
        onToggleSpotlight={() => setSpotlightPlayer((cur) => (cur ? null : moment.striker.name))}
        onTriggerRunOut={triggerRunOutDrama}
        showLineup={showLineup}
        onToggleLineup={() => setShowLineup((v) => !v)}
        onPlayOver={handlePlayOver}
        matchPhase={matchPhase}
        onSelectPhase={handleSelectPhase}
        wagonShots={wagonShots}
        showWagon={showWagon}
        onToggleWagon={() => setShowWagon((v) => !v)}
        showDRS={showDRS}
        onToggleDRS={() => setShowDRS((v) => !v)}
        partnership={partnership}
        onLoadFull40Over={handleLoadFull40Over}
        storyBalls={storyBalls}
        isPlayingMatch={autoPlayStory}
        onTogglePlayPause={handleTogglePlayPause}
        autoProducer={autoProducer}
        onToggleAutoProducer={() => setAutoProducer((v) => !v)}
        producerShot={producerShot}
        producerAlerts={diagnoseBroadcastHealth({
          storyBalls,
          ttsEnabled,
          isPlaying: autoPlayStory,
          cinemaMode,
          speed: playbackSpeed,
        })}
        showProducerDiag={showProducerDiag}
        onToggleProducerDiag={() => setShowProducerDiag((v) => !v)}
      />
    </div>
  )
}
