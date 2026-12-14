// Multi-Voice Web Speech TTS Engine (Commentator, Players, Crowd)

let activeRunId = 0

function pickHindiVoice(voices) {
  return (
    voices.find((v) => v.lang.toLowerCase().startsWith('hi')) ||
    voices.find((v) => v.lang.toLowerCase().includes('en-in')) ||
    voices[0] ||
    null
  )
}

export function stopTTS() {
  activeRunId += 1
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}

const PLAYER_VOICE_PROFILES = [
  { match: ['विराट', 'V-18', 'Kohli'], pitch: 0.88, rate: 1.04 },
  { match: ['हार्दिक', 'H-33', 'Pandya'], pitch: 1.02, rate: 1.08 },
  { match: ['रोहित', 'डगआउट'], pitch: 0.82, rate: 0.98 },
  { match: ['नवाज़', 'N-21', 'Nawaz'], pitch: 1.1, rate: 1.02 },
  { match: ['रऊफ़', 'R-97', 'Rauf'], pitch: 0.92, rate: 1.1 },
  { match: ['रिज़वान', 'M-16', 'Rizwan'], pitch: 1.15, rate: 1.06 },
  { match: ['बाबर', 'B-56', 'Babar'], pitch: 0.96, rate: 1.0 },
  { match: ['कार्तिक', 'अश्विन', 'Ashwin'], pitch: 1.05, rate: 1.03 },
]

function getPlayerVoiceProfile(text) {
  for (const p of PLAYER_VOICE_PROFILES) {
    if (p.match.some((kw) => text.includes(kw))) return p
  }
  return { pitch: 1.04, rate: 1.02 }
}

export function speakLine(text, role = 'commentator') {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
      resolve()
      return
    }
    const synth = window.speechSynthesis
    const utter = new SpeechSynthesisUtterance(text)
    const voices = synth.getVoices()
    const hiVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('hi') || v.lang.toLowerCase().includes('en-in'))
    const voice = hiVoices[0] || pickHindiVoice(voices)
    if (voice) utter.voice = voice
    utter.lang = voice?.lang || 'hi-IN'

    if (role === 'commentator') {
      utter.rate = 1.06
      utter.pitch = 0.94
    } else if (role === 'player') {
      const prof = getPlayerVoiceProfile(text)
      utter.rate = prof.rate
      utter.pitch = prof.pitch
      // Alternate voice if multiple Hindi/Indian voices exist on Windows
      if (hiVoices.length > 1 && prof.pitch > 1.0) {
        utter.voice = hiVoices[1]
      }
    } else if (role === 'umpire') {
      utter.rate = 0.96
      utter.pitch = 0.82
    } else {
      utter.rate = 1.14
      utter.pitch = 1.24
    }

    utter.onend = () => resolve()
    utter.onerror = () => resolve()
    synth.speak(utter)
  })
}

export function speakSingleEvent(text, role = 'commentator', label = '🎙️ Live', onSubtitle, interrupt = true) {
  if (!text) return
  if (interrupt) stopTTS()
  const spoken = text.includes(':') ? text.split(':').slice(1).join(':').trim() : text
  onSubtitle?.({ role, label, text })
  speakLine(spoken, role)
}

export async function speakPostBallSequence(ball, onSubtitle) {
  if (!ball) return
  // Let any short shot-call finish or smoothly transition into post-ball reactions
  const myId = activeRunId

  const steps = [
    ...(ball.umpireTTS ? [{ role: 'umpire', label: '☝️ Umpire / 3rd Umpire', text: ball.umpireTTS }] : []),
    { role: 'player', label: '🏏 On-Pitch Players', text: ball.playerTTS },
    ...(ball.dugoutTTS ? [{ role: 'player', label: '🏟️ Dugout / Bench', text: ball.dugoutTTS }] : []),
    { role: 'crowd', label: '📣 Stadium Crowd', text: ball.crowdTTS },
    ...(ball.rivalCrowdTTS ? [{ role: 'crowd', label: '📣 Rival Stand', text: ball.rivalCrowdTTS }] : []),
  ]

  for (const s of steps) {
    if (myId !== activeRunId) return
    onSubtitle?.({ role: s.role, label: s.label, text: s.text })
    const spoken = s.text.includes(':') ? s.text.split(':').slice(1).join(':').trim() : s.text
    const profile = s.role === 'player' ? getPlayerVoiceProfile(s.text) : null
    if (profile) {
      await new Promise((resolve) => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window) || !spoken) {
          resolve()
          return
        }
        const synth = window.speechSynthesis
        const utter = new SpeechSynthesisUtterance(spoken)
        const voices = synth.getVoices()
        const hiVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('hi') || v.lang.toLowerCase().includes('en-in'))
        const voice = (hiVoices.length > 1 && profile.pitch > 1.0 ? hiVoices[1] : hiVoices[0]) || pickHindiVoice(voices)
        if (voice) utter.voice = voice
        utter.lang = voice?.lang || 'hi-IN'
        utter.pitch = profile.pitch
        utter.rate = profile.rate
        utter.onend = () => resolve()
        utter.onerror = () => resolve()
        synth.speak(utter)
      })
    } else {
      await speakLine(spoken, s.role)
    }
  }
  if (myId === activeRunId) {
    onSubtitle?.(null)
  }
}

export async function speakBallSequence(ball, onSubtitle) {
  if (!ball) return
  stopTTS()
  const myId = activeRunId

  const defaultRunup = ball.bowler && ball.batter
    ? `${ball.overBall}: ${ball.bowler} गेंद डालने आ रहे हैं, सामने ${ball.batter} तैयार हैं।`
    : null
  const runupText = ball.runupTTS || defaultRunup

  const steps = [
    ...(runupText ? [{ role: 'commentator', label: '🎙️ Live Run-Up', text: runupText }] : []),
    { role: 'commentator', label: '🎙️ Shot & Direction', text: ball.commentatorTTS },
    ...(ball.umpireTTS ? [{ role: 'umpire', label: '☝️ Umpire / 3rd Umpire', text: ball.umpireTTS }] : []),
    { role: 'player', label: '🏏 On-Pitch Players', text: ball.playerTTS },
    ...(ball.dugoutTTS ? [{ role: 'player', label: '🏟️ Dugout / Bench', text: ball.dugoutTTS }] : []),
    { role: 'crowd', label: '📣 Stadium Crowd', text: ball.crowdTTS },
    ...(ball.rivalCrowdTTS ? [{ role: 'crowd', label: '📣 Rival Stand', text: ball.rivalCrowdTTS }] : []),
  ]

  for (const s of steps) {
    if (myId !== activeRunId) return
    onSubtitle?.({ role: s.role, label: s.label, text: s.text })
    // Strip speaker prefix (e.g. "दर्शक: " or "विराट कोहली: ") so TTS speaks naturally
    const spoken = s.text.includes(':') ? s.text.split(':').slice(1).join(':').trim() : s.text
    // Pass full s.text to detect which player is speaking for unique pitch/voice, while speaking `spoken`
    const profile = s.role === 'player' ? getPlayerVoiceProfile(s.text) : null
    if (profile) {
      await new Promise((resolve) => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window) || !spoken) {
          resolve()
          return
        }
        const synth = window.speechSynthesis
        const utter = new SpeechSynthesisUtterance(spoken)
        const voices = synth.getVoices()
        const hiVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('hi') || v.lang.toLowerCase().includes('en-in'))
        const voice = (hiVoices.length > 1 && profile.pitch > 1.0 ? hiVoices[1] : hiVoices[0]) || pickHindiVoice(voices)
        if (voice) utter.voice = voice
        utter.lang = voice?.lang || 'hi-IN'
        utter.pitch = profile.pitch
        utter.rate = profile.rate
        utter.onend = () => resolve()
        utter.onerror = () => resolve()
        synth.speak(utter)
      })
    } else {
      await speakLine(spoken, s.role)
    }
  }
  if (myId === activeRunId) {
    onSubtitle?.(null)
  }
}
