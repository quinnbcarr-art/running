// ─── Global state ───────────────────────────────────────────────────────────
let selectedRamp = 'conservative';
let selectedIntensity = 'balanced';
let planState = { params: null, weekMiles: [], weekOverrides: {}, schedule: [] };
let currentModal = null; // { weekNum, dayIdx }

// ─── UI Helpers ─────────────────────────────────────────────────────────────
document.querySelectorAll('.tag').forEach(t => t.addEventListener('click', () => t.classList.toggle('selected')));

document.querySelectorAll('.pill-select').forEach(ps => {
  ps.querySelectorAll('.pill').forEach(pill => {
    pill.addEventListener('click', () => {
      ps.querySelectorAll('.pill').forEach(p => p.classList.remove('selected'));
      pill.classList.add('selected');
    });
  });
});

function getPillValue(id) {
  const sel = document.querySelector(`#${id} .pill.selected`);
  return sel ? parseInt(sel.dataset.val) : 0;
}

function getSelectedTags(id) {
  return [...document.querySelectorAll(`#${id} .tag.selected`)].map(t => t.dataset.val);
}

function selectRamp(type) {
  selectedRamp = type;
  document.querySelectorAll('.ramp-card').forEach(c => c.classList.remove('selected'));
  document.querySelector(`.ramp-card.${type}`).classList.add('selected');
  updateChart();
}

function selectIntensity(type) {
  selectedIntensity = type;
  document.querySelectorAll('.intensity-card').forEach(c => c.classList.remove('selected'));
  document.querySelector(`.intensity-card.${type}`).classList.add('selected');
}

// ─── Mileage computation ────────────────────────────────────────────────────
const RAMP_CONFIG = {
  conservative: { startPct: 0.55, endMult: 0.95, label: 'Conservative' },
  moderate:     { startPct: 0.65, endMult: 1.05, label: 'Moderate' },
  aggressive:   { startPct: 0.72, endMult: 1.15, label: 'Aggressive' },
};
const CUTBACK = new Set([4, 8, 12]);

function computeWeekMiles(peak, ramp, goals) {
  const cfg = RAMP_CONFIG[ramp];
  const isRec = goals && goals.includes('recovery');
  const start = Math.round((isRec ? cfg.startPct - 0.1 : cfg.startPct) * peak);
  const end   = Math.round((isRec ? cfg.endMult  - 0.1 : cfg.endMult)  * peak);
  return Array.from({ length: 12 }, (_, i) => {
    const w = i + 1, prog = i / 11;
    let mi = start + (end - start) * prog;
    if (w === 4 || w === 8) mi *= 0.78;
    if (w === 12) mi *= 0.72;
    return Math.round(mi);
  });
}

// ─── Chart ──────────────────────────────────────────────────────────────────
// Brand tokens: conservative = success green · moderate = vermillion · aggressive = runway amber
const BAR_COLORS = { conservative: '#4E7B4C', moderate: '#C8472E', aggressive: '#C9842B' };

function updateChart() {
  const peak = parseFloat(document.getElementById('peak-miles').value) || 40;
  const miles = computeWeekMiles(peak, selectedRamp, []);
  const max = Math.max(...miles);
  document.getElementById('mileage-chart').innerHTML = miles.map((mi, i) => {
    const w = i + 1, pct = mi / max;
    const color = CUTBACK.has(w) ? 'rgba(140,129,112,0.32)' : BAR_COLORS[selectedRamp];
    return `<div class="bar-col">
      <div class="bar-val">${mi}</div>
      <div class="bar" style="height:${Math.max(pct * 58, 4)}px;background:${color}"></div>
      <div class="bar-label">W${w}</div></div>`;
  }).join('');
}

// ─── Helpers ────────────────────────────────────────────────────────────────
function parseFiveK(str) {
  if (!str) return null;
  const p = str.split(':');
  return p.length === 2 ? parseInt(p[0]) * 60 + parseInt(p[1]) : null;
}
function fmtPace(secs) {
  if (!secs) return '';
  return `~${Math.floor(secs/60)}:${String(secs%60).padStart(2,'0')}/mi`;
}
const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];

// ─── Intensity modifiers ────────────────────────────────────────────────────
const INTENSITY_MOD = {
  'easy-focused': { paceAdd: 15, workoutMult: 0.65 },
  'balanced':     { paceAdd: 0,  workoutMult: 1.0  },
  'intense':      { paceAdd: -8, workoutMult: 1.3  },
};

// ─── Workout type queue ─────────────────────────────────────────────────────
let _workoutQueue = [], _workoutIdx = 0;
function initWorkoutQueue(types) {
  _workoutQueue = types.length ? types : ['tempo', 'fartlek'];
  _workoutIdx = 0;
}
function nextWorkoutType() {
  const t = _workoutQueue[_workoutIdx % _workoutQueue.length];
  _workoutIdx++;
  return t;
}

// ─── Exercise bank ──────────────────────────────────────────────────────────
const EX = {
  // General / lower
  glute_bridge:    { name:'Glute Bridge', sets:'3×15', how:'Lie on back, knees bent. Drive hips up to a straight line from knees to shoulders. Squeeze glutes 1 sec at top. Lower with control.' },
  clamshell:       { name:'Clamshell', sets:'3×20 each side', how:'Side-lying, hips stacked, knees at 90°. Rotate top knee up like a clamshell opening — stop at 45°. Return slowly. Targets gluteus medius.' },
  dead_bug:        { name:'Dead Bug', sets:'3×10 each side', how:'Back on floor, arms up, knees at 90°. Lower opposite arm + leg toward floor keeping low back flat. Exhale on the way down. The anti-extension core exercise.' },
  calf_raise:      { name:'Calf Raise', sets:'3×20', how:'Stand on a step edge, heels off. Rise fully onto toes, pause 1 sec, lower past the step for a full stretch. Progress to single-leg.' },
  bird_dog:        { name:'Bird Dog', sets:'3×10 each side', how:'All fours, spine neutral. Extend opposite arm and leg parallel to floor simultaneously. Hold 2 sec. Move slow — don\'t let hips rotate.' },
  single_leg_rdl:  { name:'Single-Leg RDL', sets:'3×10 each side', how:'Hinge forward at hip on one leg, opposite leg extends behind. Keep back flat, hips square. Lower until hamstring stretch, return. This is a hip hinge, not a squat.' },
  goblet_squat:    { name:'Goblet Squat', sets:'3×12', how:'Hold dumbbell at chest. Feet shoulder-width, toes out slightly. Squat keeping chest tall, knees over toes. Hit parallel, drive through heels.' },
  step_up:         { name:'Step-Up', sets:'3×10 each side', how:'Box at ~knee height. Step up with one leg, fully extend at top, lower slowly with control. The working leg does all the work — no push from the back foot.' },
  copenhagen_plank:{ name:'Copenhagen Plank', sets:'3×8 each side', how:'Side plank with top foot on a bench. Bottom leg hangs free — lift it to meet the top foot, hold 2 sec, lower. Targets hip adductors — key for IT band and knee health.' },
  hip_thrust:      { name:'Hip Thrust', sets:'3×12', how:'Back on bench, weight across hips. Drive hips up until body is parallel to floor. Squeeze glutes hard at top. Lower under control, chin tucked.' },
  lat_band_walk:   { name:'Lateral Band Walk', sets:'3×15 each direction', how:'Band around ankles/above knees. Slight knee bend, hip hinge. Step sideways keeping feet parallel, tension in band. Don\'t let feet come together.' },
  split_squat:     { name:'Split Squat', sets:'3×10 each side', how:'Staggered stance. Lower back knee toward floor without slamming. Front shin near vertical. Drive back up through front heel.' },
  deadlift:        { name:'Deadlift', sets:'3×8 moderate', how:'Bar over mid-foot, back flat, chest up. Engage lats before pulling ("protect your armpits"). Drive through the floor. Lock out hips — don\'t hyperextend.' },
  bss:             { name:'Bulgarian Split Squat', sets:'3×8 each side', how:'Back foot elevated on bench. Front foot forward enough that shin stays close to vertical at bottom. Lower until back knee nearly touches. Lean slightly forward for more glute.' },
  rdl:             { name:'Romanian Deadlift', sets:'3×10', how:'Hinge at hips, soft knees. Lower weights along legs until strong hamstring stretch (mid-shin level). Keep back flat, weights close to body. Drive hips forward to stand.' },
  pull_up:         { name:'Pull-Up / Assisted', sets:'3×AMRAP', how:'Grip slightly wider than shoulders. Hang fully. Pull elbows down and back until chin clears bar. Lower slowly — the eccentric builds strength. Use band for assistance.' },
  farmer_carry:    { name:'Farmer Carry', sets:'3×20m', how:'Heavy dumbbells at sides. Walk with tall posture, core braced, shoulders back. Don\'t let weight pull you sideways. Builds grip, core, and running economy.' },
  // Core focus
  plank:           { name:'Plank', sets:'3×45 sec', how:'Forearms on floor, body in straight line from heels to head. Don\'t let hips sag or pike up. Brace like you\'re about to get punched. Breathe.' },
  side_plank:      { name:'Side Plank', sets:'3×30 sec each side', how:'Forearm on floor, body stacked. Hold without hips dropping. Progress by lifting top leg or adding a hip dip. Targets obliques and glute medius.' },
  pallof_press:    { name:'Pallof Press', sets:'3×10 each side', how:'Band at chest height, stand sideways to anchor. Press straight out in front — resist the rotation. Hold 2 sec. Anti-rotation core training.' },
  russian_twist:   { name:'Russian Twist', sets:'3×20 total', how:'Sit at 45°, feet slightly off floor. Rotate side to side touching floor each rep. Keep movement controlled — don\'t just swing arms. Add a weight for progression.' },
  // Upper / posture
  push_up:         { name:'Push-Up', sets:'3×12-15', how:'Hands shoulder-width, body in plank. Lower chest to floor with elbows at ~45°. Push back up fully extending arms. Scale: knee push-ups or feet elevated for more intensity.' },
  row:             { name:'Dumbbell Row', sets:'3×12 each side', how:'Hand and knee on bench, opposite hand holds dumbbell. Row elbow back and up keeping back flat. Squeeze shoulder blade at top. Lower fully.' },
  face_pull:       { name:'Face Pull (band)', sets:'3×15', how:'Band at face height. Pull toward face with elbows flaring out and up. Externally rotate at the top so knuckles face the ceiling. Targets rear delts and external rotators — critical for posture.' },
  // Mobility
  hip_90:          { name:'Hip 90/90 Stretch', sets:'2 min each side', how:'Sit with both legs at 90°. Lean over front shin keeping torso tall. Switch sides. Improves internal and external hip rotation — huge for runners.' },
  couch_stretch:   { name:'Couch Stretch', sets:'90 sec each side', how:'Back foot on wall/couch behind you, front knee at 90°. Squeeze glute of rear leg and bring hips forward. The best hip flexor stretch for runners.' },
  pigeon:          { name:'Pigeon Pose', sets:'90 sec each side', how:'From all fours, bring one shin forward parallel to hips (or angled). Sink hips toward floor. Use a block under hip if needed. Deep glute and piriformis release.' },
  down_dog:        { name:'Downward Dog', sets:'1 min hold + 10 calf pedals', how:'Hands and feet on floor, hips high in an inverted V. Pedal heels alternately to stretch calves. Walk hands toward feet slowly for hamstring progression.' },
  world_greatest:  { name:'World\'s Greatest Stretch', sets:'5 reps each side', how:'From a lunge, place same-side hand on ground inside front foot. Rotate the other arm up toward ceiling following with eyes. Return. Hits hip flexors, thoracic spine, and adductors simultaneously.' },
};

function buildStrengthSession(phase, injuries, focus) {
  const kn = injuries.some(i => ['knee','it-band'].includes(i));
  switch(focus) {
    case 'lower':
      if (phase === 'recovery') return [EX.glute_bridge, EX.clamshell, EX.calf_raise, EX.lat_band_walk];
      if (phase === 'base')     return [EX.hip_thrust, EX.single_leg_rdl, EX.step_up, EX.lat_band_walk];
      return [EX.bss, EX.rdl, EX.hip_thrust, EX.farmer_carry];
    case 'core':
      if (phase === 'recovery') return [EX.dead_bug, EX.bird_dog, EX.plank, EX.side_plank];
      if (phase === 'base')     return [EX.plank, EX.side_plank, EX.pallof_press, EX.dead_bug];
      return [EX.plank, EX.side_plank, EX.russian_twist, EX.pallof_press];
    case 'upper':
      return [EX.push_up, EX.row, EX.face_pull, EX.pull_up];
    case 'mobility':
      return [EX.hip_90, EX.couch_stretch, EX.pigeon, EX.world_greatest];
    default: // general
      if (phase === 'recovery') return [EX.glute_bridge, EX.clamshell, EX.dead_bug, EX.calf_raise];
      if (phase === 'base')     return kn ? [EX.single_leg_rdl, EX.hip_thrust, EX.lat_band_walk, EX.bird_dog]
                                          : [EX.single_leg_rdl, EX.goblet_squat, EX.step_up, EX.copenhagen_plank];
      return kn ? [EX.rdl, EX.hip_thrust, EX.pull_up, EX.farmer_carry]
                : [EX.split_squat, EX.deadlift, EX.lat_band_walk, EX.pull_up];
  }
}

// ─── XC progression helpers ──────────────────────────────────────────────────
function getSolesStrides(weekNum) {
  // Mirrors the published calendar: 2,4,6,8×15sec with cutback pattern
  const pat = [2, 4, 6, 8, 4, 6, 8, 8, 10, 10, 10, 8];
  return pat[Math.min(weekNum - 1, 11)];
}
function getSolesTRMiles(weekNum, weekMiles) {
  // TR distance grows with plan: 1mi (wk1) → 7mi (wk10)
  const pat = [1, 2, 3, 4, 4, 5, 5, 6, 6, 7, 7, 5];
  return Math.min(pat[Math.min(weekNum - 1, 11)], Math.round(weekMiles * 0.22));
}
function getSolesRoutine(weekNum) {
  const routines = ['Balance Routine', 'Lunge Matrix', 'Plank Matrix', 'Ankle Matrix', 'Mini Strength #1', 'Mini Strength #2'];
  return routines[(weekNum - 1) % routines.length];
}

// ─── Week schedule builder — Great Oak XC method ─────────────────────────────
// Weekly template mirrors the published summer calendar:
//   Mon: Training Run (TR) at goal race pace
//   Tue: Easy + cross-training + rotating strength routine
//   Wed: Easy + Core HIIT #1 + strength
//   Thu: Easy + progressive strides + cross-training + strength
//   Fri: Easy + Core HIIT #2 + strength
//   Sat: Long run + Core HIIT #3
//   Sun: Rest or bike/swim (doubles)
function buildWeekSchedule(weekNum, weekMiles, params) {
  const { goals, injuries, strengthFocus, fiveKSecs,
          workoutsPerWeek, longRunFreq, longRunMax, intensityBias } = params;
  const phase = weekNum <= 3 ? 'recovery' : weekNum <= 7 ? 'base' : weekNum <= 10 ? 'build' : 'peak-prep';
  const isRec = phase === 'recovery';
  const intMod = INTENSITY_MOD[intensityBias] || INTENSITY_MOD.balanced;

  const fiveKPerMile = fiveKSecs ? fiveKSecs / 3.1 : null;
  const easyPaceSecs = fiveKPerMile ? Math.round(fiveKPerMile + 90  + intMod.paceAdd) : null;
  const longPaceSecs = fiveKPerMile ? Math.round(fiveKPerMile + 105 + intMod.paceAdd) : null;
  const trPaceSecs   = fiveKPerMile ? Math.round(fiveKPerMile + 15  + intMod.paceAdd) : null;
  const kn  = injuries.some(i => ['knee','it-band','shin','stress'].includes(i));
  const ach = injuries.includes('achilles') || injuries.includes('plantar');

  const stridesCount = getSolesStrides(weekNum);
  const routine      = getSolesRoutine(weekNum);

  const isLongRunWeek = longRunFreq === 'every' ? true
    : longRunFreq === 'every-other' ? weekNum % 2 === 0
    : weekNum % 4 !== 3;

  // ── Compute daily mileage so all running days sum exactly to weekMiles ──────
  const longRunTarget = isLongRunWeek
    ? (longRunMax ? Math.min(Math.round(weekMiles * 0.30), longRunMax) : Math.round(weekMiles * 0.30))
    : 0;
  const satMiles = isLongRunWeek ? longRunTarget : Math.floor(weekMiles / 6); // Sat easy on off-weeks
  const remaining = weekMiles - satMiles;
  const NUM_WEEKDAY_RUN_DAYS = 5; // Mon–Fri
  const baseEasy = Math.floor(remaining / NUM_WEEKDAY_RUN_DAYS);
  const leftover = remaining % NUM_WEEKDAY_RUN_DAYS; // 0–4 extra miles
  const monMiles = Math.max(3, baseEasy + leftover); // Monday absorbs any rounding
  const easyMiles = Math.max(3, baseEasy);           // Tue–Fri
  const longRunMiles = isLongRunWeek ? (weekMiles - monMiles - easyMiles * 4) : 0;
  const trMiles = Math.max(1, Math.min(getSolesTRMiles(weekNum, weekMiles), monMiles - 2));

  const doTR      = workoutsPerWeek > 0 && !isRec;
  const doDoubles = goals.includes('cross');

  const schedule = [];
  for (let d = 0; d < 7; d++) {
    const dayName = DAYS[d];
    const strEx   = buildStrengthSession(phase, injuries, strengthFocus);
    let desc = '', type = 'rest', detail = null;

    if (d === 0) {
      // ── Monday: Training Run (TR) ────────────────────────────────────────
      if (doTR) {
        const wtype = nextWorkoutType();
        if (['intervals','hills'].includes(wtype)) {
          const res = buildWorkoutDay(wtype, monMiles, easyMiles, null, fiveKSecs, easyPaceSecs, phase);
          desc = res.desc; type = 'workout'; detail = res.detail;
        } else {
          desc = `Training Run — ${monMiles} mi total (${trMiles} mi at race pace${trPaceSecs ? ', ' + fmtPace(trPaceSecs) : ''})`;
          type = 'workout'; detail = buildTRDetail(trMiles, trPaceSecs, easyPaceSecs, weekNum, monMiles);
        }
      } else {
        desc = isRec ? `Easy run — ${monMiles} mi (recovery phase)${easyPaceSecs ? ' (' + fmtPace(easyPaceSecs) + ')' : ''}`
                     : `Easy run — ${monMiles} mi${easyPaceSecs ? ' (' + fmtPace(easyPaceSecs) + ')' : ''}`;
        type = 'easy'; detail = buildEasyDetail(monMiles, easyPaceSecs, false, [], phase);
      }

    } else if (d === 1) {
      // ── Tuesday: Easy + cross-training + rotating strength routine ────────
      desc = `Easy run — ${easyMiles} mi · cross-train + ${routine}`;
      type = 'easy'; detail = buildSolesTuesdayDetail(easyMiles, easyPaceSecs, strEx, routine, phase);

    } else if (d === 2) {
      // ── Wednesday: Easy + Core HIIT #1 + strength ─────────────────────────
      desc = `Easy run — ${easyMiles} mi · Core HIIT #1 + strength`;
      type = 'easy'; detail = buildSolesCoreHIITSessionDetail(easyMiles, easyPaceSecs, strEx, 1, phase);

    } else if (d === 3) {
      // ── Thursday: Easy + strides + cross-training + strength ─────────────
      desc = `Easy run — ${easyMiles} mi + ${stridesCount}×15 sec strides · cross-train + strength`;
      type = 'easy'; detail = buildSolesThursdayDetail(easyMiles, easyPaceSecs, stridesCount, strEx, phase, weekNum);

    } else if (d === 4) {
      // ── Friday: Easy + Core HIIT #2 + strength ───────────────────────────
      desc = `Easy run — ${easyMiles} mi · Core HIIT #2 + strength`;
      type = 'easy'; detail = buildSolesCoreHIITSessionDetail(easyMiles, easyPaceSecs, strEx, 2, phase);

    } else if (d === 5) {
      // ── Saturday: Long run (+ Core HIIT #3) ──────────────────────────────
      if (isLongRunWeek) {
        const ps = longPaceSecs ? ` (${fmtPace(longPaceSecs)})` : '';
        desc = `Long run — ${longRunMiles} mi easy${ps}${ach ? ' · flat course' : ''} + Core HIIT #3`;
        type = 'long'; detail = buildLongDetail(longRunMiles, longPaceSecs, ach, kn, weekNum, phase);
      } else {
        desc = `Easy run — ${satMiles} mi · Core HIIT #3 + strength`;
        type = 'easy'; detail = buildSolesCoreHIITSessionDetail(satMiles, easyPaceSecs, strEx, 3, phase);
      }

    } else {
      // ── Sunday: Rest or bike/swim (doubles) ──────────────────────────────
      if (doDoubles) {
        const bikeMin = weekNum <= 4 ? '30–40' : weekNum <= 8 ? '40–50' : '45–55';
        desc = `Bike or swim — ${bikeMin} min (doubles) · 100 push-ups + 300 sit-ups`;
        type = 'cross'; detail = buildCrossDetail(kn, ach);
      } else {
        desc = 'Rest day · 100 push-ups + 300 sit-ups (optional)';
        type = 'rest'; detail = buildRestDetail(weekNum);
      }
    }

    schedule.push({ day: dayName, desc, type, detail });
  }
  return schedule;
}

function buildWorkoutDay(wtype, workoutMiles, easyMiles, tempoPaceSecs, fiveKSecs, easyPaceSecs, phase) {
  switch(wtype) {
    case 'tempo': {
      const tmi = Math.max(1, Math.round(workoutMiles * 0.5));
      const ps = tempoPaceSecs ? ` (${fmtPace(tempoPaceSecs)})` : '';
      return { desc: `Tempo — 1 mi warmup + ${tmi} mi at comfortably hard${ps} + 1 mi cooldown`, detail: buildTempoDetail(tmi, tempoPaceSecs, workoutMiles) };
    }
    case 'fartlek':
      return { desc: `Fartlek — ${workoutMiles} mi with 6×1 min surges at 5K effort`, detail: buildFartlekDetail(workoutMiles, fiveKSecs) };
    case 'intervals':
      return { desc: `Track intervals — 1 mi warmup + 6×400m at 5K pace + 1 mi cooldown`, detail: buildIntervalsDetail(workoutMiles, fiveKSecs, tempoPaceSecs) };
    case 'hills':
      return { desc: `Hill repeats — ${Math.max(3,Math.round(workoutMiles*0.6))} mi with 8×60 sec hard uphill`, detail: buildHillsDetail(workoutMiles) };
    case 'progression': {
      const tmi = Math.round(workoutMiles + easyMiles);
      return { desc: `Progression run — ${tmi} mi, starting easy and finishing at tempo effort`, detail: buildProgressionDetail(tmi, easyPaceSecs, tempoPaceSecs) };
    }
    case 'strides':
    default:
      return { desc: `Easy run ${easyMiles} mi + 6×20 sec strides at end`, detail: buildStridesDetail(easyMiles, easyPaceSecs) };
  }
}

// ─── Detail builders ─────────────────────────────────────────────────────────
function buildEasyDetail(miles, paceSecs, hasStr, exercises, phase) {
  const paceStr = paceSecs ? `${fmtPace(paceSecs)} — should feel very comfortable` : 'conversational pace — you should be able to hold a full sentence';
  return {
    title: `Easy Run — ${miles} miles`, purpose: 'Easy runs build your aerobic base without adding training stress. Running at truly easy effort is where your body adapts — building mitochondria, improving fat metabolism, and developing the connective tissue that keeps you injury-free. Most runners go too fast here.',
    rpe: 3,
    sections: [
      { heading: 'Warm-Up', steps: [{ text: '<strong>Walk 2 min</strong> before running. Cold tendons are stiffer and more injury-prone.' }, { text: '<strong>Start slowly</strong> for the first 5 min. Don\'t check your pace — let the body wake up.' }] },
      { heading: 'Main Run', steps: [
        { text: `<strong>Pace:</strong> ${paceStr}.` },
        { text: '<strong>Talk test:</strong> recite a full sentence without gasping. If you can\'t, slow down — no exceptions on easy days.' },
        { text: '<strong>Zone 2 HR:</strong> roughly 60–70% max HR. For most runners ~130–150 bpm.' },
        { text: '<strong>Form check each mile:</strong> relaxed shoulders, arms at 90°, landing under your hips.' },
      ]},
      { heading: 'Cool-Down', steps: [{ text: 'Walk the final 3–5 min. Let HR drop below 110 before stretching.' }, { text: 'Hip flexor stretch 30 sec each side, calf stretch, standing quad stretch.' }] },
      ...(hasStr && exercises.length ? [{ heading: 'Strength After Run', exercises }] : []),
    ],
    tips: 'The #1 mistake: going too fast on easy days. If it feels embarrassingly slow, that\'s often the right pace.',
  };
}

function buildLongDetail(miles, paceSecs, ach, kn, weekNum, phase) {
  const paceStr = paceSecs ? fmtPace(paceSecs) : 'comfortable, conversational pace';
  return {
    title: `Long Run — ${miles} miles`, purpose: 'The long run builds aerobic capacity, strengthens connective tissue, teaches fat burning, and develops mental toughness. Keep these truly easy — the adaptation comes from time on feet, not intensity.',
    rpe: 4,
    sections: [
      { heading: 'Preparation', steps: [
        { text: '<strong>Night before:</strong> hydrate well, carb-focused dinner. Nothing unusual.' },
        { text: ach ? '<strong>Flat course preferred</strong> given your Achilles/plantar history — reduces calf load significantly.' : '<strong>Plan your route</strong> — know where to get water.' },
      ]},
      { heading: 'Pre-Run (30 min before)', steps: [
        { text: 'Light snack if over 75 min — banana, toast, or gel.' },
        { text: '<strong>Dynamic warm-up:</strong> leg swings ×10, hip circles ×10, high knees ×20, butt kicks ×20.' },
      ]},
      { heading: 'During', steps: [
        { text: `<strong>Pace:</strong> ${paceStr}. Start 10–15 sec/mi slower for the first 2 miles.` },
        { text: '<strong>Fuel every 45–50 min</strong> if over 75 min — gels, chews, or dates.' },
        { text: '<strong>Hydrate every 20–25 min</strong> even if not thirsty.' },
        { text: kn ? '<strong>Shorten stride on descents</strong> to reduce quad/knee stress.' : '<strong>Effort check at mile 3:</strong> you should feel like you have a lot left.' },
      ]},
      { heading: 'Recovery', steps: [
        { text: 'Walk 5–10 min immediately after — don\'t sit down right away.' },
        { text: '<strong>Within 30 min:</strong> 3:1 carb-to-protein snack (chocolate milk, Greek yogurt + fruit).' },
        { text: 'Full-body stretch: hip flexors, hamstrings, calves, IT band, glutes — 45 sec each.' },
      ]},
    ],
    tips: `At mile ${Math.round(miles * 0.6)}, if you feel great, resist the urge to pick up the pace. The purpose is time on feet. Fitness is absorbed during recovery.`,
  };
}

function buildTempoDetail(tmi, tempoPaceSecs, totalMiles) {
  const ps = tempoPaceSecs ? fmtPace(tempoPaceSecs) : 'comfortably hard — 7–8/10 effort';
  return {
    title: `Tempo Run — ${totalMiles} miles total`, purpose: 'Tempo runs raise your lactate threshold — the pace you can sustain before lactic acid builds faster than you can clear it. "Comfortably hard" is correct: hard enough you can\'t hold a conversation, but controlled enough you could sustain it 45–60 min.',
    rpe: 7,
    sections: [
      { heading: 'Warm-Up (1 mile)', steps: [{ text: '<strong>1 mile easy jog.</strong> Never skip this — jumping into tempo cold increases injury risk and makes it feel much harder.' }, { text: 'Add 3–4 strides (10 sec pickups) in the last 400m of warmup.' }] },
      { heading: `Tempo Segment (${tmi} miles)`, steps: [
        { text: `<strong>Target pace:</strong> ${ps}.` },
        { text: '<strong>Start slightly slower</strong> than target for the first half mile. Resist going out hard.' },
        { text: '<strong>Breathing:</strong> 2-2 rhythm (inhale 2 steps, exhale 2). Gasping = too fast.' },
        { text: '<strong>Form as fatigue builds:</strong> keep hips up, arms driving forward, not crossing midline.' },
      ]},
      { heading: 'Cool-Down (1 mile)', steps: [{ text: 'Drop to easy pace immediately. Jog out 1 mile, then walk 5 min.' }, { text: 'Stretch calves, hip flexors, and hamstrings.' }] },
    ],
    tips: 'Tempo effort = about 10-mile race pace. You can say 2–3 words but not a full sentence. If you had to stop mid-tempo, note the pace you actually held and target that next time.',
  };
}

function buildFartlekDetail(totalMiles, fiveKSecs) {
  const ps = fiveKSecs ? fmtPace(Math.round(fiveKSecs / 3.1)) : '5K race pace';
  return {
    title: `Fartlek — ${totalMiles} miles`, purpose: 'Fartlek ("speed play" in Swedish) is unstructured interval training — surges within a continuous run. It builds speed and gets your legs used to changing gears without the rigid pressure of track work. Perfect for the offseason.',
    rpe: 6,
    sections: [
      { heading: 'Warm-Up (10–15 min)', steps: [{ text: 'Easy jog for the first 10–15 min. Fully warm before any surges.' }, { text: 'Optional: 2–3 short strides in the last 5 min.' }] },
      { heading: 'Surges (6 × 1 min)', steps: [
        { text: `<strong>Pick up to:</strong> ${ps} effort for 1 minute.` },
        { text: '<strong>Recover:</strong> easy pace for 2 min between surges. Keep moving.' },
        { text: '<strong>Use landmarks</strong> if you don\'t have a watch — surge to the next block, lamppost, or corner.' },
        { text: '<strong>Effort over pace on hills:</strong> maintain the same feel, not the same speed.' },
      ]},
      { heading: 'Cool-Down', steps: [{ text: 'Finish remaining miles at easy pace.' }, { text: 'Walk 3–5 min, then stretch hip flexors and calves.' }] },
    ],
    tips: 'Don\'t overthink it. See a hill? Surge up it. See a park? Surge across it. The point is to reintroduce speed playfully — not to hit splits perfectly.',
  };
}

function buildIntervalsDetail(workoutMiles, fiveKSecs, tempoPaceSecs) {
  const kPace = fiveKSecs ? fmtPace(Math.round(fiveKSecs / 3.1)) : '5K race pace';
  const recPace = fiveKSecs ? fmtPace(Math.round(fiveKSecs / 3.1 + 120)) : 'easy jog';
  return {
    title: 'Track Intervals — 400m Repeats', purpose: 'Track intervals train your VO2max — the maximum rate your body can use oxygen. Running fast in short bursts with full recovery forces your cardiovascular system to work at near-maximum capacity, creating powerful adaptations. These hurt, but they work.',
    rpe: 8,
    sections: [
      { heading: 'Warm-Up (1.5 miles)', steps: [{ text: '<strong>1–1.5 mile easy jog.</strong> Do NOT skip this — muscles need to be warm before you ask them to fire fast.' }, { text: '4–6 strides of 80m (building from jog to fast over 60m, decelerate). This primes your neuromuscular system.' }] },
      { heading: 'Intervals (6 × 400m)', steps: [
        { text: `<strong>Target pace each 400m:</strong> ${kPace} — your current 5K race pace.` },
        { text: '<strong>Recovery:</strong> 200m slow jog or 90 sec walk between each repeat. Full recovery = better quality on each rep.' },
        { text: '<strong>Pacing strategy:</strong> run all reps at the same pace. It\'s tempting to go faster early — don\'t. A 400m split faster than your target means you went out too hard.' },
        { text: '<strong>Form at speed:</strong> drive knees up, push off fully, arms pumping. Don\'t tighten up in your shoulders.' },
      ]},
      { heading: 'Cool-Down (1 mile easy)', steps: [{ text: 'Easy 1 mile jog to flush lactic acid from legs.' }, { text: 'Walk 5 min, then stretch calves and hip flexors thoroughly — these take the most stress in fast running.' }] },
    ],
    tips: 'If you can\'t hold your target pace by rep 5–6, that\'s the right level — next time you\'ll hold it. If you feel easy through all 6, you went too slow.',
  };
}

function buildHillsDetail(workoutMiles) {
  return {
    title: 'Hill Repeats', purpose: 'Hill repeats build explosive leg strength, improve running economy, and raise your lactate threshold — all without the same impact stress as flat speedwork. They\'re one of the best injury-prevention workouts because the incline limits overstriding.',
    rpe: 8,
    sections: [
      { heading: 'Find the Right Hill', steps: [
        { text: '<strong>Grade:</strong> 4–8% incline. A hill where you noticeably slow down but can still run properly.' },
        { text: '<strong>Length:</strong> 100–200m — enough that each rep takes 60–90 seconds.' },
        { text: '<strong>Surface:</strong> grass or packed dirt is ideal. Pavement works fine.' },
      ]},
      { heading: 'Warm-Up (1.5 miles flat)', steps: [{ text: 'Jog 1–1.5 miles easy on flat ground before touching the hill.' }, { text: 'Include 4 strides at the base of the hill before starting reps.' }] },
      { heading: 'Repeats (8 × 60 sec)', steps: [
        { text: '<strong>Effort:</strong> hard but controlled — roughly 85–90% max effort. You should be breathing very hard but maintaining good form.' },
        { text: '<strong>Form going up:</strong> lean slightly into the hill from ankles (not waist), drive knees high, pump arms aggressively.' },
        { text: '<strong>Recovery:</strong> walk or easy jog back down the hill. Full recovery before next rep — usually 90–120 sec.' },
        { text: '<strong>Reps 7 and 8:</strong> expect them to feel much harder than rep 1. That\'s the point.' },
      ]},
      { heading: 'Cool-Down', steps: [{ text: 'Easy 1 mile on flat after final rep.' }, { text: 'Calf and Achilles stretch are essential after hill work — they take significant load on uphills.' }] },
    ],
    tips: 'Hills are like weight training for your legs — the incline forces your muscles to work harder with less pounding. Arthur Lydiard called hill repeats "the secret weapon." They\'re worth every rep.',
  };
}

function buildProgressionDetail(totalMiles, easyPaceSecs, tempoPaceSecs) {
  const ep = easyPaceSecs ? fmtPace(easyPaceSecs) : 'easy pace';
  const mp = easyPaceSecs ? fmtPace(easyPaceSecs - 20) : 'moderate pace';
  const tp = tempoPaceSecs ? fmtPace(tempoPaceSecs) : 'tempo effort';
  const t1 = Math.round(totalMiles / 3), t2 = Math.round(totalMiles / 3), t3 = totalMiles - t1 - t2;
  return {
    title: `Progression Run — ${totalMiles} miles`, purpose: 'A progression run teaches your body to run fast when fatigued — simulating the end of a race. It combines easy aerobic running with quality work in a single session, and is more forgiving than intervals because you ease into the effort.',
    rpe: 6,
    sections: [
      { heading: `First Third (${t1} miles)`, steps: [{ text: `<strong>Pace: ${ep}</strong> — genuinely easy. The natural instinct is to go out at marathon effort. Resist it.` }] },
      { heading: `Middle Third (${t2} miles)`, steps: [{ text: `<strong>Pace: ${mp}</strong> — roughly marathon effort. Still controlled, breathing rhythmically.` }, { text: 'Check in with your body — this is when you learn what "comfortably hard" feels like.' }] },
      { heading: `Final Third (${t3} miles)`, steps: [
        { text: `<strong>Pace: ${tp}</strong> — comfortably hard, threshold effort.` },
        { text: 'Don\'t sprint the last mile — hold steady effort. The goal is controlled discomfort, not all-out.' },
        { text: '<strong>Strong finish:</strong> hold form as fatigue sets in. Shoulders down, hips up, drive arms.' },
      ]},
      { heading: 'Cool-Down', steps: [{ text: 'Walk 5 min after completion. Stretch calves, hip flexors, and hamstrings.' }] },
    ],
    tips: 'The progression run is deceptively hard — it\'ll feel fine for most of the run and then suddenly challenging. That transition is exactly what you\'re training.',
  };
}

function buildStridesDetail(miles, easyPaceSecs) {
  const ps = easyPaceSecs ? fmtPace(easyPaceSecs) : 'easy pace';
  return {
    title: `Easy Run + Strides — ${miles} miles`, purpose: 'Strides keep your fast-twitch muscle fibers active without adding training stress. They maintain neuromuscular coordination — your body\'s ability to move efficiently at fast speeds — during high-volume, easy weeks. Think of them as "reminding your legs how to run fast."',
    rpe: 3,
    sections: [
      { heading: 'Easy Run', steps: [{ text: `<strong>${miles} miles at ${ps}.</strong> Treat this exactly like any easy day — conversational pace throughout.` }] },
      { heading: 'Strides (6 × 20 sec)', steps: [
        { text: '<strong>Find a flat, soft surface</strong> — grass is ideal. Do these after your run, on fresh legs.' },
        { text: '<strong>Each stride:</strong> accelerate over 5 sec, hold a fast, relaxed pace for 10 sec, decelerate over 5 sec. Total: 20 sec.' },
        { text: '<strong>Effort:</strong> ~85% — fast and relaxed, not tense and all-out. Your face should be loose.' },
        { text: '<strong>Recovery between:</strong> walk 60–90 sec back to your starting point. Full recovery each time.' },
        { text: '<strong>Focus on form:</strong> tall posture, high knees, full push-off, relaxed arms. Use these to practice running beautifully at speed.' },
      ]},
    ],
    tips: 'Strides should feel good — like shaking out stiff legs. If they feel labored or heavy, your body is telling you something. That\'s a sign to take an extra easy day instead.',
  };
}

function buildRestDetail(weekNum, withStrides = false) {
  return {
    title: withStrides ? 'Rest Day + Optional Strides' : 'Rest Day', purpose: 'Rest days are where adaptation happens. During rest, your body repairs micro-damage, rebuilds stronger, and consolidates aerobic gains. Skipping rest days prevents supercompensation — the process by which your body comes back fitter than before.',
    rpe: 0,
    sections: [
      { heading: 'Priorities', steps: [
        { text: '<strong>Sleep:</strong> 8–9 hours. Growth hormone (which repairs tissue) peaks during deep sleep.' },
        { text: '<strong>Protein:</strong> still eat 0.7–1g per lb bodyweight on rest days — muscle repair continues.' },
        { text: '<strong>Light movement is fine:</strong> 20 min walk, gentle yoga, foam rolling. Avoid elevating HR.' },
      ]},
      ...(withStrides ? [{ heading: 'Optional Strides (if fresh)', steps: [
        { text: '<strong>Flat grass surface. 4–6 × 20 sec strides:</strong> accelerate 5 sec, hold fast 10 sec, decelerate 5 sec. Walk back to start.' },
        { text: '<strong>Not sprints:</strong> 85% effort — relaxed and fast, not tense and all-out. They prime the neuromuscular system without adding stress.' },
      ]}] : []),
      { heading: 'Recovery Tools', steps: [
        { text: '<strong>Foam roll:</strong> quads, IT band, calves, thoracic spine — 60 sec per area.' },
        { text: '<strong>Legs up the wall:</strong> 10–15 min to reduce leg heaviness and improve venous return.' },
      ]},
    ],
    tips: 'Fitness is built in training, but absorbed during rest. The rest day is part of the plan, not a break from it.',
  };
}

function buildCrossDetail(kn, ach) {
  const pref = kn ? 'pool running or swimming' : ach ? 'cycling or elliptical' : 'cycling, elliptical, or swimming';
  return {
    title: 'Cross-Training Session', purpose: 'Cross-training gives aerobic stimulus without running impact. It lets you build fitness while connective tissue, tendons, and joints recover. In the offseason, it\'s a tool to add volume safely.',
    rpe: 4,
    sections: [
      { heading: 'Best Options for You', steps: [
        { text: `<strong>Recommended: ${pref}</strong>` },
        kn ? { text: '<strong>Pool running:</strong> use a pool buoy belt, maintain running form, 45–60 min at easy effort. Zero impact.' }
           : { text: '<strong>Cycling:</strong> 80–90 RPM at low resistance. Flat route or stationary bike.' },
        { text: '<strong>Elliptical:</strong> low resistance, high cadence. Push through the heel, not the toe.' },
      ]},
      { heading: 'Session Structure', steps: [
        { text: '<strong>5 min easy warm-up</strong> at low intensity.' },
        { text: '<strong>20–30 min at easy effort</strong> — Zone 2 equivalent (can hold a conversation).' },
        { text: '<strong>5 min cool-down</strong> and light stretching.' },
      ]},
    ],
    tips: 'Cross-training sessions should feel like easy run days — not workouts. Blood flow and aerobic maintenance, not intensity.',
  };
}

// ─── Method-specific detail builders ─────────────────────────────────────────

function buildTRDetail(trMiles, trPaceSecs, easyPaceSecs, weekNum, totalMiles) {
  const ps = trPaceSecs ? fmtPace(trPaceSecs) : 'goal XC race pace — controlled, sustained effort';
  const ep = easyPaceSecs ? fmtPace(easyPaceSecs) : 'easy/conversational pace';
  const phaseNote = weekNum <= 3 ? `Week ${weekNum} — foundational TR. Focus on pace consistency over distance.`
    : weekNum <= 7 ? `Week ${weekNum} — TR volume is building. Aim for even-effort splits throughout.`
    : `Week ${weekNum} — you've built the base. Goal pace should feel more natural now.`;
  const warmupMi = totalMiles ? totalMiles - trMiles - 1 : 1;
  const cooldownMi = 1;
  return {
    title: `Training Run — ${totalMiles || trMiles + 2} miles total (${trMiles} mi at race pace)`,
    purpose: 'The Training Run (TR) is the cornerstone of the Great Oak XC program. Varsity boys target 6:00–6:15/mi; girls 7:00–7:15/mi — goal cross country race pace, run with control. It\'s not a time trial. Over 12 weeks TR distance grows from 1 mile to 5–7 miles, building race-specific aerobic fitness that easy running alone can\'t replicate.',
    rpe: 6,
    sections: [
      { heading: `Warm-Up (${warmupMi} mile${warmupMi > 1 ? 's' : ''} easy)`, steps: [
        { text: `<strong>${warmupMi} mile${warmupMi > 1 ? 's' : ''} easy jog</strong> at ${ep}.` },
        { text: '<strong>Dynamic warm-up before jog:</strong> leg swings ×10, high knees ×20, butt kicks ×20.' },
        { text: '<strong>3–4 strides</strong> of 15–20 sec in the final 400m — build toward goal race pace gradually.' },
      ]},
      { heading: `Training Run Segment (${trMiles} miles at race pace)`, steps: [
        { text: `<strong>Target pace: ${ps}.</strong>` },
        { text: '<strong>First 400m slightly conservative</strong> — settle in, then lock into goal pace.' },
        { text: '<strong>Effort cue:</strong> 6/10 — working hard but completely in control. Not suffering.' },
        { text: '<strong>Form at race pace:</strong> tall posture, hips forward, relaxed shoulders, arms driving forward-back (not crossing midline).' },
        { text: `<strong>${phaseNote}</strong>` },
      ]},
      { heading: 'Cool-Down (1 mile easy)', steps: [
        { text: `<strong>Drop to easy pace immediately</strong> after TR. ${ep}.` },
        { text: 'Walk the final 3–4 min. Stretch hip flexors, calves, and hamstrings for 30 sec each.' },
      ]},
    ],
    tips: 'The TR is not a time trial. Hit the target pace, don\'t race it. The best programs run this exact pace Monday after Monday — the stimulus compounds over the summer and you show up to practice a different runner.',
  };
}

const SOLES_ROUTINES = {
  'Balance Routine': [
    { name: 'Single-Leg Balance', sets: '3×30 sec each foot', how: 'Stand on one leg, slight knee bend, eyes closed. Progress: stand on a folded towel or cushion for instability. Builds ankle proprioception essential for XC terrain.' },
    { name: 'Single-Leg Calf Raise', sets: '3×20 each', how: 'Stand on a step edge, one foot. Lower heel below step, press up fully onto toe. Slow and controlled. Strengthens the full calf-Achilles complex.' },
    { name: 'Y-T-W (band or prone)', sets: '3×10 each position', how: 'Light band or lie face down. Raise arms into Y (diagonal overhead), then T (straight out to sides), then W (bent at 90°). Builds posterior shoulder and improves posture for uphill running.' },
    { name: 'Single-Leg RDL (balance focus)', sets: '3×10 each side', how: 'Hinge forward on one leg, opposite leg extends back, back flat. Hold 2 sec at bottom. No load needed — focus on balance and hip hinge mechanics.' },
  ],
  'Lunge Matrix': [
    { name: 'Forward Lunge', sets: '2×10 each side', how: 'Step forward, drop back knee toward floor. Front shin stays near vertical. Push back through front heel. Keep torso upright — don\'t lean forward.' },
    { name: 'Reverse Lunge', sets: '2×10 each side', how: 'Step back, both knees at ~90°. Return by driving the front heel into the floor. Less knee stress than forward lunge — great if knees are sensitive.' },
    { name: 'Lateral Lunge', sets: '2×10 each side', how: 'Step wide to the side, sit hips back and down over that foot. Keep opposite leg straight and extended. Stretch inner thigh. Return. Targets hip abductors.' },
    { name: 'Curtsy Lunge', sets: '2×10 each side', how: 'Step behind and across (like a curtsy). Front knee stays over front foot. Targets glute medius — critical for knee stability and XC performance.' },
  ],
  'Plank Matrix': [
    { name: 'Standard Plank', sets: '3×45 sec', how: 'Forearms on floor, body in straight line. Brace core hard — don\'t hold your breath. Steady inhale-exhale throughout.' },
    { name: 'Side Plank (right)', sets: '3×30 sec', how: 'Right forearm on floor, body stacked straight. Hold without hips dropping. Targets right oblique and glute medius.' },
    { name: 'Side Plank (left)', sets: '3×30 sec', how: 'Left forearm on floor. Mirror the right side. Balance both sides for injury prevention.' },
    { name: 'Plank Up-Downs', sets: '3×10', how: 'Start in forearm plank. Push up one arm at a time to high plank, then lower one arm at a time. Alternate leading arm each set. Keep hips level and still throughout.' },
  ],
  'Ankle Matrix': [
    { name: 'Ankle Alphabet', sets: '2× each foot', how: 'Sit or lie down. Trace A–Z with your big toe using only your ankle — not your entire leg. Builds ankle mobility and proprioception. Do it slowly and deliberately.' },
    { name: 'Banded Ankle Dorsiflexion', sets: '2×15 each', how: 'Band looped around ankle pulling back. Shift knee forward over foot against resistance. Improves ankle mobility critical for uphill running and long XC courses.' },
    { name: 'Calf Raise (3 foot positions)', sets: '2×15 each position', how: 'Toes forward, then toes out 30°, then toes in 30°. Each position targets a different head of the calf. 2 sec up, 2 sec down — slow and controlled.' },
    { name: 'Single-Leg Balance on Cushion', sets: '3×30 sec each', how: 'Stand on a folded towel or balance disc. Slight knee bend, look forward. Arms out for balance. This builds proprioceptive strength to prevent ankle sprains on uneven XC terrain.' },
  ],
  'Mini Strength #1': [
    { name: 'Glute Bridge', sets: '3×15', how: 'Lie on back, knees bent. Drive hips up, squeeze glutes 1 sec at top, lower with control. Foundational glute activation — do these daily.' },
    { name: 'Clamshell', sets: '3×20 each side', how: 'Side-lying, hips stacked at 45°. Rotate top knee up like a clamshell — stop at 45°. Return slowly. Gluteus medius activation for knee tracking.' },
    { name: 'Dead Bug', sets: '3×10 each side', how: 'Back on floor, arms up, knees at 90°. Lower opposite arm + leg toward floor while pressing lower back flat. Exhale on the way down. Anti-extension core.' },
    { name: 'Push-Up', sets: '3×15', how: 'Body in plank, elbows at ~45°. Lower chest to floor, press up. These count toward the daily 100 push-up goal.' },
  ],
  'Mini Strength #2': [
    { name: 'Hip Thrust', sets: '3×12', how: 'Back on bench, weight across hips. Drive hips up until body is parallel to floor. Squeeze glutes hard at top. The most effective glute builder for runners.' },
    { name: 'Step-Up', sets: '3×10 each side', how: 'Box at ~knee height. Step up with one leg, fully extend at top, lower slowly. The working leg does all the work — no push from the trailing foot.' },
    { name: 'Copenhagen Plank', sets: '3×8 each side', how: 'Side plank with top foot on bench. Lift bottom leg to meet top foot, hold 2 sec, lower. Targets hip adductors — key for knee health and IT band function.' },
    { name: 'Sit-Up', sets: '3×30', how: 'Full range of motion — lie back fully, sit up with control. Counts toward the daily 300 sit-up goal. Don\'t yank your neck.' },
  ],
};

function buildSolesTuesdayDetail(miles, easyPaceSecs, strEx, routineName, phase) {
  const ep = easyPaceSecs ? fmtPace(easyPaceSecs) : 'easy, conversational pace';
  const routine = SOLES_ROUTINES[routineName] || SOLES_ROUTINES['Mini Strength #1'];
  return {
    title: `Easy Run + Cross-Train + ${routineName}`,
    purpose: `The program stacks daily strength work on top of running. Tuesday combines aerobic mileage with cross-training (bike or swim) and the ${routineName} — a deliberate circuit targeting structural needs of XC runners. Done consistently across the summer, this work prevents the injuries that sideline athletes when volume peaks in the fall.`,
    rpe: 3,
    sections: [
      { heading: `Easy Run (${miles} miles)`, steps: [
        { text: `<strong>Pace: ${ep}.</strong> Fully conversational — no pushing on non-TR days.` },
        { text: '<strong>Morning preferred</strong> for the run when possible. Cross-train as a separate afternoon session (doubles).' },
      ]},
      { heading: 'Cross-Training (30–45 min)', steps: [
        { text: '<strong>Bike or swim</strong> at easy aerobic effort. This is your double.' },
        { text: '<strong>Sustained effort</strong> — swimming or aqua jogging, not recreational splashing.' },
        { text: '<strong>Stationary bike:</strong> 80–90 RPM, low resistance. Spin your legs, don\'t grind.' },
      ]},
      { heading: routineName, exercises: routine },
      { heading: '100 Push-Ups + 300 Sit-Ups (daily total)', steps: [
        { text: '<strong>The Great Oak daily standard:</strong> accumulate 100 push-ups and 300 sit-ups throughout the day — in sets of 10–20 whenever you have a moment. Include some here after your strength circuit.' },
      ]},
    ],
    tips: 'The cross-train double is the highest-leverage thing you can add this summer. It builds aerobic fitness with zero running impact. Start with 20 min if 45 feels like too much.',
  };
}

const CORE_HIIT = {
  1: [
    { name: 'Plank', sets: '3×45 sec', how: 'Forearms on floor, body straight. Brace core — don\'t hold breath. Steady breathing. Don\'t let hips sag.' },
    { name: 'Dead Bug', sets: '3×10 each side', how: 'Back on floor, arms up, knees at 90°. Lower opposite arm + leg toward floor while pressing lower back flat. Exhale as you lower. Key anti-extension move.' },
    { name: 'Side Plank', sets: '3×30 sec each side', how: 'Forearm on floor, body stacked straight. Hold without hips dropping or rising. Critical stability for XC hills.' },
    { name: 'Bird Dog', sets: '3×10 each side', how: 'All fours, neutral spine. Extend opposite arm and leg parallel to floor. Hold 2 sec. Don\'t let hips rotate — that\'s the whole point.' },
  ],
  2: [
    { name: 'Russian Twist', sets: '3×20 total', how: 'Sit at 45°, feet raised. Rotate side to side touching floor each rep. Controlled — don\'t just swing arms. Add a weight for progression.' },
    { name: 'Leg Raise', sets: '3×15', how: 'Lie on back, hands under lower back. Raise legs to 90°, lower slowly while pressing lower back flat. The lowering phase is where strength is built.' },
    { name: 'Hollow Body Hold', sets: '3×30 sec', how: 'Lie on back. Press lower back to floor, arms overhead, legs straight — lift shoulders and legs slightly into a "hollow" position. Gymnastics-based core strength.' },
    { name: 'Pallof Press', sets: '3×10 each side', how: 'Band at chest height, stand sideways to anchor. Press straight out from chest and resist the rotation. Hold each press 2 sec. Anti-rotation training.' },
  ],
  3: [
    { name: 'Mountain Climbers', sets: '3×30 sec', how: 'High plank position. Drive knees to chest alternately at a controlled pace. Keep hips level and stable — don\'t let them bounce or pike up.' },
    { name: 'V-Sit', sets: '3×30 sec', how: 'Sit with both legs and torso raised — balance on tailbone in a V shape. Arms extended forward. Challenges hip flexors and core simultaneously.' },
    { name: 'Superman Hold', sets: '3×10 (3 sec hold)', how: 'Lie face down. Simultaneously raise arms, chest, and legs off floor. Hold 3 sec each rep. Builds posterior chain: glutes, lower back, upper back.' },
    { name: 'Inchworm', sets: '3×8', how: 'Stand, fold forward, walk hands out to plank, optional push-up, walk hands back, stand. Full-body mobility and strength in one movement.' },
  ],
};

function buildSolesCoreHIITSessionDetail(miles, easyPaceSecs, strEx, hiitNum, phase) {
  const ep = easyPaceSecs ? fmtPace(easyPaceSecs) : 'easy, conversational pace';
  const dayLabel = hiitNum === 1 ? 'Wednesday' : hiitNum === 2 ? 'Friday' : 'Saturday';
  const exercises = CORE_HIIT[hiitNum] || CORE_HIIT[1];
  return {
    title: `Easy Run + Core HIIT #${hiitNum} + Strength`,
    purpose: `Core HIIT #${hiitNum} is the ${dayLabel} circuit — a targeted rotation that builds the midsection strength needed to maintain form in the final mile of a race. Combined with daily push-ups, sit-ups, and strength training, these sessions create the structural resilience the best XC programs are known for.`,
    rpe: 3,
    sections: [
      { heading: `Easy Run (${miles} miles)`, steps: [
        { text: `<strong>Pace: ${ep}.</strong> This is a recovery-pace run — not a workout. Easy effort only.` },
        { text: 'Use this time to flush the legs and stay aerobically active. Check form — tall posture, relaxed shoulders.' },
      ]},
      { heading: `Core HIIT #${hiitNum}`, exercises },
      { heading: 'Strength Training', exercises: strEx },
      { heading: '100 Push-Ups + 300 Sit-Ups (daily total)', steps: [
        { text: '<strong>The Great Oak daily standard.</strong> Accumulate throughout the day. Include a set here after Core HIIT.' },
      ]},
    ],
    tips: `Core HIIT cycles through 3 routines across the week (#1 Wed, #2 Fri, #3 Sat). Each hits different movement patterns — don't skip them just because they're not "running."`,
  };
}

function buildSolesThursdayDetail(miles, easyPaceSecs, stridesCount, strEx, phase, weekNum) {
  const ep = easyPaceSecs ? fmtPace(easyPaceSecs) : 'easy, conversational pace';
  return {
    title: `Easy Run + ${stridesCount}×15 sec Strides + Cross-Train + Strength`,
    purpose: `Strides on Thursday keep athletes neuromuscularly sharp during high-volume base building. The count progresses from 2 reps in week 1 to 8–10 reps by week 8+, exactly mirroring the published Great Oak summer calendar. They\'re short enough not to add real fatigue but important enough to maintain running economy and speed coordination.`,
    rpe: 4,
    sections: [
      { heading: `Easy Run (${miles} miles)`, steps: [
        { text: `<strong>Pace: ${ep}.</strong> Conversational and relaxed. Save the legs for strides at the end.` },
      ]},
      { heading: `${stridesCount} × 15-Second Strides`, steps: [
        { text: '<strong>Flat, soft surface</strong> — grass preferred. Do strides at the very end of the run.' },
        { text: '<strong>Each stride:</strong> accelerate over 5 sec → hold fast, relaxed effort for 5 sec → decelerate 5 sec. Total: 15 sec per stride.' },
        { text: '<strong>Effort:</strong> ~85% — fast and smooth. NOT sprinting. Your face and shoulders should be loose.' },
        { text: '<strong>Recovery:</strong> walk 60–90 sec back to start between each stride. Full recovery every time.' },
        { text: `<strong>Week ${weekNum}: ${stridesCount} strides.</strong> ${weekNum <= 4 ? 'Early progression — focus on acceleration mechanics, not maximum speed.' : weekNum <= 8 ? 'Volume is building. These should feel natural and powerful.' : 'You\'ve built real speed coordination. These should feel smooth and fast.'}` },
      ]},
      { heading: 'Cross-Training (30–45 min)', steps: [
        { text: '<strong>Bike or swim</strong> as your afternoon double — a separate session, not immediately after the run.' },
        { text: 'Easy aerobic effort. This is base-building, not a workout.' },
      ]},
      { heading: 'Strength Training', exercises: strEx },
    ],
    tips: 'Strides are the highest return-on-investment activity in the program. They prime fast-twitch fibers, reinforce running form at speed, and add zero meaningful fatigue. Never skip them.',
  };
}

// ─── Standalone strength-only detail ────────────────────────────────────────
function buildStrengthOnlyDetail(exercises, phase) {
  return {
    title: 'Strength Session', purpose: 'Dedicated strength training builds the structural resilience that keeps runners injury-free and improves running economy. Offseason is the best time to build a real foundation — you can handle more load when mileage is lower.',
    rpe: 6,
    sections: [
      { heading: 'Warm-Up (5–10 min)', steps: [{ text: 'Light cardio (jog, row, bike) + dynamic movements: leg swings, hip circles, arm circles ×10 each.' }] },
      { heading: 'Main Session', exercises },
      { heading: 'Cool-Down', steps: [{ text: 'Full-body stretch: 30–45 sec per major muscle group worked.' }] },
    ],
    tips: 'Prioritize form over weight. For runners, the goal is neuromuscular control and connective tissue strength, not max lifts.',
  };
}

// ─── Modal ───────────────────────────────────────────────────────────────────
function openDayModal(dayName, weekNum, dayIdx, d) {
  if (!d.detail) return;
  currentModal = { weekNum, dayIdx };
  document.getElementById('modal-day-label').textContent = `${dayName} · Week ${weekNum}`;
  document.getElementById('modal-title').textContent = d.detail.title;

  const body = document.getElementById('modal-body');
  let html = '';

  html += `<div class="detail-section"><h4>Why this session</h4><div class="purpose-box">${d.detail.purpose}</div></div>`;

  if (d.detail.rpe !== undefined) {
    const c = d.detail.rpe <= 3 ? 'var(--green)' : d.detail.rpe <= 6 ? 'var(--accent)' : 'var(--accent2)';
    const lbl = d.detail.rpe === 0 ? 'Rest' : d.detail.rpe <= 3 ? 'Very Easy' : d.detail.rpe <= 5 ? 'Moderate' : d.detail.rpe <= 7 ? 'Hard' : 'Very Hard';
    html += `<div class="detail-section"><h4>Effort — RPE ${d.detail.rpe}/10 (${lbl})</h4>
      <div class="rpe-track"><div class="rpe-fill" style="width:${d.detail.rpe*10}%;background:${c}"></div></div>
      <div class="rpe-labels"><span>Rest</span><span>Easy</span><span>Moderate</span><span>Hard</span><span>Max</span></div>
    </div>`;
  }

  d.detail.sections.forEach(sec => {
    html += `<div class="detail-section"><h4>${sec.heading}</h4>`;
    if (sec.exercises) {
      html += `<div class="exercise-list">` + sec.exercises.map(ex =>
        `<div class="exercise"><div class="exercise-name">${ex.name}</div><div class="exercise-sets">${ex.sets}</div><div class="exercise-how">${ex.how}</div></div>`
      ).join('') + `</div>`;
    } else if (sec.steps) {
      html += `<div class="step-list">` + sec.steps.map((s, i) =>
        `<div class="step"><div class="step-num">${i+1}</div><div class="step-text">${s.text}</div></div>`
      ).join('') + `</div>`;
    }
    html += `</div>`;
  });

  if (d.detail.tips) {
    html += `<div class="detail-section"><div class="tip-box"><p><span class="tip-label">Tip</span> ${d.detail.tips}</p></div></div>`;
  }

  // Swap section
  html += `<div class="detail-section">
    <hr class="swap-divider"/>
    <h4>Replace this session with</h4>
    <div class="swap-row">
      <button class="swap-btn" data-t="easy" onclick="swapSession('easy')">Easy Run</button>
      <button class="swap-btn" data-t="workout" onclick="swapSession('workout')">Workout</button>
      <button class="swap-btn" data-t="long" onclick="swapSession('long')">Long Run</button>
      <button class="swap-btn" data-t="strength" onclick="swapSession('strength')">Strength Only</button>
      <button class="swap-btn" data-t="cross" onclick="swapSession('cross')">Cross-Train</button>
      <button class="swap-btn" data-t="rest" onclick="swapSession('rest')">Rest Day</button>
    </div>
  </div>`;

  body.innerHTML = html;
  document.getElementById('modal-overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function swapSession(newType) {
  if (!currentModal || !planState.params) return;
  const { weekNum, dayIdx } = currentModal;
  const p = planState.params;
  const weekMi = (planState.weekMiles[weekNum-1] || 30) + (planState.weekOverrides[weekNum] || 0);
  const phase = weekNum <= 3 ? 'recovery' : weekNum <= 7 ? 'base' : weekNum <= 10 ? 'build' : 'peak-prep';
  const kn = p.injuries.some(i => ['knee','it-band'].includes(i));
  const ach = p.injuries.includes('achilles') || p.injuries.includes('plantar');
  const _fkpm = p.fiveKSecs ? p.fiveKSecs / 3.1 : null;
  const easyPaceSecs  = _fkpm ? Math.round(_fkpm + 90)  : null;
  const longPaceSecs  = _fkpm ? Math.round(_fkpm + 105) : null;
  const tempoPaceSecs = _fkpm ? Math.round(_fkpm + 20)  : null;
  const otherMiles = Math.max(3, Math.round(weekMi * 0.15));
  const workoutMiles = Math.max(3, Math.round(weekMi * 0.18));
  const longRunMiles = Math.round(weekMi * 0.30);

  let newDay;
  const dayName = DAYS[dayIdx];
  switch(newType) {
    case 'easy':
      newDay = { day: dayName, type: 'easy', desc: `Easy run — ${otherMiles} mi${easyPaceSecs ? ' (' + fmtPace(easyPaceSecs) + ')' : ''}`, detail: buildEasyDetail(otherMiles, easyPaceSecs, false, [], phase) }; break;
    case 'workout': {
      const wt = nextWorkoutType();
      const r = buildWorkoutDay(wt, workoutMiles, otherMiles, tempoPaceSecs, p.fiveKSecs, easyPaceSecs, phase);
      newDay = { day: dayName, type: 'workout', desc: r.desc, detail: r.detail }; break;
    }
    case 'long':
      newDay = { day: dayName, type: 'long', desc: `Long run — ${longRunMiles} mi easy${longPaceSecs ? ' (' + fmtPace(longPaceSecs) + ')' : ''}`, detail: buildLongDetail(longRunMiles, longPaceSecs, ach, kn, weekNum, phase) }; break;
    case 'strength': {
      const ex = buildStrengthSession(phase, p.injuries, p.strengthFocus);
      newDay = { day: dayName, type: 'strength', desc: 'Strength session (standalone)', detail: buildStrengthOnlyDetail(ex, phase) }; break;
    }
    case 'cross':
      newDay = { day: dayName, type: 'cross', desc: 'Cross-training — 30-40 min easy', detail: buildCrossDetail(kn, ach) }; break;
    default:
      newDay = { day: dayName, type: 'rest', desc: 'Rest day', detail: buildRestDetail(weekNum) };
  }

  // Update stored schedule
  if (planState.schedule[weekNum-1]) planState.schedule[weekNum-1][dayIdx] = newDay;

  // Update DOM
  const row = document.querySelector(`[data-week="${weekNum}"][data-day-idx="${dayIdx}"]`);
  if (row) {
    row.querySelector('.day-desc').textContent = newDay.desc;
    const typeEl = row.querySelector('.day-type');
    typeEl.className = `day-type type-${newDay.type}`;
    typeEl.textContent = newDay.type;
    row.onclick = () => openDayModal(newDay.day, weekNum, dayIdx, newDay);
  }
  closeModalDirect();
}

function closeModal(e) { if (e.target === document.getElementById('modal-overlay')) closeModalDirect(); }
function closeModalDirect() { document.getElementById('modal-overlay').classList.remove('open'); document.body.style.overflow = ''; }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModalDirect(); });

// ─── Week mileage adjustment ─────────────────────────────────────────────────
function adjustWeek(weekNum, delta, event) {
  event.stopPropagation();
  planState.weekOverrides[weekNum] = (planState.weekOverrides[weekNum] || 0) + delta;
  const base = planState.weekMiles[weekNum-1] || 0;
  const total = Math.max(5, base + planState.weekOverrides[weekNum]);
  const numEl = document.getElementById(`wk-mi-${weekNum}`);
  if (numEl) numEl.textContent = total;
}

// ─── Main plan generator ─────────────────────────────────────────────────────
function generatePlan() {
  const peakMiles  = parseFloat(document.getElementById('peak-miles').value) || 30;
  const fiveKSecs  = parseFiveK(document.getElementById('five-k').value);
  const strengthLevel = document.getElementById('strength-level').value;
  const targetRace = document.getElementById('target-race').value;
  const daysPerWeek  = parseInt(document.getElementById('days-per-week').value);
  const injuries   = getSelectedTags('injury-tags');
  const goals      = getSelectedTags('goal-tags');
  const workoutsPerWeek  = getPillValue('workouts-per-week');
  const strengthDaysPW   = getPillValue('strength-days-pw');
  const strengthFocus    = document.getElementById('strength-focus').value;
  const longRunFreq      = document.getElementById('long-run-freq').value;
  const longRunMax       = parseFloat(document.getElementById('long-run-max').value) || null;
  const intensityBias    = selectedIntensity;
  const workoutTypes     = getSelectedTags('workout-type-tags');

  const params = { peakMiles, fiveKSecs, strengthLevel, targetRace, daysPerWeek, injuries, goals,
                   workoutsPerWeek, strengthDaysPW, strengthFocus, longRunFreq, longRunMax, intensityBias };

  const weekMilesArr = computeWeekMiles(peakMiles, selectedRamp, goals);
  planState = { params, weekMiles: weekMilesArr, weekOverrides: {}, schedule: [] };
  initWorkoutQueue(workoutTypes);

  // Render meta
  document.getElementById('plan-meta').innerHTML = [
    `<div class="badge">Peak <span>${peakMiles} mi/wk</span></div>`,
    `<div class="badge">Start <span>${weekMilesArr[0]} mi</span></div>`,
    `<div class="badge">Plan peak <span>${Math.max(...weekMilesArr)} mi</span></div>`,
    `<div class="badge">Ramp <span>${RAMP_CONFIG[selectedRamp].label}</span></div>`,
    `<div class="badge">Intensity <span>${intensityBias}</span></div>`,
    workoutsPerWeek > 0 ? `<div class="badge">Workouts/wk <span>${workoutsPerWeek}</span></div>` : '',
    targetRace ? `<div class="badge">Goal race <span>${targetRace}</span></div>` : '',
  ].join('');

  const phases = [
    { label: 'Phase 1 — Base: Aerobic Foundation (Wks 1–3)',      cssType: 'recovery', weeks: [1,2,3] },
    { label: 'Phase 2 — Base: Volume Build + Strides (Wks 4–7)',  cssType: 'base',     weeks: [4,5,6,7] },
    { label: 'Phase 3 — Race-Prep: TR + Long Run Peak (Wks 8–10)', cssType: 'build',    weeks: [8,9,10] },
    { label: 'Phase 4 — Pre-Season Sharpening (Wks 11–12)',        cssType: 'strength', weeks: [11,12] },
  ];

  const phasesEl = document.getElementById('plan-phases');
  phasesEl.innerHTML = '';

  phases.forEach(phase => {
    const phaseDiv = document.createElement('div');
    phaseDiv.className = 'phase-block';
    phaseDiv.innerHTML = `<div class="phase-label ${phase.cssType}">${phase.label}</div>`;

    phase.weeks.forEach(w => {
      const mi = weekMilesArr[w-1];
      const schedule = buildWeekSchedule(w, mi, params);
      planState.schedule[w-1] = schedule;
      const isCut = CUTBACK.has(w);

      const card = document.createElement('div');
      card.className = 'week-card';

      const hdr = document.createElement('div');
      hdr.className = 'week-header';
      hdr.innerHTML = `
        <h3>Week ${w}${isCut ? ' — Cutback' : ''}</h3>
        <div class="week-info">
          <div class="week-miles-ctrl">
            <button class="adj-btn" onclick="adjustWeek(${w}, -2, event)">−</button>
            <div class="week-miles-num"><span id="wk-mi-${w}">${mi}</span> mi</div>
            <button class="adj-btn" onclick="adjustWeek(${w}, 2, event)">+</button>
          </div>
          <div class="chevron">▼</div>
        </div>`;
      hdr.addEventListener('click', () => toggleWeek(hdr));

      const body = document.createElement('div');
      body.className = 'week-body';

      schedule.forEach((d, di) => {
        const row = document.createElement('div');
        row.className = 'day-row';
        row.dataset.week = w;
        row.dataset.dayIdx = di;
        row.innerHTML = `
          <div class="day-name">${d.day}</div>
          <div class="day-desc">${d.desc}</div>
          <div class="day-right">
            <div class="day-type type-${d.type}">${d.type}</div>
            <div class="day-arrow">›</div>
          </div>`;
        row.onclick = () => openDayModal(d.day, w, di, d);
        body.appendChild(row);
      });

      card.appendChild(hdr);
      card.appendChild(body);
      phaseDiv.appendChild(card);
    });

    phasesEl.appendChild(phaseDiv);
  });

  // Open week 1 by default
  const firstHdr = phasesEl.querySelector('.week-header');
  if (firstHdr) toggleWeek(firstHdr);

  const planSection = document.getElementById('plan-section');
  planSection.classList.add('visible');
  planSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function toggleWeek(hdr) {
  hdr.nextElementSibling.classList.toggle('open');
  hdr.querySelector('.chevron').classList.toggle('open');
}

function toggleAllWeeks(expand) {
  document.querySelectorAll('.week-body').forEach(b => b.classList[expand ? 'add' : 'remove']('open'));
  document.querySelectorAll('.chevron').forEach(c => c.classList[expand ? 'add' : 'remove']('open'));
}

function exportPlan() {
  const lines = ['OFFSEASON TRAINING PLAN — 12 WEEKS\n'];
  document.querySelectorAll('.week-card').forEach(card => {
    const title = card.querySelector('h3').textContent;
    const mi = card.querySelector('.week-miles-num').textContent.trim();
    lines.push(`\n--- ${title} | ${mi} ---`);
    card.querySelectorAll('.day-row').forEach(row => {
      lines.push(`  ${row.querySelector('.day-name').textContent}: ${row.querySelector('.day-desc').textContent}`);
    });
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain' }));
  a.download = 'offseason-training-plan.txt';
  a.click();
}

// Initial chart paint
updateChart();
