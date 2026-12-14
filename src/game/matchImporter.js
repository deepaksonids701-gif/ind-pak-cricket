// Universal Match JSON & Cricsheet Importer
// Converts any Cricsheet JSON (40-over / 240+ balls) or Studio JSON into playable balls + Hindi TTS

import { pickShotFromPack } from './shotActionPack.js'

const TEAM_SHORT = {
  India: 'IND',
  Pakistan: 'PAK',
  Australia: 'AUS',
  England: 'ENG',
  'New Zealand': 'NZ',
  'South Africa': 'SA',
  'Sri Lanka': 'SL',
  Bangladesh: 'BAN',
  Afghanistan: 'AFG',
  'West Indies': 'WI',
}

const BALL_ORDINALS = ['पहली', 'दूसरी', 'तीसरी', 'चौथी', 'पाँचवीं', 'छठी']

const HINDI_PLAYER_NAMES = {
  'B Kumar': 'भुवनेश्वर कुमार',
  'Arshdeep Singh': 'अर्शदीप सिंह',
  'Mohammed Shami': 'मोहम्मद शमी',
  'HH Pandya': 'हार्दिक पांड्या',
  'R Ashwin': 'रविचंद्रन अश्विन',
  'AR Patel': 'अक्षर पटेल',
  'V Kohli': 'विराट कोहली',
  'RG Sharma': 'रोहित शर्मा',
  'KL Rahul': 'केएल राहुल',
  'SA Yadav': 'सूर्यकुमार यादव',
  'KD Karthik': 'दिनेश कार्तिक',
  'Babar Azam': 'बाबर आज़म',
  'Mohammad Rizwan': 'मोहम्मद रिज़वान',
  'Shan Masood': 'शान मसूद',
  'Iftikhar Ahmed': 'इफ़्तिख़ार अहमद',
  'Shadab Khan': 'शादाब ख़ान',
  'Haider Ali': 'हैदर अली',
  'Mohammad Nawaz': 'मोहम्मद नवाज़',
  'Asif Ali': 'आसिफ़ अली',
  'Shaheen Shah Afridi': 'शाहीन अफ़रीदी',
  'Haris Rauf': 'हरिस रऊफ़',
  'Naseem Shah': 'नसीम शाह',
}

function toHindiName(name) {
  return HINDI_PLAYER_NAMES[name] || name
}

function shortCode(name) {
  return TEAM_SHORT[name] || String(name || 'T1').slice(0, 3).toUpperCase()
}

function buildHindiCommentary(overBall, ballOrdinal, overNum, bowler, batter, runs, isWicket, extraTag, shotInfo, overSummary, batterScore, bowlerWkts) {
  let line = ''
  if (isWicket) {
    line = `यह ${ballOrdinal} गेंद और विकेट! ${bowler} (विकेट #${bowlerWkts}) ने ${batter} (${batterScore}) को पवेलियन भेजा! स्टेडियम में सन्नाटा और जश्न!`
  } else if (extraTag === 'WD') {
    line = `यह ${ballOrdinal} गेंद बाहर की ओर — ${bowler} की वाइड, अतिरिक्त रन।`
  } else if (extraTag === 'NB') {
    line = `ओह! ${bowler} की ${ballOrdinal} गेंद नो-बॉल! ${batter} (${batterScore}) को फ्री-हिट का सुनहरा मौका!`
  } else if (runs === 6) {
    line = `यह ${ballOrdinal} गेंद पर गगनचुंबी छक्का! ${batter} (${batterScore}) ने ${shotInfo.zone} के ऊपर से गेंद को सीधे दर्शकों में भेजा!`
  } else if (runs === 4) {
    line = `यह ${ballOrdinal} गेंद पर लगा करारा चौका! ${batter} (${batterScore}) का ${shotInfo.zone} में शानदार शॉट, गेंद गोली की तरह बाउंड्री के पार!`
  } else if (runs === 0) {
    line = `यह ${ballOrdinal} गेंद गई खाली — डॉट बॉल! ${bowler} की सटीक लाइन और लेंथ!`
  } else {
    line = `यह ${ballOrdinal} गेंद पर ${batter} (${batterScore}) ने ${shotInfo.zone} में खेलकर ${runs} तेज़ रन दौड़कर पूरे किए।`
  }
  if (overSummary) {
    line += ` ${overSummary}`
  }
  return line
}

function deriveHitVel(runs, isWicket) {
  if (isWicket) return { x: 10, y: 11, z: 10 }
  if (runs === 6) return { x: (Math.random() - 0.5) * 26, y: 17.5, z: 26 }
  if (runs === 4) return { x: (Math.random() - 0.5) * 30, y: 4.5, z: 24 }
  if (runs >= 1) return { x: (Math.random() - 0.5) * 18, y: 3.5, z: 14 }
  return null
}

export function parseMatchJSON(raw) {
  // Support Cricsheet JSON format (info + innings[].overs[].deliveries[])
  if (raw && raw.info && Array.isArray(raw.innings)) {
    const teams = raw.info.teams || ['India', 'Pakistan']
    const venue = raw.info.venue || 'Cricket Stadium'
    const parsedInnings = raw.innings.map((inn, idx) => {
      const battingTeam = shortCode(inn.team)
      const bowlingName = teams.find((t) => t !== inn.team) || teams[1] || 'PAK'
      const bowlingTeam = shortCode(bowlingName)
      const balls = []
      let legalCount = 0
      const batterStats = {}
      const bowlerWicketCount = {}

      ;(inn.overs || []).forEach((ov) => {
        const overNum = ov.over ?? 0
        let ballInOver = 0
        let overRuns = 0
        let overWickets = 0
        let overFours = 0
        let overSixes = 0
        const ovDeliveries = ov.deliveries || []
        ovDeliveries.forEach((del, dIdx) => {
          const extras = del.extras || {}
          const isWide = Boolean(extras.wides)
          const isNoBall = Boolean(extras.noballs)
          const isValidBall = !isWide && !isNoBall
          if (isValidBall) {
            ballInOver += 1
            legalCount += 1
          }
          const runsTotal = del.runs?.total ?? 0
          overRuns += runsTotal
          const isWicket = Array.isArray(del.wickets) && del.wickets.length > 0
          if (isWicket) overWickets += 1
          if (runsTotal === 4) overFours += 1
          if (runsTotal >= 6) overSixes += 1
          const isEndOfOver = dIdx === ovDeliveries.length - 1
          const overSummary = isEndOfOver
            ? `ओवर ${overNum + 1} समाप्त — इस ओवर में ${overRuns} रन${overSixes ? `, ${overSixes} छक्का` : ''}${overFours ? `, ${overFours} चौका` : ''}${overWickets ? ` और ${overWickets} बड़ा विकेट` : ''} आया!`
            : ''
          const wObj = isWicket ? del.wickets[0] : null
          const wicketKind = wObj?.kind || null
          const wFielder = wObj?.fielders?.[0]?.name || ''
          const dismissalText = wObj
            ? `${wObj.player_out || del.batter} • ${wicketKind}${wFielder ? ` (${wFielder})` : ''} b ${del.bowler}`
            : null
          const extraTag = isWide ? 'WD' : isNoBall ? 'NB' : ''
          const tag = isWicket ? 'W' : extraTag ? `${extraTag}${runsTotal > 1 ? '+' + (runsTotal - 1) : ''}` : String(runsTotal)
          const overBall = `${overNum}.${ballInOver || 1}${extraTag ? ` (${extraTag})` : ''}`
          const oversAfter = ballInOver >= 6 && isValidBall ? `${overNum + 1}.0` : `${overNum}.${ballInOver}`
          const shotInfo = pickShotFromPack(runsTotal, isWicket, legalCount + overNum)
          const ballOrdinal = BALL_ORDINALS[Math.max(0, Math.min(5, (ballInOver || 1) - 1))]
          const bowlerNameRaw = del.bowler || 'Bowler'
          const batterNameRaw = del.batter || 'Batter'
          const bowlerHi = toHindiName(bowlerNameRaw)
          const batterHi = toHindiName(batterNameRaw)
          const bs = (batterStats[batterNameRaw] ||= { runs: 0, balls: 0 })
          const batRunsNow = bs.runs
          const batBallsNow = bs.balls
          if (!isWide) bs.balls += 1
          bs.runs += del.runs?.batter ?? (isWide ? 0 : runsTotal)
          if (isWicket) bowlerWicketCount[bowlerNameRaw] = (bowlerWicketCount[bowlerNameRaw] || 0) + 1
          const batterScoreAfter = `${bs.runs} रन, ${bs.balls} गेंद`
          const bowlerWkts = bowlerWicketCount[bowlerNameRaw] || 0
          const runupTTS = `${bowlerHi} आ रहे हैं बॉल डालने — ${overNum + 1}वें ओवर की यह ${ballOrdinal} गेंद${extraTag === 'WD' ? ' (वाइड बॉल)' : extraTag === 'NB' ? ' (नो बॉल)' : ''}! सामने ${batterHi} (${batRunsNow} रन, ${batBallsNow} गेंद) तैयार हैं।`

          balls.push({
            overBall,
            oversAfter,
            bowler: del.bowler || 'Bowler',
            batter: del.batter || 'Batter',
            nonStriker: del.non_striker || 'Non-Striker',
            runs: runsTotal,
            isWicket,
            wicketKind,
            dismissalText,
            isValidBall,
            tag,
            deliveryType: isWide ? 'spin' : runsTotal === 6 ? 'bouncer' : 'pace',
            shotType: runsTotal >= 6 ? 'loft' : 'drive',
            speedKmh: 132 + ((legalCount * 7) % 18),
            distanceM: runsTotal >= 6 ? 78 + ((legalCount * 5) % 16) : null,
            hitVel: shotInfo.hitVel,
            runupTTS,
            commentatorTTS: buildHindiCommentary(overBall, ballOrdinal, overNum, bowlerHi, batterHi, runsTotal, isWicket, extraTag, shotInfo, overSummary, batterScoreAfter, bowlerWkts),
            playerTTS: isWicket
              ? `${bowlerHi}: बड़ा विकेट मिल गया! कमाल कर दिया!`
              : runsTotal >= 4
                ? `${batterHi}: क्या टाइमिंग थी यार, सीधा बाउंड्री के पार!`
                : isEndOfOver
                  ? `${batterHi}: बढ़िया ओवर निकला, अब अगली रणनीति तैयार है!`
                  : '',
            crowdTTS: isWicket
              ? 'दर्शक: ओह! विकेट गिर गया!'
              : runsTotal >= 4
                ? `दर्शक: ${battingTeam}! ${battingTeam}! क्या शॉट है!`
                : '',
          })
        })
      })

      return {
        inningNumber: idx + 1,
        battingTeam,
        bowlingTeam,
        venue,
        balls,
      }
    })

    return {
      title: `${shortCode(teams[0])} vs ${shortCode(teams[1])} — Full Match (${raw.info.dates?.[0] || ''})`,
      venue,
      innings: parsedInnings,
    }
  }

  // Support Studio Custom JSON format
  if (raw && Array.isArray(raw.innings)) {
    return raw
  }

  throw new Error('Unsupported JSON format. Use Cricsheet JSON or Studio Match JSON.')
}
