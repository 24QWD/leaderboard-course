// ================= ДЕМО-ДАННЫЕ =================
// Здесь я храню 100 игроков, чтобы проверить таблицу, сортировку и поиск.
// Этот массив используется для первого заполнения Firestore, если коллекция пустая.
// Названия полей совпадают с полями документов Firestore.

const demoNicknames = [
  'kad1mcs',
  'yurenagara',
  'Beccie',
  'tired7373',
  'bluewhite',
  'hARngAdd--',
  'dem0nnnnnnn',
  'b1st-',
  'donk666',
  'CEMEN_BAKIN',
  'm0NESY',
  's1mple',
  'NiKo',
  'ZywOo',
  'sh1ro',
  'Ax1Le',
  'Jame',
  'electroNic',
  'Perfecto',
  'HObbit',
  'chopper',
  'magixx',
  'donk',
  'kyousuke',
  'ropz',
  'frozen',
  'broky',
  'rain',
  'karrigan',
  'Twistzz',
  'torzsi',
  'siuhy',
  'Brollan',
  'Snax',
  'hades',
  'dycha',
  'ultimate',
  'jL',
  'iM',
  'Aleksib',
  'w0nderful',
  'b1t',
  'sdy',
  'Boombl4',
  'Xantares',
  'woxic',
  'Calyx',
  'frozen1',
  'mezii',
  'flameZ',
  'Spinx',
  'TeSeS',
  'stavn',
  'jabbi',
  'cadiaN',
  'sjuush',
  'dupreeh',
  'device',
  'blameF',
  'k0nfig',
  'gla1ve',
  'Xyp9x',
  'gade',
  'refrezh',
  's0m',
  'FURIA',
  'yuurih',
  'KSCERATO',
  'arT',
  'chelo',
  'saffee',
  'drop',
  'molodoy',
  'ICY',
  'm0NESY1',
  'degster',
  'Patsi',
  'S1ren',
  'zorte',
  'n0rb3r7',
  'fame',
  'JDC',
  'tabseN',
  'k1to',
  'syrsoN',
  'faveN',
  'slaxz-',
  'Mantuu',
  'acoR',
  'gob b',
  'kraghen',
  'Nodios',
  'Queenix',
  'salazar',
  'P4TriCK',
  'ultimate1',
  'ceNse',
  'mopoz',
  'sausol',
  'dav1g',
];

// Первые 8 стрелок я оставил как в макете, остальные считаются по формуле.
const topChanges = [1, 1, -2, 1, -1, 3, -1, -1];

// Генерирую ELO, матчи, винрейт и рейтинг по формулам.
// ELO убывает, поэтому первый игрок всегда стоит на первом месте.
const demoPlayers = demoNicknames.map((nickname, index) => {
  const place = index + 1;
  const elo = 5712 - index * 24 - (index % 3) * 5;
  const matches = 169 - ((index * 13) % 140);
  const winrate = 59 - Math.floor(index / 7);
  const rating = 1.21 + ((index * 13) % 31) / 100;
  const change = index < topChanges.length
    ? topChanges[index]
    : ((index * 17) % 11) - 5;

  return {
    id: place,
    place,
    nickname,
    elo,
    matches,
    winrate,
    rating: Number(rating.toFixed(2)),
    change,
  };
});
