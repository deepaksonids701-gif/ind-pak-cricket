import fs from 'node:fs'
import path from 'node:path'
import { parseMatchJSON } from '../src/game/matchImporter.js'

const inPath = path.resolve('public/matches/ind_pak_mcg_2022.json')
const outPath = path.resolve('public/matches/MCG_2022_FULL_40_OVER_SCRIPT.md')

const raw = JSON.parse(fs.readFileSync(inPath, 'utf8'))
const parsed = parseMatchJSON(raw)

const lines = [
  `# ${parsed.title} — Complete 40-Over Broadcast Script & Camera Transition Plan`,
  `**Venue:** ${parsed.venue}`,
  `**Total Innings:** ${parsed.innings.length} | **Total Deliveries:** ${parsed.innings.reduce((s, i) => s + i.balls.length, 0)}`,
  '',
  '## 0. Pre-Match Ceremony',
  '- **Camera:** `AERIAL / STADIUM` -> `PITCH CLOSE-UP` -> `PLAYING XI LINEUP`',
  '- **Display Flash:** `IND vs PAK • MCG • TOSS & NATIONAL ANTHEMS`',
  '- **Commentary:** जन गण मन और क़ौमी तराना के बाद भारत ने टॉस जीतकर पहले गेंदबाज़ी चुनी।',
  '',
]

parsed.innings.forEach((inn) => {
  lines.push(`## Innings ${inn.inningNumber}: ${inn.battingTeam} Batting vs ${inn.bowlingTeam} (${inn.balls.length} Balls)`)
  lines.push('')
  let runs = 0
  let wkts = 0

  inn.balls.forEach((b, idx) => {
    runs += b.runs
    if (b.isWicket) wkts += 1
    const flash = b.isWicket
      ? `📺 WICKET: ${b.dismissalText || 'OUT!'}`
      : b.runs >= 6
        ? `🚀 SIX! (${b.distanceM || 82}M)`
        : b.runs === 4
          ? `🔵 FOUR! 4`
          : `⚡ ${b.speedKmh} KM/H`
    const camFlow = b.isWicket
      ? 'BOWLER RUN-UP -> BATSMAN IMPACT -> WICKET CELEBRATION -> UMPIRE OUT -> CROWD STANDS'
      : b.runs >= 4
        ? 'BOWLER RUN-UP -> BATSMAN IMPACT -> BALL FLIGHT TRACKING -> UMPIRE SIGNAL -> CROWD STANDS'
        : b.runs >= 1
          ? 'BOWLER RUN-UP -> BATSMAN IMPACT -> PITCH RUNNING CAM -> ON-PITCH PLAYER TALK'
          : 'BOWLER RUN-UP -> BATSMAN IMPACT -> BROADCAST OVERVIEW'

    lines.push(`### Ball ${idx + 1} | ${b.overBall} | Score: ${runs}/${wkts} | ${b.bowler} to ${b.batter} [${b.tag}]`)
    lines.push(`- **Camera Transitions:** \`${camFlow}\``)
    lines.push(`- **Display Flash:** ${flash}`)
    lines.push(`- **🎙️ Commentator:** ${b.commentatorTTS}`)
    lines.push(`- **🏏 Players:** ${b.playerTTS}`)
    lines.push(`- **📣 Crowd:** ${b.crowdTTS}`)
    lines.push('')
  })
})

fs.writeFileSync(outPath, lines.join('\n'), 'utf8')
console.log(`Generated ${outPath} (${lines.length} lines)`)
