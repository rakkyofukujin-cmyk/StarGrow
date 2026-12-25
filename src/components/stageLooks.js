// 段階ごとの、育てている星の見た目（先頭が段階1）。数は game/balance.js の STAGES に合わせる。
//   size 大きさ / glow 光の広がり / rings 光の輪の数（2本まで） / constellation まわりに星座が出るか
//   dust 銀河のように星を取り巻く光の粒の数（DUST_MAX まで）
export const DUST_MAX = 420

export const STAGE_LOOKS = [
  { size: 0.35, glow: 4, color: '#fff6d6' },
  { size: 0.5, glow: 4.7, color: '#e6f5b0' },
  { size: 0.65, glow: 5.4, color: '#ffd9e0' },
  { size: 0.8, glow: 6.1, color: '#ffdf9a' },
  { size: 0.95, glow: 6.8, color: '#e8e2ff' },
  { size: 1.1, glow: 7.5, color: '#fff0a8' },
  { size: 1.25, glow: 8.2, color: '#ffe07a' },
  { size: 1.4, glow: 9, color: '#d8f6ff' },
  { size: 1.55, glow: 9.8, color: '#ffd45e' },
  { size: 1.7, glow: 10.6, color: '#ffb99a' },
  { size: 1.85, glow: 11.4, color: '#ffe680' },
  { size: 2, glow: 12.2, color: '#9fc8ff' },
  { size: 2.1, glow: 13, color: '#ffe680', rings: 1 },
  { size: 2.2, glow: 13.8, color: '#ffeeb0', rings: 2 },
  { size: 2.3, glow: 14.6, color: '#ffc4ea', rings: 2 },
  { size: 2.4, glow: 15.4, color: '#a8f5cf', rings: 2 },
  { size: 2.5, glow: 16.2, color: '#c9e4ff', rings: 2, constellation: true },
  { size: 2.6, glow: 17, color: '#dcc6ff', rings: 2, constellation: true, dust: 140 },
  { size: 2.75, glow: 18, color: '#e6f0ff', rings: 2, constellation: true, dust: 280 },
  { size: 2.9, glow: 19, color: '#fff3b8', rings: 2, constellation: true, dust: DUST_MAX },
]
