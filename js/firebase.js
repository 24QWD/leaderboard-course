// ================= FIREBASE =================
// Здесь я подключаю проект Firebase и создаю объект db для работы с Firestore.
// Конфиг можно хранить в коде: apiKey не является секретным ключом.
// Секретные service account ключи сюда не попадают.

const firebaseConfig = {
  apiKey: 'AIzaSyDPUVn_zAzfTs6hcpV2Ybc6dItOfMolf4g',
  authDomain: 'leaderboardkc.firebaseapp.com',
  projectId: 'leaderboardkc',
  storageBucket: 'leaderboardkc.firebasestorage.app',
  messagingSenderId: '219840444980',
  appId: '1:219840444980:web:a28c68c389f1cc02dba861',
  measurementId: 'G-V9ENNZ45BF',
};

// Инициализирую Firebase один раз при загрузке страницы.
firebase.initializeApp(firebaseConfig);

// db — это база Firestore. Через неё app.js читает и записывает игроков.
const db = firebase.firestore();

// Коллекция players: в ней лежат документы игроков.
// Название коллекции меняется здесь, в одном месте.
const playersCollection = db.collection('players');
