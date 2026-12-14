import * as THREE from 'three'
import {
  BOUNDARY_RADIUS,
  HALF_PITCH,
  INNER_CIRCLE_RADIUS,
  PITCH_LENGTH,
  PITCH_WIDTH,
  POPPING_CREASE_OFFSET,
} from './cricketConstants.js'
import { AD_BOARDS } from './adBoardsConfig.js'

function createGrassTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')

  // Radial mowed grass rings
  const cx = 256
  const cy = 256
  ctx.fillStyle = '#1f6e33'
  ctx.fillRect(0, 0, 512, 512)

  for (let r = 250; r > 0; r -= 16) {
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fillStyle = (Math.floor(r / 16) % 2 === 0) ? '#237a38' : '#1b642d'
    ctx.fill()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createWicketSet(name) {
  const group = new THREE.Group()
  if (name) group.name = name
  const stumpMat = new THREE.MeshStandardMaterial({ color: 0xf4d27a, roughness: 0.4 })
  const stumpGeo = new THREE.CylinderGeometry(0.019, 0.019, 0.71, 10)
  const offsets = [-0.114, 0, 0.114]
  const stumpVels = [
    { vx: -0.95, vy: 3.1, vz: -2.4, rx: -6.5, rz: 4.5 },
    { vx: 0.18, vy: 3.8, vz: -3.2, rx: -8.0, rz: -2.5 },
    { vx: 1.05, vy: 2.9, vz: -2.2, rx: -6.0, rz: -4.8 },
  ]

  offsets.forEach((x, idx) => {
    const stump = new THREE.Mesh(stumpGeo, stumpMat)
    stump.name = `stump_${idx}`
    stump.position.set(x, 0.355, 0)
    stump.userData.homePos = [x, 0.355, 0]
    stump.userData.flyVel = stumpVels[idx]
    stump.castShadow = true
    group.add(stump)
  })

  // Bails
  const bailGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.105, 8)
  bailGeo.rotateZ(Math.PI / 2)
  const bailMat = new THREE.MeshStandardMaterial({ color: 0xffe49c, roughness: 0.3 })
  const bailVels = [
    { vx: -1.4, vy: 4.6, vz: -1.8, rx: 11, rz: 9 },
    { vx: 1.35, vy: 4.9, vz: -2.1, rx: -10, rz: -11 },
  ]

  ;[-0.057, 0.057].forEach((x, idx) => {
    const bail = new THREE.Mesh(bailGeo, bailMat)
    bail.name = `bail_${idx}`
    bail.position.set(x, 0.718, 0)
    bail.userData.homePos = [x, 0.718, 0]
    bail.userData.flyVel = bailVels[idx]
    group.add(bail)
  })

  return group
}

function addLine(parent, width, length, x, z) {
  const geo = new THREE.PlaneGeometry(width, length)
  const mat = new THREE.MeshBasicMaterial({ color: 0xf8fafc })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(x, 0.025, z)
  parent.add(mesh)
}

export function createStadium() {
  const stadium = new THREE.Group()

  // Outfield grass
  const outfieldGeo = new THREE.CircleGeometry(BOUNDARY_RADIUS + 8, 96)
  const outfieldMat = new THREE.MeshStandardMaterial({
    map: createGrassTexture(),
    roughness: 0.85,
  })
  const outfield = new THREE.Mesh(outfieldGeo, outfieldMat)
  outfield.rotation.x = -Math.PI / 2
  outfield.receiveShadow = true
  stadium.add(outfield)

  // 30-yard inner circle
  const circleGeo = new THREE.RingGeometry(INNER_CIRCLE_RADIUS - 0.08, INNER_CIRCLE_RADIUS + 0.08, 96)
  const circleMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, side: THREE.DoubleSide })
  const innerCircle = new THREE.Mesh(circleGeo, circleMat)
  innerCircle.rotation.x = -Math.PI / 2
  innerCircle.position.y = 0.02
  stadium.add(innerCircle)

  // Boundary rope
  const ropeGeo = new THREE.TorusGeometry(BOUNDARY_RADIUS, 0.22, 10, 120)
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })
  const boundaryRope = new THREE.Mesh(ropeGeo, ropeMat)
  boundaryRope.rotation.x = Math.PI / 2
  boundaryRope.position.y = 0.22
  stadium.add(boundaryRope)

  // 22-yard pitch
  const pitchGeo = new THREE.PlaneGeometry(PITCH_WIDTH, PITCH_LENGTH + 4)
  const pitchMat = new THREE.MeshStandardMaterial({ color: 0xc9a977, roughness: 0.92 })
  const pitch = new THREE.Mesh(pitchGeo, pitchMat)
  pitch.rotation.x = -Math.PI / 2
  pitch.position.y = 0.015
  pitch.receiveShadow = true
  stadium.add(pitch)

  // Creases at both ends
  ;[-1, 1].forEach((dir) => {
    const zBase = dir * HALF_PITCH
    // Bowling crease
    addLine(stadium, 2.64, 0.05, 0, zBase)
    // Popping crease
    addLine(stadium, 3.66, 0.05, 0, zBase - dir * POPPING_CREASE_OFFSET)
    // Return creases
    addLine(stadium, 0.05, 2.44, -1.32, zBase - dir * 0.4)
    addLine(stadium, 0.05, 2.44, 1.32, zBase - dir * 0.4)

    // Stumps
    const wickets = createWicketSet(dir === -1 ? 'strikerWickets' : 'nonStrikerWickets')
    wickets.position.set(0, 0.015, zBase)
    stadium.add(wickets)
  })

  // Stepped Stadium Bowls (Lower, Mid Concourse, Upper Tier)
  const standLowerGeo = new THREE.CylinderGeometry(BOUNDARY_RADIUS + 26, BOUNDARY_RADIUS + 8, 16, 64, 1, true)
  const standLowerMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    side: THREE.BackSide,
    roughness: 0.85,
  })
  const standLower = new THREE.Mesh(standLowerGeo, standLowerMat)
  standLower.position.y = 8
  stadium.add(standLower)

  // Mid-tier concrete concourse ring
  const concourseGeo = new THREE.RingGeometry(BOUNDARY_RADIUS + 25.5, BOUNDARY_RADIUS + 28.5, 64)
  const concourseMat = new THREE.MeshStandardMaterial({ color: 0x334155, side: THREE.DoubleSide, roughness: 0.8 })
  const concourse = new THREE.Mesh(concourseGeo, concourseMat)
  concourse.rotation.x = -Math.PI / 2
  concourse.position.y = 16
  stadium.add(concourse)

  // Upper tier ring
  const standUpperGeo = new THREE.CylinderGeometry(BOUNDARY_RADIUS + 34, BOUNDARY_RADIUS + 26, 14, 64, 1, true)
  const standUpperMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    side: THREE.BackSide,
    roughness: 0.9,
  })
  const standUpper = new THREE.Mesh(standUpperGeo, standUpperMat)
  standUpper.position.y = 23
  stadium.add(standUpper)

  // Sweeping Stadium Roof Canopy + Radial Steel Pillars
  const roofGeo = new THREE.RingGeometry(BOUNDARY_RADIUS + 18, BOUNDARY_RADIUS + 37, 64)
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    side: THREE.DoubleSide,
    metalness: 0.35,
    roughness: 0.5,
  })
  const roof = new THREE.Mesh(roofGeo, roofMat)
  roof.rotation.x = -Math.PI / 2
  roof.position.y = 30.5
  stadium.add(roof)

  // 24 Radial Roof Support Pillars (InstancedMesh for 1 draw call)
  const pillarGeo = new THREE.CylinderGeometry(0.45, 0.55, 30.5, 8)
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.5, roughness: 0.4 })
  const pillarInst = new THREE.InstancedMesh(pillarGeo, pillarMat, 24)
  const pDummy = new THREE.Object3D()
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    pDummy.position.set(Math.cos(a) * (BOUNDARY_RADIUS + 35), 15.25, Math.sin(a) * (BOUNDARY_RADIUS + 35))
    pDummy.updateMatrix()
    pillarInst.setMatrixAt(i, pDummy.matrix)
  }
  pillarInst.instanceMatrix.needsUpdate = true
  stadium.add(pillarInst)

  // Sightscreens at both ends (behind bowler's arm)
  const sightGeo = new THREE.BoxGeometry(14, 4.8, 0.5)
  const sightMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 })
  ;[-1, 1].forEach((dir) => {
    const sight = new THREE.Mesh(sightGeo, sightMat)
    sight.position.set(0, 2.4, dir * (BOUNDARY_RADIUS + 5.5))
    sight.castShadow = true
    stadium.add(sight)
  })

  // Players' Pavilion, Dressing Room Interior, Medical Table & Tunnel Passageway
  const pavilionGroup = new THREE.Group()
  // Back wall, side walls, roof (open glass front for clear camera zoom-in)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 })
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 })
  const pavFloor = new THREE.Mesh(new THREE.BoxGeometry(22, 0.3, 9), floorMat)
  pavFloor.position.y = 0.15
  const pavBack = new THREE.Mesh(new THREE.BoxGeometry(22, 6.5, 0.4), wallMat)
  pavBack.position.set(0, 3.25, 4.3)
  const pavRoof = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.4, 9.4), wallMat)
  pavRoof.position.set(0, 6.6, 0)
  const pavLeft = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.5, 9), wallMat)
  pavLeft.position.set(-10.8, 3.25, 0)
  const pavRight = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.5, 9), wallMat)
  pavRight.position.set(10.8, 3.25, 0)

  // Dressing Room Lockers + Benches
  const lockerMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 })
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 })
  for (let i = -3; i <= 3; i++) {
    const locker = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.8, 0.8), lockerMat)
    locker.position.set(i * 1.7 - 2, 1.55, 3.6)
    pavilionGroup.add(locker)
  }
  const bench = new THREE.Mesh(new THREE.BoxGeometry(11, 0.55, 1.1), benchMat)
  bench.position.set(-2, 0.55, 1.4)

  // Medical / Physio Table on right side of Dressing Room
  const medTable = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.85, 1.3),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
  )
  medTable.position.set(7.2, 0.72, 2.0)

  // Tactical Whiteboard
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 1.8, 0.15),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3 }),
  )
  board.position.set(7.2, 3.2, 4.0)

  // Transparent Panoramic Front Glass + Player Tunnel Passageway
  const pavGlass = new THREE.Mesh(
    new THREE.BoxGeometry(16, 3.2, 0.15),
    new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.28, metalness: 0.5, roughness: 0.1 }),
  )
  pavGlass.position.set(-2, 4.2, -4.3)
  const tunnel = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 10),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }),
  )
  tunnel.rotation.x = -Math.PI / 2
  tunnel.position.set(0, 0.03, -9)

  pavilionGroup.add(pavFloor, pavBack, pavRoof, pavLeft, pavRight, bench, medTable, board, pavGlass, tunnel)
  pavilionGroup.position.set(36, 0, -BOUNDARY_RADIUS + 2)
  pavilionGroup.lookAt(0, 0, 0)
  stadium.add(pavilionGroup)

  // Giant Stadium Jumbotron Video Screen
  const jumboCanvas = document.createElement('canvas')
  jumboCanvas.width = 512
  jumboCanvas.height = 256
  const jctx = jumboCanvas.getContext('2d')
  jctx.fillStyle = '#09111e'
  jctx.fillRect(0, 0, 512, 256)
  jctx.strokeStyle = '#fbbf24'
  jctx.lineWidth = 8
  jctx.strokeRect(8, 8, 496, 240)
  jctx.fillStyle = '#38bdf8'
  jctx.font = 'bold 40px system-ui, sans-serif'
  jctx.textAlign = 'center'
  jctx.fillText('IND vs PAK', 256, 95)
  jctx.fillStyle = '#fbbf24'
  jctx.font = 'bold 28px system-ui, sans-serif'
  jctx.fillText('LIVE AT THE STADIUM', 256, 155)
  jctx.fillStyle = '#4ade80'
  jctx.font = 'bold 22px system-ui, sans-serif'
  jctx.fillText('T20 WORLD CUP CLASSIC', 256, 205)
  const jumboTex = new THREE.CanvasTexture(jumboCanvas)
  jumboTex.colorSpace = THREE.SRGBColorSpace
  const jumboMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 12),
    new THREE.MeshBasicMaterial({ map: jumboTex }),
  )
  jumboMesh.position.set(-40, 24, -BOUNDARY_RADIUS - 14)
  jumboMesh.lookAt(0, 12, 0)
  stadium.add(jumboMesh)

  // Glass-Fronted Commentary Box / Broadcast Booth overlooking the pitch
  const commBox = new THREE.Group()
  const commShell = new THREE.Mesh(
    new THREE.BoxGeometry(16, 4.6, 6),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 }),
  )
  const commGlass = new THREE.Mesh(
    new THREE.BoxGeometry(14.6, 2.8, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.45, metalness: 0.6, roughness: 0.15 }),
  )
  commGlass.position.set(0, 0.3, -3.02)

  const commSignCanvas = document.createElement('canvas')
  commSignCanvas.width = 512
  commSignCanvas.height = 64
  const cctx = commSignCanvas.getContext('2d')
  cctx.fillStyle = '#1e293b'
  cctx.fillRect(0, 0, 512, 64)
  cctx.fillStyle = '#fbbf24'
  cctx.font = 'bold 30px system-ui, sans-serif'
  cctx.textAlign = 'center'
  cctx.fillText('COMMENTARY BOX  •  BROADCAST', 256, 42)
  const commSignTex = new THREE.CanvasTexture(commSignCanvas)
  commSignTex.colorSpace = THREE.SRGBColorSpace
  const commSign = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 1.4),
    new THREE.MeshBasicMaterial({ map: commSignTex }),
  )
  commSign.position.set(0, 2.8, -3.05)
  commSign.rotation.y = Math.PI

  // Two commentators seated inside at desk
  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(8, 0.7, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x334155 }),
  )
  desk.position.set(0, -1.1, -1.6)
  commBox.add(commShell, commGlass, commSign, desk)
  ;[-2.0, 2.0].forEach((cx) => {
    const suit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.22, 0.7, 8),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8 }),
    )
    suit.position.set(cx, -0.5, -0.8)
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xd99b72 }),
    )
    head.position.set(cx, 0.02, -0.8)
    commBox.add(suit, head)
  })
  commBox.position.set(0, 19.5, BOUNDARY_RADIUS + 22)
  commBox.lookAt(0, 6, 0)
  stadium.add(commBox)

  // 3D Spectators (Illustrated cheering fan billboards for crisp visibility & 60fps)
  const fanCanvas = document.createElement('canvas')
  fanCanvas.width = 64
  fanCanvas.height = 96
  const fctx = fanCanvas.getContext('2d')
  // Raised arms
  fctx.strokeStyle = '#e5b895'
  fctx.lineWidth = 8
  fctx.lineCap = 'round'
  fctx.beginPath()
  fctx.moveTo(18, 48)
  fctx.lineTo(10, 22)
  fctx.moveTo(46, 48)
  fctx.lineTo(54, 22)
  fctx.stroke()
  // Torso (white base tinted per instanceColor)
  fctx.fillStyle = '#ffffff'
  fctx.beginPath()
  fctx.roundRect(16, 40, 32, 46, 8)
  fctx.fill()
  // Head
  fctx.fillStyle = '#e5b895'
  fctx.beginPath()
  fctx.arc(32, 26, 11, 0, Math.PI * 2)
  fctx.fill()
  // Hair/Cap
  fctx.fillStyle = '#1e293b'
  fctx.beginPath()
  fctx.arc(32, 23, 11, Math.PI, 0)
  fctx.fill()

  const fanTex = new THREE.CanvasTexture(fanCanvas)
  fanTex.colorSpace = THREE.SRGBColorSpace

  const crowdCount = 1800
  const crowdGeo = new THREE.PlaneGeometry(2.2, 3.2)
  const crowdMat = new THREE.MeshBasicMaterial({
    map: fanTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
  })
  const crowdMesh = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount)
  crowdMesh.name = 'stadiumCrowd'
  const dummy = new THREE.Object3D()
  const color = new THREE.Color()
  const palette = [0x3b82f6, 0x2563eb, 0x22c55e, 0x16a34a, 0xf8fafc, 0xfacc15, 0xf97316]
  const baseFans = []

  for (let i = 0; i < crowdCount; i++) {
    const tier = i < 1100 ? 0 : 1
    const angle = (i * 2.39996) % (Math.PI * 2) // golden angle distribution
    const row = Math.floor((i % 1100) / 110)
    const radius = tier === 0
      ? BOUNDARY_RADIUS + 6.5 + row * 1.9
      : BOUNDARY_RADIUS + 25.5 + (row % 5) * 1.6
    const y = tier === 0 ? 2.6 + row * 1.55 : 17.5 + (row % 5) * 1.9
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius

    dummy.position.set(x, y, z)
    dummy.lookAt(0, y, 0)
    dummy.updateMatrix()
    crowdMesh.setMatrixAt(i, dummy.matrix)
    baseFans.push({ x, y, z, phase: (i * 0.43) % (Math.PI * 2) })

    const cHex = palette[i % palette.length]
    color.setHex(cHex)
    crowdMesh.setColorAt(i, color)
  }
  crowdMesh.userData.baseFans = baseFans
  crowdMesh.instanceMatrix.needsUpdate = true
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true
  stadium.add(crowdMesh)

  // 3D Waving National Flags in the Stands (IND Tricolor & PAK Green/White)
  const makeFlagTex = (team) => {
    const c = document.createElement('canvas')
    c.width = 96
    c.height = 64
    const ctx = c.getContext('2d')
    if (team === 'IND') {
      ctx.fillStyle = '#f97316'
      ctx.fillRect(0, 0, 96, 21)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 21, 96, 22)
      ctx.fillStyle = '#16a34a'
      ctx.fillRect(0, 43, 96, 21)
      ctx.strokeStyle = '#1d4ed8'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(48, 32, 7, 0, Math.PI * 2)
      ctx.stroke()
    } else {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, 26, 64)
      ctx.fillStyle = '#15803d'
      ctx.fillRect(26, 0, 70, 64)
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(60, 32, 12, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#15803d'
      ctx.beginPath()
      ctx.arc(64, 30, 10, 0, Math.PI * 2)
      ctx.fill()
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }

  const flagGeo = new THREE.PlaneGeometry(2.6, 1.7)
  const indFlagMat = new THREE.MeshBasicMaterial({ map: makeFlagTex('IND'), side: THREE.DoubleSide })
  const pakFlagMat = new THREE.MeshBasicMaterial({ map: makeFlagTex('PAK'), side: THREE.DoubleSide })
  const flagGroup = new THREE.Group()
  flagGroup.name = 'stadiumFlags'
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2
    const r = BOUNDARY_RADIUS + 10.5 + (i % 4) * 3.2
    const y = 5.5 + (i % 4) * 2.4
    const f = new THREE.Mesh(flagGeo, i % 3 === 0 ? pakFlagMat : indFlagMat)
    f.position.set(Math.cos(a) * r, y, Math.sin(a) * r)
    f.lookAt(0, y, 0)
    f.userData.baseY = y
    f.userData.phase = i * 0.6
    flagGroup.add(f)
  }
  stadium.add(flagGroup)

  // Clean, Modular Perimeter LED Advertising Boards (driven by adBoardsConfig.js)
  const ledCanvas = document.createElement('canvas')
  ledCanvas.width = 2048
  ledCanvas.height = 128
  const lctx = ledCanvas.getContext('2d')
  const slotW = ledCanvas.width / AD_BOARDS.length
  AD_BOARDS.forEach((ad, idx) => {
    const x = idx * slotW
    lctx.fillStyle = ad.bgColor
    lctx.fillRect(x, 0, slotW, 128)
    lctx.fillStyle = ad.accentColor
    lctx.fillRect(x, 0, slotW, 10)
    lctx.fillRect(x, 118, slotW, 10)
    lctx.strokeStyle = 'rgba(255,255,255,0.22)'
    lctx.lineWidth = 4
    lctx.strokeRect(x + 2, 2, slotW - 4, 124)
    lctx.fillStyle = ad.textColor
    lctx.font = 'bold 44px system-ui, sans-serif'
    lctx.textAlign = 'center'
    lctx.textBaseline = 'middle'
    lctx.fillText(ad.text, x + slotW / 2, 66)
  })
  const ledTex = new THREE.CanvasTexture(ledCanvas)
  ledTex.wrapS = THREE.RepeatWrapping
  ledTex.repeat.set(4, 1)
  ledTex.colorSpace = THREE.SRGBColorSpace

  const ledGeo = new THREE.CylinderGeometry(BOUNDARY_RADIUS + 3.5, BOUNDARY_RADIUS + 3.5, 1.5, 64, 1, true)
  const ledMat = new THREE.MeshBasicMaterial({ map: ledTex, side: THREE.BackSide })
  const ledRing = new THREE.Mesh(ledGeo, ledMat)
  ledRing.position.y = 0.75
  stadium.add(ledRing)

  // 4 Floodlight towers
  const towerPositions = [
    [58, 58],
    [-58, 58],
    [58, -58],
    [-58, -58],
  ]
  const poleGeo = new THREE.CylinderGeometry(0.6, 1.1, 44, 10)
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.5, roughness: 0.4 })
  const panelGeo = new THREE.BoxGeometry(8, 3.6, 0.8)
  const panelMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc })

  towerPositions.forEach(([tx, tz]) => {
    const tower = new THREE.Group()
    const pole = new THREE.Mesh(poleGeo, poleMat)
    pole.position.y = 22
    tower.add(pole)

    const panel = new THREE.Mesh(panelGeo, panelMat)
    panel.position.y = 44
    panel.lookAt(0, 0, 0)
    tower.add(panel)

    tower.position.set(tx, 0, tz)
    stadium.add(tower)
  })

  // Physical 3D Broadcast Camera Rigs around the boundary + Overhead Spidercam
  const camBodyGeo = new THREE.BoxGeometry(0.9, 0.65, 1.3)
  const camBodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.4 })
  const camLensGeo = new THREE.CylinderGeometry(0.22, 0.28, 0.7, 12)
  camLensGeo.rotateX(Math.PI / 2)
  const camLensMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.8, roughness: 0.2 })
  const tripodGeo = new THREE.CylinderGeometry(0.08, 0.25, 2.2, 8)
  const tripodMat = new THREE.MeshStandardMaterial({ color: 0x64748b })

  ;[
    [0, 3.2, BOUNDARY_RADIUS + 1.8],
    [-BOUNDARY_RADIUS - 1.8, 3.2, -8],
    [BOUNDARY_RADIUS + 1.8, 3.2, 12],
    [-38, 3.2, -56],
    [38, 3.2, 56],
  ].forEach(([cx, cy, cz]) => {
    const rig = new THREE.Group()
    const stand = new THREE.Mesh(tripodGeo, tripodMat)
    stand.position.y = -1.1
    const body = new THREE.Mesh(camBodyGeo, camBodyMat)
    const lens = new THREE.Mesh(camLensGeo, camLensMat)
    lens.position.z = 0.85
    rig.add(stand, body, lens)
    rig.position.set(cx, cy, cz)
    rig.lookAt(0, 1.2, 0)
    stadium.add(rig)
  })

  // Overhead Spidercam suspended over the pitch
  const spidercam = new THREE.Group()
  spidercam.name = 'spidercamRig'
  const scBody = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 12), camBodyMat)
  const scLens = new THREE.Mesh(camLensGeo, camLensMat)
  scLens.rotation.x = Math.PI / 2
  scLens.position.y = -0.35
  spidercam.add(scBody, scLens)
  spidercam.position.set(0, 21, 6)
  stadium.add(spidercam)

  return stadium
}
