// A small picture for every part, and the one move it is about. Nothing here is a screenshot: a few
// boxes, a hand, and what happens to them. The hand is a finger, or a cursor where there is one.
//
// How it moves is in site.css, on one clock for all of them:
//   hand   comes to --a, presses, goes to --b and lets go. `rest` doesn't press, `long` holds first,
//          `finger` and `wheel` are for the scenes that a cursor does in another way
//   with   goes along with the hand by --by
//   down   gives way under the press
//   soon   appears at the press, `then` when the hand lets go, `gone` leaves at that moment
//   grow   fills from the start, or from the part --from, while the hand is down

type Look = 'top' | 'well' | 'line' | 'ink' | 'solid' | 'on' | 'photo'

const box = (look: Look, x: number, y: number, width: number, height: number, how = '', style = '', round?: number) =>
  `<rect class="${look}${how && ` ${how}`}" x="${x}" y="${y}" width="${width}" height="${height}" rx="${
    round ?? Math.min(height / 2, look === 'line' || look === 'on' ? 2 : 8)
  }"${style && ` style="${style}"`}/>`
const line = (x: number, y: number, width: number, how = '', style = '') => box('line', x, y, width, 4, how, style)
const on = (x: number, y: number, width: number, how = '', style = '') => box('on', x, y, width, 4, how, style)
const group = (content: string, how: string, style = '') =>
  `<g class="${how}"${style && ` style="${style}"`}>${content}</g>`
const hand = (a: [number, number], b = a, how = '') =>
  `<g class="hand ${how}" style="--a: ${a[0]}px ${a[1]}px; --b: ${b[0]}px ${b[1]}px"><circle r="8"/><path d="M0 0v15.500l4.200-3.700 2.600 5.700 3-1.300-2.600-5.600h5.600z"/></g>`
const by = (x: number, y: number) => `--by: ${x}px ${y}px`
const check = (x: number, y: number, how = 'then') =>
  `<path class="tick ${how}" d="M${x - 5} ${y}l3.500 3.500 7-7.500"/>`
const word = (x: number, y: number, text: string) => `<text x="${x}" y="${y}">${text}</text>`

let clips = 0
/** Only what is inside this box can be seen. */
const inside = (x: number, y: number, width: number, height: number, round: number, content: string) => {
  const id = `clip-${++clips}`
  return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${round}"/></clipPath><g clip-path="url(#${id})">${content}</g>`
}

const scenes: Record<string, () => string> = {
  'point/hint': () =>
    box('top', 52, 54, 56, 24) +
    line(66, 64, 28) +
    group(box('ink', 44, 24, 72, 20) + on(56, 32, 48), 'then') +
    hand([134, 92], [84, 66], 'rest'),

  'press/button': () =>
    group(box('solid', 44, 34, 72, 32, '', '', 11) + on(62, 48, 36, 'gone') + check(80, 50), 'down') + hand([92, 56]),
  'press/details': () =>
    box('top', 34, 18, 92, 64) +
    line(46, 30, 40) +
    `<path class="tick quiet turn" d="M108 30l4 4 4-4"/>` +
    group(line(46, 48, 68) + line(46, 58, 60) + line(46, 68, 34), 'then') +
    hand([112, 34]),
  'press/dialog': () =>
    line(28, 24, 104) +
    line(28, 34, 88) +
    group(box('top', 56, 62, 48, 20) + line(68, 70, 24), 'down') +
    hand([86, 74]) +
    group(
      box('top', 40, 20, 80, 50, '', '', 10) +
        line(52, 32, 44) +
        box('well', 52, 48, 24, 12) +
        box('solid', 84, 48, 24, 12),
      'then',
    ),
  'press/menu': () =>
    group(box('top', 40, 14, 44, 18) + line(50, 21, 24), 'down') +
    group(
      box('top', 40, 38, 72, 50, '', '', 10) +
        box('solid', 45, 58, 62, 13, 'then') +
        line(54, 47, 36) +
        line(54, 62, 44) +
        line(54, 77, 28),
      'soon',
    ) +
    hand([62, 24], [84, 66]),
  'press/tree': () =>
    group('<path class="tick quiet" d="M36 20l4 4 4-4"/>' + line(54, 22, 44), 'down') +
    group(
      line(66, 38, 40) + line(66, 52, 52) + box('solid', 56, 60, 72, 14, 'then') + line(66, 66, 36, 'white'),
      'soon',
    ) +
    '<path class="tick quiet" d="M38 78l4 4-4 4"/>' +
    line(54, 80, 34) +
    hand([88, 26], [104, 68]),
  'press/grid': () =>
    box('top', 24, 16, 112, 68, '', '', 10) +
    [38, 61].map((y) => box('well', 24, y, 112, 1, '', '', 0)).join('') +
    [61, 98].map((x) => box('well', x, 16, 1, 68, '', '', 0)).join('') +
    box('solid', 27, 41, 31, 17, 'with', by(37, 0), 5) +
    [25, 48, 71].map((y) => [33, 70, 107].map((x) => line(x, y, 18)).join('')).join(''),
  'press/command': () =>
    group(box('top', 24, 38, 44, 24) + line(35, 48, 22), 'down') +
    `<path class="tick quiet" d="M76 50h12m-4-4 4 4-4 4"/>` +
    box('well', 98, 32, 38, 36, '', '', 10) +
    box('solid', 98, 32, 38, 36, 'then', '', 10) +
    check(117, 50) +
    hand([50, 52]),
  'press/keys': () =>
    group(box('top', 38, 34, 32, 32, '', '', 9) + word(54, 55, '⌘'), 'down') +
    group(box('top', 78, 34, 32, 32, '', '', 9) + word(94, 55, 'K'), 'down') +
    group(box('solid', 116, 26, 14, 14, '', '', 7), 'then'),
  'press/tool': () =>
    group(box('top', 44, 36, 72, 30, '', '', 11) + line(62, 49, 36), 'down') +
    `<path class="spark with" style="${by(-26, 30)}" d="M124 8q2 10 12 12-10 2-12 12-2-10-12-12 10-2 12-12z"/>`,

  'hold/menu': () =>
    box('top', 22, 38, 116, 24) +
    line(34, 48, 40) +
    group(
      box('top', 64, 22, 66, 58, '', '', 10) +
        box('solid', 69, 57, 56, 14, 'then') +
        line(78, 32, 36) +
        line(78, 47, 28) +
        line(78, 62, 40),
      'held',
    ) +
    hand([62, 52], [96, 65], 'long'),
  'hold/select': () => {
    const at = [0, 1, 2, 3].map((i) => 26 + i * 28)
    return (
      at.map((x) => box('photo', x, 24, 24, 24, '', '', 6) + box('photo', x, 52, 24, 24, '', '', 6)).join('') +
      at
        .slice(0, 3)
        .map((x, i) =>
          group(
            box('solid', x, 24, 24, 24, '', '', 6) + check(x + 12, 36, ''),
            'held',
            `animation-delay: ${i * 0.22}s`,
          ),
        )
        .join('') +
      hand([38, 40], [96, 40], 'long')
    )
  },
  'hold/confirm': () =>
    group(
      inside(
        36,
        34,
        88,
        32,
        11,
        group(box('well', 36, 34, 88, 32, '', '', 0) + box('solid', 36, 34, 88, 32, 'grow', '', 0), 'danger'),
      ) +
        line(60, 48, 40, 'gone') +
        check(80, 50),
      'down slow',
    ) + hand([92, 56], [92, 56]),

  'swipe/drawer': () =>
    box('well', 50, 6, 60, 88, '', '', 12) +
    line(60, 18, 30) +
    line(60, 28, 40) +
    inside(
      50,
      6,
      60,
      88,
      12,
      group(
        box('top', 50, 64, 60, 70, '', '', 12) + line(74, 69, 12) + line(60, 80, 34) + box('solid', 60, 92, 40, 12),
        'with',
        by(0, -32),
      ),
    ) +
    hand([80, 72], [80, 40]),
  'swipe/actions': () =>
    inside(
      22,
      36,
      116,
      28,
      9,
      group(box('solid', 104, 36, 34, 28, '', '', 0) + on(112, 48, 18), 'danger soon') +
        group(box('top', 22, 36, 116, 28, '', '', 0) + line(34, 48, 52), 'with', by(-34, 0)),
    ) + hand([112, 52], [78, 52]),
  'swipe/toast': () =>
    line(28, 18, 60) +
    line(28, 28, 44) +
    group(
      box('top', 32, 60, 96, 24, '', '', 10) + line(44, 70, 40) + box('solid', 100, 67, 20, 10),
      'with away',
      by(84, 0),
    ) +
    hand([70, 74], [130, 74]),
  'swipe/feed': () =>
    inside(
      36,
      8,
      88,
      84,
      10,
      group(
        [0, 1, 2, 3]
          .map(
            (i) =>
              box('top', 40, 12 + i * 44, 80, 38, '', '', 9) +
              `<circle class="photo" cx="52" cy="${24 + i * 44}" r="6"/>` +
              line(64, 22 + i * 44, 34) +
              line(48, 38 + i * 44, 56),
          )
          .join(''),
        'with',
        by(0, -88),
      ),
    ) + hand([106, 76], [106, 26]),
  'swipe/reel': () =>
    group(
      [0, 1, 2, 3, 4]
        .map(
          (i) =>
            box('top', 20 + i * 50, 26, 42, 48, '', '', 9) +
            box('photo', 24 + i * 50, 30, 34, 26, '', '', 6) +
            line(26 + i * 50, 63, 22),
        )
        .join(''),
      'with',
      by(-100, 0),
    ) + hand([118, 52], [44, 52]),

  'drag/sort': () => {
    const row = (y: number, width: number) =>
      box('top', 26, y, 108, 20) +
      line(38, y + 8, width) +
      `<path class="dots" d="M118 ${y + 7}h.01m5 0h.01m-5 6h.01m5 0h.01"/>`
    return (
      group(row(40, 36) + row(66, 44), 'with', by(0, -26)) +
      group(row(14, 52), 'with', by(0, 52)).replace('class="with"', 'class="with top-most"') +
      hand([122, 26], [122, 78])
    )
  },
  'drag/panes': () =>
    inside(
      24,
      16,
      112,
      68,
      10,
      box('top', 24, 16, 112, 68, '', '', 0) +
        box('well', 24, 16, 68, 68, 'grow', '--from: 0.5', 0) +
        line(34, 28, 16) +
        line(34, 40, 20) +
        line(34, 52, 14),
    ) +
    box('solid', 56, 38, 4, 24, 'with', by(34, 0), 2) +
    hand([60, 54], [94, 54]),
  'pinch/zoom': () =>
    inside(
      34,
      12,
      92,
      76,
      12,
      box('photo', 34, 12, 92, 76, '', '', 0) +
        group(
          '<circle class="sun" cx="98" cy="34" r="7"/><path class="hill" d="M22 92 62 44l22 26 12-12 42 34z"/>',
          'zoom',
        ),
    ) +
    hand([72, 56], [50, 72], 'finger') +
    hand([88, 44], [110, 28], 'finger') +
    hand([80, 50], [80, 50], 'wheel'),

  'input/field': () =>
    line(30, 28, 30) +
    box('well', 30, 40, 100, 26, '', '', 9) +
    box('ink', 41, 51, 52, 4, 'grow', '', 2) +
    `<path class="caret with" style="${by(54, 0)}" d="M40 46v14"/>` +
    hand([52, 56]),
  'input/choice': () =>
    group(box('well', 56, 36, 48, 28, '', '', 14) + box('solid', 56, 36, 48, 28, 'soon', '', 14), '') +
    '<circle class="knob with quick" style="--by: 20px 0px" cx="70" cy="50" r="10"/>' +
    hand([84, 58]),
  'input/range': () =>
    box('well', 26, 48, 108, 5) +
    box('solid', 26, 48, 92, 5, 'grow', '--from: 0.39') +
    `<circle class="knob with" style="${by(56, 0)}" cx="62" cy="50.500" r="9"/>` +
    hand([64, 54], [120, 54]),
  'input/combo': () =>
    box('well', 34, 14, 92, 22, '', '', 8) +
    box('ink', 44, 23, 26, 4, 'grow', '', 2) +
    group(
      box('top', 34, 42, 92, 46, '', '', 10) +
        box('solid', 39, 47, 82, 14, 'then') +
        line(48, 52, 50) +
        line(48, 66, 34) +
        line(48, 78, 42),
      'soon',
    ) +
    hand([88, 28], [92, 56]),
  'input/file': () =>
    '<rect class="zone" x="42" y="26" width="76" height="56" rx="12"/>' +
    group(
      box('top', 20, 10, 26, 32, '', '', 5) + line(25, 18, 14) + line(25, 25, 16) + line(25, 32, 10),
      'with',
      by(47, 28),
    ) +
    hand([36, 30], [83, 58]),
  'input/form': () =>
    group(
      box('top', 38, 10, 84, 80, '', '', 11) +
        box('well', 47, 20, 66, 14, '', '', 5) +
        box('well', 47, 39, 66, 14, '', '', 5) +
        line(53, 25, 30) +
        line(53, 44, 42),
      '',
    ) +
    group(box('solid', 47, 62, 66, 18, '', '', 6) + on(68, 69, 24, 'gone') + check(80, 71), 'down') +
    hand([92, 74]),

  'look/theme': () => {
    const key = (hue: string, how = '') => group(box('solid', 46, 18, 68, 28, '', '', 11) + on(62, 30, 36), how, hue)
    return (
      key('') +
      group(key(''), 'then success') +
      ['', 'success', 'warning', 'danger']
        .map((tone, i) => group(`<circle class="solid" cx="${50 + i * 20}" cy="68" r="6"/>`, tone))
        .join('') +
      hand([72, 72])
    )
  },
  'look/base': () =>
    box('ink', 30, 18, 60, 8, '', '', 3) +
    [36, 46, 56].map((y, i) => line(30, y, 100 - i * 14)).join('') +
    box('solid', 30, 70, 34, 14),
  'look/layout': () =>
    box('photo', 28, 14, 34, 72, '', '', 8) +
    box('photo', 68, 14, 64, 34, '', '', 8) +
    box('photo', 68, 54, 29, 32, '', '', 8) +
    box('photo', 103, 54, 29, 32, '', '', 8),
  'look/card': () =>
    group(
      box('top', 42, 16, 76, 68, '', '', 12) +
        box('photo', 49, 23, 62, 32, '', '', 7) +
        line(50, 63, 40) +
        line(50, 72, 28),
      'lift',
    ) + hand([134, 92], [92, 62], 'rest'),
  'look/list': () =>
    box('top', 28, 12, 104, 76, '', '', 12) +
    [22, 46, 70]
      .map(
        (y, i) =>
          `<circle class="photo" cx="43" cy="${y + 3}" r="7"/>` +
          line(57, y + 1, 48 - i * 8) +
          `<path class="tick quiet" d="M119 ${y}l3 3-3 3"/>`,
      )
      .join(''),
  'look/nav': () =>
    box('top', 18, 36, 124, 28, '', '', 10) +
    '<circle class="solid" cx="33" cy="50" r="6"/>' +
    box('well', 47, 42, 28, 16, '', '', 6) +
    line(52, 48, 18) +
    line(84, 48, 18) +
    line(110, 48, 18),
  'look/avatar': () =>
    '<circle class="top" cx="58" cy="50" r="20"/><circle class="photo" cx="58" cy="50" r="17"/>' +
    '<circle class="top" cx="84" cy="50" r="20"/><circle class="solid" cx="84" cy="50" r="17"/>' +
    `<text class="white" x="84" y="55">LP</text>`,
  'look/scroll': () =>
    inside(
      40,
      12,
      80,
      76,
      10,
      box('top', 40, 12, 80, 76, '', '', 10) +
        group(
          [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => line(52, 22 + i * 14, 56 - (i % 3) * 12)).join(''),
          'with',
          by(0, -46),
        ),
    ) + hand([92, 74], [92, 30]),
  'look/pages': () =>
    inside(
      44,
      8,
      72,
      84,
      12,
      box('well', 44, 8, 72, 84, '', '', 0) +
        line(54, 22, 34) +
        line(54, 34, 50) +
        line(54, 46, 44) +
        group(
          box('top', 118, 8, 72, 84, '', '', 0) +
            box('photo', 126, 16, 56, 34, '', '', 7) +
            line(126, 60, 40) +
            line(126, 70, 30),
          'with',
          by(-74, 0),
        ),
    ) + hand([80, 38]),

  'feedback/progress': () => box('well', 28, 46, 104, 8) + box('solid', 28, 46, 104, 8, 'grow', '--from: 0.3'),
  'feedback/badge': () =>
    box('top', 56, 30, 44, 44, '', '', 13) +
    line(68, 50, 20) +
    group(
      group(
        '<circle class="solid" cx="100" cy="31" r="9"/><text class="white small" x="100" y="34.500">3</text>',
        'danger',
      ),
      'then',
    ),
  'feedback/sound': () =>
    group('<path class="ink" d="M54 42h10l14-11v38l-14-11h-10z"/>', '') +
    '<path class="tick quiet soon" d="M88 42q6 8 0 16"/><path class="tick quiet then" d="M97 35q12 15 0 30"/>',
}

/** The picture of a part, or nothing where words and code say it better. */
export const scene = (address: string) =>
  scenes[address] ? `<svg class="scene" viewBox="0 0 160 100" aria-hidden="true"><g>${scenes[address]()}</g></svg>` : ''
