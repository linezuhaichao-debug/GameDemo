// src/core/catalog.js
var paints = [
  ["橘子海", "sea", "FFE16B FF725D FFA18D EF60BA E392E4 8056F5 59E2F2 4167EF"],
  ["薄荷湾", "ridge", "FFF39A 50DB95 A1F8CF 24B5AE 5DDAF7 247ACD 627EEE 343781"],
  ["樱花粉", "petal", "F8F59A E2928E FFB19D EE4689 FFA2D9 AD42B5 C08EEF 672296"],
  ["星河夜", "stars", "75E6FA 6072FE 679AEE 3F33A4 9864DB 53156E FA88BD AE2366"],
  ["青柠夏", "balloon", "FFF799 B0DD38 FFB451 5DB037 F08965 138C6C D95593 155A79"],
  ["珊瑚屿", "sea", "FFE961 F77827 FFB39C D94450 F27DD4 B13882 A470F5 471485"],
  ["雾霾蓝", "ridge", "DCF6FB 8EB5E0 8FDBD0 6680B3 41A6C4 434B87 4167BA 1D1F4A"],
  ["莓果露", "petal", "FDF7AC FB7A70 F6AB81 CE2E7F D763B0 8230AF 8654D3 3B1785"],
  ["极光绿", "aurora", "D0FF8D 2BDA8C 57EDBE 079B93 44A9DE 18568A 6F64D8 142355"],
  ["葡萄冰", "stars", "FCB9EB B870FF BA98FF 7146F9 80A3F4 4624A8 45D3EF 141958"],
  ["杏仁茶", "balloon", "FCF4B6 ECB45C FEC09D DA6D37 FB8A86 9B3C4E D85A8F 5A154E"],
  ["深海蓝", "sea", "85FBD4 489CF8 31C3DD 334CBD 1480B6 392075 113F6F 370D40"],
  ["落霞紫", "ridge", "FFE9AA F894D3 FF9E97 C151D8 D85C93 5936C2 79397C 17124E"],
  ["白桃汽水", "petal", "FFFFB0 FD798A F5DB72 EE5B8C DB9769 A5428D E64A74 5B105F"],
  ["月光湖", "stars", "AAF1FD 8186F6 61C7DE 5439BC 3F84B7 450F7D 223C6B 370839"],
  ["风铃草", "balloon", "92F9CF 6CA2FF 42D9AB 6652E7 239CA6 651B99 265890 420D49"],
  ["萤火森", "aurora", "FCFB7A 30DF82 96D642 09A5A4 4B9553 1066A1 135844 2C1C76"],
  ["日落巡游", "sea", "FFEE60 FF724D EFAA68 E3108C DF6168 8040B5 942F71 24126E"]
];
var THEMES = paints.map(([name, art, colors], id) => {
  const codes = colors.split(" ").map((c) => "#" + c);
  return { id, name, art, palette: Array.from({ length: 4 }, (_, i) => codes.slice(i * 2, i * 2 + 2)) };
});
var VERSION = 1;
var DIFFICULTY = ["入门", "进阶", "高级"];
var cycles = [
  [3],
  [4],
  [2, 3],
  [3, 3],
  [3, 2, 2],
  [4, 2, 2],
  [7],
  [5, 4],
  [4, 4, 3],
  [5, 3, 3, 2],
  [5, 3, 3, 2, 2],
  [5, 4, 3, 2, 2, 2],
  [14],
  [10, 7],
  [8, 7, 5],
  [7, 6, 5, 5],
  [9, 7, 6, 4],
  [9, 7, 6, 5, 3]
];
function generator(key) {
  let seed = 2166136261;
  for (const ch of key) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  return (n) => {
    seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
    return Math.floor(seed * n / 4294967296);
  };
}
function create(key, theme, tier, groups, draw, diag = 0) {
  const cols = tier + 3, rows = cols + 1, size = cols * rows;
  const anchors = tier === 0 ? [0, cols - 1, size - cols, size - 1] : tier === 1 ? diag ? [cols - 1, size - cols] : [0, size - 1] : [];
  const ids = Array.from({ length: size }, (_, i) => i).filter((i) => !anchors.includes(i));
  for (let j = ids.length - 1; j > 0; j--) {
    const k = draw(j + 1);
    [ids[k], ids[j]] = [ids[j], ids[k]];
  }
  const loops = groups.map((k) => ids.splice(0, k));
  if (key === "c01") loops[0] = [1, 5, 10];
  return {
    key,
    theme,
    ...THEMES[theme],
    tier,
    cols,
    rows,
    anchors,
    loops,
    minimumDistance: [0.06, 0.042, 0.035][tier],
    best: groups.reduce((a, k) => a + k - 1, 0)
  };
}
var STAGES = THEMES.map((t, i) => {
  const key = "c" + String(i + 1).padStart(2, "0");
  return { ...create(key, i, Math.floor(i / 6), cycles[i], generator(VERSION + key), i % 2), number: i + 1 };
});
var today = (ms = Date.now()) => new Date(ms + 8 * 36e5).toISOString().slice(0, 10);
function daily(date = today()) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)
    throw Error("日期无效");
  const draw = generator("gradient/day/" + VERSION + "/" + date);
  const theme = draw(THEMES.length), groups = cycles[7 + draw(5)];
  return { ...create("d" + date, theme, 1, groups, draw, draw(2)), date };
}
function findLevel(key) {
  if (typeof key !== "string") return;
  if (key[0] === "d") {
    try {
      return daily(key.slice(1));
    } catch {
      return;
    }
  }
  return STAGES.find((level) => level.key === key);
}
var label = (level) => level.date ? "每日挑战 · " + level.date : "第 " + level.number + " 关 · " + DIFFICULTY[level.tier];

// src/core/level.js
var LEVEL = STAGES[0];
var locked = (i, level = LEVEL) => level.anchors.includes(i);
var SIZE = LEVEL.cols * LEVEL.rows;
var PHASE = Object.freeze({ DEMO: 0, PLAY: 1, MOVE: 2, WIN: 3, POSTER: 4 });
function minimumSteps(board, level = LEVEL) {
  const size = level.cols * level.rows;
  if (!Array.isArray(board) || board.length !== size || new Set(board).size !== size || !board.every((i) => Number.isInteger(i) && i >= 0 && i < size) || !level.anchors.every((i) => board[i] === i)) throw Error("非法棋盘");
  const visited = new Uint8Array(size);
  let steps = 0;
  for (let i = 0; i < size; i++) {
    if (visited[i]) continue;
    visited[i] = 1;
    for (let j = board[i]; j !== i; j = board[j]) {
      visited[j] = 1;
      steps++;
    }
  }
  return steps;
}
function initialBoard(level = LEVEL) {
  const board = Array.from({ length: level.cols * level.rows }, (_, i) => i);
  for (const loop of level.loops)
    loop.forEach((to, i) => {
      board[to] = loop[(i + loop.length - 1) % loop.length];
    });
  if (!level.best || minimumSteps(board, level) !== level.best) throw Error("关卡参数不匹配");
  return board;
}
function misplaced(board) {
  return board.reduce((sum, id, pos) => sum + Number(id !== pos), 0);
}
function score(steps, level = LEVEL) {
  const best = minimumSteps(initialBoard(level), level);
  const percent = Math.min(100, Math.max(0, Math.round(best / Math.max(steps, 1) * 100)));
  return { steps, best, percent, rank: percent === 100 ? "完美" : percent >= 50 ? "丝滑" : "已归位" };
}
function validRun(run, level) {
  if (!Number.isSafeInteger(run?.steps) || run.steps <= 0 || run.steps > 9999999) return false;
  try {
    if (!minimumSteps(run.board, level)) return false;
    const start = initialBoard(level);
    const diff = minimumSteps(run.board.map((id) => start.indexOf(id)), level);
    return run.steps >= diff && (run.steps - diff) % 2 === 0;
  } catch {
    return false;
  }
}
var Round = class {
  constructor(demo = false, level = LEVEL, run) {
    this.level = level;
    this.reset(demo);
    if (validRun(run, level)) {
      this.phase = PHASE.PLAY;
      this.board = run.board.slice();
      this.steps = run.steps;
    }
  }
  reset(demo = false) {
    this.board = initialBoard(this.level);
    this.phase = demo ? PHASE.DEMO : PHASE.PLAY;
    this.selected = -1;
    this.steps = this.streak = 0;
    this.move = this.result = null;
    this.committed = false;
  }
  tap(i) {
    if (!Number.isInteger(i) || i < 0 || i >= this.board.length || this.phase > PHASE.PLAY) return;
    this.phase = PHASE.PLAY;
    if (locked(i, this.level)) return "anchor";
    if (i === this.selected) {
      this.selected = -1;
      return "cancel";
    }
    if (this.selected < 0) {
      this.selected = i;
      return "select";
    }
    this.move = [this.selected, i];
    this.phase = PHASE.MOVE;
    this.selected = -1;
    return "swap";
  }
  land() {
    if (this.phase !== PHASE.MOVE) return;
    const [a, b] = this.move, board = this.board;
    [board[a], board[b]] = [board[b], board[a]];
    this.steps++;
    const hits = this.move.filter((i) => board[i] === i);
    this.streak = hits.length ? this.streak + 1 : 0;
    this.move = null;
    this.phase = misplaced(board) ? PHASE.PLAY : PHASE.WIN;
    return hits;
  }
  settle() {
    if (this.phase !== PHASE.WIN) return;
    this.phase = PHASE.POSTER;
    return this.result = score(this.steps, this.level);
  }
};

// src/core/coach.js
function instruction(game) {
  const { board, selected, phase, steps, level } = game;
  const first = level.number === 1 && steps === 0;
  if (phase === PHASE.MOVE) return { line: "两块正在交换位置", tip: "每次交换只计一步" };
  if (phase >= PHASE.WIN) return { line: "全部归位，渐变完成！", tip: "色卡已收入图鉴" };
  const lastPair = level.number === 1 && board[1] === 5 && board[5] === 1 && misplaced(board) === 2;
  if (selected >= 0) {
    if (board[selected] === selected) {
      return { line: "这块已经归位，再点它取消", tip: "也可先交换，再换回来", target: selected };
    }
    const target2 = board[selected];
    if (lastPair) return {
      target: target2,
      line: selected === 1 ? "点右边的橙色块，完成渐变" : "点上面的粉色块，完成渐变",
      tip: "让橙色接在黄色和红色之间"
    };
    const line = first && selected === 1 ? "再点最下排的粉块，交换位置" : misplaced(board) === 2 ? "点亮框里的另一块，完成渐变" : "点亮框里的色块，交换位置";
    return { target: target2, line, tip: "再点原块取消，不计步" };
  }
  const target = board.findIndex((id, i) => id !== i);
  if (first) return { target, line: "先点最上面的蓝色块", tip: "点两块交换，拼出连续渐变" };
  if (lastPair && steps === 1) return { target, line: "蓝色归位了！再点上面的粉块", tip: "发光表示归位，带锁的色块固定" };
  return {
    target,
    line: misplaced(board) === 2 ? "点亮框里的色块，再换一次" : "点亮框里的色块",
    tip: game.streak ? "发光表示归位，带锁的色块固定" : "带锁的色块固定，其余任意两块可换"
  };
}

// src/core/color.js
var clamp = (t) => Math.max(0, Math.min(t, 1));
var linear = (v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
var byte = (v) => Math.round(255 * clamp(v <= 31308e-7 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
function toLab(rgb2) {
  const [r, g, b] = rgb2.map((c) => linear(c / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ];
}
function rgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    byte(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    byte(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    byte(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
  ];
}
var mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function minDistance(tiles2) {
  const labs = tiles2.map((t) => toLab(t.rgb));
  let min = Infinity;
  labs.forEach(([L, a, b], i) => {
    for (let j = 0; j < i; j++) min = Math.min(min, Math.hypot(L - labs[j][0], a - labs[j][1], b - labs[j][2]));
  });
  return min;
}
function fieldFor(level, verify = true) {
  const { cols, rows, palette } = level;
  const controls = palette.map((row) => row.map((hex) => toLab(hex.match(/\w\w/g).map((c) => parseInt(c, 16)))));
  let rowY, left, right;
  function sample2(x, y) {
    if (y !== rowY || !left) {
      rowY = y;
      const h = y * (controls.length - 1) / (rows - 1);
      const i = Math.min(controls.length - 2, Math.max(0, Math.floor(h)));
      const off = h - i;
      const v = off < 0 ? 0.33 * Math.tanh(off / 0.33) : off > 1 ? 1 + 0.105 * Math.tanh((off - 1) / 0.105) : off;
      left = mix(controls[i][0], controls[i + 1][0], v);
      right = mix(controls[i][1], controls[i + 1][1], v);
    }
    const u = (x + 0.08) / (cols - 1 + 0.16);
    return rgb(mix(left, right, u));
  }
  const tiles2 = Array.from({ length: cols * rows }, (_, id) => ({
    id,
    target: id,
    rgb: sample2(id % cols, Math.floor(id / cols)),
    dots: 1 + id % cols,
    lines: 1 + Math.floor(id / cols)
  }));
  const distance = minDistance(tiles2);
  if (verify && distance < level.minimumDistance) throw Error(level.name + " 色差不足 " + distance);
  return { sample: sample2, tiles: tiles2, distance, level };
}
var { sample, tiles } = fieldFor(LEVEL);

// src/core/transfer.js
function handoff(game) {
  if (game.level.key !== "c01") return;
  if (game.phase >= PHASE.WIN) return { version: VERSION, next: true };
  if (game.steps && game.phase === PHASE.PLAY) return { version: VERSION, steps: game.steps, board: game.board.slice() };
}
function destination(journal, data) {
  const current = journal.initial();
  const saved = journal.data;
  if (!data || data.version !== VERSION || current.key !== "c01" || saved.runs.c01) return current;
  if (data.next === true) return !saved.records.c02 ? STAGES[1] : current;
  if (validRun(data, STAGES[0])) saved.runs.c01 = { steps: data.steps, board: data.board.slice() };
  return current;
}

// src/persistence/progress.js
var KEY = "gradient-home:progress:" + VERSION;
var blank = () => ({ version: VERSION, taught: false, active: "c01", records: {}, runs: {} });
var object = (v) => v && typeof v === "object" && !Array.isArray(v);
var count = (v) => Number.isSafeInteger(v) && v > 0;
function parseSave(raw) {
  const src = JSON.parse(raw);
  if (!object(src) || src.version !== VERSION || !object(src.records) || !object(src.runs)) return;
  const data = blank();
  data.taught = src.taught === true;
  if (findLevel(src.active)) data.active = src.active;
  for (const [key, v] of Object.entries(src.records)) {
    const level = findLevel(key);
    if (!level || !object(v) || !count(v.best) || !count(v.wins) || v.best < level.best || (v.best - level.best) % 2 || !Number.isSafeInteger(v.time) || v.time < 1 || v.time > 864e13) continue;
    data.records[key] = { best: v.best, wins: v.wins, time: v.time };
  }
  for (const [key, v] of Object.entries(src.runs)) {
    const level = findLevel(key);
    if (level && validRun(v, level)) data.runs[key] = { board: v.board.slice(), steps: v.steps };
  }
  return data;
}
var Journal = class {
  constructor(storage) {
    this.data = blank();
    this.temporary = false;
    try {
      this.store = storage;
      for (const key of [KEY, KEY + ":backup"]) {
        try {
          const saved = parseSave(this.store.getItem(key));
          if (saved) {
            this.data = saved;
            break;
          }
        } catch {
        }
      }
    } catch {
      this.temporary = true;
    }
  }
  commit() {
    try {
      const text = JSON.stringify(this.data);
      this.store.setItem(KEY, text);
      this.temporary = false;
      try {
        this.store.setItem(KEY + ":backup", text);
      } catch {
      }
    } catch {
      this.temporary = true;
    }
  }
  initial(date = today()) {
    const active = findLevel(this.data.active);
    if (active.date && active.date !== date) return STAGES.find((s) => !this.data.records[s.key]) || STAGES[0];
    return active;
  }
  open(level) {
    this.data.active = level.key;
    if (level.date) for (const key of Object.keys(this.data.runs)) {
      if (key.startsWith("d") && key !== level.key) delete this.data.runs[key];
    }
    this.commit();
    return this.data.runs[level.key];
  }
  teach(done) {
    this.data.taught = done;
    this.commit();
  }
  checkpoint(round) {
    const { level, steps, board, phase } = round;
    const { key } = level;
    if (phase !== PHASE.PLAY) return;
    if (!steps) delete this.data.runs[key];
    else this.data.runs[key] = { steps, board: board.slice() };
    this.commit();
  }
  // 归位当帧提交，在特效中刷新也不会二次计胜。
  win(round, ms = Date.now(), trial = false) {
    if (round.phase !== PHASE.WIN || round.committed) return;
    round.committed = true;
    const { level, steps } = round;
    const { key } = level;
    const { records, runs } = this.data;
    const old = records[key];
    const first = !this.collected().has(level.id);
    const best = Math.min(steps, old?.best ?? Infinity);
    records[key] = { best, wins: (old?.wins || 0) + 1, time: ms };
    if (!trial) delete runs[key];
    if (level.number === 1) this.data.taught = true;
    if (!trial) this.data.active = level.date ? key : this.next(level)?.key || key;
    this.commit();
    return { first, best, improved: !!old && old.best > steps, previous: old?.best };
  }
  next(level) {
    if (!level.date && STAGES[level.number]) return STAGES[level.number];
    return STAGES.find((s) => !this.data.records[s.key]);
  }
  entries() {
    return Object.entries(this.data.records).map(([key, value]) => ({ ...value, level: findLevel(key) })).sort((a, b) => b.time - a.time);
  }
  collected() {
    return new Set(this.entries().map((r) => r.level.id));
  }
  stats() {
    const all = this.entries(), normal = all.filter((r) => !r.level.date);
    return {
      normal: normal.length,
      days: all.length - normal.length,
      perfect: all.filter((r) => r.best === r.level.best).length,
      total: all.reduce((sum, r) => sum + r.wins, 0)
    };
  }
};

// src/persistence/settings.js
var KEY2 = "gradient-home:settings:1";
var defaults = { music: true, fx: true, texture: false };
function readSettings(storage) {
  const settings = { ...defaults };
  try {
    const data = JSON.parse(storage.getItem(KEY2));
    for (const key of Object.keys(defaults)) if (typeof data?.[key] === "boolean") settings[key] = data[key];
  } catch {
  }
  return settings;
}
function persist(settings, storage) {
  try {
    storage.setItem(KEY2, JSON.stringify(settings));
  } catch {
  }
}
export {
  DIFFICULTY,
  Journal,
  PHASE,
  Round,
  STAGES,
  THEMES,
  VERSION,
  daily,
  destination,
  fieldFor,
  findLevel,
  handoff,
  initialBoard,
  instruction,
  label,
  locked,
  minDistance,
  minimumSteps,
  misplaced,
  persist,
  readSettings,
  score,
  today,
  validRun
};
