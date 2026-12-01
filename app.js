// StageSpeak — 4단계(기능): 강세 표시, 표현 클릭 → 해설 카드, 모드별 순서, 영상.

const state = { mode: null, songId: null };
let DATA = { songs: [], expressions: [] };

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
  document.querySelectorAll('.screen').forEach((s) => { s.hidden = s.id !== screenId; });
  window.scrollTo(0, 0);
}

function findSong(id) {
  return DATA.songs.find((s) => s.id === id);
}

function expressionsOf(songId) {
  return DATA.expressions.filter((e) => e.song_id === songId);
}

// ② 작품 카드 그리기
function renderWorkList() {
  const list = $('work-list');
  list.replaceChildren();
  DATA.songs.forEach((song) => {
    const btn = el('button', null, 'choice work');
    btn.type = 'button';
    btn.dataset.song = song.id;
    btn.append(
      el('span', `${song.emoji || ''} ${song.work_ko}`.trim(), 'work-name'),
      el('br'),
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

// ③ 가사: 한 줄씩, 청크는 " / "로 구분, 표현은 누를 수 있는 버튼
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
        btn.addEventListener('click', () => openCard(part.expr_id));
        line.append(btn);
      } else {
        appendStressed(line, part.text, part.stress);
      }
    });
    box.append(line);
  });
}

// ③ 표현 목록: 누르면 해설 카드
function renderExprList(song) {
  const list = $('expr-list');
  list.replaceChildren();
  expressionsOf(song.id).forEach((e) => {
    const li = el('li');
    const btn = el('button', null, 'expr-item');
    btn.type = 'button';
    btn.append(el('strong', e.expression), el('span', ' — ' + e.nuance_ko));
    btn.addEventListener('click', () => openCard(e.id));
    li.append(btn);
    list.append(li);
  });
}

// 예문(A/B 대화)을 한 줄씩
function fillLines(dd, lines) {
  dd.replaceChildren();
  [].concat(lines || []).forEach((t) => dd.append(el('p', t)));
}

// 해설 카드 열기: 4칸 채우기
function openCard(exprId) {
  const e = DATA.expressions.find((x) => x.id === exprId);
  if (!e) return;
  $('card-expr').textContent = e.expression;
  const nuance = $('card-nuance');
  nuance.replaceChildren(
    el('p', '직역: ' + e.literal_ko),
    el('p', '실제: ' + e.nuance_ko)
  );
  $('card-tip').textContent = e.intonation_tip;
  fillLines($('card-work'), e.example_work);
  fillLines($('card-daily'), e.example_daily);
  // 구간 시각이 없으면 "이 구간 듣기" 숨김 (AC9)
  $('card-loop').hidden = !(Number.isFinite(e.start_sec) && Number.isFinite(e.end_sec) && findSong(e.song_id)?.youtube_id);
  const card = $('box-card');
  card.hidden = false;
  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// 영상: youtube_id가 있으면 공식 영상 임베드, 없으면 안내 문구
function renderVideo(song) {
  const box = $('box-video');
  box.replaceChildren(el('h3', '영상'));
  if (!song.youtube_id) {
    box.append(el('p', '영상 링크는 실제 콘텐츠 단계에서 연결돼요.', 'muted'));
    return;
  }
  const frame = document.createElement('iframe');
  frame.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(song.youtube_id) +
    '?start=' + (Number(song.start_sec) || 0) + '&rel=0';
  frame.title = `${song.work} — ${song.title} (공식 영상)`;
  frame.allow = 'encrypted-media; picture-in-picture';
  frame.allowFullscreen = true;
  frame.className = 'video';
  box.append(frame);
}

// 모드별 순서 (AC6): 퀵 = 표현 목록 먼저 / 딥 = 장면 + 영상 먼저
const ORDER = {
  quick: ['box-cardlist', 'box-lyrics', 'box-video', 'box-scene'],
  deep: ['box-scene', 'box-video', 'box-lyrics', 'box-cardlist'],
};
function arrangeByMode() {
  const body = $('learn-body');
  (ORDER[state.mode] || ORDER.deep).forEach((id) => body.append($(id)));
}

function openSong(songId) {
  const song = findSong(songId);
  if (!song) return;
  state.songId = songId;
  $('song-title').textContent = `${song.work_ko} · ${song.title}`;
  $('mode-label').textContent = `${MODE_LABEL[state.mode] || ''} · ${song.mood}`;
  $('scene-text').textContent = song.scene_ko;
  renderVideo(song);
  renderLyrics(song);
  renderExprList(song);
  arrangeByMode();
  $('box-card').hidden = true;
  show('screen-learn');
}

// ① 목적 고르기
document.querySelectorAll('[data-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.mode = btn.dataset.mode;
    show('screen-pick');
  });
});

// "잘 모르겠어요" → data.json의 기본 추천곡(is_default)
$('btn-unsure').addEventListener('click', () => {
  const def = DATA.songs.find((s) => s.is_default) || DATA.songs[0];
  if (def) openSong(def.id);
});

// 뒤로 가기
document.querySelectorAll('[data-go]').forEach((btn) => {
  btn.addEventListener('click', () => show(btn.dataset.go));
});

// 카드 닫기
$('btn-card-close').addEventListener('click', () => { $('box-card').hidden = true; });

// 데이터 불러오기
fetch('data.json')
  .then((res) => {
    if (!res.ok) throw new Error('data.json 응답 ' + res.status);
    return res.json();
  })
  .then((data) => {
    DATA = data;
    renderWorkList();
  })
  .catch((err) => {
    console.error(err);
    $('work-list').replaceChildren(
      el('p', '작품 목록을 불러오지 못했어요. 주소로 열었는지(파일 더블클릭 X) 확인해 주세요.', 'muted')
    );
  });
