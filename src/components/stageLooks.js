// 段階ごとの、育てている星の見た目（先頭が段階1）。数は game/balance.js の STAGES に合わせる。
//   size 大きさ / glow 光の広がり / rings 光の輪が出るか / constellation まわりに星座が出るか
export const STAGE_LOOKS = [
  { size: 0.35, glow: 4, color: '#fff6d6' },
  { size: 0.65, glow: 5.5, color: '#e6f5b0' },
  { size: 1, glow: 7, color: '#ffdf9a' },
  { size: 1.3, glow: 8.5, color: '#fff0a8' },
  { size: 1.6, glow: 10, color: '#ffe07a' },
  { size: 1.9, glow: 11.5, color: '#ffd45e' },
  { size: 2.2, glow: 13, color: '#ffe680' },
  { size: 2.4, glow: 14, color: '#ffe680', rings: true },
  { size: 2.55, glow: 15.5, color: '#ffc4ea', rings: true },
  { size: 2.7, glow: 17, color: '#c9e4ff', rings: true, constellation: true },
  { size: 2.9, glow: 19, color: '#fff3b8', rings: true, constellation: true },
]
