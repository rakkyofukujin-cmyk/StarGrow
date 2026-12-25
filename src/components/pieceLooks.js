// ほしのかけらの、色の種類ごとの光り方。見た目だけの違いで、どの色も同じ1個ぶん。
//   color 色 / speed またたく速さ / depth またたきの深さ（0〜1。大きいほど暗くなる瞬間がある）
//   sharp またたきの鋭さ（大きいほど、一瞬だけ強く光る） / flare 十字の光の強さ / spin 十字の光が回る速さ
export const PIECE_LOOKS = [
  // 金：ゆっくり、あたたかく光る
  { color: '#ffcf4d', speed: 1.4, depth: 0.25, sharp: 1, flare: 0.75, spin: 0 },
  // 水色：ちかっと鋭くまたたく
  { color: '#6fdcff', speed: 3.2, depth: 0.5, sharp: 6, flare: 1.3, spin: 0 },
  // 桃色：息をするように、ふんわり明るくなる
  { color: '#ff8fc4', speed: 2, depth: 0.55, sharp: 1.5, flare: 0.35, spin: 0 },
  // 緑：細かくゆらめく
  { color: '#86f7a4', speed: 6, depth: 0.3, sharp: 1, flare: 0.6, spin: 0 },
  // 紫：十字の光がくるくる回る
  { color: '#c39bff', speed: 1.8, depth: 0.2, sharp: 2, flare: 1.1, spin: 0.9 },
]

// かけらの色は番号で決まる。拾われて別の場所に現れても変わらない
export function pieceLook(id) {
  return PIECE_LOOKS[id % PIECE_LOOKS.length]
}
