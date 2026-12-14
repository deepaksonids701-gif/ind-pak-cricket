// Detailed Character Sheets for IND & PAK Players
// Drives 3D stance, jersey code, scale, bowling run-up style, bat swing & celebration

export const PLAYER_CHARACTER_SHEETS = {
  // INDIA
  'V. Kohli': {
    code: 'V-18', initial: 'V', number: 18, team: 'IND', role: 'BATTER',
    hand: 'right', style: 'aggressive_drive', heightScale: 1.02,
    celebration: 'fist_pump', stanceTilt: 0.08,
  },
  'V Kohli': { alias: 'V. Kohli' },
  'RG Sharma': {
    code: 'R-45', initial: 'R', number: 45, team: 'IND', role: 'CAPTAIN_BATTER',
    hand: 'right', style: 'pull_hook', heightScale: 1.0,
    celebration: 'calm_wave', stanceTilt: 0.04,
  },
  'KL Rahul': {
    code: 'K-01', initial: 'K', number: 1, team: 'IND', role: 'BATTER',
    hand: 'right', style: 'classic_drive', heightScale: 1.01,
    celebration: 'fingers_ears', stanceTilt: 0.05,
  },
  'SA Yadav': {
    code: 'S-63', initial: 'S', number: 63, team: 'IND', role: 'BATTER_360',
    hand: 'right', style: 'scoop_sweep', heightScale: 1.0,
    celebration: 'wrist_flick', stanceTilt: 0.06,
  },
  'H. Pandya': {
    code: 'H-33', initial: 'H', number: 33, team: 'IND', role: 'ALL_ROUNDER',
    hand: 'right', bowling: 'fast', style: 'power_hit', heightScale: 1.04,
    celebration: 'swag_nod', stanceTilt: 0.07,
  },
  'HH Pandya': { alias: 'H. Pandya' },
  'D. Karthik': {
    code: 'D-21', initial: 'D', number: 21, team: 'IND', role: 'WK_BATTER',
    hand: 'right', style: 'finisher_cut', heightScale: 0.96,
    celebration: 'fist_pump', stanceTilt: 0.09,
  },
  'KD Karthik': { alias: 'D. Karthik' },
  'R. Ashwin': {
    code: 'A-99', initial: 'A', number: 99, team: 'IND', role: 'SPIN_ALL_ROUNDER',
    hand: 'right', bowling: 'spin', style: 'calm_loft', heightScale: 1.05,
    celebration: 'calm_wave', stanceTilt: 0.03,
  },
  'R Ashwin': { alias: 'R. Ashwin' },
  'AR Patel': {
    code: 'A-20', initial: 'A', number: 20, team: 'IND', role: 'SPIN_ALL_ROUNDER',
    hand: 'left', bowling: 'spin', style: 'left_drive', heightScale: 1.02,
    celebration: 'fist_pump', stanceTilt: 0.05,
  },
  'B Kumar': {
    code: 'B-15', initial: 'B', number: 15, team: 'IND', role: 'SWING_BOWLER',
    hand: 'right', bowling: 'fast', style: 'swing_pace', heightScale: 0.99,
    celebration: 'calm_wave', stanceTilt: 0.04,
  },
  'Arshdeep Singh': {
    code: 'A-02', initial: 'A', number: 2, team: 'IND', role: 'LEFT_ARM_PACE',
    hand: 'left', bowling: 'fast', style: 'left_pace', heightScale: 1.04,
    celebration: 'arms_wide', stanceTilt: 0.04,
  },
  'Mohammed Shami': {
    code: 'M-11', initial: 'M', number: 11, team: 'IND', role: 'SEAM_BOWLER',
    hand: 'right', bowling: 'fast', style: 'seam_pace', heightScale: 1.0,
    celebration: 'fist_pump', stanceTilt: 0.05,
  },

  // PAKISTAN
  'Babar Azam': {
    code: 'B-56', initial: 'B', number: 56, team: 'PAK', role: 'CAPTAIN_BATTER',
    hand: 'right', style: 'cover_drive', heightScale: 1.0,
    celebration: 'calm_wave', stanceTilt: 0.04,
  },
  'M. Rizwan': {
    code: 'M-16', initial: 'M', number: 16, team: 'PAK', role: 'WK_BATTER',
    hand: 'right', style: 'flick_sweep', heightScale: 0.97,
    celebration: 'fist_pump', stanceTilt: 0.07,
  },
  'Mohammad Rizwan': { alias: 'M. Rizwan' },
  'Shan Masood': {
    code: 'S-94', initial: 'S', number: 94, team: 'PAK', role: 'BATTER',
    hand: 'left', style: 'left_drive', heightScale: 1.03,
    celebration: 'calm_wave', stanceTilt: 0.05,
  },
  'Iftikhar Ahmed': {
    code: 'I-95', initial: 'I', number: 95, team: 'PAK', role: 'POWER_BATTER',
    hand: 'right', bowling: 'spin', style: 'power_hit', heightScale: 1.02,
    celebration: 'arms_wide', stanceTilt: 0.06,
  },
  'Shadab Khan': {
    code: 'S-07', initial: 'S', number: 7, team: 'PAK', role: 'SPIN_ALL_ROUNDER',
    hand: 'right', bowling: 'spin', style: 'leg_spin', heightScale: 0.99,
    celebration: 'fist_pump', stanceTilt: 0.05,
  },
  'M. Nawaz': {
    code: 'N-21', initial: 'N', number: 21, team: 'PAK', role: 'SPIN_ALL_ROUNDER',
    hand: 'left', bowling: 'spin', style: 'left_spin', heightScale: 0.99,
    celebration: 'fist_pump', stanceTilt: 0.05,
  },
  'Mohammad Nawaz': { alias: 'M. Nawaz' },
  'Shaheen Shah Afridi': {
    code: 'S-10', initial: 'S', number: 10, team: 'PAK', role: 'LEFT_ARM_PACE',
    hand: 'left', bowling: 'fast', style: 'left_pace', heightScale: 1.08,
    celebration: 'arms_wide', stanceTilt: 0.05,
  },
  'Haris Rauf': {
    code: 'R-97', initial: 'R', number: 97, team: 'PAK', role: 'EXPRESS_PACE',
    hand: 'right', bowling: 'fast', style: 'express_pace', heightScale: 1.02,
    celebration: 'aggressive_roar', stanceTilt: 0.06,
  },
  'Haider Ali': {
    code: 'H-46', initial: 'H', number: 46, team: 'PAK', role: 'BATTER',
    hand: 'right', style: 'aggressive_drive', heightScale: 0.99,
    celebration: 'fist_pump', stanceTilt: 0.06,
  },
  'Asif Ali': {
    code: 'A-45', initial: 'A', number: 45, team: 'PAK', role: 'FINISHER',
    hand: 'right', style: 'power_hit', heightScale: 1.0,
    celebration: 'arms_wide', stanceTilt: 0.07,
  },
  'Naseem Shah': {
    code: 'N-71', initial: 'N', number: 71, team: 'PAK', role: 'FAST_BOWLER',
    hand: 'right', bowling: 'fast', style: 'swing_pace', heightScale: 1.01,
    celebration: 'fist_pump', stanceTilt: 0.05,
  },
}

export function getCharacterSheet(name, fallbackTeam = 'IND') {
  const entry = PLAYER_CHARACTER_SHEETS[name]
  if (entry?.alias) return PLAYER_CHARACTER_SHEETS[entry.alias]
  if (entry) return entry
  const clean = String(name || 'Player').trim()
  const initial = clean.charAt(0).toUpperCase() || 'P'
  return {
    code: `${initial}-00`,
    initial,
    number: 0,
    team: fallbackTeam,
    role: 'PLAYER',
    hand: 'right',
    bowling: 'fast',
    style: 'classic_drive',
    heightScale: 1.0,
    celebration: 'fist_pump',
    stanceTilt: 0.05,
  }
}
