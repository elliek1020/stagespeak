// StageSpeak — 3단계(데이터): data.json을 읽어 글자로 보여 줍니다.
// 4단계(기능)에서 영상·표현 클릭·해설 카드·구간 반복을 연결합니다.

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

// ③ 가사: 한 줄씩, 청크는 " / "로 구분 (강세·클릭은 4단계에서)
function renderLyrics(song) {
  const box = $('lyrics');
  box.replaceChildren();
  song.chunks.forEach((chunk) => {
    box.append(el('p', chunk.parts.map((p) => p.text).join(' / '), 'lyric-line'));
  });
}

// ③ 표현 목록: 표현 + 실제 뉘앙스만 글자로
function renderExprList(song) {
  const list = $('expr-list');
  list.replaceChildren();
  expressionsOf(song.id).forEach((e) => {
    const li = el('li');
    li.append(el('strong', e.expression), el('span', ' — ' + e.nuance_ko));
    list.append(li);
  });
}

function openSong(songId) {
  const song = findSong(songId);
  if (!song) return;
  state.songId = songId;
  $('song-title').textContent = `${song.work_ko} · ${song.title}`;
  $('mode-label').textContent = `${MODE_LABEL[state.mode] || ''} · ${song.mood}`;
  $('scene-text').textContent = song.scene_ko;
  renderLyrics(song);
  renderExprList(song);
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

// 카드 닫기 (카드 열기는 4단계에서)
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
