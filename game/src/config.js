// Every tuning number, team and colour in one place. The match is played on a fixed
// 1280x720 logical pitch; the renderer scales it to the window, so no rule below depends
// on the screen size.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match lasts two minutes; reaching 3 goals ends it early. */
export const MATCH_SECONDS = 120;
export const WIN_GOALS = 3;

export const PITCH = {
  left: 96,
  top: 104,
  right: 1184,
  bottom: 648,
  goalHalf: 78,
  goalDepth: 30,
  postRadius: 6,
};
PITCH.width = PITCH.right - PITCH.left;
PITCH.height = PITCH.bottom - PITCH.top;
PITCH.centerX = (PITCH.left + PITCH.right) / 2;
PITCH.centerY = (PITCH.top + PITCH.bottom) / 2;

export const BALL = { radius: 9, friction: 0.4, bounce: 0.62, maxSpeed: 980 };

export const PLAYER = {
  radius: 15,
  walkSpeed: 235,
  sprintSpeed: 335,
  accel: 2600,
  dribblePush: 1.12,
  shootCooldown: 0.45,
  passCooldown: 0.35,
};

export const STAMINA = { max: 100, sprintDrain: 26, regen: 14, tiredBelow: 22 };

export const TEAM_HOME = {
  id: 'home',
  name: 'Ember Foxes',
  short: 'FOX',
  jersey: '#f97316',
  trim: '#7c2d12',
  socks: '#fff7ed',
  attackRight: true,
};

export const TEAM_AWAY = {
  id: 'away',
  name: 'Azure Herons',
  short: 'HER',
  jersey: '#2563eb',
  trim: '#172554',
  socks: '#eff6ff',
  attackRight: false,
};

/** Formation anchors as fractions of the pitch (x across, y down) for a team attacking right. */
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.28, y: 0.22 },
  { role: 'DF', x: 0.28, y: 0.78 },
  { role: 'MF', x: 0.52, y: 0.35 },
  { role: 'FW', x: 0.72, y: 0.5 },
];

export const PALETTE = {
  page: '#0b1f14',
  stand: '#12291b',
  standEdge: '#1d3a28',
  grassA: '#2f9e4f',
  grassB: '#2a8f47',
  line: '#f8fafc',
  net: '#e2e8f0',
  post: '#f8fafc',
  ball: '#f8fafc',
  text: '#f8fafc',
  muted: '#cbd5e1',
  panel: 'rgba(8, 20, 13, 0.82)',
  panelEdge: '#3f6212',
  gold: '#facc15',
  banner: '#dc2626',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
