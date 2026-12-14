import { useEffect, useState } from 'react'
import { CAMERA_PRESETS, MOMENT_PRESETS, PLAYER_CAREER_STATS, PLAYING_XI } from '../game/cricketConstants.js'
import { DELIVERY_TYPES, SHOT_TYPES } from '../game/cricketEngine.js'
import { MCG_2022_BALLS } from '../game/authenticMatchData.js'

const panelStyle = {
  background: 'rgba(9, 17, 30, 0.86)',
  backdropFilter: 'blur(10px)',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  borderRadius: '10px',
  boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
}

const btnStyle = (active = false, bg = '#2563eb') => ({
  padding: '6px 10px',
  borderRadius: 6,
  border: '1px solid rgba(255,255,255,0.16)',
  background: active ? bg : 'rgba(30, 41, 59, 0.78)',
  color: '#fff',
  fontSize: 12,
  fontWeight: active ? 700 : 500,
  cursor: 'pointer',
})

function TeamFlag({ team = 'IND' }) {
  if (team === 'IND') {
    return (
      <svg width="24" height="16" viewBox="0 0 24 16" style={{ borderRadius: 2, flexShrink: 0, border: '1px solid rgba(255,255,255,0.35)' }}>
        <rect width="24" height="5.3" y="0" fill="#f97316" />
        <rect width="24" height="5.4" y="5.3" fill="#ffffff" />
        <rect width="24" height="5.3" y="10.7" fill="#16a34a" />
        <circle cx="12" cy="8" r="2.1" fill="none" stroke="#1d4ed8" strokeWidth="0.9" />
      </svg>
    )
  }
  return (
    <svg width="24" height="16" viewBox="0 0 24 16" style={{ borderRadius: 2, flexShrink: 0, border: '1px solid rgba(255,255,255,0.35)' }}>
      <rect width="6" height="16" x="0" fill="#ffffff" />
      <rect width="18" height="16" x="6" fill="#15803d" />
      <circle cx="15" cy="8" r="3.6" fill="#ffffff" />
      <circle cx="16.2" cy="7.3" r="3" fill="#15803d" />
    </svg>
  )
}

function PlayerAvatar({ team = 'IND', code = 'V-18', size = 56 }) {
  const bg = team === 'IND' ? '#1d4ed8' : '#15803d'
  const accent = team === 'IND' ? '#fb923c' : '#facc15'
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" style={{ borderRadius: 10, background: '#0f172a', border: `2px solid ${accent}`, flexShrink: 0 }}>
      <rect x="14" y="38" width="36" height="24" rx="8" fill={bg} />
      <circle cx="32" cy="24" r="11" fill="#d99b72" />
      <path d="M21 21 C21 12, 43 12, 43 21 Z" fill={bg} />
      <rect x="20" y="19" width="24" height="3" fill={accent} />
      <circle cx="28" cy="24" r="1.4" fill="#111827" />
      <circle cx="36" cy="24" r="1.4" fill="#111827" />
      <text x="32" y="54" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="bold" fontFamily="system-ui">
        {code}
      </text>
    </svg>
  )
}

export default function ScoreboardHUD({
  moment,
  onSelectMoment,
  cameraPreset,
  onSelectCamera,
  hudVisible,
  onToggleHud,
  deliveryType,
  onSelectDelivery,
  onBowl,
  onShot,
  onReplay,
  playbackSpeed,
  onChangeSpeed,
  statusText,
  hasReplay,
  viewMode,
  onToggleViewMode,
  storyIndex,
  storyTotal,
  onPlayNextRealBall,
  autoPlayStory,
  onToggleAutoPlay,
  ttsEnabled,
  onToggleTTS,
  subtitle,
  celebration,
  cinemaMode,
  onToggleCinemaMode,
  mysteryMode,
  onToggleMysteryMode,
  deviceMode,
  onChangeDeviceMode,
  telemetry,
  onUploadMatchJSON,
  inningsList,
  activeInningIdx,
  onSelectInning,
  splitView,
  onToggleSplitView,
  spotlightPlayer,
  onToggleSpotlight,
  onTriggerRunOut,
  showLineup,
  onToggleLineup,
  onPlayOver,
  matchPhase,
  onSelectPhase,
  wagonShots,
  showWagon,
  onToggleWagon,
  showDRS,
  onToggleDRS,
  partnership,
  onLoadFull40Over,
  storyBalls,
  isPlayingMatch,
  onTogglePlayPause,
  autoProducer,
  onToggleAutoProducer,
  producerShot,
  producerAlerts,
  showProducerDiag,
  onToggleProducerDiag,
}) {
  const [showScript, setShowScript] = useState(false)
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }))
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const isCompact = viewport.w < 768 || viewport.h < 560
  const isLandscapeMobile = viewport.w >= 560 && viewport.h < 560
  const isMobile = deviceMode === 'mobile' ? true : deviceMode === 'laptop' ? false : isCompact
  if (!hudVisible) {
    return (
      <button
        onClick={onToggleHud}
        style={{
          position: 'fixed',
          bottom: 16,
          right: 16,
          padding: '8px 14px',
          background: 'rgba(15, 23, 42, 0.75)',
          color: '#cbd5e1',
          border: '1px solid rgba(255,255,255,0.18)',
          borderRadius: 8,
          cursor: 'pointer',
          fontSize: 12,
        }}
      >
        Show HUD (H)
      </button>
    )
  }

  const runsNeeded = Math.max(0, moment.target - moment.runs)
  const batColor = moment.battingTeam === 'IND' ? '#2563eb' : '#16a34a'
  const rrr = moment.ballsLeft > 0 ? (runsNeeded / moment.ballsLeft) * 6 : 0
  const batPressurePct = runsNeeded === 0 ? 5 : Math.min(95, Math.max(15, Math.round(rrr * 4.5)))
  const bowlPressurePct = 100 - batPressurePct

  return (
    <>
      {/* Master Play / Pause 40-Over Match Manager Button (always accessible on Mobile & Desktop) */}
      <div
        style={{
          position: 'fixed',
          top: isMobile ? 10 : 14,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 30,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <button
          onClick={onTogglePlayPause}
          style={{
            padding: isMobile ? '8px 14px' : '8px 18px',
            borderRadius: 999,
            border: '2px solid rgba(255,255,255,0.35)',
            background: isPlayingMatch
              ? 'linear-gradient(135deg, #dc2626, #991b1b)'
              : 'linear-gradient(135deg, #16a34a, #15803d)',
            color: '#fff',
            fontSize: isMobile ? 12 : 13,
            fontWeight: 800,
            cursor: 'pointer',
            boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
          }}
        >
          {isPlayingMatch ? '⏸ Pause Match' : '▶ Play 40-Over Match'}
        </button>
        {isMobile && !cinemaMode && (
          <button
            onClick={() => setMobileMenuOpen((o) => !o)}
            style={{
              ...btnStyle(mobileMenuOpen, '#2563eb'),
              borderRadius: 999,
              padding: '8px 12px',
            }}
          >
            {mobileMenuOpen ? '✕ Close' : '☰ Controls'}
          </button>
        )}
      </div>

      {/* Top Studio Bar + Left Control Bar in one non-overlapping flex column */}
      {!cinemaMode && (!isMobile || mobileMenuOpen) ? (
        <div
          style={{
            position: 'fixed',
            top: isMobile ? 52 : 56,
            left: isMobile ? 8 : 14,
            right: isMobile ? 8 : 14,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 8,
            pointerEvents: 'none',
            zIndex: 20,
          }}
        >
          <div
            style={{
              width: '100%',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <div style={{ ...panelStyle, padding: '8px 12px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, pointerEvents: 'auto' }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: '#fbbf24', letterSpacing: 0.6 }}>
                MOMENT PRESET
              </span>
              <select
                value={moment.id}
                onChange={(e) => onSelectMoment(e.target.value)}
                style={{
                  background: '#0f172a',
                  color: '#f8fafc',
                  border: '1px solid rgba(255,255,255,0.2)',
                  borderRadius: 6,
                  padding: '5px 10px',
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                {MOMENT_PRESETS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
              <span style={{ fontSize: 12, color: '#94a3b8' }}>{moment.venue}</span>
              <label
                style={{
                  ...btnStyle(true, '#059669'),
                  display: 'inline-block',
                  marginLeft: 4,
                }}
                title="Upload any Cricsheet 40-over Match JSON"
              >
                Load Match JSON
                <input
                  type="file"
                  accept=".json"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) onUploadMatchJSON?.(file)
                    e.target.value = ''
                  }}
                />
              </label>
              <button
                onClick={onLoadFull40Over}
                style={btnStyle(true, '#7c3aed')}
                title="Load all 40 overs (240+ balls) of IND vs PAK MCG 2022"
              >
                Full 40-Over MCG 2022
              </button>
              {inningsList && inningsList.length > 1 && (
                <div style={{ display: 'flex', gap: 4 }}>
                  {inningsList.map((inn, idx) => (
                    <button
                      key={idx}
                      onClick={() => onSelectInning?.(idx)}
                      style={btnStyle(idx === activeInningIdx, '#7c3aed')}
                    >
                      Inn {idx + 1} ({inn.battingTeam})
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div style={{ ...panelStyle, padding: '6px 10px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, pointerEvents: 'auto' }}>
              <button
                onClick={onToggleCinemaMode}
                style={btnStyle(true, '#dc2626')}
              >
                Cinema Video Mode (V)
              </button>
              <button
                onClick={onChangeDeviceMode}
                style={btnStyle(deviceMode !== 'auto', '#0284c7')}
                title="Switch UI layout between Laptop 16:9, Mobile 9:16, or Auto"
              >
                {deviceMode === 'laptop' ? '💻 Laptop 16:9' : deviceMode === 'mobile' ? '📱 Mobile 9:16' : '🖥️ Auto UI'}
              </button>
              <button
                onClick={onToggleAutoProducer}
                style={btnStyle(autoProducer, '#059669')}
                title="Gen-2026 Smart Auto-Manager: dynamically rotates 6+ camera angles & auto-triggers Wagon Wheel / XI / DRS panels"
              >
                {autoProducer ? '🎬 Auto-Manager: ON' : '🎬 Auto-Manager: OFF'}
              </button>
              <button
                onClick={onToggleProducerDiag}
                style={btnStyle(showProducerDiag, producerAlerts?.length > 0 ? '#d97706' : '#0f766e')}
                title="Manager Self-Diagnostics: reports missing assets, voices, speed, or layout tips"
              >
                🩺 Report ({producerAlerts?.length || 0})
              </button>
              <button
                onClick={onToggleMysteryMode}
                style={btnStyle(mysteryMode, '#7c3aed')}
                title="Hide match name & year from broadcast display so viewers guess the match!"
              >
                {mysteryMode ? '🎭 Mystery Quiz: ON' : '🎭 Mystery Quiz'}
              </button>
              {viewMode === '3d' && (
                <button
                  onClick={onToggleSplitView}
                  style={btnStyle(splitView, '#f59e0b')}
                >
                  {splitView ? 'Split 3-View: ON (T)' : 'Split 3-View (T)'}
                </button>
              )}
              <button
                onClick={onToggleViewMode}
                style={btnStyle(true, viewMode === '2d' ? '#f59e0b' : '#0ea5e9')}
              >
                {viewMode === '3d' ? 'Switch to 2D Sample' : 'Switch to 3D Stadium'}
              </button>
              {viewMode === '3d' && Object.values(CAMERA_PRESETS).map((cam) => (
                <button
                  key={cam.id}
                  onClick={() => onSelectCamera(cam.id)}
                  style={btnStyle(cam.id === cameraPreset)}
                >
                  {cam.label}
                </button>
              ))}
              <button onClick={onToggleHud} style={btnStyle(false)}>
                Hide HUD (H)
              </button>
            </div>
          </div>

          {/* Live Commentary & Action Control Bar (sits cleanly below Top Bar) */}
          <div
            style={{
              ...panelStyle,
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              width: 310,
              maxWidth: '90vw',
              maxHeight: '54vh',
              overflowY: 'auto',
              pointerEvents: 'auto',
            }}
          >
        <div style={{ fontSize: 12, fontWeight: 700, color: '#38bdf8' }}>
          {statusText || 'Ready — Press Enter or Click Bowl'}
        </div>

        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <select
            value={deliveryType}
            onChange={(e) => onSelectDelivery(e.target.value)}
            style={{
              flex: 1,
              background: '#0f172a',
              color: '#f8fafc',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: 6,
              padding: '5px 8px',
              fontSize: 12,
            }}
          >
            {Object.values(DELIVERY_TYPES).map((d) => (
              <option key={d.id} value={d.id}>{d.label}</option>
            ))}
          </select>
          <button onClick={onBowl} style={btnStyle(true, '#16a34a')}>
            Bowl (Enter)
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {Object.values(SHOT_TYPES).map((s) => (
            <button key={s.id} onClick={() => onShot(s.id)} style={btnStyle(false)}>
              {s.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 6, alignItems: 'center', borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 8 }}>
          <button
            onClick={onReplay}
            disabled={!hasReplay}
            style={{ ...btnStyle(hasReplay, '#f59e0b'), opacity: hasReplay ? 1 : 0.45, flex: 1 }}
          >
            Replay Last Ball
          </button>
          {[0.3, 0.5, 1].map((spd) => (
            <button key={spd} onClick={() => onChangeSpeed(spd)} style={btnStyle(playbackSpeed === spd, '#7c3aed')}>
              {spd}x
            </button>
          ))}
        </div>

        {/* Authentic MCG 2022 Story + Multi-Voice TTS */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: '#fbbf24', fontWeight: 700 }}>
            <span>AUTHENTIC MCG 2022 STORY</span>
            <span>Ball {Math.min(storyIndex, storyTotal)}/{storyTotal}</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            <button
              onClick={onPlayNextRealBall}
              disabled={storyIndex >= storyTotal}
              style={{ ...btnStyle(true, '#0ea5e9'), flex: 1, opacity: storyIndex >= storyTotal ? 0.45 : 1 }}
            >
              Play Real Ball (N)
            </button>
            <button onClick={onToggleAutoPlay} style={btnStyle(autoPlayStory, '#16a34a')}>
              {autoPlayStory ? 'Auto: ON' : 'Auto: OFF'}
            </button>
            <button onClick={onToggleTTS} style={btnStyle(ttsEnabled, '#ec4899')}>
              {ttsEnabled ? 'TTS: ON' : 'TTS: OFF'}
            </button>
            <button onClick={() => setShowScript((s) => !s)} style={btnStyle(showScript, '#6366f1')}>
              Script
            </button>
            <button onClick={onToggleSpotlight} style={btnStyle(Boolean(spotlightPlayer), '#0ea5e9')}>
              Player Stats (P)
            </button>
            <button onClick={onToggleLineup} style={btnStyle(showLineup, '#10b981')}>
              Playing XI (L)
            </button>
            <button onClick={onTriggerRunOut} style={btnStyle(true, '#dc2626')}>
              Run-Out Drama (R)
            </button>
            <button onClick={() => onPlayOver?.(1)} style={btnStyle(false, '#0ea5e9')}>
              Play 1st Over
            </button>
            <button onClick={() => onPlayOver?.(19)} style={btnStyle(false, '#0ea5e9')}>
              Play 19th Over
            </button>
            <button onClick={() => onPlayOver?.(20)} style={btnStyle(false, '#0ea5e9')}>
              Play 20th Over
            </button>
            <button onClick={onToggleWagon} style={btnStyle(showWagon, '#8b5cf6')}>
              Wagon Wheel
            </button>
            <button onClick={onToggleDRS} style={btnStyle(showDRS, '#e11d48')}>
              DRS Hawk-Eye
            </button>
          </div>

          {/* 5-Stage Full Match Event Flow (3.5 Hour Real Match Structure) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 8 }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: '#38bdf8', letterSpacing: 0.6 }}>
              FULL MATCH EVENT FLOW
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {[
                { id: 'PRE_MATCH', label: '1. Toss & XI' },
                { id: 'INNINGS_1', label: '2. PAK Inn (159/8)' },
                { id: 'INNINGS_BREAK', label: '3. Break' },
                { id: 'INNINGS_2', label: '4. IND Chase' },
                { id: 'CELEBRATION', label: '5. 🏆 Trophy' },
              ].map((ph) => (
                <button
                  key={ph.id}
                  onClick={() => onSelectPhase?.(ph.id)}
                  style={{ ...btnStyle(matchPhase === ph.id, '#f59e0b'), fontSize: 11, padding: '4px 7px' }}
                >
                  {ph.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        </div>
      </div>
      ) : cinemaMode ? (
        <div style={{ position: 'fixed', top: 12, right: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ ...panelStyle, padding: '4px 10px', fontSize: 11, fontWeight: 800, color: '#ef4444', letterSpacing: 0.8 }}>
            ● LIVE
          </div>
          <button onClick={onToggleCinemaMode} style={{ ...btnStyle(false), opacity: 0.75, fontSize: 11 }}>
            Exit (V)
          </button>
        </div>
      ) : null}

      {/* 3-Panel Split-Screen Dividers & Labels */}
      {viewMode === '3d' && splitView && (
        <div style={{ position: 'fixed', inset: 0, display: 'flex', pointerEvents: 'none' }}>
          {['1. BOWLER CAM', '2. BATSMAN CAM', '3. OUTCOME / CROWD'].map((lbl, idx) => (
            <div
              key={lbl}
              style={{
                flex: 1,
                borderRight: idx < 2 ? '2px solid rgba(255, 255, 255, 0.35)' : 'none',
                position: 'relative',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  bottom: 145,
                  left: 12,
                  ...panelStyle,
                  padding: '4px 10px',
                  fontSize: 11,
                  fontWeight: 800,
                  color: '#fbbf24',
                }}
              >
                {lbl}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Full Playing XI Broadcast Lineup Overlay */}
      {showLineup && (
        <div
          style={{
            position: 'fixed',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            ...panelStyle,
            padding: 18,
            width: 660,
            maxWidth: '94vw',
            maxHeight: '78vh',
            overflowY: 'auto',
            zIndex: 25,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span style={{ fontSize: 15, fontWeight: 900, color: '#fbbf24', letterSpacing: 0.8 }}>
              REGISTERED SQUADS (15 EACH: XI + BENCH) • IND vs PAK
            </span>
            <button onClick={onToggleLineup} style={btnStyle(false)}>Close (L)</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            {(['IND', 'PAK']).map((teamKey) => (
              <div key={teamKey} style={{ background: 'rgba(15,23,42,0.75)', borderRadius: 10, padding: 10, borderTop: `4px solid ${teamKey === 'IND' ? '#2563eb' : '#16a34a'}` }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#fff', marginBottom: 8 }}>
                  {teamKey === 'IND' ? '🇮🇳 INDIA SQUAD (15)' : '🇵🇰 PAKISTAN SQUAD (15)'}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {PLAYING_XI[teamKey].map((pl, idx) => (
                    <div
                      key={pl.code}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '4px 6px',
                        borderRadius: 6,
                        background: pl.status === 'BENCH' ? 'rgba(15,23,42,0.55)' : 'rgba(30,41,59,0.75)',
                        opacity: pl.status === 'BENCH' ? 0.78 : 1,
                      }}
                    >
                      <PlayerAvatar team={teamKey} code={pl.code} size={28} />
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#f8fafc', flex: 1 }}>
                        {idx + 1}. {pl.name}
                      </span>
                      <span style={{ fontSize: 9, fontWeight: 800, padding: '2px 5px', borderRadius: 4, background: pl.status === 'PLAYING' ? '#059669' : '#475569', color: '#fff' }}>
                        {pl.status}
                      </span>
                      <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 4, background: '#334155', color: '#fde047' }}>
                        {pl.role}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Victory Trophy Ceremony Overlay */}
      {matchPhase === 'CELEBRATION' && (
        <div
          style={{
            position: 'fixed',
            top: '26%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            ...panelStyle,
            padding: '18px 34px',
            textAlign: 'center',
            border: '2px solid #fbbf24',
            background: 'linear-gradient(135deg, rgba(29,78,216,0.92), rgba(9,17,30,0.95))',
            pointerEvents: 'none',
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 800, color: '#fbbf24', letterSpacing: 1.5 }}>
            🏆 POST-MATCH PRESENTATION • {mysteryMode ? 'MYSTERY MATCH' : 'MCG 2022'}
          </div>
          <div style={{ fontSize: 30, fontWeight: 900, color: '#ffffff', marginTop: 4 }}>
            INDIA WON BY 4 WICKETS!
          </div>
          <div style={{ fontSize: 14, color: '#fde047', marginTop: 6, fontWeight: 700 }}>
            PLAYER OF THE MATCH: VIRAT KOHLI (82* OFF 53 BALLS)
          </div>
        </div>
      )}

      {/* TV Broadcast Player Career Stats Card (Spotlight Walk-on) */}
      {spotlightPlayer && PLAYER_CAREER_STATS[spotlightPlayer] && (() => {
        const st = PLAYER_CAREER_STATS[spotlightPlayer]
        return (
          <div
            style={{
              position: 'fixed',
              bottom: 140,
              right: 24,
              ...panelStyle,
              padding: '14px 18px',
              width: 340,
              borderLeft: `5px solid ${st.team === 'IND' ? '#2563eb' : '#16a34a'}`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
              <PlayerAvatar team={st.team} code={st.code.replace('IND ', '').replace('PAK ', '')} size={60} />
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#fbbf24', letterSpacing: 0.8 }}>
                  {st.code} • AGE {st.age.toUpperCase()}
                </div>
                <div style={{ fontSize: 20, fontWeight: 900, color: '#fff', marginTop: 2 }}>
                  {st.fullName}
                </div>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>
                  {st.role}
                </div>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, background: 'rgba(15,23,42,0.85)', padding: 8, borderRadius: 8, marginBottom: 8, textAlign: 'center' }}>
              <div>
                <div style={{ fontSize: 9, color: '#94a3b8' }}>TESTS</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#f8fafc' }}>{st.tests}</div>
              </div>
              <div>
                <div style={{ fontSize: 9, color: '#94a3b8' }}>ODIs</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#f8fafc' }}>{st.odis}</div>
              </div>
              <div>
                <div style={{ fontSize: 9, color: '#94a3b8' }}>T20Is</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#f8fafc' }}>{st.t20is}</div>
              </div>
              <div>
                <div style={{ fontSize: 9, color: '#94a3b8' }}>{st.leagueLabel}</div>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#fbbf24' }}>{st.leagueMatches}</div>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, background: 'rgba(15,23,42,0.75)', padding: 8, borderRadius: 8 }}>
              <div>
                <div style={{ fontSize: 10, color: '#94a3b8' }}>{st.stat1Label}</div>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#38bdf8' }}>{st.stat1Value}</div>
              </div>
              <div>
                <div style={{ fontSize: 10, color: '#94a3b8' }}>{st.stat2Label}</div>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#4ade80' }}>{st.stat2Value}</div>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Wagon Wheel Shot Arc Overlay */}
      {showWagon && (
        <div style={{ position: 'fixed', top: 140, right: 20, ...panelStyle, padding: 12, width: 220, textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: '#fbbf24' }}>WAGON WHEEL</span>
            <button onClick={onToggleWagon} style={{ ...btnStyle(false), padding: '2px 6px', fontSize: 10 }}>X</button>
          </div>
          <svg width="180" height="180" viewBox="-90 -90 180 180" style={{ background: '#14532d', borderRadius: '50%', border: '2px solid #f59e0b' }}>
            <circle cx="0" cy="0" r="45" fill="none" stroke="rgba(255,255,255,0.35)" strokeDasharray="4 3" />
            <rect x="-5" y="-18" width="10" height="36" fill="#d4b483" />
            {(wagonShots || []).map((ws, i) => {
              const color = ws.runs >= 6 ? '#facc15' : ws.runs >= 4 ? '#38bdf8' : '#4ade80'
              const len = ws.runs >= 6 ? 86 : ws.runs >= 4 ? 82 : 42 + ws.runs * 10
              const mag = Math.hypot(ws.vx, ws.vz) || 1
              const tx = (ws.vx / mag) * len
              const ty = (ws.vz / mag) * len
              return <line key={i} x1="0" y1="0" x2={tx} y2={ty} stroke={color} strokeWidth="2.5" strokeLinecap="round" />
            })}
          </svg>
          <div style={{ fontSize: 10, color: '#cbd5e1', marginTop: 6 }}>
            🟡 6s • 🔵 4s • 🟢 1-3 Runs
          </div>
        </div>
      )}

      {/* DRS / Hawk-Eye Ball-Tracking Screen */}
      {showDRS && (
        <div style={{ position: 'fixed', top: 140, right: 20, ...panelStyle, padding: 14, width: 270, borderLeft: '4px solid #e11d48' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 900, color: '#fb7185' }}>📺 DRS • BALL TRACKING</span>
            <button onClick={onToggleDRS} style={{ ...btnStyle(false), padding: '2px 6px', fontSize: 10 }}>X</button>
          </div>
          <svg width="240" height="100" viewBox="0 0 240 100" style={{ background: '#0f172a', borderRadius: 8, marginBottom: 8 }}>
            <rect x="20" y="75" width="200" height="12" fill="#c9a977" />
            {[188, 196, 204].map((sx) => (
              <rect key={sx} x={sx} y="32" width="4" height="44" fill="#ef4444" />
            ))}
            <path d="M 28 24 Q 115 88 196 46" fill="none" stroke="#38bdf8" strokeWidth="3" strokeDasharray="5 3" />
            <circle cx="115" cy="76" r="5" fill="#fbbf24" />
            <circle cx="196" cy="46" r="5" fill="#ef4444" />
          </svg>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11, fontWeight: 700 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#94a3b8' }}>PITCHING</span>
              <span style={{ color: '#4ade80' }}>IN LINE</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#94a3b8' }}>IMPACT</span>
              <span style={{ color: '#4ade80' }}>IN LINE</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#94a3b8' }}>WICKETS</span>
              <span style={{ color: '#ef4444' }}>HITTING STUMPS</span>
            </div>
          </div>
        </div>
      )}

      {/* TV Broadcast Corner-Docked Telemetry Stack (Top-Left in Cinema Mode, Top-Right in Studio Mode) */}
      {(telemetry || partnership) && (
        <div
          style={(cinemaMode || isLandscapeMobile) ? {
            position: 'fixed',
            top: 14,
            left: 14,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 5,
            pointerEvents: 'none',
            zIndex: 18,
          } : {
            position: 'fixed',
            top: isMobile ? 102 : 106,
            right: isMobile ? 8 : 14,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: 5,
            maxWidth: '46vw',
            pointerEvents: 'none',
            zIndex: 18,
          }}
        >
          {autoProducer && producerShot && (
            <div style={{ ...panelStyle, padding: '5px 10px', fontSize: 10, fontWeight: 800, color: '#34d399', letterSpacing: 0.5 }}>
              🎬 {producerShot}
            </div>
          )}
          {moment?.striker && (
            <div style={{ ...panelStyle, padding: '6px 12px', fontSize: 11, fontWeight: 800, color: '#fde047' }}>
              🏏 {moment.striker.name}: {moment.striker.runs}({moment.striker.balls}) • ⚾ {moment.bowler?.name}: {moment.bowler?.overs}
            </div>
          )}
          {partnership && (
            <div style={{ ...panelStyle, padding: '6px 12px', fontSize: 12, fontWeight: 800, color: '#4ade80' }}>
              🤝 PARTNERSHIP: {partnership.runs} ({partnership.balls})
            </div>
          )}
          {telemetry?.speedKmh && (
            <div style={{ ...panelStyle, padding: '6px 14px', fontSize: 13, fontWeight: 800, color: '#38bdf8' }}>
              ⚡ {telemetry.speedKmh} KM/H
            </div>
          )}
          {telemetry?.length && (
            <div style={{ ...panelStyle, padding: '6px 14px', fontSize: 12, fontWeight: 700, color: '#e2e8f0' }}>
              🎯 {telemetry.length} • {telemetry.line} • {telemetry.swing}
            </div>
          )}
          {telemetry?.shotZone && (
            <div style={{ ...panelStyle, padding: '6px 14px', fontSize: 12, fontWeight: 800, color: '#f472b6' }}>
              🏏 {telemetry.shotZone}
            </div>
          )}
          {telemetry?.distanceM && (
            <div style={{ ...panelStyle, padding: '6px 14px', fontSize: 13, fontWeight: 800, color: '#fbbf24' }}>
              🚀 SIX DISTANCE: {telemetry.distanceM}M
            </div>
          )}
        </div>
      )}

      {/* Live Broadcast Circle-Ray Shot Radar Graph (Bottom-Right Corner) */}
      {(wagonShots?.length > 0 || telemetry?.shotZone) && (
        <div
          style={{
            position: 'fixed',
            bottom: isMobile ? 124 : 18,
            right: isMobile ? 8 : 16,
            ...panelStyle,
            padding: isMobile ? 6 : 8,
            borderRadius: 12,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 3,
            pointerEvents: 'none',
            zIndex: 18,
          }}
        >
          <span style={{ fontSize: 9, fontWeight: 800, color: '#38bdf8', letterSpacing: 0.7 }}>
            SHOT RADAR
          </span>
          <svg width={isMobile ? 76 : 96} height={isMobile ? 76 : 96} viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="45" fill="rgba(6, 78, 59, 0.55)" stroke="#f59e0b" strokeWidth="1.6" />
            <circle cx="50" cy="50" r="24" fill="none" stroke="rgba(226,232,240,0.35)" strokeWidth="0.9" strokeDasharray="3 2" />
            <rect x="48" y="40" width="4" height="20" rx="1" fill="#d97706" opacity="0.85" />
            {(wagonShots || []).slice(-10).map((s, idx, arr) => {
              const isLast = idx === arr.length - 1
              const ang = ((s.angleDeg ?? (idx * 37)) * Math.PI) / 180
              const dist = s.runs >= 6 ? 47 : s.runs === 4 ? 44 : Math.max(18, Math.min(36, (s.runs || 1) * 12))
              const x2 = 50 + Math.sin(ang) * dist
              const y2 = 50 - Math.cos(ang) * dist
              const col = s.runs >= 6 ? '#fbbf24' : s.runs === 4 ? '#38bdf8' : '#4ade80'
              return (
                <g key={idx}>
                  <line
                    x1="50"
                    y1="50"
                    x2={x2}
                    y2={y2}
                    stroke={col}
                    strokeWidth={isLast ? 2.6 : 1.1}
                    strokeOpacity={isLast ? 1 : 0.45}
                    strokeLinecap="round"
                  />
                  {isLast && (
                    <>
                      <circle cx={x2} cy={y2} r="4.5" fill={col} opacity="0.9" />
                      <circle cx={x2} cy={y2} r="8.5" fill="none" stroke={col} strokeWidth="1.4" opacity="0.55" />
                    </>
                  )}
                </g>
              )
            })}
          </svg>
        </div>
      )}

      {/* Big Broadcast Celebration Flash (SIX / WICKET / WIN) */}
      {celebration && (
        <div
          style={{
            position: 'fixed',
            top: '22%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            padding: '14px 36px',
            borderRadius: 14,
            background: celebration.bg || 'linear-gradient(135deg, #f59e0b, #dc2626)',
            color: '#fff',
            fontSize: 34,
            fontWeight: 900,
            letterSpacing: 1.5,
            boxShadow: '0 16px 50px rgba(0,0,0,0.65)',
            border: '2px solid rgba(255,255,255,0.45)',
            pointerEvents: 'none',
          }}
        >
          {celebration.text}
        </div>
      )}

      {showProducerDiag && (
        <div
          style={{
            position: 'fixed',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            ...panelStyle,
            padding: 18,
            width: 460,
            maxWidth: '92vw',
            zIndex: 28,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 14, fontWeight: 900, color: '#34d399', letterSpacing: 0.6 }}>
              🎬 AUTO-MANAGER LIVE DIAGNOSTICS
            </span>
            <button onClick={onToggleProducerDiag} style={btnStyle(false)}>Close</button>
          </div>
          {producerAlerts?.length > 0 ? (
            <ul style={{ margin: 0, paddingLeft: 18, color: '#fde047', fontSize: 12, lineHeight: 1.6 }}>
              {producerAlerts.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          ) : (
            <div style={{ color: '#4ade80', fontSize: 13, fontWeight: 700 }}>
              ✅ All Broadcast Systems, Camera Angles, Hindi TTS & Character Sheets are 100% healthy!
            </div>
          )}
        </div>
      )}

      {/* Full MCG 2022 Story Script Modal */}
      {showScript && (
        <div
          style={{
            position: 'fixed',
            top: 70,
            right: 14,
            bottom: 110,
            width: 420,
            maxWidth: '92vw',
            ...panelStyle,
            padding: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            zIndex: 20,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: '#fbbf24' }}>
              MATCH STORY SCRIPT ({(storyBalls || MCG_2022_BALLS).length} SCENES)
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                onClick={() => {
                  const list = storyBalls || MCG_2022_BALLS
                  const md = list.map((b, i) =>
                    `### Scene ${i + 1} (${b.overBall}) ${b.bowler} -> ${b.batter} [${b.tag}]\n- Commentator: ${b.commentatorTTS}\n- Players: ${b.playerTTS}\n- Crowd: ${b.crowdTTS}\n`
                  ).join('\n')
                  const blob = new Blob([md], { type: 'text/markdown' })
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = 'match_script.md'
                  a.click()
                  URL.revokeObjectURL(url)
                }}
                style={btnStyle(true, '#059669')}
              >
                Download .md
              </button>
              <button onClick={() => setShowScript(false)} style={btnStyle(false)}>Close</button>
            </div>
          </div>
          <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingRight: 4 }}>
            {(storyBalls || MCG_2022_BALLS).map((b, i) => {
              const isCurrent = i === storyIndex - 1
              return (
                <div
                  key={b.overBall}
                  style={{
                    padding: 10,
                    borderRadius: 8,
                    background: isCurrent ? 'rgba(37, 99, 235, 0.35)' : 'rgba(15, 23, 42, 0.75)',
                    border: isCurrent ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.1)',
                    fontSize: 12,
                    lineHeight: 1.45,
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#fbbf24', marginBottom: 4 }}>
                    Scene {i + 1} • {b.overBall} ({b.bowler} → {b.batter}) • [{b.tag}]
                  </div>
                  <div style={{ color: '#f8fafc' }}>🎙️ {b.commentatorTTS}</div>
                  <div style={{ color: '#fde047', marginTop: 3 }}>🏏 {b.playerTTS}</div>
                  <div style={{ color: '#86efac', marginTop: 3 }}>📣 {b.crowdTTS}</div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* On-screen commentary text intentionally hidden for clean broadcast video */}

      {/* Live Match Pressure & Momentum Meter */}
      <div
        style={{
          position: 'fixed',
          bottom: isLandscapeMobile ? 64 : isMobile ? 92 : 118,
          left: '50%',
          transform: 'translateX(-50%)',
          ...panelStyle,
          padding: '4px 10px',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          width: isLandscapeMobile ? '58vw' : isMobile ? '94vw' : 440,
          maxWidth: '94vw',
        }}
      >
        <span style={{ fontSize: isMobile ? 9 : 10, fontWeight: 800, color: '#60a5fa', whiteSpace: 'nowrap' }}>
          {moment.battingTeam} {batPressurePct}%
        </span>
        <div style={{ flex: 1, height: 6, borderRadius: 4, background: '#16a34a', overflow: 'hidden' }}>
          <div style={{ width: `${batPressurePct}%`, height: '100%', background: '#2563eb', transition: 'width 0.5s ease' }} />
        </div>
        <span style={{ fontSize: isMobile ? 9 : 10, fontWeight: 800, color: '#4ade80', whiteSpace: 'nowrap' }}>
          {moment.bowlingTeam} {bowlPressurePct}%
        </span>
      </div>

      {/* Live Hindi Commentary Lower-Third Ticker (Bottom-Left on Desktop, Bottom-Center on Mobile) */}
      {subtitle?.text && (
        <div
          style={{
            position: 'fixed',
            bottom: isMobile ? 128 : 134,
            left: isMobile ? '50%' : 16,
            transform: isMobile ? 'translateX(-50%)' : 'none',
            zIndex: 23,
            pointerEvents: 'none',
            background: 'rgba(9, 17, 30, 0.9)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(251, 191, 36, 0.45)',
            borderRadius: 10,
            padding: isMobile ? '5px 12px' : '7px 14px',
            color: '#f8fafc',
            fontSize: isMobile ? 12 : 14,
            fontWeight: 700,
            lineHeight: 1.35,
            textAlign: isMobile ? 'center' : 'left',
            maxWidth: isMobile ? '94vw' : '460px',
            boxShadow: '0 8px 24px rgba(0,0,0,0.55)',
          }}
        >
          <span style={{ color: '#fbbf24', marginRight: 8, fontSize: isMobile ? 10 : 12, fontWeight: 800 }}>
            {subtitle.label || '🎙️ LIVE'}:
          </span>
          <span>{subtitle.text}</span>
        </div>
      )}

      {mysteryMode && (
        <div
          style={{
            position: 'fixed',
            top: cinemaMode ? 52 : 10,
            left: cinemaMode ? '50%' : 14,
            transform: cinemaMode ? 'translateX(-50%)' : 'none',
            zIndex: 24,
            pointerEvents: 'none',
            background: 'linear-gradient(90deg, rgba(109,40,217,0.94), rgba(30,41,59,0.94))',
            border: '1px solid rgba(196,181,253,0.45)',
            borderRadius: 999,
            padding: isMobile ? '4px 12px' : '5px 16px',
            color: '#f8fafc',
            fontSize: isMobile ? 10 : 12,
            fontWeight: 700,
            letterSpacing: 0.4,
            boxShadow: '0 6px 20px rgba(0,0,0,0.45)',
            whiteSpace: 'nowrap',
            maxWidth: cinemaMode ? '94vw' : '42vw',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          ❓ GUESS THIS MATCH! • बताओ दोस्तों, यह कौन सा मैच है? कब हुआ था और आगे क्या होगा?
        </div>
      )}

      {/* Bottom Broadcast TV Scoreboard (Responsive for 9:16 Mobile & 16:9 Desktop) */}
      <div
        style={{
          position: 'fixed',
          bottom: isMobile ? 10 : 18,
          left: '50%',
          transform: 'translateX(-50%)',
          ...panelStyle,
          display: 'flex',
          flexWrap: isMobile ? 'wrap' : 'nowrap',
          alignItems: 'stretch',
          overflow: 'hidden',
          width: isMobile ? '96vw' : 'auto',
          minWidth: isMobile ? 0 : 680,
          maxWidth: '96vw',
        }}
      >
        <div
          style={{
            background: batColor,
            padding: isMobile ? '6px 10px' : '10px 18px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            minWidth: isMobile ? 105 : 140,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: isMobile ? 10 : 11, fontWeight: 700, opacity: 0.95 }}>
            <TeamFlag team={moment.battingTeam} />
            <span>{moment.battingTeam} vs {moment.bowlingTeam}</span>
            <TeamFlag team={moment.bowlingTeam} />
          </div>
          <div style={{ fontSize: isMobile ? 18 : 24, fontWeight: 800, lineHeight: 1.1 }}>
            {moment.runs}/{moment.wickets}
          </div>
          <div style={{ fontSize: isMobile ? 10 : 12, opacity: 0.9 }}>OV {moment.overs}</div>
        </div>

        <div style={{ padding: isMobile ? '6px 10px' : '10px 18px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3, borderRight: '1px solid rgba(255,255,255,0.12)', flex: isMobile ? 1 : 'none' }}>
          <div style={{ fontSize: isMobile ? 11 : 13, fontWeight: 700, color: '#f8fafc' }}>
            * {moment.striker.name} <span style={{ color: '#fbbf24' }}>{moment.striker.runs}</span>{' '}
            <span style={{ color: '#94a3b8', fontSize: 10 }}>({moment.striker.balls})</span>
          </div>
          <div style={{ fontSize: isMobile ? 11 : 13, color: '#cbd5e1' }}>
            &nbsp;&nbsp;{moment.nonStriker.name} <span style={{ color: '#f8fafc' }}>{moment.nonStriker.runs}</span>{' '}
            <span style={{ color: '#94a3b8', fontSize: 10 }}>({moment.nonStriker.balls})</span>
          </div>
        </div>

        {!isMobile && (
          <div style={{ padding: '10px 18px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4, borderRight: '1px solid rgba(255,255,255,0.12)' }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#4ade80' }}>
              {moment.bowler.name}
            </div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>{moment.bowler.overs}</div>
            <div style={{ display: 'flex', gap: 4, marginTop: 2 }}>
              {moment.recentBalls.map((b, idx) => (
                <span
                  key={idx}
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: '50%',
                    background: b === '6' ? '#f59e0b' : b === '4' ? '#2563eb' : b === 'W' ? '#dc2626' : '#334155',
                    color: '#fff',
                    fontSize: 11,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {b}
                </span>
              ))}
            </div>
          </div>
        )}

        <div style={{ padding: isMobile ? '6px 10px' : '10px 18px', display: 'flex', flexDirection: 'column', justifyContent: 'center', background: 'rgba(251, 191, 36, 0.12)' }}>
          {moment.target ? (
            <>
              <div style={{ fontSize: isMobile ? 9 : 11, color: '#fbbf24', fontWeight: 700 }}>TARGET {moment.target}</div>
              <div style={{ fontSize: isMobile ? 12 : 15, fontWeight: 800, color: '#fff' }}>
                NEED {runsNeeded} OFF {moment.ballsLeft}
              </div>
            </>
          ) : (
            <>
              <div style={{ fontSize: isMobile ? 9 : 11, color: '#fbbf24', fontWeight: 700 }}>1ST INNINGS</div>
              <div style={{ fontSize: isMobile ? 12 : 15, fontWeight: 800, color: '#fff' }}>
                BALLS LEFT: {moment.ballsLeft}
              </div>
            </>
          )}
          {!isMobile && (
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
              Enter Bowl • Space/W/A/D Hit • H Hide HUD
            </div>
          )}
        </div>
      </div>
    </>
  )
}
