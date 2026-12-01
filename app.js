// StageSpeak
// 퀵 스터디: 상황 고르기 → 그 상황의 표현들 → 표현 자세히(작품 속 장면·뜻·예문·구간 듣기)
// 표현 퀴즈: 영어 표현만 보고 뜻 쓰기 → 키워드로 채점 → 정답이면 설명·비슷한 표현, 오답이면 정답·예문·팁
// 딥 다이브: 작품 고르기 → 영상(+구간 반복 줄) + 탭(① 장면 ② 따라 부르기 ③ 표현) → 표현 누르면 아래에서 카드
// 내 표현함: 카드의 🔖로 표현 + 나만의 노트 저장 → 표현함에서 복습 (이 기기 브라우저에만 저장)

const state = { mode: null, songId: null, situationId: null, exprId: null, exprBack: 'screen-situation', archiveBack: 'screen-start' };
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

function currentScreen() {
  const s = document.querySelector('.screen:not([hidden])');
  return s ? s.id : 'screen-start';
}

function show(screenId) {
  stopLoop();
  closeSheet();
  document.querySelectorAll('.screen').forEach((s) => { s.hidden = s.id !== screenId; });
  window.scrollTo(0, 0);
}

const findSong = (id) => DATA.songs.find((s) => s.id === id);
const findExpr = (id) => DATA.expressions.find((e) => e.id === id);
const expressionsOf = (songId) => DATA.expressions.filter((e) => e.song_id === songId);
const songLabel = (song) => `${song.emoji || ''} ${song.work_ko} · ${song.title}`.trim();

// 목록에는 뉘앙스 첫 문장만
function short(text) {
  const t = (text || '').replace(/^\(더미\)\s*/, '');
  const cut = t.indexOf('. ');
  return cut > 0 ? t.slice(0, cut + 1) : t;
}

// 잠깐 떴다 사라지는 안내
let toastTimer = null;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
}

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
      el('span', e.expression + (BOOKMARKS[e.id] ? '  🔖' : ''), 'choice-title en'),
      el('small', short(e.nuance_ko)),
      el('span', song ? songLabel(song) : '', 'from')
    );
    btn.addEventListener('click', () => openExprPage(e.id, 'screen-situation'));
    list.append(btn);
  });
  show('screen-situation');
}

// ④ 표현 자세히: 영상(+구간 반복 줄) + 카드(화면 안에)
function openExprPage(exprId, backTo) {
  const e = findExpr(exprId);
  if (!e) return;
  const song = findSong(e.song_id);
  state.songId = e.song_id;
  state.exprBack = backTo || 'screen-situation';
  const back = $('btn-expr-back');
  back.dataset.go = state.exprBack;
  back.textContent = { 'screen-archive': '← 내 표현함', 'screen-quiz': '← 퀴즈로 돌아가기' }[state.exprBack] || '← 이 상황의 다른 표현';
  show('screen-expr');
  currentExpr = e;
  renderVideo(song, $('expr-video'), e.start_sec);
  $('expr-card-slot').append($('box-card'));
  fillCard(e);
  autoPlay(e);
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
  // 실제 가사 발췌 전에는 "연습용 문장"이라고 분명히 알림
  if (song.lyrics_note) box.append(el('p', '📝 ' + song.lyrics_note, 'lyrics-note'));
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
    btn.append(el('strong', e.expression + (BOOKMARKS[e.id] ? '  🔖' : ''), 'en'), el('span', short(e.nuance_ko)));
    if (hasTimes(e)) btn.append(el('span', '▶ ' + mmss(e.start_sec), 'time-badge'));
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
  currentExpr = null; // 표현을 고르기 전에는 구간 반복 줄을 숨김
  renderVideo(song, $('box-video'), song.start_sec);
  renderLyrics(song);
  renderExprList(song);
  selectTab('tab-scene'); // 딥 다이브는 장면 + 영상이 먼저 (AC6)
}

// ───────────── 해설 카드 ─────────────

// 예문: 영어 한 줄 + 바로 아래 한국어 해석
function fillDialog(dd, lines, linesKo) {
  dd.replaceChildren();
  [].concat(lines || []).forEach((t, i) => {
    dd.append(el('p', t, 'en-line'));
    const ko = (linesKo || [])[i];
    if (ko) dd.append(el('p', ko, 'ko-line'));
  });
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
  fillDialog($('card-work'), e.example_work, e.example_work_ko);
  fillDialog($('card-daily'), e.example_daily, e.example_daily_ko);
  $('save-panel').hidden = true;
  refreshBookmarkUI();
  updateLoopBar();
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
  // 영상 + 구간 반복 줄이 화면 맨 위에 오도록 올려서, 카드와 겹치지 않게
  document.body.classList.add('sheet-open');
  const stage = document.querySelector('#screen-learn .stage');
  window.scrollTo(0, stage.getBoundingClientRect().top + window.scrollY - 1);
  $('btn-card-close').focus();
  autoPlay(e);
}

// 시트를 닫아도 구간 반복은 계속 (영상 아래 줄에서 멈출 수 있음)
function closeSheet() {
  const card = $('box-card');
  card.hidden = true;
  card.classList.remove('sheet');
  $('backdrop').hidden = true;
  document.body.classList.remove('sheet-open');
}

$('btn-card-close').addEventListener('click', closeSheet);
$('backdrop').addEventListener('click', closeSheet);
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && $('box-card').classList.contains('sheet')) closeSheet();
});

// ───────────── 내 표현함 (북마크 + 나만의 노트) ─────────────
// 이 기기 브라우저(localStorage)에만 저장. 서버로 보내지 않음.
const BM_KEY = 'stagespeak.bookmarks';

function loadBookmarks() {
  try { return JSON.parse(localStorage.getItem(BM_KEY)) || {}; } catch { return {}; }
}
let BOOKMARKS = loadBookmarks();

function persistBookmarks() {
  try {
    localStorage.setItem(BM_KEY, JSON.stringify(BOOKMARKS));
    askPersistentStorage();
    return true;
  } catch {
    toast('이 브라우저에서는 저장할 수 없어요.');
    return false;
  }
}

// 표현함 지킴이 ①: 브라우저에 "이 사이트 데이터는 공간이 부족해도 지우지 말아 달라"고 요청 (한 번만)
let persistAsked = false;
function askPersistentStorage() {
  if (persistAsked || !navigator.storage || !navigator.storage.persist) return;
  persistAsked = true;
  navigator.storage.persisted()
    .then((already) => already || navigator.storage.persist())
    .catch(() => {}); // 지원하지 않거나 거절돼도 저장 자체는 그대로 됨
}

// 표현함 지킴이 ②: 백업 파일 내보내기 (서버 없이 이 기기에서 바로 파일로)
function exportBookmarks() {
  const ids = Object.keys(BOOKMARKS).filter(findExpr);
  if (!ids.length) { toast('아직 저장한 표현이 없어요.'); return; }
  const items = {};
  ids.forEach((id) => {
    items[id] = { expression: findExpr(id).expression, note: BOOKMARKS[id].note || '', saved_at: BOOKMARKS[id].saved_at };
  });
  const backup = { app: 'StageSpeak', type: 'bookmarks', version: 1, exported_at: new Date().toISOString(), items };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  a.href = url;
  a.download = `stagespeak-내표현함-${stamp}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(`⬇ 표현 ${ids.length}개를 파일로 내보냈어요.`);
}

// 표현함 지킴이 ③: 백업 파일 불러오기. 이미 있는 표현은 그대로 두고, 없는 것만 더함
function importBookmarks(text) {
  let data;
  try { data = JSON.parse(text); } catch { data = null; }
  const items = data && data.app === 'StageSpeak' && data.type === 'bookmarks' && data.items;
  if (!items || typeof items !== 'object') { toast('StageSpeak 백업 파일이 아니에요.'); return; }
  let added = 0;
  let kept = 0;
  Object.entries(items).forEach(([id, bm]) => {
    if (!findExpr(id) || !bm || typeof bm !== 'object') return; // 앱에 없는 표현은 건너뜀
    if (BOOKMARKS[id]) { kept += 1; return; }
    BOOKMARKS[id] = {
      note: typeof bm.note === 'string' ? bm.note.slice(0, 300) : '',
      saved_at: Number.isFinite(bm.saved_at) ? bm.saved_at : Date.now(),
    };
    added += 1;
  });
  if (added && !persistBookmarks()) return;
  renderArchive();
  toast(added ? `⬆ ${added}개를 불러왔어요.${kept ? ` (이미 있던 ${kept}개는 그대로)` : ''}` : '새로 더할 표현이 없어요.');
}

$('btn-export').addEventListener('click', exportBookmarks);
$('btn-import').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', (ev) => {
  const file = ev.target.files && ev.target.files[0];
  ev.target.value = ''; // 같은 파일을 다시 골라도 동작하게
  if (!file) return;
  if (file.size > 1024 * 1024) { toast('파일이 너무 커요.'); return; }
  file.text().then(importBookmarks).catch(() => toast('파일을 읽지 못했어요.'));
});

function updateArchiveCount() {
  $('archive-count').textContent = String(Object.keys(BOOKMARKS).filter(findExpr).length);
}

function refreshBookmarkUI() {
  updateArchiveCount();
  const e = currentExpr;
  if (!e) return;
  const saved = BOOKMARKS[e.id];
  const btn = $('btn-bookmark');
  btn.setAttribute('aria-pressed', String(Boolean(saved)));
  btn.setAttribute('aria-label', saved ? '저장한 표현 · 노트 보기' : '내 표현함에 저장');
  const view = $('card-note-view');
  view.hidden = !(saved && saved.note);
  view.textContent = saved && saved.note ? '📝 ' + saved.note : '';
  $('btn-save').textContent = saved ? '노트 고치기' : '저장';
  $('btn-unsave').hidden = !saved;
}

// 🔖 누르면 노트 칸 열기/닫기
$('btn-bookmark').addEventListener('click', () => {
  if (!currentExpr) return;
  const panel = $('save-panel');
  panel.hidden = !panel.hidden;
  if (!panel.hidden) {
    const saved = BOOKMARKS[currentExpr.id];
    $('note-input').value = saved ? saved.note : '';
    $('note-input').focus();
  }
});

$('btn-save').addEventListener('click', () => {
  const e = currentExpr;
  if (!e) return;
  const before = BOOKMARKS[e.id];
  BOOKMARKS[e.id] = {
    note: $('note-input').value.trim().slice(0, 300),
    saved_at: before ? before.saved_at : Date.now(),
  };
  if (!persistBookmarks()) return;
  $('save-panel').hidden = true;
  refreshBookmarkUI();
  toast(before ? '노트를 고쳤어요.' : '🔖 내 표현함에 저장했어요.');
});

function removeBookmark(exprId) {
  if (!BOOKMARKS[exprId]) return false;
  if (!window.confirm('이 표현을 내 표현함에서 뺄까요? 적어 둔 노트도 함께 지워져요.')) return false;
  delete BOOKMARKS[exprId];
  persistBookmarks();
  toast('내 표현함에서 뺐어요.');
  return true;
}

$('btn-unsave').addEventListener('click', () => {
  if (!currentExpr || !removeBookmark(currentExpr.id)) return;
  $('save-panel').hidden = true;
  refreshBookmarkUI();
});

// 표현함 화면: 최근 저장한 순서, 뜻은 접어 두고 떠올린 뒤 펼쳐 보기
function renderArchive() {
  const list = $('archive-list');
  list.replaceChildren();
  const items = Object.entries(BOOKMARKS)
    .filter(([id]) => findExpr(id))
    .sort((a, b) => b[1].saved_at - a[1].saved_at);
  updateArchiveCount();
  if (!items.length) {
    list.append(el('li', '아직 저장한 표현이 없어요. 표현 카드의 🔖를 눌러 마음에 드는 표현을 모아 보세요.', 'muted empty'));
    return;
  }
  items.forEach(([id, bm]) => {
    const e = findExpr(id);
    const song = findSong(e.song_id);
    const li = el('li', null, 'archive-item');
    const date = new Date(bm.saved_at).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' });
    li.append(
      el('p', `${song ? songLabel(song) : ''} · ${date} 저장`, 'eyebrow'),
      el('h3', e.expression, 'en archive-expr'),
      bm.note ? el('p', '📝 ' + bm.note, 'note-view') : el('p', '노트 없음', 'muted small')
    );
    const details = el('details', null, 'reveal');
    details.append(el('summary', '뜻 확인하기'));
    details.append(el('p', short(e.nuance_ko)));
    const dlg = el('div', null, 'dialog');
    fillDialog(dlg, e.example_daily, e.example_daily_ko);
    details.append(dlg);
    li.append(details);

    const actions = el('div', null, 'archive-actions');
    const open = el('button', '자세히 · 노트 고치기', 'ghost');
    open.type = 'button';
    open.addEventListener('click', () => openExprPage(id, 'screen-archive'));
    const del = el('button', '빼기', 'ghost danger');
    del.type = 'button';
    del.addEventListener('click', () => { if (removeBookmark(id)) renderArchive(); });
    actions.append(open, del);
    li.append(actions);
    list.append(li);
  });
}

$('btn-archive').addEventListener('click', () => {
  const now = currentScreen();
  if (now !== 'screen-archive') state.archiveBack = now;
  if (player && player.destroy) player.destroy();
  player = null;
  renderArchive();
  show('screen-archive');
});

// 표현함에서 돌아가기: 영상이 있던 화면은 다시 그려서 복원
$('btn-archive-back').addEventListener('click', () => {
  const to = state.archiveBack;
  if (to === 'screen-learn' && state.songId) openSong(state.songId);
  else if (to === 'screen-expr' && state.exprId) openExprPage(state.exprId, state.exprBack);
  else if (to === 'screen-situation' && state.situationId) openSituation(state.situationId);
  else show(to || 'screen-start');
});

// ───────────── 영상 (YouTube IFrame Player API: 구간 이동·속도 조절) ─────────────
let player = null;      // 지금 화면의 유튜브 플레이어
let loopTimer = null;   // 구간 반복 감시 타이머
let rate = 1;           // 고른 재생 속도
let currentExpr = null; // 지금 고른 표현
let pendingExpr = null; // 영상이 준비되면 바로 재생할 표현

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

// youtube_id가 있으면 공식 영상 임베드, 없으면 안내 문구. 구간 반복 줄은 영상 바로 아래로.
function renderVideo(song, box, startSec) {
  stopLoop();
  if (player && player.destroy) player.destroy();
  player = null;
  document.querySelectorAll('.video-box').forEach((b) => b.replaceChildren());
  box.after($('loop-bar'));
  updateLoopBar();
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
        events: {
          onReady: (ev) => {
            ev.target.setPlaybackRate(rate); // 준비된 그 플레이어에 속도 적용
            if (ev.target !== player) return;
            const e = pendingExpr;
            pendingExpr = null;
            if (e && e === currentExpr) startLoop(e);
          },
        },
      });
    })
    .catch(() => {
      holder.replaceWith(el('p', '영상을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.', 'muted'));
    });
}

// 영상 아래 줄 (AC9): 속도 버튼은 영상이 있으면 항상 보이고,
// "이 구간 듣기"는 고른 표현에 구간 시각이 있을 때만 보임
function updateLoopBar() {
  const song = findSong(state.songId);
  const hasVideo = Boolean(song && song.youtube_id);
  const e = currentExpr;
  const hasLoop = hasVideo && e && e.song_id === state.songId && hasTimes(e);
  $('loop-bar').hidden = !hasVideo;
  $('btn-loop').hidden = !hasLoop;
  $('loop-expr').hidden = !hasLoop;
  $('loop-expr').textContent = hasLoop ? `“${e.expression}” ${mmss(e.start_sec)}~${mmss(e.end_sec)}` : '';
}

// 표현 구간(타임라인)이 있는지
function hasTimes(e) {
  return Number.isFinite(e.start_sec) && Number.isFinite(e.end_sec) && e.end_sec > e.start_sec;
}

function mmss(sec) {
  return Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
}

// 표현을 누르면: 그 표현이 나오는 구간으로 이동해 자동 재생 + 구간 반복
// (영상이 아직 준비 중이면 준비되는 순간 시작)
function autoPlay(e) {
  pendingExpr = null;
  const song = findSong(e.song_id);
  if (!song || !song.youtube_id || e.song_id !== state.songId || !hasTimes(e)) return;
  if (playerReady()) startLoop(e);
  else pendingExpr = e;
}

function playerReady() {
  return player && typeof player.seekTo === 'function';
}

// 🔁 이 구간 듣기: 표현 구간(start_sec~end_sec)을 반복 재생
function startLoop(e) {
  if (!playerReady()) { toast('영상이 준비되는 중이에요. 잠시 후 다시 눌러 주세요.'); return; }
  stopLoop();
  player.seekTo(e.start_sec, true);
  player.playVideo();
  loopTimer = setInterval(() => {
    if (playerReady() && player.getCurrentTime() >= e.end_sec) player.seekTo(e.start_sec, true);
  }, 200);
  $('btn-loop').textContent = '⏹ 반복 멈춤';
}

function stopLoop() {
  pendingExpr = null;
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

// ───────────── 표현 퀴즈 ─────────────
// 영어 표현만 보여 주고 뜻을 쓰게 한 뒤, data.json의 정답 키워드(quiz.accept)로 채점.
// 쓴 답은 화면에만 잠깐 보여 주고 저장하거나 밖으로 보내지 않음.
const QUIZ_SIZE = 10;
const quiz = { items: [], index: 0, score: 0 };

// 비교용으로 다듬기: 소문자, 띄어쓰기·문장부호 없애기
function normalize(text) {
  return String(text || '').toLowerCase().normalize('NFC').replace(/[^0-9a-z가-힣]/g, '');
}

// 'correct' | 'wrong' | 'copy'(영어 표현을 그대로 씀)
function gradeAnswer(e, answer) {
  const a = normalize(answer);
  const core = normalize(e.expression.replace(/\(.*?\)/g, ''));
  if (core && a.includes(core)) return 'copy';
  const ok = (e.quiz.accept || []).some((k) => k.split('+').every((part) => a.includes(normalize(part))));
  return ok ? 'correct' : 'wrong';
}

function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function startQuiz() {
  const pool = DATA.expressions.filter((e) => e.quiz);
  quiz.items = shuffle(pool).slice(0, QUIZ_SIZE);
  quiz.index = 0;
  quiz.score = 0;
  show('screen-quiz');
  showQuestion();
}

function updateQuizProgress() {
  const total = quiz.items.length;
  $('quiz-count').textContent = `${Math.min(quiz.index + 1, total)} / ${total}`;
  $('quiz-score').textContent = `맞힌 개수 ${quiz.score}`;
  $('quiz-bar-fill').style.width = `${(quiz.index / total) * 100}%`;
}

function showQuestion() {
  const e = quiz.items[quiz.index];
  $('quiz-end').hidden = true;
  $('quiz-result').hidden = true;
  $('quiz-card').hidden = false;
  $('quiz-expr').textContent = e.expression;
  $('quiz-input').value = '';
  updateQuizProgress();
  $('quiz-input').focus();
}

function showResult(result, answer) {
  const e = quiz.items[quiz.index];
  const correct = result === 'correct';
  if (correct) quiz.score += 1;
  const song = findSong(e.song_id);

  $('quiz-card').hidden = true;
  const box = $('quiz-result');
  box.hidden = false;
  box.classList.toggle('is-correct', correct);
  box.classList.toggle('is-wrong', !correct);

  $('quiz-verdict').textContent = correct ? '✅ 정답이에요!' : (answer ? '💡 아쉬워요, 이런 뜻이에요' : '💡 정답은 이런 뜻이에요');
  $('quiz-mine').textContent = answer ? `내 답: ${answer}` : '';
  $('quiz-mine').hidden = !answer;
  $('quiz-meaning-title').textContent = correct ? `${e.expression} = 이런 뜻` : `정답: ${e.expression}`;
  $('quiz-meaning').textContent = short(e.nuance_ko);

  // 정답: 더 알아 두기 + 비슷한 표현 / 오답: 예문 + 기억 팁
  $('quiz-more').textContent = e.quiz.more_ko || '';
  $('quiz-more-wrap').hidden = !correct;
  $('quiz-tip').textContent = e.quiz.tip_ko || '';
  $('quiz-tip-wrap').hidden = correct;
  fillDialog($('quiz-example'), e.example_daily, e.example_daily_ko);
  $('quiz-example-wrap').hidden = correct;
  const list = $('quiz-similar');
  list.replaceChildren(...(e.quiz.similar || []).map((s) => {
    const li = el('li', null, 'similar');
    li.append(el('strong', s.en, 'en'), el('span', s.ko));
    return li;
  }));
  $('quiz-similar-wrap').hidden = !correct;

  $('quiz-from').textContent = song ? `🎬 ${songLabel(song)}` : '';
  $('btn-quiz-next').textContent = quiz.index + 1 < quiz.items.length ? '다음 문제 →' : '결과 보기 →';
  $('quiz-bar-fill').style.width = `${((quiz.index + 1) / quiz.items.length) * 100}%`;
  $('quiz-score').textContent = `맞힌 개수 ${quiz.score}`;
  $('btn-quiz-next').focus({ preventScroll: true });
  window.scrollTo(0, 0); // 결과(정답/오답)부터 보이게
}

function showQuizEnd() {
  const total = quiz.items.length;
  $('quiz-card').hidden = true;
  $('quiz-result').hidden = true;
  $('quiz-end').hidden = false;
  $('quiz-count').textContent = `${total} / ${total}`;
  $('quiz-bar-fill').style.width = '100%';
  $('quiz-final').textContent = `${quiz.score} / ${total}`;
  const rate = quiz.score / total;
  $('quiz-final-msg').textContent = rate >= 0.8 ? '브라보! 무대 위 주인공 실력이에요 👏'
    : rate >= 0.5 ? '좋아요! 틀린 표현은 영상으로 한 번 더 들어 보세요.'
      : '괜찮아요. 퀵 스터디로 표현을 익히고 다시 도전해 봐요!';
  $('btn-quiz-again').focus();
}

$('quiz-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const answer = $('quiz-input').value.trim();
  if (!answer) { toast('뜻을 한 단어라도 써 보세요. 모르면 "모르겠어요"를 눌러요.'); return; }
  const e = quiz.items[quiz.index];
  const result = gradeAnswer(e, answer);
  if (result === 'copy') { toast('영어 표현을 그대로 쓰지 말고, 뜻을 풀어서 써 보세요.'); return; }
  showResult(result, answer);
});

$('btn-quiz-skip').addEventListener('click', () => showResult('wrong', ''));

$('btn-quiz-next').addEventListener('click', () => {
  quiz.index += 1;
  if (quiz.index < quiz.items.length) showQuestion();
  else showQuizEnd();
});

$('btn-quiz-again').addEventListener('click', startQuiz);

// 영상으로 자세히: 표현 페이지로 갔다가 '← 퀴즈로'로 같은 결과 화면에 돌아옴
$('btn-quiz-detail').addEventListener('click', () => {
  const e = quiz.items[quiz.index];
  if (e) openExprPage(e.id, 'screen-quiz');
});

// ───────────── 화면 이동 ─────────────

// ① 목적 고르기: 퀵 → 상황, 딥 → 작품
document.querySelectorAll('[data-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.mode = btn.dataset.mode;
    if (state.mode === 'quiz') { startQuiz(); return; }
    show(state.mode === 'quick' ? 'screen-situations' : 'screen-pick');
  });
});

// "잘 모르겠어요" → data.json의 기본 추천곡(is_default)
$('btn-unsure').addEventListener('click', () => {
  const def = DATA.songs.find((s) => s.is_default) || DATA.songs[0];
  if (def) openSong(def.id);
});

// 뒤로 가기 (영상은 멈추고 정리). 목적지는 누를 때의 data-go를 읽음
document.querySelectorAll('[data-go]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (player && player.destroy) player.destroy();
    player = null;
    const to = btn.dataset.go;
    if (to === 'screen-archive') renderArchive();
    if (to === 'screen-situation' && state.situationId) { openSituation(state.situationId); return; }
    show(to);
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
    updateArchiveCount();
  })
  .catch((err) => {
    console.error(err);
    const msg = '내용을 불러오지 못했어요. 주소로 열었는지(파일 더블클릭 X) 확인해 주세요.';
    $('work-list').replaceChildren(el('p', msg, 'muted'));
    $('situation-list').replaceChildren(el('p', msg, 'muted'));
  });
