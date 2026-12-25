// 段階ごとの、育てている星の見た目（先頭が段階1）。数は game/balance.js の STAGES に合わせる。
//   size 大きさ / glow 光の広がり / color 中心の色 / accent ふちと、まわりの光の色
//   rays 放射状にのびる光のすじの数（0ならなし） / pulse 明るさがゆれる速さ
//   rainbow 虹色に移り変わる強さ（0〜1） / rings 光の輪の数（2本まで） / constellation まわりに星座が出るか
//   dust 銀河のように星を取り巻く光の粒の数（DUST_MAX まで）
export const DUST_MAX = 420

export const STAGE_LOOKS = [
  { size: 0.35, glow: 4, color: '#fff6d6', accent: '#d9a860', rays: 0, pulse: 0.8 },
  { size: 0.5, glow: 4.7, color: '#f0ffc4', accent: '#7fd87a', rays: 0, pulse: 1 },
  { size: 0.65, glow: 5.4, color: '#ffeef2', accent: '#ff8fb0', rays: 0, pulse: 1.2 },
  { size: 0.8, glow: 6.1, color: '#fff3cf', accent: '#ffb84d', rays: 4, pulse: 1.4 },
  { size: 0.95, glow: 6.8, color: '#f7f3ff', accent: '#a48dff', rays: 4, pulse: 0.8 },
  { size: 1.1, glow: 7.5, color: '#fffbe0', accent: '#ffd84a', rays: 5, pulse: 3 },
  { size: 1.25, glow: 8.2, color: '#fff2b8', accent: '#ff9f3d', rays: 5, pulse: 1.8 },
  { size: 1.4, glow: 9, color: '#f0fdff', accent: '#5fd4ff', rays: 6, pulse: 1 },
  { size: 1.55, glow: 9.8, color: '#fff1b0', accent: '#ffc02e', rays: 6, pulse: 3.4 },
  { size: 1.7, glow: 10.6, color: '#ffe3c4', accent: '#ff6f61', rays: 7, pulse: 1 },
  { size: 1.85, glow: 11.4, color: '#fff7c9', accent: '#ffb52e', rays: 8, pulse: 1.4 },
  { size: 2, glow: 12.2, color: '#dcecff', accent: '#3f86ff', rays: 8, pulse: 1.2 },
  { size: 2.1, glow: 13, color: '#fff6c4', accent: '#ffc53d', rays: 9, pulse: 1.2, rings: 1 },
  { size: 2.2, glow: 13.8, color: '#fff9dc', accent: '#ffa94d', rays: 9, pulse: 1.6, rings: 2 },
  { size: 2.3, glow: 14.6, color: '#fff0fa', accent: '#ff8ad4', rays: 10, pulse: 1.4, rings: 2, rainbow: 0.75 },
  { size: 2.4, glow: 15.4, color: '#e2fff2', accent: '#3fe0a0', rays: 10, pulse: 1, rings: 2, rainbow: 0.2 },
  { size: 2.5, glow: 16.2, color: '#eef6ff', accent: '#79a8ff', rays: 11, pulse: 1.6, rings: 2, constellation: true },
  { size: 2.6, glow: 17, color: '#f4eaff', accent: '#a566ff', rays: 12, pulse: 1.2, rings: 2, constellation: true, dust: 140 },
  { size: 2.75, glow: 18, color: '#f5f9ff', accent: '#8fc2ff', rays: 14, pulse: 1.4, rings: 2, constellation: true, dust: 280 },
  { size: 2.9, glow: 19, color: '#fffdf0', accent: '#ffd24a', rays: 16, pulse: 2, rings: 2, constellation: true, dust: DUST_MAX, rainbow: 0.25 },
]
