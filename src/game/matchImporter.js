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

function shortCode(name) {
  return TEAM_SHORT[name] || String(name || 'T1').slice(0, 3).toUpperCase()
}

function buildHindiCommentary(overBall, bowler, batter, runs, isWicket, extraTag, shotInfo) {
  if (isWicket) {
    return `${overBall} ओवर: ${bowler} की गेंद पर ${batter} आउट! बड़ा विकेट गिरा है!`
  }
  if (extraTag === 'WD') {
    return `${overBall} ओवर: ${bowler} की गेंद वाइड रही, अतिरिक्त रन मिला।`
  }
  if (extraTag === 'NB') {
    return `${overBall} ओवर: नो-बॉल! ${batter} को फ्री-हिट का मौका मिला है!`
  }
  if (runs === 6) {
    return `${overBall} ओवर: ${batter} का ${shotInfo.zone} की तरफ़ शानदार छक्का (${shotInfo.name})! गेंद सीधे दर्शकों के बीच!`
  }
  if (runs === 4) {
    return `${overBall} ओवर: ${batter} का ${shotInfo.zone} की दिशा में करारा चौका! गेंद बाउंड्री के पार!`
  }
  if (runs === 0) {
    return `${overBall} ओवर: ${bowler} की सटीक गेंद, कोई रन नहीं।`
  }
  return `${overBall} ओवर: ${batter} ने ${shotInfo.zone} की तरफ़ खेलकर ${runs} रन दौड़कर पूरे किए।`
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

      ;(inn.overs || []).forEach((ov) => {
        const overNum = ov.over ?? 0
        let ballInOver = 0
        ;(ov.deliveries || []).forEach((del) => {
          const extras = del.extras || {}
          const isWide = Boolean(extras.wides)
          const isNoBall = Boolean(extras.noballs)
          const isValidBall = !isWide && !isNoBall
          if (isValidBall) {
            ballInOver += 1
            legalCount += 1
          }
          const runsTotal = del.runs?.total ?? 0
          const isWicket = Array.isArray(del.wickets) && del.wickets.length > 0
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
            commentatorTTS: buildHindiCommentary(overBall, del.bowler, del.batter, runsTotal, isWicket, extraTag, shotInfo),
            playerTTS: isWicket
              ? `${del.bowler}: बड़ा विकेट मिल गया!`
              : runsTotal >= 4
                ? `${del.batter}: कमाल का शॉट!`
                : `${del.batter}: स्ट्राइक रोटेट करते रहो।`,
            crowdTTS: isWicket
              ? 'दर्शक: ओह! विकेट गिर गया!'
              : runsTotal >= 4
                ? `दर्शक: ${battingTeam}! ${battingTeam}! क्या शॉट है!`
                : `दर्शक: कम ऑन ${battingTeam}!`,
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
