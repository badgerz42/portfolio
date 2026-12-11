// Quarter-second keyframes traced on the near side of the final shot.
// Nose, forepaw and hind paw in the 240 x 200 tracking crop.
const markers = [
  [8, 59, 57, 170, 157, 164],
  [10, 67, 65, 171, 168, 162],
  [13, 63, 76, 169, 180, 158],
  [9, 58, 87, 168, 187, 158],
  [7, 54, 97, 166, 196, 157],
  [7, 62, 107, 167, 206, 158],
  [4, 67, 118, 165, 208, 156],
  [5, 62, 123, 163, 195, 154],
  [4, 56, 110, 162, 154, 154],
  [4, 53, 70, 158, 144, 161],
  [5, 59, 55, 169, 156, 162],
  [8, 65, 67, 167, 167, 161],
  [8, 64, 80, 169, 179, 161],
  [8, 59, 91, 167, 190, 161],
  [10, 58, 101, 166, 202, 160],
  [10, 64, 115, 165, 211, 158],
  [11, 66, 128, 165, 216, 151],
  [13, 65, 132, 165, 190, 156],
  [11, 61, 97, 168, 157, 158],
  [8, 61, 65, 167, 153, 167],
  [10, 68, 60, 176, 162, 163],
  [10, 67, 70, 173, 172, 161],
  [8, 63, 80, 171, 183, 158],
  [7, 56, 92, 168, 193, 157],
  [8, 58, 103, 168, 204, 157],
  [7, 65, 114, 165, 211, 155],
  [7, 64, 127, 164, 209, 152],
  [6, 58, 122, 161, 171, 153],
  [3, 52, 75, 161, 143, 156],
  [4, 54, 54, 164, 151, 160],
  [5, 62, 59, 170, 163, 159],
  [7, 65, 70, 170, 174, 161],
  [8, 60, 84, 170, 186, 159],
  [10, 57, 99, 168, 201, 158],
  [12, 58, 110, 167, 211, 157],
  [13, 65, 124, 165, 216, 152],
  [12, 65, 131, 164, 203, 156],
  [8, 61, 111, 164, 157, 162],
  [6, 60, 72, 168, 146, 168],
  [7, 65, 53, 177, 157, 168],
  [8, 59, 57, 170, 165, 167],
];
export function BearTrace({ frame }: { frame: number }) {
  const i = Math.min(39, Math.floor(frame / 6)),
    t = frame / 6 - i;
  const [x, y, a, b, c, d] = markers[i].map(
    (v, j) => v + (markers[i + 1][j] - v) * t,
  );
  const paw = (x: number, y: number, root: number, front: boolean) => {
    const bend = front ? 12 : -9;
    return [
      [root, 74],
      [root * 0.62 + x * 0.38 + bend, 107],
      [root * 0.18 + x * 0.82 + 7, y - 18],
      [x, y],
    ];
  };
  const near = paw(a, b, 88, true),
    rear = paw(c, d, 166, false);
  const bones = [
    [
      [x, y],
      [x + 33, y - 14],
      [64, 53],
      [88, 74],
      [104, 55],
      [139, 50],
      [166, 74],
    ],
    near,
    rear,
  ];
  return (
    <svg className="bear-trace" viewBox="0 0 1920 1132" aria-hidden="true">
      <g
        transform="translate(720 160) scale(4.5 4)"
        stroke="#bffffc"
        strokeWidth=".85"
        fill="none"
      >
        {bones.map((line, i) => (
          <g key={i}>
            <polyline points={line.map((p) => p.join(',')).join(' ')} />
            {line.map(([x, y], j) => (
              <circle key={j} cx={x} cy={y} r={1.7} fill="#071b26" />
            ))}
          </g>
        ))}
        {[
          [a, b],
          [c, d],
        ].map(([x, y], i) => (
          <g
            key={i}
            transform={'translate(' + x + ' ' + y + ')'}
            stroke="#a6ff00"
          >
            <circle r="5" />
            <path d="M-9 0H-4M4 0H9M0 -9V-4M0 4V9" />
          </g>
        ))}
      </g>
    </svg>
  );
}
