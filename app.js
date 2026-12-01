// StageSpeak
// 퀵 스터디: 상황 고르기 → 그 상황의 표현들 → 표현 자세히(작품 속 장면·뜻·예문·구간 듣기)
// 딥 다이브: 작품 고르기 → 영상 + 탭(① 장면 ② 따라 부르기 ③ 표현) → 표현 누르면 아래에서 카드

const state = { mode: null, songId: null, situationId: null, exprId: null };
let DATA = { songs: [], expressions: [], situations: [] };

const MODE_LABEL = { quick: '퀵 스터디', deep: '딥 다이브' };

const $ = (id) => document.getElementById(id);

// 요소를 만들고 글자를 넣는 도우미 (innerHTML을 쓰지 않음)
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function show(screenId) {
  closeSheet();
  document.querySelectorAll('.screen').forEach((s) => { s.hidden = s.id !== screenId; });
  window.scrollTo(0, 0);
}

const findSong = (id) => DATA.songs.find((s) => s.id === id);
const findExpr = (id) => DATA.expressions.find((e) => e.id === id);
const expressionsOf = (songId) => DATA.expressions.filter((e) => e.song_id === songId);
const songLabel = (song) => `${song.emoji || ''} ${song.work_ko} · ${song.title}`.trim();

// ───────────── 퀵 스터디 ─────────────

// ② 상황 카드
function renderSituations() {
  const list = $('situation-list');
  list.replaceChildren();
  (DATA.situations || []).forEach((sit) => {
    const btn = el('button', null, 'choice situation');
    btn.type = 'button';
    btn.dataset.situation = sit.id;
    btn.append(
      el('span', sit.emoji, 'choice-icon'),
      el('span', sit.tag, 'tag'),
      el('span', sit.title, 'choice-title'),
      el('small', sit.desc)
    );
    btn.addEventListener('click', () => openSituation(sit.id));
    list.append(btn);
  });
}

// ③ 상황 속 표현 목록
function openSituation(sitId) {
  const sit = DATA.situations.find((s) => s.id === sitId);
  if (!sit) return;
  state.situationId = sitId;
  $('sit-tag').textContent = `${sit.emoji} ${sit.tag}`;
  $('sit-title').textContent = sit.title;
  $('sit-desc').textContent = sit.desc;
  const list = $('sit-expr-list');
  list.replaceChildren();
  sit.expr_ids.map(findExpr).filter(Boolean).forEach((e) => {
    const song = findSong(e.song_id);
    const btn = el('button', null, 'choice expr-choice');
    btn.type = 'button';
    btn.dataset.expr = e.id;
    btn.append(
      el('span', e.expression, 'choice-title en'),
      el('small', short(e.nuance_ko)),
      el('span', song ? songLabel(song) : '', 'from')
    );
    btn.addEventListener('click', () => openExprPage(e.id));
    list.append(btn);
  });
  show('screen-situation');
}

// 목록에는 뉘앙스 첫 문장만
function short(text) {
  const t = (text || '').replace(/^\(더미\)\s*/, '');
  const cut = t.indexOf('. ');
  return cut > 0 ? t.slice(0, cut + 1) : t;
}

// ④ 표현 자세히: 영상 + 카드(화면 안에)
function openExprPage(exprId) {
  const e = findExpr(exprId);
  if (!e) return;
  const song = findSong(e.song_id);
  state.songId = e.song_id;
  show('screen-expr');
  renderVideo(song, $('expr-video'), e.start_sec);
  $('expr-card-slot').append($('box-card'));
  fillCard(e);
}

$('btn-to-song').addEventListener('click', () => {
  const e = findExpr(state.exprId);
  if (!e) return;
  state.mode = 'deep';
  openSong(e.song_id);
});

// ───────────── 딥 다이브 ─────────────

// ② 작품 카드
function renderWorkList() {
  const list = $('work-list');
  list.replaceChildren();
  DATA.songs.forEach((song) => {
    const btn = el('button', null, 'choice work');
    btn.type = 'button';
    btn.dataset.song = song.id;
    btn.append(
      el('span', song.emoji || '', 'choice-icon'),
      el('span', song.work_ko, 'choice-title'),
      el('small', `${song.title} · ${song.mood}`)
    );
    btn.addEventListener('click', () => openSong(song.id));
    list.append(btn);
  });
}

// 강세 음절을 굵게: stress 목록의 조각을 단어 첫머리에서 먼저 찾아 <strong>으로 감쌈
function appendStressed(parent, text, stress) {
  let cursor = 0;
  (stress || []).forEach((token) => {
    const lower = text.toLowerCase();
    const t = token.toLowerCase();
    let i = lower.indexOf(t, cursor);
    while (i > 0 && /[A-Za-z']/.test(text[i - 1])) i = lower.indexOf(t, i + 1);
    if (i < 0) i = lower.indexOf(t, cursor); // 단어 중간 강세(O-kay 등)
    if (i < 0) return;
    if (i > cursor) parent.append(text.slice(cursor, i));
    parent.append(el('strong', text.slice(i, i + token.length), 'stress'));
    cursor = i + token.length;
  });
  if (cursor < text.length) parent.append(text.slice(cursor));
}

// 가사: 한 줄씩, 청크는 " / "로 구분, 표현은 누를 수 있는 버튼
function renderLyrics(song) {
  const box = $('lyrics');
  box.replaceChildren();
  song.chunks.forEach((chunk) => {
    const line = el('p', null, 'lyric-line');
    chunk.parts.forEach((part, idx) => {
      if (idx > 0) line.append(el('span', ' / ', 'sep'));
      if (part.expr_id) {
        const btn = el('button', null, 'expr');
        btn.type = 'button';
        btn.dataset.expr = part.expr_id;
        appendStressed(btn, part.text, part.stress);
        btn.addEventListener('click', () => openSheet(part.expr_id));
        line.append(btn);
      } else {
        appendStressed(line, part.text, part.stress);
      }
    });
    box.append(line);
  });
}

// 표현 탭: 누르면 카드
function renderExprList(song) {
  const list = $('expr-list');
  list.replaceChildren();
  expressionsOf(song.id).forEach((e) => {
    const li = el('li');
    const btn = el('button', null, 'expr-item');
    btn.type = 'button';
    btn.append(el('strong', e.expression, 'en'), el('span', short(e.nuance_ko)));
    btn.addEventListener('click', () => openSheet(e.id));
    li.append(btn);
    list.append(li);
  });
}

// 탭 전환
function selectTab(tabId) {
  document.querySelectorAll('[data-tab]').forEach((t) => {
    const on = t.dataset.tab === tabId;
    t.setAttribute('aria-selected', String(on));
    $(t.dataset.tab).hidden = !on;
  });
}
document.querySelectorAll('[data-tab]').forEach((t) => {
  t.addEventListener('click', () => selectTab(t.dataset.tab));
});

function openSong(songId) {
  const song = findSong(songId);
  if (!song) return;
  state.songId = songId;
  $('song-title').textContent = `${song.work_ko} · ${song.title}`;
  $('mode-label').textContent = `${MODE_LABEL[state.mode] || ''} · ${song.mood}`;
  $('scene-text').textContent = song.scene_ko;
  show('screen-learn');
  renderVideo(song, $('box-video'), song.start_sec);
  renderLyrics(song);
  renderExprList(song);
  selectTab('tab-scene'); // 딥 다이브는 장면 + 영상이 먼저 (AC6)
}

// ───────────── 해설 카드 ─────────────

function fillLines(dd, lines) {
  dd.replaceChildren();
  [].concat(lines || []).forEach((t) => dd.append(el('p', t)));
}

function fillCard(e) {
  stopLoop();
  state.exprId = e.id;
  currentExpr = e;
  const song = findSong(e.song_id);
  $('card-from').textContent = song ? songLabel(song) : '';
  $('card-expr').textContent = e.expression;
  $('card-scene').textContent = e.scene_ko || '';
  $('card-nuance').replaceChildren(
    el('p', '직역: ' + e.literal_ko, 'literal'),
    el('p', '실제: ' + e.nuance_ko)
  );
  $('card-tip').textContent = e.intonation_tip;
  fillLines($('card-work'), e.example_work);
  fillLines($('card-daily'), e.example_daily);
  // 구간 시각이 없으면 "이 구간 듣기" 숨김 (AC9)
  $('card-loop').hidden = !(Number.isFinite(e.start_sec) && Number.isFinite(e.end_sec) && song && song.youtube_id);
  $('box-card').hidden = false;
}

// 딥 다이브: 아래에서 올라오는 시트
function openSheet(exprId) {
  const e = findExpr(exprId);
  if (!e) return;
  const card = $('box-card');
  card.classList.add('sheet');
  document.querySelector('main').append(card);
  fillCard(e);
  $('backdrop').hidden = false;
  card.scrollTop = 0;
  $('btn-card-close').focus();
}

function closeSheet() {
  stopLoop();
  const card = $('box-card');
  card.hidden = true;
  card.classList.remove('sheet');
  $('backdrop').hidden = true;
}

$('btn-card-close').addEventListener('click', closeSheet);
$('backdrop').addEventListener('click', closeSheet);
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && $('box-card').classList.contains('sheet')) closeSheet();
});

// ───────────── 영상 (YouTube IFrame Player API: 구간 이동·속도 조절) ─────────────
let player = null;      // 지금 화면의 유튜브 플레이어
let loopTimer = null;   // 구간 반복 감시 타이머
let rate = 1;           // 고른 재생 속도
let currentExpr = null; // 카드에 열린 표현

function loadYouTubeApi() {
  return new Promise((resolve, reject) => {
    if (window.YT && window.YT.Player) return resolve();
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (prev) prev(); resolve(); };
    if (!document.getElementById('yt-api')) {
      const s = document.createElement('script');
      s.id = 'yt-api';
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = reject;
      document.head.append(s);
    }
  });
}

// youtube_id가 있으면 공식 영상 임베드, 없으면 안내 문구
function renderVideo(song, box, startSec) {
  stopLoop();
  if (player && player.destroy) player.destroy();
  player = null;
  document.querySelectorAll('.video-box').forEach((b) => b.replaceChildren());
  if (!song || !song.youtube_id) {
    box.append(el('p', '🎬 공식 영상은 실제 콘텐츠 단계에서 연결돼요.', 'muted video-empty'));
    return;
  }
  const holder = el('div');
  holder.id = 'player';
  box.append(holder);
  const songId = song.id;
  loadYouTubeApi()
    .then(() => {
      if (state.songId !== songId || !document.getElementById('player')) return; // 그 사이 화면이 바뀜
      player = new YT.Player('player', {
        host: 'https://www.youtube-nocookie.com',
        videoId: song.youtube_id,
        playerVars: { start: Math.floor(Number(startSec) || 0), rel: 0, playsinline: 1 },
        events: { onReady: () => player.setPlaybackRate(rate) },
      });
    })
    .catch(() => {
      holder.replaceWith(el('p', '영상을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.', 'muted'));
    });
}

function playerReady() {
  return player && typeof player.seekTo === 'function';
}

// 🔁 이 구간 듣기: 표현 구간(start_sec~end_sec)을 반복 재생 (AC9)
function startLoop(e) {
  if (!playerReady()) return;
  stopLoop();
  player.seekTo(e.start_sec, true);
  player.playVideo();
  loopTimer = setInterval(() => {
    if (playerReady() && player.getCurrentTime() >= e.end_sec) player.seekTo(e.start_sec, true);
  }, 200);
  $('btn-loop').textContent = '⏹ 반복 멈춤';
}

function stopLoop() {
  if (loopTimer) {
    clearInterval(loopTimer);
    loopTimer = null;
    if (playerReady()) player.pauseVideo();
  }
  $('btn-loop').textContent = '🔁 이 구간 듣기';
}

$('btn-loop').addEventListener('click', () => {
  if (loopTimer) stopLoop();
  else if (currentExpr) startLoop(currentExpr);
});

// 속도: 0.5× · 0.75× · 1×
document.querySelectorAll('[data-rate]').forEach((btn) => {
  btn.addEventListener('click', () => {
    rate = Number(btn.dataset.rate);
    document.querySelectorAll('[data-rate]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    if (playerReady()) player.setPlaybackRate(rate);
  });
});

// ───────────── 화면 이동 ─────────────

// ① 목적 고르기: 퀵 → 상황, 딥 → 작품
document.querySelectorAll('[data-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.mode = btn.dataset.mode;
    show(state.mode === 'quick' ? 'screen-situations' : 'screen-pick');
  });
});

// "잘 모르겠어요" → data.json의 기본 추천곡(is_default)
$('btn-unsure').addEventListener('click', () => {
  const def = DATA.songs.find((s) => s.is_default) || DATA.songs[0];
  if (def) openSong(def.id);
});

// 뒤로 가기 (영상은 멈추고 정리)
document.querySelectorAll('[data-go]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (player && player.destroy) player.destroy();
    player = null;
    show(btn.dataset.go);
  });
});

// 데이터 불러오기
fetch('data.json')
  .then((res) => {
    if (!res.ok) throw new Error('data.json 응답 ' + res.status);
    return res.json();
  })
  .then((data) => {
    DATA = data;
    renderWorkList();
    renderSituations();
  })
  .catch((err) => {
    console.error(err);
    const msg = '내용을 불러오지 못했어요. 주소로 열었는지(파일 더블클릭 X) 확인해 주세요.';
    $('work-list').replaceChildren(el('p', msg, 'muted'));
    $('situation-list').replaceChildren(el('p', msg, 'muted'));
  });
