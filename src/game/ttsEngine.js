// Multi-Voice Web Speech TTS Engine (Commentator, Players, Crowd)
// Fixes Chrome GC utterance drop, cancel()+speak() race, colon-stripping on commentator lines, and strict subtitle sync

let activeRunId = 0
const activeUtterances = new Set()
let speechQueue = Promise.resolve()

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
  speechQueue = Promise.resolve()
  activeUtterances.clear()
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

function normalizeSpokenHindi(text) {
  if (!text) return ''
  return text
    .replace(/\(WD\)/gi, 'वाइड बॉल')
    .replace(/\bWD\b/gi, 'वाइड बॉल')
    .replace(/\(NB\)/gi, 'नो बॉल')
    .replace(/\bNB\b/gi, 'नो बॉल')
    .replace(/\bLBW\b/gi, 'एलबीडब्ल्यू')
    .replace(/\bDRS\b/gi, 'डीआरएस')
    .replace(/\bMCG\b/gi, 'मेलबर्न क्रिकेट ग्राउंड')
    .replace(/\bIND\b/gi, 'इंडिया')
    .replace(/\bPAK\b/gi, 'पाकिस्तान')
    .replace(/Deep Mid-?Wicket/gi, 'डीप मिड-विकेट')
    .replace(/\bMid-?Wicket\b/gi, 'मिड-विकेट')
    .replace(/\bMid-?Off\b/gi, 'मिड-ऑफ़')
    .replace(/\bMid-?On\b/gi, 'मिड-ऑन')
    .replace(/\bMid\b/gi, 'मिड')
    .replace(/Long-?On/gi, 'लॉन्ग-ऑन')
    .replace(/Long-?Off/gi, 'लॉन्ग-ऑफ़')
    .replace(/Deep Point/gi, 'डीप पॉइंट')
    .replace(/Extra Cover/gi, 'एक्स्ट्रा कवर')
    .replace(/\bCovers?\b/gi, 'कवर्स')
    .replace(/Fine Leg/gi, 'फ़ाइन लेग')
    .replace(/Third Man/gi, 'थर्ड मैन')
    .replace(/Square Leg/gi, 'स्क्वेयर लेग')
    .replace(/Pitch \/ /gi, '')
    .replace(/—/g, ', ')
}

function cleanSpokenText(text, role) {
  if (!text) return ''
  // NEVER strip before ':' on commentator lines (e.g. "0.1 ओवर: ..." or "पहली गेंद: ...")
  const raw = role === 'commentator'
    ? text.trim()
    : (text.includes(':') ? text.split(':').slice(1).join(':').trim() : text.trim())
  return normalizeSpokenHindi(raw)
}

export function speakLine(text, role = 'commentator', onStartCb = null) {
  return new Promise((resolve) => {
    const clean = (text || '').trim()
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !clean) {
      onStartCb?.()
      resolve()
      return
    }
    const synth = window.speechSynthesis
    const utter = new SpeechSynthesisUtterance(clean)
    activeUtterances.add(utter)

    const voices = synth.getVoices()
    const hiVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('hi') || v.lang.toLowerCase().includes('en-in'))
    let voice = hiVoices[0] || pickHindiVoice(voices)

    if (role === 'commentator') {
      const isExcited = /छक्का|चौका|विकेट|आउट|कमाल|शानदार|गजब|धमाका|जीता/.test(clean)
      const isTense = /आ रहे हैं|तैयार|दबाव|सन्नाटा|फ़ाइनल/.test(clean)
      utter.rate = isExcited ? 1.14 : isTense ? 1.02 : 1.07
      utter.pitch = isExcited ? 1.06 : isTense ? 0.92 : 0.98
    } else if (role === 'player') {
      const prof = getPlayerVoiceProfile(clean)
      utter.rate = prof.rate
      utter.pitch = prof.pitch
      if (hiVoices.length > 1 && prof.pitch > 1.0) {
        voice = hiVoices[1]
      }
    } else if (role === 'umpire') {
      utter.rate = 0.98
      utter.pitch = 0.84
    } else {
      utter.rate = 1.14
      utter.pitch = 1.22
    }

    if (voice) utter.voice = voice
    utter.lang = voice?.lang || 'hi-IN'

    let settled = false
    const done = () => {
      if (settled) return
      settled = true
      clearTimeout(fallbackTimer)
      activeUtterances.delete(utter)
      resolve()
    }

    // Safety fallback if Chrome's speechSynthesis hangs or is muted in headless mode
    const estMs = Math.max(4500, Math.min(18000, clean.length * 95))
    const fallbackTimer = setTimeout(done, estMs)

    utter.onstart = () => {
      onStartCb?.()
    }
    utter.onend = done
    utter.onerror = done

    onStartCb?.()
    synth.speak(utter)
  })
}

export function speakSingleEvent(text, role = 'commentator', label = '🎙️ Live', onSubtitle, interrupt = true) {
  if (!text) return Promise.resolve()
  if (interrupt) stopTTS()
  const myId = activeRunId
  const spoken = cleanSpokenText(text, role)

  const run = async () => {
    if (myId !== activeRunId) return
    if (interrupt) await new Promise((r) => setTimeout(r, 45))
    if (myId !== activeRunId) return
    await speakLine(spoken, role, () => {
      if (myId === activeRunId) onSubtitle?.({ role, label, text })
    })
  }

  speechQueue = speechQueue.then(run, run)
  return speechQueue
}

export function speakPostBallSequence(ball, onSubtitle, includeCommentator = false) {
  if (!ball) return Promise.resolve()
  const myId = activeRunId

  const steps = [
    ...(includeCommentator && ball.commentatorTTS
      ? [{ role: 'commentator', label: '🎙️ Ball Result', text: ball.commentatorTTS }]
      : []),
    ...(ball.umpireTTS ? [{ role: 'umpire', label: '☝️ Umpire / 3rd Umpire', text: ball.umpireTTS }] : []),
    ...(ball.playerTTS ? [{ role: 'player', label: '🏏 On-Pitch Players', text: ball.playerTTS }] : []),
    ...(ball.dugoutTTS ? [{ role: 'player', label: '🏟️ Dugout / Bench', text: ball.dugoutTTS }] : []),
    ...(ball.crowdTTS ? [{ role: 'crowd', label: '📣 Stadium Crowd', text: ball.crowdTTS }] : []),
    ...(ball.rivalCrowdTTS ? [{ role: 'crowd', label: '📣 Rival Stand', text: ball.rivalCrowdTTS }] : []),
  ]

  const run = async () => {
    for (const s of steps) {
      if (myId !== activeRunId) return
      const spoken = cleanSpokenText(s.text, s.role)
      if (!spoken) continue
      await speakLine(spoken, s.role, () => {
        if (myId === activeRunId) onSubtitle?.({ role: s.role, label: s.label, text: s.text })
      })
    }
    if (myId === activeRunId) {
      onSubtitle?.(null)
    }
  }

  speechQueue = speechQueue.then(run, run)
  return speechQueue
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
    ...(ball.commentatorTTS ? [{ role: 'commentator', label: '🎙️ Shot & Direction', text: ball.commentatorTTS }] : []),
    ...(ball.umpireTTS ? [{ role: 'umpire', label: '☝️ Umpire / 3rd Umpire', text: ball.umpireTTS }] : []),
    ...(ball.playerTTS ? [{ role: 'player', label: '🏏 On-Pitch Players', text: ball.playerTTS }] : []),
    ...(ball.dugoutTTS ? [{ role: 'player', label: '🏟️ Dugout / Bench', text: ball.dugoutTTS }] : []),
    ...(ball.crowdTTS ? [{ role: 'crowd', label: '📣 Stadium Crowd', text: ball.crowdTTS }] : []),
    ...(ball.rivalCrowdTTS ? [{ role: 'crowd', label: '📣 Rival Stand', text: ball.rivalCrowdTTS }] : []),
  ]

  await new Promise((r) => setTimeout(r, 45))
  for (const s of steps) {
    if (myId !== activeRunId) return
    const spoken = cleanSpokenText(s.text, s.role)
    if (!spoken) continue
    await speakLine(spoken, s.role, () => {
      if (myId === activeRunId) onSubtitle?.({ role: s.role, label: s.label, text: s.text })
    })
  }
  if (myId === activeRunId) {
    onSubtitle?.(null)
  }
}
