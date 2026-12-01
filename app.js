// StageSpeak — 뼈대 단계: 화면 전환만 동작합니다.
// 3단계(데이터)에서 data.json을 읽고, 4단계(기능)에서 영상·카드·구간 반복을 연결합니다.

const state = { mode: null, songId: null };

const MODE_LABEL = { quick: '퀵 스터디', deep: '딥 다이브' };
const DEFAULT_SONG = 'S03'; // "잘 모르겠어요" → 맘마미아 (3단계부터 data.json의 is_default 사용)

function show(screenId) {
  document.querySelectorAll('.screen').forEach((s) => { s.hidden = s.id !== screenId; });
  window.scrollTo(0, 0);
}

function openSong(songId) {
  state.songId = songId;
  document.getElementById('song-title').textContent = '선택한 곡: ' + songId;
  document.getElementById('mode-label').textContent = MODE_LABEL[state.mode] || '';
  document.getElementById('box-card').hidden = true;
  show('screen-learn');
}

// ① 목적 고르기
document.querySelectorAll('[data-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.mode = btn.dataset.mode;
    show('screen-pick');
  });
});

// ② 작품 고르기
document.querySelectorAll('.work').forEach((btn) => {
  btn.addEventListener('click', () => openSong(btn.dataset.song));
});
document.getElementById('btn-unsure').addEventListener('click', () => openSong(DEFAULT_SONG));

// 뒤로 가기
document.querySelectorAll('[data-go]').forEach((btn) => {
  btn.addEventListener('click', () => show(btn.dataset.go));
});

// 카드 닫기 (카드 열기는 4단계에서)
document.getElementById('btn-card-close').addEventListener('click', () => {
  document.getElementById('box-card').hidden = true;
});
