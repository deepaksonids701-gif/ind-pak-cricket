import * as THREE from 'three'
import { BATTING_PAIR, FIELDING_POSITIONS, UMPIRES } from './cricketConstants.js'
import { getCharacterSheet } from './playerCharacterSheets.js'

const TEAM_COLORS = {
  IND: { jersey: 0x1d4ed8, pants: 0x1e3a8a, helmet: 0x1e40af, code: 'IND', accent: 0xf97316 },
  PAK: { jersey: 0x15803d, pants: 0x14532d, helmet: 0x166534, code: 'PAK', accent: 0xfacc15 },
  UMP: { jersey: 0xf8fafc, pants: 0x0f172a, helmet: 0xf1f5f9, code: '', accent: 0x64748b },
}

const jerseyTexCache = {}
function getJerseyTexture(team, number, initial) {
  const key = `${team}_${initial || ''}_${number || ''}`
  if (jerseyTexCache[key]) return jerseyTexCache[key]
  const palette = TEAM_COLORS[team]
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#' + palette.jersey.toString(16).padStart(6, '0')
  ctx.fillRect(0, 0, 128, 128)
  if (palette.code) {
    ctx.fillStyle = team === 'IND' ? '#fb923c' : '#facc15'
    ctx.fillRect(0, 14, 128, 10)
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 30px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(palette.code, 64, 62)
    if (number || initial) {
      ctx.font = 'bold 26px system-ui, sans-serif'
      ctx.fillStyle = '#fde047'
      ctx.fillText(`${initial ? initial + '-' : ''}${number || ''}`, 64, 102)
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  jerseyTexCache[key] = tex
  return tex
}

let cachedFaceTex = null
function getFaceTexture() {
  if (cachedFaceTex) return cachedFaceTex
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#d99b72'
  ctx.fillRect(0, 0, 128, 128)
  // Hair at back/top
  ctx.fillStyle = '#1e1b18'
  ctx.fillRect(0, 0, 128, 28)
  // Eyebrows & Eyes (facing +Z on SphereGeometry UV center ~ x=64..96)
  ctx.fillStyle = '#1e1b18'
  ctx.fillRect(50, 48, 10, 3)
  ctx.fillRect(68, 48, 10, 3)
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(55, 56, 3.5, 0, Math.PI * 2)
  ctx.arc(73, 56, 3.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#111827'
  ctx.beginPath()
  ctx.arc(55, 56, 2, 0, Math.PI * 2)
  ctx.arc(73, 56, 2, 0, Math.PI * 2)
  ctx.fill()
  // Athletic beard/jawline shading
  ctx.fillStyle = 'rgba(30, 27, 24, 0.45)'
  ctx.beginPath()
  ctx.arc(64, 78, 18, 0, Math.PI)
  ctx.fill()
  // Mouth
  ctx.strokeStyle = '#7c2d12'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(58, 74)
  ctx.lineTo(70, 74)
  ctx.stroke()

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  cachedFaceTex = tex
  return tex
}

const nameSpriteCache = {}
export function createNameTagSprite(label, team) {
  const key = `${team}_${label}`
  if (nameSpriteCache[key]) return nameSpriteCache[key]
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 64
  const ctx = c.getContext('2d')

  // Soft shadow + dark broadcast pill
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)'
  ctx.shadowBlur = 8
  ctx.shadowOffsetY = 3
  ctx.fillStyle = 'rgba(9, 17, 30, 0.82)'
  ctx.beginPath()
  ctx.roundRect(16, 12, 224, 38, 12)
  ctx.fill()

  // Team accent left bar
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0
  ctx.fillStyle = team === 'IND' ? '#3b82f6' : team === 'PAK' ? '#22c55e' : '#e2e8f0'
  ctx.fillRect(16, 12, 8, 38)

  // Crisp player name
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 22px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, 132, 31)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
  nameSpriteCache[key] = mat
  return mat
}

function buildPlayerMesh({ team, role, number, initial, label }) {
  const group = new THREE.Group()
  const palette = TEAM_COLORS[team]

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd99b72, roughness: 0.55 })
  const faceMat = new THREE.MeshStandardMaterial({ map: getFaceTexture(), roughness: 0.55 })
  const jerseyMat = new THREE.MeshStandardMaterial({
    map: getJerseyTexture(team, number, initial),
    roughness: 0.5,
  })
  const pantsMat = new THREE.MeshStandardMaterial({ color: palette.pants, roughness: 0.6 })
  const headGearMat = new THREE.MeshStandardMaterial({ color: palette.helmet, roughness: 0.35 })
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  const accentMat = new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.4 })

  // Athletic Legs + Cricket Shoes/Cleats
  const legGeo = new THREE.CylinderGeometry(0.115, 0.085, 0.78, 10)
  const shoeGeo = new THREE.BoxGeometry(0.14, 0.09, 0.25)
  ;[-0.13, 0.13].forEach((lx) => {
    const leg = new THREE.Mesh(legGeo, pantsMat)
    leg.position.set(lx, 0.44, 0)
    leg.castShadow = true
    const shoe = new THREE.Mesh(shoeGeo, shoeMat)
    shoe.position.set(lx, 0.045, 0.04)
    shoe.castShadow = true
    group.add(leg, shoe)
  })

  // Batting Pads with knee roll detail
  if (role === 'STRIKER' || role === 'NON_STRIKER' || role === 'KEEPER') {
    const padGeo = new THREE.CylinderGeometry(0.115, 0.095, 0.54, 10)
    const padMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
    ;[-0.13, 0.13].forEach((px) => {
      const pad = new THREE.Mesh(padGeo, padMat)
      pad.position.set(px, 0.34, 0.04)
      group.add(pad)
    })
  }

  // Tapered Athletic Torso + Collar
  const torsoGeo = new THREE.CylinderGeometry(0.24, 0.19, 0.58, 12)
  const torso = new THREE.Mesh(torsoGeo, jerseyMat)
  torso.scale.set(1.05, 1, 0.68)
  torso.position.y = 1.12
  torso.castShadow = true
  torso.name = 'playerTorso'
  group.add(torso)

  const collarGeo = new THREE.TorusGeometry(0.11, 0.025, 6, 14)
  const collar = new THREE.Mesh(collarGeo, accentMat)
  collar.rotation.x = Math.PI / 2
  collar.position.y = 1.41
  group.add(collar)

  // Neck
  const neckGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.1, 8)
  const neck = new THREE.Mesh(neckGeo, skinMat)
  neck.position.y = 1.44
  group.add(neck)

  // Left & Right Jointed Arms + Hands/Gloves
  const upperArmGeo = new THREE.CylinderGeometry(0.068, 0.056, 0.28, 10)
  const foreArmGeo = new THREE.CylinderGeometry(0.054, 0.044, 0.26, 10)
  const handGeo = new THREE.SphereGeometry(0.062, 10, 10)
  const handMat = (role === 'STRIKER' || role === 'NON_STRIKER' || role === 'KEEPER')
    ? new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
    : skinMat

  ;[-1, 1].forEach((side) => {
    const armPivot = new THREE.Group()
    armPivot.position.set(side * 0.29, 1.36, 0)
    armPivot.name = side === -1 ? 'leftArm' : 'rightArm'

    const upper = new THREE.Mesh(upperArmGeo, jerseyMat)
    upper.position.y = -0.14
    upper.castShadow = true
    const fore = new THREE.Mesh(foreArmGeo, skinMat)
    fore.position.y = -0.39
    fore.castShadow = true
    const hand = new THREE.Mesh(handGeo, handMat)
    hand.position.y = -0.54
    armPivot.add(upper, fore, hand)

    group.add(armPivot)
  })

  // Head + Realistic Face + Helmet (with Grille & Visor) / Cap
  const headGroup = new THREE.Group()
  headGroup.position.y = 1.59
  headGroup.name = 'playerHead'

  const headGeo = new THREE.SphereGeometry(0.155, 16, 16)
  const head = new THREE.Mesh(headGeo, faceMat)
  head.rotation.y = -Math.PI / 2 // align face front to +Z
  head.castShadow = true
  headGroup.add(head)

  if (role === 'STRIKER' || role === 'NON_STRIKER' || role === 'KEEPER') {
    const helmetGeo = new THREE.SphereGeometry(0.172, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62)
    const helmet = new THREE.Mesh(helmetGeo, headGearMat)
    helmet.position.y = 0.02
    headGroup.add(helmet)

    // Helmet peak visor + metallic face grille
    const visorGeo = new THREE.BoxGeometry(0.22, 0.02, 0.1)
    const visor = new THREE.Mesh(visorGeo, headGearMat)
    visor.position.set(0, 0.05, 0.16)
    visor.rotation.x = 0.2
    const grilleGeo = new THREE.TorusGeometry(0.13, 0.01, 6, 12, Math.PI)
    const grilleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 })
    const grille = new THREE.Mesh(grilleGeo, grilleMat)
    grille.position.set(0, -0.05, 0.13)
    grille.rotation.x = Math.PI
    headGroup.add(visor, grille)
  } else {
    const capGeo = new THREE.CylinderGeometry(0.165, 0.165, 0.07, 14)
    const cap = new THREE.Mesh(capGeo, headGearMat)
    cap.position.y = 0.11
    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.015, 0.1), headGearMat)
    capBrim.position.set(0, 0.08, 0.15)
    headGroup.add(cap, capBrim)
  }
  group.add(headGroup)

  // Realistic Cricket Bat (Willow blade + Colored Grip)
  if (role === 'STRIKER' || role === 'NON_STRIKER') {
    const batGroup = new THREE.Group()
    const bladeGeo = new THREE.BoxGeometry(0.11, 0.56, 0.045)
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe6c38d, roughness: 0.45 })
    const blade = new THREE.Mesh(bladeGeo, bladeMat)
    blade.position.y = 0.28
    const handleGeo = new THREE.CylinderGeometry(0.02, 0.022, 0.28, 10)
    const handleMat = new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.5 })
    const handle = new THREE.Mesh(handleGeo, handleMat)
    handle.position.y = 0.7
    batGroup.add(blade, handle)
    batGroup.position.set(0.28, 0.12, 0.14)
    batGroup.rotation.x = -0.3
    if (role === 'STRIKER') batGroup.name = 'strikerBat'
    group.add(batGroup)
  }

  // Floating Broadcast Nameplate Sprite (with soft shadow) above active players
  if (label && (role === 'STRIKER' || role === 'NON_STRIKER' || role === 'BOWLER' || role === 'KEEPER')) {
    const sprite = new THREE.Sprite(createNameTagSprite(label, team))
    sprite.position.set(0, 2.18, 0)
    sprite.scale.set(1.55, 0.38, 1)
    sprite.name = 'nameTagSprite'
    group.add(sprite)
  }

  // Scale slightly larger (1.25x) so faces, jersey codes, and gestures are crisp on camera
  group.scale.setScalar(1.25)
  return group
}

export function syncPlayerAppearance(mesh, name, team) {
  if (!mesh || !name) return
  const sheet = getCharacterSheet(name, team)
  mesh.scale.setScalar(1.25 * (sheet.heightScale || 1))
  const torso = mesh.getObjectByName('playerTorso')
  if (torso && torso.material) {
    torso.material.map = getJerseyTexture(team, sheet.number, sheet.initial)
    torso.material.needsUpdate = true
  }
  const sprite = mesh.getObjectByName('nameTagSprite')
  if (sprite) {
    sprite.material = createNameTagSprite(`${name} (${sheet.code})`, team)
  }
  return sheet
}

export function createPlayersGroup(battingTeam = 'IND', bowlingTeam = 'PAK') {
  const playersGroup = new THREE.Group()

  // 11 Fielders (Bowling team)
  FIELDING_POSITIONS.forEach((f) => {
    const mesh = buildPlayerMesh({ team: bowlingTeam, role: f.role, number: f.number, initial: f.initial, label: f.label })
    mesh.position.set(...f.pos)
    mesh.lookAt(0, 0, -10)
    mesh.userData = { ...f, team: bowlingTeam }
    if (f.role === 'BOWLER') mesh.name = 'bowlerMesh'
    playersGroup.add(mesh)
  })

  // 2 Batsmen (Batting team)
  BATTING_PAIR.forEach((b) => {
    const mesh = buildPlayerMesh({ team: battingTeam, role: b.role, number: b.number, initial: b.initial, label: b.label })
    mesh.position.set(...b.pos)
    mesh.lookAt(0, 0, b.role === 'STRIKER' ? 10 : -10)
    mesh.userData = { ...b, team: battingTeam }
    if (b.role === 'STRIKER') mesh.name = 'strikerMesh'
    if (b.role === 'NON_STRIKER') mesh.name = 'nonStrikerMesh'
    playersGroup.add(mesh)
  })

  // 2 Umpires
  UMPIRES.forEach((u) => {
    const mesh = buildPlayerMesh({ team: 'UMP', role: u.role })
    mesh.position.set(...u.pos)
    mesh.lookAt(0, 0, -10)
    mesh.userData = { ...u, team: 'UMP' }
    if (u.role === 'UMPIRE_MAIN') mesh.name = 'umpireMainMesh'
    playersGroup.add(mesh)
  })

  // Cricket ball at bowler's end
  const ballGeo = new THREE.SphereGeometry(0.045, 12, 12)
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 })
  const ball = new THREE.Mesh(ballGeo, ballMat)
  ball.position.set(0.6, 1.15, 14.3)
  ball.castShadow = true
  ball.name = 'cricketBall'
  playersGroup.add(ball)

  return playersGroup
}
