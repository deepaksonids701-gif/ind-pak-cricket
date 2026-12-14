import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CAMERA_PRESETS, HALF_PITCH } from '../game/cricketConstants.js'
import { createStadium } from '../game/createStadium.js'
import { createPlayersGroup, createNameTagSprite, syncPlayerAppearance } from '../game/createPlayers.js'
import { getCharacterSheet } from '../game/playerCharacterSheets.js'
import { classifyOutcome, computeBallRelease, evaluateShotHit, GRAVITY } from '../game/cricketEngine.js'
import { playBatHitSound, playCrowdRoar, playWicketSound } from '../game/soundEffects.js'
import { getDirectorShot } from '../game/broadcastDirector.js'

export default function CricketCanvas({
  cameraPreset,
  battingTeam,
  bowlingTeam,
  deliveryRequest,
  shotRequest,
  replayRequest,
  playbackSpeed,
  onBallComplete,
  onStatusChange,
  activeVoiceRole,
  activeVoiceLabel,
  splitView,
  spotlightPlayer,
  runOutRequest,
  victoryMode,
  onShotHit,
  strikerName,
  nonStrikerName,
  bowlerName,
  autoDirectorLayout,
  autoProducer = true,
  ballIndex = 0,
  onProducerShotChange,
}) {
  const containerRef = useRef(null)
  const cameraRef = useRef(null)
  const controlsRef = useRef(null)
  const playersGroupRef = useRef(null)
  const sceneRef = useRef(null)

  const simRef = useRef({
    phase: 'idle', // idle | runup | flight | hit | replay
    bowlerZ: HALF_PITCH + 4.5,
    deliveryType: 'pace',
    scriptedBall: null,
    ballState: null,
    hitInfo: null,
    bouncedAfterHit: false,
    batSwingTimer: 0,
    runAnimTimer: 0,
    runCount: 0,
    trailPoints: [],
    recordedFrames: [],
    replayIndex: 0,
    speed: 1,
    voiceRole: null,
    voiceLabel: null,
    cameraPreset: 'broadcast',
    directorTargetPos: null,
    directorLookAt: null,
    splitView: false,
    spotlight: null,
    runOutTimer: 0,
    wicketTimer: 0,
    victoryMode: false,
    umpireSignal: null,
    umpireSignalTimer: 0,
    hitFollowDelay: 0,
    impactTimer: 0,
    impactPos: null,
    lastShotName: null,
    autoDirectorLayout: false,
    shotDirX: 0,
  })
  const callbacksRef = useRef({ onBallComplete, onStatusChange, onShotHit, onProducerShotChange })
  callbacksRef.current = { onBallComplete, onStatusChange, onShotHit, onProducerShotChange }

  useEffect(() => {
    simRef.current.speed = playbackSpeed
  }, [playbackSpeed])

  useEffect(() => {
    simRef.current.splitView = Boolean(splitView)
  }, [splitView])

  useEffect(() => {
    simRef.current.autoDirectorLayout = Boolean(autoDirectorLayout)
  }, [autoDirectorLayout])

  useEffect(() => {
    simRef.current.autoProducer = Boolean(autoProducer)
    simRef.current.ballIndex = ballIndex || 0
  }, [autoProducer, ballIndex])

  useEffect(() => {
    const pg = playersGroupRef.current
    if (!pg) return
    const sMesh = pg.getObjectByName('strikerMesh')
    const nMesh = pg.getObjectByName('nonStrikerMesh')
    const bMesh = pg.getObjectByName('bowlerMesh')
    const kMesh = pg.children.find((ch) => ch.userData?.role === 'KEEPER')
    if (strikerName && sMesh) simRef.current.strikerSheet = syncPlayerAppearance(sMesh, strikerName, battingTeam)
    if (nonStrikerName && nMesh) syncPlayerAppearance(nMesh, nonStrikerName, battingTeam)
    if (bowlerName && bMesh) simRef.current.bowlerSheet = syncPlayerAppearance(bMesh, bowlerName, bowlingTeam)
    if (kMesh) syncPlayerAppearance(kMesh, bowlingTeam === 'IND' ? 'D. Karthik' : 'M. Rizwan', bowlingTeam)
  }, [strikerName, nonStrikerName, bowlerName, battingTeam, bowlingTeam])

  useEffect(() => {
    const sim = simRef.current
    sim.spotlight = spotlightPlayer || null
    if (spotlightPlayer) {
      // Zoom into Striker for Player Stats Walk-on & Shadow-Batting!
      sim.directorTargetPos = new THREE.Vector3(2.6, 1.85, -5.0)
      sim.directorLookAt = new THREE.Vector3(0.25, 1.35, -8.6)
    }
  }, [spotlightPlayer])

  useEffect(() => {
    const sim = simRef.current
    sim.victoryMode = Boolean(victoryMode)
    if (victoryMode) {
      sim.directorTargetPos = new THREE.Vector3(0, 8, 22)
      sim.directorLookAt = new THREE.Vector3(0, 2.5, 0)
    }
  }, [victoryMode])

  useEffect(() => {
    if (!runOutRequest || runOutRequest.seq === 0) return
    const sim = simRef.current
    sim.runOutTimer = 7.5
    sim.directorTargetPos = new THREE.Vector3(4.5, 2.1, -6.2)
    sim.directorLookAt = new THREE.Vector3(0, 1.3, -9.8)
    callbacksRef.current.onStatusChange?.('RUN-OUT APPEAL! Heated discussion at the stumps!')
  }, [runOutRequest])

  // Sync active speaker & camera preset to Broadcast Director
  useEffect(() => {
    const sim = simRef.current
    sim.voiceRole = activeVoiceRole || null
    sim.voiceLabel = activeVoiceLabel || null
    sim.cameraPreset = cameraPreset
  }, [activeVoiceRole, activeVoiceLabel, cameraPreset])

  // Dynamically update floating 3D nameplates when batter or bowler changes
  useEffect(() => {
    const pg = playersGroupRef.current
    if (!pg) return
    const updateTag = (meshName, name, team) => {
      const m = pg.getObjectByName(meshName)
      const sp = m?.getObjectByName('nameTagSprite')
      if (sp && name) sp.material = createNameTagSprite(name, team)
    }
    updateTag('strikerMesh', strikerName, battingTeam)
    updateTag('nonStrikerMesh', nonStrikerName, battingTeam)
    updateTag('bowlerMesh', bowlerName, bowlingTeam)
  }, [strikerName, nonStrikerName, bowlerName, battingTeam, bowlingTeam])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x09111e)
    scene.fog = new THREE.FogExp2(0x09111e, 0.0032)
    sceneRef.current = scene

    const camera = new THREE.PerspectiveCamera(48, container.clientWidth / container.clientHeight, 0.1, 400)
    const initial = CAMERA_PRESETS[cameraPreset] || CAMERA_PRESETS.broadcast
    camera.position.set(...initial.position)
    cameraRef.current = camera

    // Dedicated cameras for 3-Panel Split-Screen Broadcast Mode
    const camBowler = new THREE.PerspectiveCamera(44, 1, 0.1, 400)
    const camBatsman = new THREE.PerspectiveCamera(44, 1, 0.1, 400)
    const camOutcome = new THREE.PerspectiveCamera(48, 1, 0.1, 400)

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' })
    renderer.setSize(container.clientWidth, container.clientHeight)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.18
    container.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.maxPolarAngle = Math.PI / 2 - 0.03
    controls.minDistance = 3
    controls.maxDistance = 120
    controls.target.set(...initial.target)
    controls.update()
    controlsRef.current = controls

    const hemiLight = new THREE.HemisphereLight(0xcbd5e1, 0x1e3a2f, 0.75)
    scene.add(hemiLight)

    const mainLight = new THREE.DirectionalLight(0xfffbeb, 1.8)
    mainLight.position.set(42, 56, 38)
    mainLight.castShadow = true
    mainLight.shadow.mapSize.set(1024, 1024)
    mainLight.shadow.camera.near = 10
    mainLight.shadow.camera.far = 160
    const d = 55
    mainLight.shadow.camera.left = -d
    mainLight.shadow.camera.right = d
    mainLight.shadow.camera.top = d
    mainLight.shadow.camera.bottom = -d
    scene.add(mainLight)

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.65)
    fillLight.position.set(-45, 35, -40)
    scene.add(fillLight)

    const stadium = createStadium()
    scene.add(stadium)
    const crowdMesh = stadium.getObjectByName('stadiumCrowd')
    const flagGroup = stadium.getObjectByName('stadiumFlags')
    const spidercamRig = stadium.getObjectByName('spidercamRig')
    const strikerWickets = stadium.getObjectByName('strikerWickets')
    const crowdDummy = new THREE.Object3D()

    const playersGroup = createPlayersGroup(battingTeam, bowlingTeam)
    scene.add(playersGroup)
    playersGroupRef.current = playersGroup

    // Ball trajectory trail line (thick golden comet + glowing focus aura + ground target ring)
    const trailGeo = new THREE.BufferGeometry()
    const trailMat = new THREE.LineBasicMaterial({ color: 0xfde047, linewidth: 2 })
    const trailLine = new THREE.Line(trailGeo, trailMat)
    trailLine.frustumCulled = false
    scene.add(trailLine)

    const ballGlowMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.45 }),
    )
    ballGlowMesh.visible = false
    scene.add(ballGlowMesh)

    const groundSpotMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.52, 20),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.75 }),
    )
    groundSpotMesh.rotation.x = -Math.PI / 2
    groundSpotMesh.visible = false
    scene.add(groundSpotMesh)

    // 3D Light-Wave Beam Rings along Ball Flight (1 draw call via InstancedMesh!)
    const WAVE_COUNT = 28
    const trailWaveGeo = new THREE.TorusGeometry(0.26, 0.05, 6, 16)
    const trailWaveMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.72 })
    const trailWaveMesh = new THREE.InstancedMesh(trailWaveGeo, trailWaveMat, WAVE_COUNT)
    trailWaveMesh.frustumCulled = false
    trailWaveMesh.visible = false
    scene.add(trailWaveMesh)
    const waveDummy = new THREE.Object3D()

    // 3D Boundary Crossing Shockwave Ring (expands when ball crosses boundary rope!)
    const boundaryWaveRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.14, 8, 40),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.9 }),
    )
    boundaryWaveRing.rotation.x = -Math.PI / 2
    boundaryWaveRing.visible = false
    scene.add(boundaryWaveRing)

    // 3D Sound Wave Rings between talking players
    const waveGroup = new THREE.Group()
    waveGroup.visible = false
    const waveRings = [0, 1, 2].map((idx) => {
      const geo = new THREE.TorusGeometry(0.18, 0.018, 8, 28)
      const mat = new THREE.MeshBasicMaterial({
        color: idx % 2 === 0 ? 0x38bdf8 : 0xfbbf24,
        transparent: true,
        opacity: 0.85,
      })
      const ring = new THREE.Mesh(geo, mat)
      waveGroup.add(ring)
      return ring
    })
    scene.add(waveGroup)

    // 3D Bat-Ball Impact Flash Ring
    const impactGeo = new THREE.RingGeometry(0.12, 0.36, 20)
    const impactMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
    const impactMesh = new THREE.Mesh(impactGeo, impactMat)
    impactMesh.visible = false
    scene.add(impactMesh)

    // 3D Victory Confetti & Fireworks (InstancedMesh for 60fps)
    const confettiCount = 220
    const confettiGeo = new THREE.BoxGeometry(0.28, 0.28, 0.06)
    const confettiMat = new THREE.MeshBasicMaterial()
    const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, confettiCount)
    confettiMesh.visible = false
    const cDummy = new THREE.Object3D()
    const cColor = new THREE.Color()
    const cPalette = [0xfbbf24, 0x38bdf8, 0x22c55e, 0xf97316, 0xec4899, 0xffffff]
    const confettiData = Array.from({ length: confettiCount }, (_, i) => ({
      x: (Math.random() - 0.5) * 44,
      y: 2 + Math.random() * 20,
      z: (Math.random() - 0.5) * 44,
      speed: 2 + Math.random() * 3.5,
      phase: Math.random() * Math.PI * 2,
    }))
    confettiData.forEach((_, i) => {
      cColor.setHex(cPalette[i % cPalette.length])
      confettiMesh.setColorAt(i, cColor)
    })
    if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true
    scene.add(confettiMesh)

    let lastTime = performance.now()
    let animId = 0

    const updateTrail = (points) => {
      if (points.length < 2) {
        trailGeo.setFromPoints([])
        trailWaveMesh.visible = false
        return
      }
      trailGeo.setFromPoints(points.map((p) => new THREE.Vector3(p.x, p.y, p.z)))
      trailWaveMesh.visible = true
      const start = Math.max(0, points.length - WAVE_COUNT)
      const slice = points.slice(start)
      const n = slice.length
      for (let i = 0; i < WAVE_COUNT; i++) {
        if (i >= n) {
          waveDummy.scale.set(0.001, 0.001, 0.001)
          waveDummy.updateMatrix()
          trailWaveMesh.setMatrixAt(i, waveDummy.matrix)
          continue
        }
        const p = slice[i]
        const prev = slice[Math.max(0, i - 1)]
        const frac = (i + 1) / n
        const sc = 0.25 + frac * 1.15
        waveDummy.position.set(p.x, p.y, p.z)
        if (i > 0) waveDummy.lookAt(prev.x, prev.y, prev.z)
        waveDummy.scale.set(sc, sc, sc)
        waveDummy.updateMatrix()
        trailWaveMesh.setMatrixAt(i, waveDummy.matrix)
      }
      trailWaveMesh.instanceMatrix.needsUpdate = true
    }

    const animate = (now) => {
      animId = requestAnimationFrame(animate)
      const rawDt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      const sim = simRef.current
      const dt = rawDt * sim.speed
      const pg = playersGroupRef.current
      const ballMesh = pg?.getObjectByName('cricketBall')
      const bowlerMesh = pg?.getObjectByName('bowlerMesh')
      const strikerMesh = pg?.getObjectByName('strikerMesh')
      const nonStrikerMesh = pg?.getObjectByName('nonStrikerMesh')
      const umpireMain = pg?.getObjectByName('umpireMainMesh')
      const strikerBat = pg?.getObjectByName('strikerBat')

      // Subtle ready-stance alive movement for ALL fielders & keeper so nobody looks frozen
      if (pg) {
        const tAlive = now * 0.001
        pg.children.forEach((ch, idx) => {
          if (ch.userData?.role === 'FIELDER' || ch.userData?.role === 'KEEPER') {
            ch.position.y = Math.abs(Math.sin(tAlive * 2.4 + idx * 0.9)) * 0.05
            const torso = ch.getObjectByName('playerTorso')
            if (torso) torso.rotation.z = Math.sin(tAlive * 1.8 + idx) * 0.04
          }
        })
      }

      // Umpire 3D Signals (TV Box / Out Finger / Six / Wide / No-Ball)
      if (umpireMain) {
        const uL = umpireMain.getObjectByName('leftArm')
        const uR = umpireMain.getObjectByName('rightArm')
        const uH = umpireMain.getObjectByName('playerHead')
        if (sim.umpireSignalTimer > 0) sim.umpireSignalTimer = Math.max(0, sim.umpireSignalTimer - rawDt)

        if (sim.runOutTimer > 0 || sim.voiceRole === 'umpire') {
          const tu = now * 0.001
          // TV Box Third Umpire signal
          if (uL) { uL.rotation.x = -1.5; uL.rotation.z = -0.35 + Math.sin(tu * 4) * 0.15 }
          if (uR) { uR.rotation.x = -1.5; uR.rotation.z = 0.35 - Math.sin(tu * 4) * 0.15 }
          if (uH) uH.rotation.x = Math.sin(tu * 5) * 0.12
        } else if (sim.wicketTimer > 0 || sim.umpireSignal === 'W') {
          if (uL) uL.rotation.set(0, 0, 0)
          if (uR) { uR.rotation.x = -2.85; uR.rotation.z = 0 } // OUT finger up!
        } else if (sim.umpireSignalTimer > 0 && sim.umpireSignal === 'SIX') {
          if (uL) { uL.rotation.x = -2.85; uL.rotation.z = 0 }
          if (uR) { uR.rotation.x = -2.85; uR.rotation.z = 0 } // Both arms up for SIX!
        } else if (sim.umpireSignalTimer > 0 && sim.umpireSignal === 'WD') {
          if (uL) { uL.rotation.x = 0; uL.rotation.z = -1.45 }
          if (uR) { uR.rotation.x = 0; uR.rotation.z = 1.45 } // Both arms out for WIDE!
        } else if (sim.umpireSignalTimer > 0 && sim.umpireSignal === 'NB') {
          if (uL) uL.rotation.set(0, 0, 0)
          if (uR) { uR.rotation.x = 0; uR.rotation.z = 1.45 } // One arm out for NO-BALL!
        } else {
          if (uL) uL.rotation.set(0, 0, 0)
          if (uR) uR.rotation.set(0, 0, 0)
          if (uH) uH.rotation.set(0, 0, 0)
        }
      }

      if (sim.wicketTimer > 0 && strikerMesh && bowlerMesh) {
        sim.wicketTimer = Math.max(0, sim.wicketTimer - rawDt)
        const tW = now * 0.001
        // Bowler jumps & raises both arms in aggressive celebration; out batsman drops head & walks off
        bowlerMesh.position.y = Math.abs(Math.sin(tW * 7)) * 0.45
        const bRight = bowlerMesh.getObjectByName('rightArm')
        const bLeft = bowlerMesh.getObjectByName('leftArm')
        if (bRight) bRight.rotation.x = -2.4 + Math.sin(tW * 8) * 0.2
        if (bLeft) bLeft.rotation.x = -2.4 + Math.cos(tW * 8) * 0.2
        const sHead = strikerMesh.getObjectByName('playerHead')
        if (sHead) sHead.rotation.x = 0.45 // head down in disappointment
        strikerMesh.position.x += 1.6 * rawDt
        strikerMesh.position.z -= 1.8 * rawDt

        // 1. Bowled / Stumped: physically uproot & scatter 3D stumps and bails!
        if ((sim.wicketType === 'bowled' || sim.wicketType === 'stumped') && strikerWickets) {
          const tFly = Math.min(1.5, 3.5 - sim.wicketTimer)
          strikerWickets.children.forEach((part) => {
            const hp = part.userData?.homePos
            const fv = part.userData?.flyVel
            if (!hp || !fv) return
            const y = Math.max(0.08, hp[1] + fv.vy * tFly - 4.9 * tFly * tFly)
            part.position.set(hp[0] + fv.vx * tFly, y, hp[2] + fv.vz * tFly)
            part.rotation.set(fv.rx * tFly, 0, fv.rz * tFly)
          })
        }

        // 2. Caught: fielder leaps with both hands raised holding the caught ball!
        if (sim.wicketType === 'caught' && sim.catchFielder && sim.catchPos) {
          const cf = sim.catchFielder
          const jump = Math.abs(Math.sin(tW * 7.5)) * 0.4
          cf.position.y = jump
          const fR = cf.getObjectByName('rightArm')
          const fL = cf.getObjectByName('leftArm')
          if (fR) { fR.rotation.x = -2.75; fR.rotation.z = -0.18 }
          if (fL) { fL.rotation.x = -2.75; fL.rotation.z = 0.18 }
          if (ballMesh) ballMesh.position.set(sim.catchPos.x, 1.78 + jump, sim.catchPos.z)
        }
      } else if (strikerWickets && sim.wicketTimer <= 0) {
        strikerWickets.children.forEach((part) => {
          const hp = part.userData?.homePos
          if (hp) {
            part.position.set(hp[0], hp[1], hp[2])
            part.rotation.set(0, 0, 0)
          }
        })
        if (sim.catchFielder) {
          sim.catchFielder.position.y = 0
          sim.catchFielder = null
        }
      }

      if (sim.wicketTimer > 0) {
        // Skip run-out/talking overrides during active wicket celebration
      } else if (sim.runOutTimer > 0 && strikerMesh && bowlerMesh) {
        sim.runOutTimer = Math.max(0, sim.runOutTimer - rawDt)
        const tArgue = now * 0.001
        // Bowler rushes near striker stumps & raises arms in heated appeal; striker argues back!
        bowlerMesh.position.z += (-7.4 - bowlerMesh.position.z) * Math.min(1, rawDt * 4)
        bowlerMesh.lookAt(strikerMesh.position.x, 0, strikerMesh.position.z)
        strikerMesh.position.z += (-9.3 - strikerMesh.position.z) * Math.min(1, rawDt * 4)
        strikerMesh.lookAt(bowlerMesh.position.x, 0, bowlerMesh.position.z)

        const bRight = bowlerMesh.getObjectByName('rightArm')
        const bLeft = bowlerMesh.getObjectByName('leftArm')
        const bHead = bowlerMesh.getObjectByName('playerHead')
        const sRight = strikerMesh.getObjectByName('rightArm')
        const sHead = strikerMesh.getObjectByName('playerHead')
        if (bRight) bRight.rotation.x = -2.1 + Math.sin(tArgue * 9) * 0.35
        if (bLeft) bLeft.rotation.x = -1.9 + Math.cos(tArgue * 8) * 0.3
        if (bHead) bHead.rotation.x = Math.sin(tArgue * 10) * 0.25
        if (sRight) sRight.rotation.x = -1.2 + Math.sin(tArgue * 8.5) * 0.4
        if (sHead) sHead.rotation.y = Math.sin(tArgue * 9) * 0.38

        waveGroup.visible = true
        waveRings.forEach((ring, idx) => {
          const p = (tArgue * 1.8 + idx * 0.33) % 1
          ring.position.set(
            strikerMesh.position.x + (bowlerMesh.position.x - strikerMesh.position.x) * p,
            1.52,
            strikerMesh.position.z + (bowlerMesh.position.z - strikerMesh.position.z) * p,
          )
          const sc = 0.7 + p * 1.5
          ring.scale.set(sc, sc, sc)
          ring.material.opacity = 1 - p * 0.7
        })
      } else if (sim.runAnimTimer > 0 && strikerMesh && nonStrikerMesh) {
        sim.runAnimTimer = Math.max(0, sim.runAnimTimer - rawDt)
        const total = Math.max(1, sim.runCount) * 2.1
        const progress = 1 - sim.runAnimTimer / total
        // Smooth linear sprint per run (0->1 for 1 run, 0->1->0 for 2 runs)
        const leg = progress * sim.runCount
        const legIdx = Math.floor(leg)
        const frac = leg - legIdx
        const tRun = legIdx % 2 === 0 ? frac : 1 - frac
        strikerMesh.position.z = -8.84 + tRun * 17.68
        nonStrikerMesh.position.z = 8.84 - tRun * 17.68
        strikerMesh.lookAt(0, 0, legIdx % 2 === 0 ? 10 : -10)
        nonStrikerMesh.lookAt(0, 0, legIdx % 2 === 0 ? -10 : 10)
        // Running arm swing stride
        const tSprint = now * 0.012
        ;[strikerMesh, nonStrikerMesh].forEach((m) => {
          const la = m.getObjectByName('leftArm')
          const ra = m.getObjectByName('rightArm')
          if (la) la.rotation.x = Math.sin(tSprint) * 0.85
          if (ra) ra.rotation.x = -Math.sin(tSprint) * 0.85
        })
      } else if (
        sim.voiceRole === 'player' &&
        sim.phase === 'idle' &&
        sim.umpireSignalTimer <= 0 &&
        sim.runAnimTimer <= 0 &&
        (sim.voiceLabel === 'BANTER' || sim.voiceLabel === 'DRESSING ROOM' || sim.voiceLabel === 'CAPTAIN') &&
        strikerMesh &&
        nonStrikerMesh
      ) {
        // Players walk toward mid-pitch, face each other, and use expressive body language (nod yes / shake head no)
        strikerMesh.position.z += (-1.2 - strikerMesh.position.z) * Math.min(1, rawDt * 4)
        nonStrikerMesh.position.z += (1.2 - nonStrikerMesh.position.z) * Math.min(1, rawDt * 4)
        strikerMesh.lookAt(nonStrikerMesh.position.x, 0, nonStrikerMesh.position.z)
        nonStrikerMesh.lookAt(strikerMesh.position.x, 0, strikerMesh.position.z)

        const tTalk = now * 0.001
        const sHead = strikerMesh.getObjectByName('playerHead')
        const sTorso = strikerMesh.getObjectByName('playerTorso')
        const nHead = nonStrikerMesh.getObjectByName('playerHead')
        const nTorso = nonStrikerMesh.getObjectByName('playerTorso')
        if (sHead) sHead.rotation.x = Math.sin(tTalk * 7.5) * 0.22 // nodding YES
        if (sTorso) sTorso.rotation.x = Math.sin(tTalk * 3.8) * 0.09
        if (nHead) nHead.rotation.y = Math.sin(tTalk * 6.0) * 0.34 // shaking head NO / reacting
        if (nTorso) nTorso.rotation.z = Math.sin(tTalk * 3.2) * 0.07

        // Expressive hand gestures while talking
        const sRightArm = strikerMesh.getObjectByName('rightArm')
        const sLeftArm = strikerMesh.getObjectByName('leftArm')
        const nRightArm = nonStrikerMesh.getObjectByName('rightArm')
        const nLeftArm = nonStrikerMesh.getObjectByName('leftArm')
        if (sRightArm) sRightArm.rotation.x = -0.6 + Math.sin(tTalk * 6.5) * 0.45
        if (sLeftArm) sLeftArm.rotation.x = -0.35 + Math.cos(tTalk * 5.2) * 0.3
        if (nRightArm) nRightArm.rotation.x = -0.5 + Math.cos(tTalk * 5.8) * 0.4
        if (nLeftArm) nLeftArm.rotation.z = -0.25 + Math.sin(tTalk * 4.5) * 0.18

        // Animate 3D Sound-Wave Rings traveling between the two talking players
        waveGroup.visible = true
        waveRings.forEach((ring, idx) => {
          const p = (tTalk * 1.4 + idx * 0.33) % 1
          const wx = strikerMesh.position.x + (nonStrikerMesh.position.x - strikerMesh.position.x) * p
          const wz = strikerMesh.position.z + (nonStrikerMesh.position.z - strikerMesh.position.z) * p
          ring.position.set(wx, 1.52, wz)
          const sc = 0.65 + p * 1.35
          ring.scale.set(sc, sc, sc)
          ring.material.opacity = 1 - p * 0.75
        })
      } else if (sim.spotlight && sim.phase === 'idle' && strikerMesh) {
        // Player Spotlight Walk-on & Shadow-Batting animation while Stats Card is shown!
        const tSpot = now * 0.001
        strikerMesh.position.z = -8.84 + Math.sin(tSpot * 1.8) * 0.55
        strikerMesh.lookAt(1.8, 0, -5.0)
        const sHead = strikerMesh.getObjectByName('playerHead')
        const sRightArm = strikerMesh.getObjectByName('rightArm')
        if (sHead) sHead.rotation.x = Math.sin(tSpot * 3.0) * 0.1
        if (sRightArm) sRightArm.rotation.x = -0.35 + Math.sin(tSpot * 3.5) * 0.28
        if (strikerBat) strikerBat.rotation.x = -0.3 - Math.abs(Math.sin(tSpot * 2.2)) * 0.55
      } else if (strikerMesh && nonStrikerMesh && sim.phase === 'idle') {
        waveGroup.visible = false
        if (bowlerMesh) {
          bowlerMesh.position.y = 0
          bowlerMesh.position.z += (HALF_PITCH + 4.5 - bowlerMesh.position.z) * Math.min(1, rawDt * 4)
          bowlerMesh.lookAt(0, 0, -10)
          ;['leftArm', 'rightArm', 'playerHead'].forEach((n) => {
            const obj = bowlerMesh.getObjectByName(n)
            if (obj) obj.rotation.set(0, 0, 0)
          })
        }
        // Reset striker & fielders cleanly to their crease/home positions
        strikerMesh.position.x += (0.35 - strikerMesh.position.x) * Math.min(1, rawDt * 6)
        strikerMesh.position.z += (-8.84 - strikerMesh.position.z) * Math.min(1, rawDt * 6)
        nonStrikerMesh.position.x += (-1.1 - nonStrikerMesh.position.x) * Math.min(1, rawDt * 6)
        nonStrikerMesh.position.z += (8.84 - nonStrikerMesh.position.z) * Math.min(1, rawDt * 6)
        strikerMesh.lookAt(0, 0, 10)
        nonStrikerMesh.lookAt(0, 0, -10)
        if (pg) {
          pg.children.forEach((ch) => {
            if (ch.userData?.role === 'FIELDER' && ch.userData?.pos) {
              ch.position.x += (ch.userData.pos[0] - ch.position.x) * Math.min(1, rawDt * 3.5)
              ch.position.z += (ch.userData.pos[2] - ch.position.z) * Math.min(1, rawDt * 3.5)
              ch.lookAt(0, 0, -10)
              const la = ch.getObjectByName('leftArm')
              const ra = ch.getObjectByName('rightArm')
              if (la) la.rotation.set(0, 0, 0)
              if (ra) ra.rotation.set(0, 0, 0)
            }
          })
        }
        ;[strikerMesh, nonStrikerMesh].forEach((m) => {
          const h = m.getObjectByName('playerHead')
          const tr = m.getObjectByName('playerTorso')
          const la = m.getObjectByName('leftArm')
          const ra = m.getObjectByName('rightArm')
          if (h) h.rotation.set(0, 0, 0)
          if (tr) tr.rotation.set(0, 0, 0)
          if (la) la.rotation.set(0, 0, 0)
          if (ra) ra.rotation.set(0, 0, 0)
        })
      }

      if (sim.impactTimer > 0) {
        sim.impactTimer = Math.max(0, sim.impactTimer - rawDt)
        impactMesh.visible = true
        if (sim.impactPos) {
          impactMesh.position.set(sim.impactPos.x, sim.impactPos.y, sim.impactPos.z)
          impactMesh.lookAt(camera.position)
        }
        const pImp = 1 - sim.impactTimer / 0.25
        const scImp = 0.8 + pImp * 2.4
        impactMesh.scale.set(scImp, scImp, scImp)
        impactMesh.material.opacity = 1 - pImp
      } else {
        impactMesh.visible = false
      }

      if (sim.batSwingTimer > 0 && strikerBat) {
        sim.batSwingTimer = Math.max(0, sim.batSwingTimer - rawDt)
        const swing = Math.sin((sim.batSwingTimer / 0.4) * Math.PI)
        const dirX = sim.shotDirX || 0
        if (dirX < -6) {
          // Leg-side Pull / Flick: horizontal sweep & body twist to leg-side
          strikerBat.rotation.set(-0.5 - swing * 0.65, 0, swing * 1.35)
          if (strikerMesh) strikerMesh.rotation.y = -swing * 0.85
        } else if (dirX > 6) {
          // Off-side Cover Drive / Cut: lean & arc bat toward off-side
          strikerBat.rotation.set(-0.4 - swing * 1.15, 0, -swing * 1.1)
          if (strikerMesh) strikerMesh.rotation.y = swing * 0.75
        } else {
          // Straight Drive / Lofted Six: full vertical bat arc straight down the ground
          strikerBat.rotation.set(-0.3 - swing * 1.75, 0, 0)
          if (strikerMesh) strikerMesh.rotation.y = 0
        }
        if (strikerMesh) {
          const sR = strikerMesh.getObjectByName('rightArm')
          const sL = strikerMesh.getObjectByName('leftArm')
          const sT = strikerMesh.getObjectByName('playerTorso')
          if (sR) { sR.rotation.x = -swing * 1.25; sR.rotation.z = dirX < -6 ? swing * 0.5 : dirX > 6 ? -swing * 0.45 : 0 }
          if (sL) { sL.rotation.x = -swing * 0.95; sL.rotation.z = dirX < -6 ? swing * 0.4 : 0 }
          if (sT) sT.rotation.x = swing * 0.2
        }
      } else if (sim.defendTimer > 0 && strikerBat && strikerMesh) {
        sim.defendTimer = Math.max(0, sim.defendTimer - rawDt)
        const def = Math.sin((sim.defendTimer / 0.45) * Math.PI)
        strikerBat.rotation.set(-0.3 - def * 0.55, 0, 0)
        const sR = strikerMesh.getObjectByName('rightArm')
        const sL = strikerMesh.getObjectByName('leftArm')
        const sT = strikerMesh.getObjectByName('playerTorso')
        if (sR) sR.rotation.x = -def * 0.65
        if (sL) sL.rotation.x = -def * 0.55
        if (sT) sT.rotation.x = def * 0.14
      } else if (strikerBat && sim.phase !== 'replay') {
        strikerBat.rotation.set(-0.3, 0, 0)
      }

      if (sim.phase === 'runup' && bowlerMesh && ballMesh) {
        waveGroup.visible = false
        const isSpin = sim.bowlerSheet?.bowling === 'spin'
        const isLeftArm = sim.bowlerSheet?.hand === 'left'
        sim.bowlerZ -= (isSpin ? 2.0 : 3.4) * dt
        bowlerMesh.position.z = sim.bowlerZ
        const bowlArm = bowlerMesh.getObjectByName(isLeftArm ? 'leftArm' : 'rightArm')
        const braceArm = bowlerMesh.getObjectByName(isLeftArm ? 'rightArm' : 'leftArm')
        const armX = isLeftArm ? -0.45 : 0.45
        if (sim.bowlerZ > HALF_PITCH + 0.9) {
          const jog = (HALF_PITCH + 4.5 - sim.bowlerZ) * (isSpin ? 2.8 : 4.0)
          if (bowlArm) bowlArm.rotation.x = Math.sin(jog) * 0.65
          if (braceArm) braceArm.rotation.x = -Math.sin(jog) * 0.65
          ballMesh.position.set(armX, 1.32, sim.bowlerZ - 0.25)
        } else {
          const releaseP = Math.min(1, (HALF_PITCH + 0.9 - sim.bowlerZ) / 1.2)
          if (bowlArm) bowlArm.rotation.x = -releaseP * Math.PI * (isSpin ? 1.25 : 1.65)
          if (braceArm) braceArm.rotation.x = -0.6
          ballMesh.position.set(armX, 1.35 + Math.sin(releaseP * Math.PI) * 0.65, sim.bowlerZ - 0.3)
        }
        if (sim.bowlerZ <= HALF_PITCH - 0.3) {
          if (bowlArm) bowlArm.rotation.x = 0
          if (braceArm) braceArm.rotation.x = 0
          sim.phase = 'flight'
          sim.ballState = computeBallRelease(sim.deliveryType)
          sim.trailPoints = [{ ...sim.ballState.pos }]
          sim.recordedFrames = []
          callbacksRef.current.onStatusChange?.('Ball in flight — Press Space/W/A/D to Hit!')
        }
      } else if ((sim.phase === 'flight' || sim.phase === 'hit') && ballMesh) {
        const b = sim.ballState
        b.vel.y += GRAVITY * dt
        b.pos.x += b.vel.x * dt
        b.pos.y += b.vel.y * dt
        b.pos.z += b.vel.z * dt

        // Bounce on pitch/outfield
        if (b.pos.y <= 0.045) {
          b.pos.y = 0.045
          b.vel.y = Math.abs(b.vel.y) * (sim.phase === 'flight' ? 0.72 : 0.68)
          if (sim.phase === 'flight' && !b.bounced) {
            b.bounced = true
            b.vel.x += b.spinX
          } else if (sim.phase === 'hit') {
            sim.bouncedAfterHit = true
            b.vel.x *= 0.88
            b.vel.z *= 0.88
          }
        }

        ballMesh.position.set(b.pos.x, b.pos.y, b.pos.z)
        ballGlowMesh.visible = true
        ballGlowMesh.position.set(b.pos.x, b.pos.y, b.pos.z)
        groundSpotMesh.visible = true
        groundSpotMesh.position.set(b.pos.x, 0.05, b.pos.z)
        sim.trailPoints.push({ ...b.pos })
        if (sim.trailPoints.length > 180) sim.trailPoints.shift()
        updateTrail(sim.trailPoints)

        // Nearest fielder sprints toward the ball and raises arms to catch/field!
        if (sim.phase === 'hit' && pg) {
          let nearest = null
          let minD = Infinity
          pg.children.forEach((ch) => {
            if (ch.userData?.role === 'FIELDER') {
              const dist = Math.hypot(ch.position.x - b.pos.x, ch.position.z - b.pos.z)
              if (dist < minD) {
                minD = dist
                nearest = ch
              }
            }
          })
          if (nearest && sim.isCatchPending && (minD <= 2.6 || (Math.hypot(b.pos.x, b.pos.z) > 10 && b.pos.y <= 1.75))) {
            nearest.position.x = b.pos.x
            nearest.position.z = b.pos.z
            nearest.lookAt(0, 0, -10)
            sim.phase = 'idle'
            sim.isCatchPending = false
            sim.wicketTimer = 3.5
            sim.wicketType = 'caught'
            sim.catchFielder = nearest
            sim.catchPos = { x: nearest.position.x, y: 1.45, z: nearest.position.z }
            sim.umpireSignal = 'W'
            sim.umpireSignalTimer = 3.5
            playWicketSound()
            playCrowdRoar(1.6)
            callbacksRef.current.onBallComplete?.({ runs: 0, isWicket: true, badge: sim.pendingBadge || 'CAUGHT! OUT!' })
          } else if (nearest && minD > 1.2) {
            const dx = b.pos.x - nearest.position.x
            const dz = b.pos.z - nearest.position.z
            const norm = Math.hypot(dx, dz) || 1
            nearest.position.x += (dx / norm) * 7.8 * dt
            nearest.position.z += (dz / norm) * 7.8 * dt
            nearest.lookAt(b.pos.x, 0, b.pos.z)
            const fR = nearest.getObjectByName('rightArm')
            const fL = nearest.getObjectByName('leftArm')
            if (fR) fR.rotation.x = -1.6
            if (fL) fL.rotation.x = -1.6
          }
        }

        sim.recordedFrames.push({
          ballPos: { ...b.pos },
          bowlerZ: sim.bowlerZ,
          batRotX: strikerBat ? strikerBat.rotation.x : -0.3,
        })

        // Auto-trigger scripted historical shot at crease
        if (sim.phase === 'flight' && sim.scriptedBall && b.pos.z <= -8.4) {
          const sb = sim.scriptedBall
          sim.scriptedBall = null
          if (sb.isWicket && !sb.hitVel) {
            // Stumped / Bowled scripted dismissal
            sim.phase = 'idle'
            sim.batSwingTimer = 0.32
            sim.wicketTimer = 3.5
            sim.wicketType = sb.dismissalText?.toLowerCase().includes('stump') ? 'stumped' : 'bowled'
            sim.catchFielder = null
            sim.catchPos = null
            sim.umpireSignal = 'W'
            sim.umpireSignalTimer = 3.5
            playWicketSound()
            playCrowdRoar(1.6)
            callbacksRef.current.onBallComplete?.({ runs: 0, isWicket: true, badge: sb.dismissalText || 'OUT!' })
          } else if (sb.tag === 'WD' && !sb.hitVel) {
            // Wide ball: trigger Umpire WIDE signal & close-up!
            sim.umpireSignal = 'WD'
            sim.umpireSignalTimer = 3.2
          } else if (!sb.hitVel && !sb.isWicket) {
            // Dot ball: striker steps forward into a realistic defensive block!
            sim.defendTimer = 0.45
          } else if (sb.hitVel) {
            sim.batSwingTimer = 0.4
            sim.hitFollowDelay = 0.45 // Hold Batsman Shot Impact Cam for 0.45s before tracking ball!
            sim.impactTimer = 0.25
            impactMesh.position.set(b.pos.x, b.pos.y, b.pos.z)
            impactMesh.lookAt(camera.position)
            if (sb.tag?.startsWith('NB')) {
              sim.umpireSignal = 'NB'
              sim.umpireSignalTimer = 3.2
            } else if (sb.runs >= 6) {
              sim.umpireSignal = 'SIX'
              sim.umpireSignalTimer = 3.2
            } else if (sb.isWicket) {
              sim.isCatchPending = true
              sim.pendingBadge = sb.dismissalText || 'CAUGHT! OUT!'
              sim.umpireSignal = 'W'
              sim.umpireSignalTimer = 3.5
            } else {
              sim.isCatchPending = false
            }
            playBatHitSound(sb.runs >= 4)
            if (sb.runs >= 4) playCrowdRoar(1.8)
            sim.phase = 'hit'
            sim.hitInfo = { timingLabel: sb.tag }
            sim.shotDirX = sb.hitVel.x
            b.vel = { ...sb.hitVel }
            // Turn batsman toward the exact real shot direction!
            if (strikerMesh) {
              strikerMesh.rotation.y = Math.atan2(sb.hitVel.x, sb.hitVel.z) * 0.45
            }
            if (sb.runs >= 1 && sb.runs <= 3) {
              sim.runCount = sb.runs
              sim.runAnimTimer = sb.runs * 2.1
            }
            callbacksRef.current.onShotHit?.(sb)
            callbacksRef.current.onStatusChange?.(`${sb.overBall} — ${sb.batter}: ${sb.tag}`)
          }
        }

        // Check bowled at striker stumps
        if (
          sim.phase === 'flight' &&
          Math.abs(b.pos.z - -HALF_PITCH) < 0.45 &&
          Math.abs(b.pos.x) < 0.22 &&
          b.pos.y < 0.76
        ) {
          sim.phase = 'idle'
          sim.wicketTimer = 3.5
          sim.wicketType = 'bowled'
          sim.catchFielder = null
          sim.catchPos = null
          sim.umpireSignal = 'W'
          sim.umpireSignalTimer = 3.5
          playWicketSound()
          playCrowdRoar(1.5)
          callbacksRef.current.onBallComplete?.({ runs: 0, isWicket: true, badge: 'BOWLED! WICKET!' })
        } else if (sim.phase === 'flight' && b.pos.z < -HALF_PITCH - 5.5) {
          sim.phase = 'idle'
          callbacksRef.current.onBallComplete?.({ runs: 0, isWicket: false, badge: 'DOT BALL (TAKEN)' })
        } else if (sim.phase === 'hit') {
          const radial = Math.hypot(b.pos.x, b.pos.z)
          const horizontalSpeed = Math.hypot(b.vel.x, b.vel.z)
          if (radial >= 64 && !sim.boundaryWaveTriggered) {
            sim.boundaryWaveTriggered = true
            sim.boundaryWaveTimer = 1.1
            sim.boundaryWavePos = { x: b.pos.x, z: b.pos.z }
            boundaryWaveRing.material.color.setHex(sim.bouncedAfterHit ? 0x38bdf8 : 0xfbbf24)
          }
          if (radial >= 68 || (sim.bouncedAfterHit && horizontalSpeed < 2.2)) {
            sim.phase = 'idle'
            sim.isCatchPending = false
            sim.boundaryWaveTriggered = false
            const outcome = classifyOutcome(b.pos, sim.hitInfo, sim.bouncedAfterHit)
            if (outcome.isWicket) {
              sim.wicketTimer = 3.5
              sim.wicketType = 'caught'
              sim.catchPos = { x: b.pos.x, y: 1.45, z: b.pos.z }
              sim.umpireSignal = 'W'
              sim.umpireSignalTimer = 3.5
              playWicketSound()
              playCrowdRoar(1.6)
            } else if (outcome.runs >= 6) {
              sim.umpireSignal = 'SIX'
              sim.umpireSignalTimer = 3.0
            } else if (outcome.runs >= 1 && outcome.runs <= 3 && sim.runAnimTimer <= 0) {
              sim.runCount = outcome.runs
              sim.runAnimTimer = outcome.runs * 2.1
            }
            callbacksRef.current.onBallComplete?.(outcome)
          }
        }
      } else if (sim.phase === 'idle') {
        ballGlowMesh.visible = false
        groundSpotMesh.visible = false
      }

      if (sim.boundaryWaveTimer > 0 && sim.boundaryWavePos) {
        sim.boundaryWaveTimer = Math.max(0, sim.boundaryWaveTimer - rawDt)
        const pWave = 1 - sim.boundaryWaveTimer / 1.1
        boundaryWaveRing.visible = true
        boundaryWaveRing.position.set(sim.boundaryWavePos.x, 0.25, sim.boundaryWavePos.z)
        const scWave = 1 + pWave * 12
        boundaryWaveRing.scale.set(scWave, scWave, scWave)
        boundaryWaveRing.material.opacity = (1 - pWave) * 0.92
      } else {
        boundaryWaveRing.visible = false
      }

      if (sim.phase === 'replay' && ballMesh) {
        const frames = sim.recordedFrames
        if (frames.length === 0) {
          sim.phase = 'idle'
        } else {
          const step = Math.max(0.2, sim.speed)
          const idx = Math.floor(sim.replayIndex)
          if (idx >= frames.length) {
            sim.phase = 'idle'
            callbacksRef.current.onStatusChange?.('Replay finished — Ready for next ball or commentary')
          } else {
            const f = frames[idx]
            ballMesh.position.set(f.ballPos.x, f.ballPos.y, f.ballPos.z)
            if (strikerBat) strikerBat.rotation.x = f.batRotX
            updateTrail(frames.slice(0, idx + 1).map((x) => x.ballPos))
            sim.replayIndex += step
          }
        }
      }

      // Animate Victory Confetti & Jumping Players in Victory Mode
      if (sim.victoryMode) {
        confettiMesh.visible = true
        const tv = now * 0.001
        confettiData.forEach((cd, i) => {
          const yCur = ((cd.y - tv * cd.speed) % 22 + 22) % 22 + 1
          cDummy.position.set(cd.x + Math.sin(tv * 2 + cd.phase) * 1.2, yCur, cd.z)
          cDummy.rotation.set(tv * 3 + cd.phase, tv * 2, cd.phase)
          cDummy.updateMatrix()
          confettiMesh.setMatrixAt(i, cDummy.matrix)
        })
        confettiMesh.instanceMatrix.needsUpdate = true
        if (strikerMesh) strikerMesh.position.y = Math.abs(Math.sin(tv * 6)) * 0.45
        if (nonStrikerMesh) nonStrikerMesh.position.y = Math.abs(Math.cos(tv * 6)) * 0.45
      } else {
        confettiMesh.visible = false
        if (strikerMesh) strikerMesh.position.y = 0
        if (nonStrikerMesh) nonStrikerMesh.position.y = 0
      }

      // Animate cheering crowd (jumps higher when crowd is speaking or ball hit!)
      if (crowdMesh && crowdMesh.userData.baseFans) {
        const isCheering = sim.voiceRole === 'crowd' || sim.phase === 'hit'
        const amp = isCheering ? 0.65 : 0.14
        const freq = isCheering ? 9.5 : 3.0
        const t = now * 0.001
        const fans = crowdMesh.userData.baseFans
        const step = isCheering ? 1 : 3 // light on Intel UHD Graphics when idle
        for (let i = 0; i < fans.length; i += step) {
          const f = fans[i]
          const jump = Math.max(0, Math.sin(t * freq + f.phase)) * amp
          crowdDummy.position.set(f.x, f.y + jump, f.z)
          crowdDummy.lookAt(0, f.y + jump, 0)
          crowdDummy.updateMatrix()
          crowdMesh.setMatrixAt(i, crowdDummy.matrix)
        }
        crowdMesh.instanceMatrix.needsUpdate = true
      }

      // Gently wave stadium national flags in the breeze
      if (flagGroup) {
        const tf = now * 0.001
        flagGroup.children.forEach((f) => {
          f.position.y = f.userData.baseY + Math.sin(tf * 3.2 + f.userData.phase) * 0.25
          f.rotation.z = Math.sin(tf * 4.0 + f.userData.phase) * 0.14
        })
      }

      // Glide overhead Spidercam over the pitch
      if (spidercamRig) {
        const ts = now * 0.0007
        spidercamRig.position.x = Math.sin(ts) * 5.5
        spidercamRig.position.z = Math.cos(ts * 0.8) * 10
      }

      // Determine active split layout (manual 3-split OR automatic Director 1/2/3-split)
      const activeSplits = sim.splitView
        ? 3
        : sim.autoDirectorLayout
          ? ((sim.phase === 'hit' || sim.phase === 'flight') ? 3 : (sim.runAnimTimer > 0 || sim.voiceRole === 'player') ? 2 : 1)
          : 1

      // Broadcast Director Engine (unified state machine for 1-view camera cuts)
      if (activeSplits === 1) {
        if (sim.phase === 'hit' && sim.hitFollowDelay > 0) {
          sim.hitFollowDelay = Math.max(0, sim.hitFollowDelay - rawDt)
        }
        const shot = getDirectorShot({
          phase: sim.phase,
          ballPos: sim.ballState?.pos || null,
          hitFollowDelay: sim.hitFollowDelay,
          runAnimTimer: sim.runAnimTimer,
          voiceRole: sim.voiceRole,
          voiceLabel: sim.voiceLabel,
          umpireSignalTimer: sim.umpireSignalTimer,
          wicketTimer: sim.wicketTimer,
          wicketType: sim.wicketType,
          catchPos: sim.catchPos,
          runOutTimer: sim.runOutTimer,
          victoryMode: sim.victoryMode,
          spotlight: sim.spotlight,
          cameraPreset: sim.cameraPreset,
          ballIndex: sim.ballIndex || 0,
          autoProducer: sim.autoProducer !== false,
        })
        if (shot) {
          if (shot.shotName !== sim.lastShotName) {
            sim.lastShotName = shot.shotName
            callbacksRef.current.onProducerShotChange?.(shot.shotName)
            camera.position.set(...shot.pos)
            controls.target.set(...shot.target)
          } else {
            camera.position.lerp(new THREE.Vector3(...shot.pos), Math.min(1, rawDt * shot.speed))
            controls.target.lerp(new THREE.Vector3(...shot.target), Math.min(1, rawDt * shot.speed))
          }
        }
      }

      controls.update()

      if (activeSplits === 3) {
        const w = container.clientWidth
        const h = container.clientHeight
        const w3 = Math.floor(w / 3)
        renderer.setScissorTest(true)

        // Panel 1: Bowler Run-up & Follow-through Cam
        camBowler.aspect = w3 / h
        camBowler.updateProjectionMatrix()
        camBowler.position.set(1.4, 2.1, sim.bowlerZ + 3.2)
        camBowler.lookAt(0.2, 1.2, sim.phase === 'flight' && sim.ballState ? sim.ballState.pos.z : -8.5)
        renderer.setViewport(0, 0, w3, h)
        renderer.setScissor(0, 0, w3, h)
        renderer.render(scene, camBowler)

        // Panel 2: Batsman & On-Pitch Player Talking Cam
        camBatsman.aspect = w3 / h
        camBatsman.updateProjectionMatrix()
        camBatsman.position.set(1.8, 1.65, -4.6)
        camBatsman.lookAt(0, 1.15, -9.2)
        renderer.setViewport(w3, 0, w3, h)
        renderer.setScissor(w3, 0, w3, h)
        renderer.render(scene, camBatsman)

        // Panel 3: Live Ball Flight & Jumping Crowd Stand Cam
        const wLast = w - w3 * 2
        camOutcome.aspect = wLast / h
        camOutcome.updateProjectionMatrix()
        if (sim.phase === 'hit' && sim.ballState) {
          const bp = sim.ballState.pos
          camOutcome.position.set(bp.x * 0.35, Math.max(6, bp.y + 4), bp.z * 0.35 + 16)
          camOutcome.lookAt(bp.x, Math.max(0.5, bp.y), bp.z)
        } else if (sim.phase === 'flight' && sim.ballState) {
          const bp = sim.ballState.pos
          camOutcome.position.set(8, 5.5, bp.z + 10)
          camOutcome.lookAt(bp.x, bp.y, bp.z)
        } else {
          camOutcome.position.set(44, 9.5, 44)
          camOutcome.lookAt(64, 6.5, 64)
        }
        renderer.setViewport(w3 * 2, 0, wLast, h)
        renderer.setScissor(w3 * 2, 0, wLast, h)
        renderer.render(scene, camOutcome)

        renderer.setScissorTest(false)
      } else if (activeSplits === 2) {
        const w = container.clientWidth
        const h = container.clientHeight
        const w2 = Math.floor(w / 2)
        renderer.setScissorTest(true)

        // Left Panel: Striker / Pitch Action
        camBatsman.aspect = w2 / h
        camBatsman.updateProjectionMatrix()
        camBatsman.position.set(4.2, 1.9, 0.2)
        camBatsman.lookAt(-0.3, 1.25, 0)
        renderer.setViewport(0, 0, w2, h)
        renderer.setScissor(0, 0, w2, h)
        renderer.render(scene, camBatsman)

        // Right Panel: Crowd / Wide Pitch Reaction
        const wR = w - w2
        camOutcome.aspect = wR / h
        camOutcome.updateProjectionMatrix()
        camOutcome.position.set(16, 4.8, 0)
        camOutcome.lookAt(0, 1.2, 0)
        renderer.setViewport(w2, 0, wR, h)
        renderer.setScissor(w2, 0, wR, h)
        renderer.render(scene, camOutcome)

        renderer.setScissorTest(false)
      } else {
        renderer.setViewport(0, 0, container.clientWidth, container.clientHeight)
        renderer.render(scene, camera)
      }
    }

    animId = requestAnimationFrame(animate)

    const handleResize = () => {
      if (!container) return
      camera.aspect = container.clientWidth / container.clientHeight
      camera.updateProjectionMatrix()
      renderer.setSize(container.clientWidth, container.clientHeight)
    }
    window.addEventListener('resize', handleResize)

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', handleResize)
      controls.dispose()
      renderer.dispose()
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [])

  // Trigger delivery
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
    sim.hitFollowDelay = 0
    // Scene 1: Bowler Run-up & Ball Release Cam
    sim.directorTargetPos = new THREE.Vector3(0.8, 14, 34)
    sim.directorLookAt = new THREE.Vector3(0, 1.2, -2)
    callbacksRef.current.onStatusChange?.(
      deliveryRequest.scriptedBall
        ? `${deliveryRequest.scriptedBall.overBall}: ${deliveryRequest.scriptedBall.bowler} running in...`
        : 'Bowler running in...',
    )
  }, [deliveryRequest])

  // Trigger bat swing / shot
  useEffect(() => {
    if (!shotRequest || shotRequest.seq === 0) return
    const sim = simRef.current
    sim.batSwingTimer = 0.35
    if (sim.phase === 'flight' && sim.ballState) {
      const hit = evaluateShotHit(sim.ballState.pos, shotRequest.type)
      if (hit) {
        sim.phase = 'hit'
        sim.impactTimer = 0.25
        sim.impactPos = { ...sim.ballState.pos }
        sim.shotDirX = hit.vel.x
        playBatHitSound(shotRequest.type === 'loft')
        sim.hitInfo = hit
        sim.ballState.vel = { ...hit.vel }
        callbacksRef.current.onStatusChange?.(`SHOT: ${hit.timingLabel}`)
      }
    }
  }, [shotRequest])

  // Trigger Slow-Mo Replay
  useEffect(() => {
    if (!replayRequest || replayRequest.seq === 0) return
    const sim = simRef.current
    if (sim.recordedFrames.length === 0) return
    sim.phase = 'replay'
    sim.replayIndex = 0
    callbacksRef.current.onStatusChange?.(`REPLAY (${playbackSpeed}x)`)
  }, [replayRequest])

  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset]
    if (!preset || !cameraRef.current || !controlsRef.current) return
    cameraRef.current.position.set(...preset.position)
    controlsRef.current.target.set(...preset.target)
    controlsRef.current.update()
  }, [cameraPreset])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    if (playersGroupRef.current) scene.remove(playersGroupRef.current)
    const nextPlayers = createPlayersGroup(battingTeam, bowlingTeam)
    scene.add(nextPlayers)
    playersGroupRef.current = nextPlayers
  }, [battingTeam, bowlingTeam])

  return <div ref={containerRef} style={{ width: '100vw', height: '100vh' }} />
}
