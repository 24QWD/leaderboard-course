// ================= ТАБЛИЦА: ДАННЫЕ И РЕНДЕР =================
// Здесь я рисую строки таблицы из массива players (демо-данные лежат в js/data.js).
// 1. createPlayerRow — создаёт одну строку.
// 2. renderTable — очищает tbody и добавляет нужное количество строк.

const tableBody = document.querySelector('#playersTable tbody');
const placesCount = document.querySelector('#placesCount');
const searchInput = document.querySelector('#playerSearch');

// Показываю 10 строк по умолчанию. Кнопка «Показать всех» меняет 10 ↔ 100.
let visibleCount = 10;

// Сюда попадает текст из поля поиска.
let searchQuery = '';

// Форматирую числа по-русски: 5712 -> «5 712», 1.21 -> «1,21».
const numberFormatter = new Intl.NumberFormat('ru-RU');
const ratingFormatter = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatNumber(value) {
  return numberFormatter.format(value);
}

function formatRating(value) {
  return ratingFormatter.format(value);
}

// ================= ДАННЫЕ И FIRESTORE =================
// Игроки хранятся в коллекции players. При запуске app.js получает их из Firestore.
// Пока данные не пришли, показываю «Загрузка игроков…».
let players = [];
let isLoading = true;
let loadError = '';
let pendingReveal = null;

// Место в колонке «#» — это позиция по ELO.
// Пересчитываю после загрузки, добавления, редактирования и удаления.
function recalculatePlaces() {
  const sorted = [...players].sort((a, b) => {
    if (b.elo !== a.elo) {
      return b.elo - a.elo;
    }

    return a.nickname.localeCompare(b.nickname, 'ru');
  });

  sorted.forEach((player, index) => {
    player.place = index + 1;
  });
}

// ================= ПОИСК =================
// Поле #playerSearch фильтрует игроков по нику без учёта регистра.
function getFilteredPlayers() {
  const query = searchQuery.trim().toLowerCase();

  if (!query) {
    return players;
  }

  return players.filter((player) =>
    player.nickname.toLowerCase().includes(query),
  );
}

searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value;
  renderTable();
});

// Создаю одну строку таблицы.
// textContent использую специально: ник не сможет вставить HTML-теги.
function createPlayerRow(player) {
  const row = document.createElement('tr');
  row.className = 'players__row';
  row.dataset.playerId = player.id;

  // Редактирование доступно только администратору.
  const canEdit = Boolean(window.isAdmin && window.isAdmin());

  if (canEdit) {
    row.tabIndex = 0;
    row.title = 'Нажмите, чтобы изменить игрока';

    // Клик по строке открывает окно редактирования.
    row.addEventListener('click', () => openPlayerDialog(player));

    // То же самое с клавиатуры: Enter или пробел.
    row.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openPlayerDialog(player);
      }
    });
  }

  // Колонка «#»: место и стрелка изменения позиции.
  const rankCell = document.createElement('td');
  rankCell.className = 'players__rank';

  const placeSpan = document.createElement('span');
  placeSpan.className = 'players__place';
  placeSpan.textContent = player.place;

  const changeSpan = document.createElement('span');
  changeSpan.className = 'players__change';

  if (player.change > 0) {
    changeSpan.classList.add('players__change--up');
    changeSpan.textContent = `▲${player.change}`;
    changeSpan.title = `Изменение позиции: +${player.change}`;
  } else if (player.change < 0) {
    changeSpan.classList.add('players__change--down');
    changeSpan.textContent = `▼${Math.abs(player.change)}`;
    changeSpan.title = `Изменение позиции: ${player.change}`;
  } else {
    changeSpan.textContent = '±0';
    changeSpan.title = 'Позиция не изменилась';
  }

  rankCell.append(placeSpan, changeSpan);

  // Колонка «Аватар»: круглая заглушка с первой буквой ника.
  // Оттенок считается из ника, поэтому у игрока всегда один и тот же цвет.
  const avatarCell = document.createElement('td');
  avatarCell.className = 'players__avatar-cell';

  const avatar = document.createElement('span');
  avatar.className = 'players__avatar';
  avatar.textContent = player.nickname.charAt(0).toUpperCase();

  const hue = [...player.nickname]
    .reduce((sum, char) => sum + char.charCodeAt(0), 0) % 360;
  avatar.style.background = `hsl(${hue} 32% 20%)`;
  avatar.style.color = `hsl(${hue} 70% 68%)`;

  avatarCell.append(avatar);

  // Колонка «Игрок»: ник без флага.
  const playerCell = document.createElement('td');
  playerCell.className = 'players__player';

  const nickSpan = document.createElement('span');
  nickSpan.className = 'players__nick';
  nickSpan.textContent = player.nickname;

  playerCell.append(nickSpan);

  // Колонка «ELO».
  const eloCell = document.createElement('td');
  eloCell.className = 'players__elo';
  eloCell.textContent = formatNumber(player.elo);

  // Колонка «Матчи».
  const matchesCell = document.createElement('td');
  matchesCell.className = 'players__matches';
  matchesCell.textContent = formatNumber(player.matches);

  // Колонка «Винрейт»: процент и тонкая полоска прогресса.
  const winrateCell = document.createElement('td');
  winrateCell.className = 'players__winrate';

  const winrateValue = document.createElement('span');
  winrateValue.className = 'players__winrate-value';
  winrateValue.textContent = `${player.winrate}%`;

  const winrateBar = document.createElement('span');
  winrateBar.className = 'players__winrate-bar';
  winrateBar.setAttribute('aria-hidden', 'true');

  const winrateFill = document.createElement('span');
  winrateFill.className = 'players__winrate-fill';
  winrateFill.style.width = `${Math.max(0, Math.min(100, player.winrate))}%`;

  winrateBar.append(winrateFill);
  winrateCell.append(winrateValue, winrateBar);

  // Колонка «Рейтинг».
  const ratingCell = document.createElement('td');
  ratingCell.className = 'players__rating';
  ratingCell.textContent = formatRating(player.rating);

  row.append(
    rankCell,
    avatarCell,
    playerCell,
    eloCell,
    matchesCell,
    winrateCell,
    ratingCell,
  );

  return row;
}

// ================= СОРТИРОВКА =================
// Клик по заголовку меняет колонку и направление: ↓ сначала больше, ↑ сначала меньше.
// Место в колонке «#» не меняется: это место игрока в общем рейтинге по ELO.
const sortState = {
  key: 'elo',
  direction: 'desc',
};

const sortButtons = document.querySelectorAll('.sort-button');

// Возвращаю новый массив, чтобы не менять исходный список.
function getSortedPlayers(list) {
  return [...list].sort((a, b) => {
    const difference = a[sortState.key] - b[sortState.key];

    if (difference === 0) {
      return a.place - b.place;
    }

    return sortState.direction === 'asc' ? difference : -difference;
  });
}

// Обновляю стрелки и aria-sort у заголовков.
function updateSortButtons() {
  sortButtons.forEach((button) => {
    const header = button.closest('th');
    const isActive = button.dataset.sort === sortState.key;

    header.setAttribute(
      'aria-sort',
      isActive
        ? (sortState.direction === 'asc' ? 'ascending' : 'descending')
        : 'none',
    );

    const icon = button.querySelector('.sort-button__icon');
    icon.textContent = isActive
      ? (sortState.direction === 'asc' ? '↑' : '↓')
      : '↕';
  });
}

sortButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const key = button.dataset.sort;

    if (sortState.key === key) {
      sortState.direction = sortState.direction === 'asc' ? 'desc' : 'asc';
    } else {
      sortState.key = key;
      sortState.direction = 'desc';
    }

    updateSortButtons();
    renderTable();
  });
});

// Перерисовываю всю таблицу: сначала очищаю tbody, потом добавляю строки.
function renderTable() {
  const filteredPlayers = getFilteredPlayers();
  const sortedPlayers = getSortedPlayers(filteredPlayers);
  const visiblePlayers = sortedPlayers.slice(0, visibleCount);
  const fragment = document.createDocumentFragment();

  tableBody.replaceChildren();

  if (visiblePlayers.length === 0) {
    const emptyRow = document.createElement('tr');
    const emptyCell = document.createElement('td');

    emptyCell.className = 'players__empty';
    emptyCell.colSpan = 6;

    if (isLoading) {
      emptyCell.textContent = 'Загрузка игроков…';
    } else if (loadError) {
      emptyCell.textContent = loadError;
    } else if (players.length === 0) {
      emptyCell.textContent = 'Пока нет игроков';
    } else {
      emptyCell.textContent = 'Игроки не найдены';
    }

    emptyRow.append(emptyCell);
    fragment.append(emptyRow);
  } else {
    visiblePlayers.forEach((player) => {
      fragment.append(createPlayerRow(player));
    });
  }

  tableBody.append(fragment);

  updatePlacesCount(filteredPlayers.length, visiblePlayers.length);
  updateToggleButton();
}

// Обновляю подпись над таблицей: либо места, либо результат поиска.
function updatePlacesCount(foundCount, shownCount) {
  if (isLoading) {
    placesCount.textContent = 'Загрузка…';
    return;
  }

  if (loadError) {
    placesCount.textContent = 'Ошибка загрузки';
    return;
  }

  if (players.length === 0) {
    placesCount.textContent = 'Пока нет игроков';
    return;
  }

  if (searchQuery.trim()) {
    placesCount.textContent = `Найдено: ${foundCount} из ${players.length}`;
  } else {
    placesCount.textContent = `Места 1–${shownCount} из 1 000 000`;
  }
}

// ================= КНОПКА «ПОКАЗАТЬ ВСЕХ» =================
// Кнопка #toggleRows переключает 10 ↔ 100 строк с учётом поиска.
const toggleRows = document.querySelector('#toggleRows');
const toggleLabel = document.querySelector('#toggleLabel');

function updateToggleButton() {
  if (isLoading || loadError) {
    toggleRows.disabled = true;
    toggleRows.setAttribute('aria-expanded', 'false');
    toggleLabel.textContent = isLoading ? 'Загрузка…' : 'Нет данных';
    return;
  }

  const total = getFilteredPlayers().length;

  if (total <= 10) {
    toggleRows.disabled = true;
    toggleRows.setAttribute('aria-expanded', 'false');
    toggleLabel.textContent = total === 0 ? 'Нет игроков' : 'Все игроки';
    return;
  }

  toggleRows.disabled = false;

  const isExpanded = visibleCount >= total;

  toggleRows.setAttribute('aria-expanded', String(isExpanded));
  toggleLabel.textContent = isExpanded ? 'Свернуть до 10' : 'Показать всех';
}

toggleRows.addEventListener('click', () => {
  const total = getFilteredPlayers().length;
  visibleCount = visibleCount >= total ? 10 : total;
  renderTable();
});

// ================= ДОБАВЛЕНИЕ, РЕДАКТИРОВАНИЕ И УДАЛЕНИЕ =================
// Кнопка #addPlayer открывает пустую форму.
// Клик по строке открывает ту же форму с данными игрока.
// Кнопка #deletePlayer внутри формы удаляет игрока.

const addPlayerButton = document.querySelector('#addPlayer');
const playerDialog = document.querySelector('#playerDialog');
const playerForm = document.querySelector('#playerForm');
const dialogTitle = document.querySelector('#dialogTitle');
const playerIdInput = document.querySelector('#playerId');
const nicknameInput = document.querySelector('#nicknameInput');
const eloInput = document.querySelector('#eloInput');
const matchesInput = document.querySelector('#matchesInput');
const winrateInput = document.querySelector('#winrateInput');
const ratingInput = document.querySelector('#ratingInput');
const formError = document.querySelector('#formError');
const deletePlayerButton = document.querySelector('#deletePlayer');
const closeDialogButton = document.querySelector('#closeDialog');
const cancelDialogButton = document.querySelector('#cancelDialog');
const submitPlayerButton = playerForm.querySelector('button[type="submit"]');

// Открываю окно: без аргумента — добавление, с игроком — редактирование.
// Проверка роли не даёт открыть форму обычному пользователю даже через консоль.
function openPlayerDialog(player = null) {
  if (!window.isAdmin || !window.isAdmin()) {
    return;
  }

  playerForm.reset();
  formError.textContent = '';

  if (player) {
    dialogTitle.textContent = 'Редактировать игрока';
    playerIdInput.value = player.id;
    nicknameInput.value = player.nickname;
    eloInput.value = player.elo;
    matchesInput.value = player.matches;
    winrateInput.value = player.winrate;
    ratingInput.value = player.rating;
    deletePlayerButton.hidden = false;
  } else {
    dialogTitle.textContent = 'Добавить игрока';
    playerIdInput.value = '';
    deletePlayerButton.hidden = true;
  }

  if (!playerDialog.open) {
    playerDialog.showModal();
  }

  nicknameInput.focus();
}

function closePlayerDialog() {
  playerDialog.close();
}

// Проверяю поля и возвращаю либо текст ошибки с полем, либо null.
function validatePlayerForm() {
  const nickname = nicknameInput.value.trim();
  const elo = Number(eloInput.value);
  const matches = Number(matchesInput.value);
  const winrate = Number(winrateInput.value);
  const rating = Number(ratingInput.value);

  if (nickname.length < 2 || nickname.length > 16) {
    return { message: 'Ник: от 2 до 16 символов.', field: nicknameInput };
  }

  const hasDuplicate = players.some((player) =>
    player.nickname.toLowerCase() === nickname.toLowerCase()
    && String(player.id) !== playerIdInput.value,
  );

  if (hasDuplicate) {
    return { message: 'Игрок с таким ником уже есть.', field: nicknameInput };
  }

  if (!Number.isInteger(elo) || elo < 0 || elo > 10000) {
    return { message: 'ELO: целое число от 0 до 10 000.', field: eloInput };
  }

  if (!Number.isInteger(matches) || matches < 0 || matches > 100000) {
    return { message: 'Матчи: целое число от 0 до 100 000.', field: matchesInput };
  }

  if (!Number.isInteger(winrate) || winrate < 0 || winrate > 100) {
    return { message: 'Винрейт: целое число от 0 до 100.', field: winrateInput };
  }

  if (!Number.isFinite(rating) || rating < 0 || rating > 10) {
    return { message: 'Рейтинг: число от 0 до 10.', field: ratingInput };
  }

  return null;
}

addPlayerButton.addEventListener('click', () => openPlayerDialog());

playerForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const error = validatePlayerForm();

  if (error) {
    formError.textContent = error.message;
    error.field.focus();
    return;
  }

  const nickname = nicknameInput.value.trim();
  const elo = Number(eloInput.value);
  const matches = Number(matchesInput.value);
  const winrate = Number(winrateInput.value);
  const rating = Number(ratingInput.value);
  const playerId = playerIdInput.value;
  const playerData = { nickname, elo, matches, winrate, rating };

  // После записи onSnapshot найдёт игрока и развернёт таблицу до его строки.
  pendingReveal = playerId ? { id: playerId } : { nickname };
  submitPlayerButton.disabled = true;

  try {
    if (playerId) {
      await playersCollection.doc(playerId).update(playerData);
    } else {
      await playersCollection.add({
        ...playerData,
        place: 0,
        change: 0,
      });
    }

    // После сохранения показываю весь список без фильтра.
    searchQuery = '';
    searchInput.value = '';
    closePlayerDialog();
  } catch (saveError) {
    pendingReveal = null;
    console.error('Ошибка сохранения игрока:', saveError);
    formError.textContent = 'Не удалось сохранить игрока. Проверьте интернет.';
  } finally {
    submitPlayerButton.disabled = false;
  }
});

deletePlayerButton.addEventListener('click', async () => {
  const playerId = playerIdInput.value;
  const player = players.find((item) => item.id === playerId);

  if (!player) {
    return;
  }

  const isConfirmed = window.confirm(`Удалить игрока «${player.nickname}»?`);

  if (!isConfirmed) {
    return;
  }

  deletePlayerButton.disabled = true;

  try {
    await playersCollection.doc(playerId).delete();

    searchQuery = '';
    searchInput.value = '';
    closePlayerDialog();
  } catch (deleteError) {
    console.error('Ошибка удаления игрока:', deleteError);
    formError.textContent = 'Не удалось удалить игрока. Проверьте интернет.';
  } finally {
    deletePlayerButton.disabled = false;
  }
});

closeDialogButton.addEventListener('click', closePlayerDialog);
cancelDialogButton.addEventListener('click', closePlayerDialog);

// Клик по тёмному фону вокруг окна тоже закрывает его.
playerDialog.addEventListener('click', (event) => {
  if (event.target === playerDialog) {
    closePlayerDialog();
  }
});

// После закрытия очищаю форму и сообщение об ошибке.
playerDialog.addEventListener('close', () => {
  playerForm.reset();
  formError.textContent = '';
});

// Ошибка исчезает, как только пользователь начинает исправлять поля.
playerForm.addEventListener('input', () => {
  formError.textContent = '';
});

// ================= ЗАГРУЗКА ИЗ FIRESTORE =================
// Firestore присылает снимок коллекции. Я превращаю документы в массив players.
// id документа становится id игрока, поэтому редактирование и удаление работают.
function handlePlayersSnapshot(snapshot) {
  players = snapshot.docs.map((doc) => {
    const data = doc.data();

    return {
      id: doc.id,
      place: Number(data.place) || 0,
      nickname: String(data.nickname || ''),
      elo: Number(data.elo) || 0,
      matches: Number(data.matches) || 0,
      winrate: Number(data.winrate) || 0,
      rating: Number(data.rating) || 0,
      change: Number(data.change) || 0,
    };
  });

  isLoading = false;
  loadError = '';
  recalculatePlaces();

  // Если только что сохранил игрока, разворачиваю таблицу до его строки.
  if (pendingReveal) {
    const savedIndex = getSortedPlayers(players).findIndex((player) =>
      pendingReveal.id
        ? player.id === pendingReveal.id
        : player.nickname.toLowerCase() === pendingReveal.nickname.toLowerCase(),
    );

    if (savedIndex !== -1) {
      visibleCount = Math.max(visibleCount, savedIndex + 1);
      pendingReveal = null;
    }
  }

  renderTable();
}

// Если коллекция пустая, заливаю 100 демо-игроков одним batch-запросом.
// Это происходит только при первом запуске.
async function seedDemoPlayers() {
  const batch = db.batch();

  demoPlayers.forEach((player) => {
    const { id, ...data } = player;
    batch.set(playersCollection.doc(), data);
  });

  await batch.commit();
}

// Подключаюсь к Firestore: проверяю коллекцию, при необходимости заливаю демо-данные,
// затем подписываюсь на изменения, чтобы таблица обновлялась сама.
async function initFirestore() {
  try {
    const snapshot = await playersCollection.get();

    if (snapshot.empty) {
      await seedDemoPlayers();
    }

    playersCollection.onSnapshot(handlePlayersSnapshot, (error) => {
      console.error('Ошибка Firestore:', error);
      isLoading = false;
      loadError = 'Не удалось загрузить данные.';
      renderTable();
    });
  } catch (error) {
    console.error('Ошибка подключения к Firestore:', error);
    isLoading = false;
    loadError = 'Не удалось подключиться к базе данных.';
    renderTable();
  }
}

// ================= ВХОД И ПРАВА АДМИНИСТРАТОРА =================
// Ссылка «Войти» ведёт на admin.html. Кнопка «Выйти» завершает сеанс Firebase.
// Кнопка «Добавить игрока» и редактирование по клику видны только роли admin.
const authLoading = document.querySelector('#authLoading');
const authUser = document.querySelector('#authUser');
const authAvatar = document.querySelector('#authAvatar');
const authText = document.querySelector('#authText');
const authRole = document.querySelector('#authRole');
const authLink = document.querySelector('#authLink');
const authLogout = document.querySelector('#authLogout');

function updateAuthUI() {
  const state = window.authState;
  const admin = Boolean(window.isAdmin && window.isAdmin());

  // Кнопка добавления и клики по строкам — только для администратора.
  addPlayerButton.hidden = !admin;

  if (!admin && playerDialog.open) {
    playerDialog.close();
  }

  if (!state || !state.ready) {
    authLoading.hidden = false;
    authUser.hidden = true;
    authLink.hidden = true;
    authLogout.hidden = true;
    return;
  }

  authLoading.hidden = true;

  if (state.user) {
    // Ник беру из displayName, а если его нет — из части email до @.
    const nickname = state.user.displayName || state.user.email.split('@')[0];

    authAvatar.textContent = nickname.charAt(0).toUpperCase();
    authText.textContent = nickname;
    authRole.textContent = admin ? 'админ' : '';
    authRole.hidden = !admin;
    authUser.hidden = false;
    authLink.hidden = true;
    authLogout.hidden = false;
  } else {
    authUser.hidden = true;
    authLink.hidden = false;
    authLogout.hidden = true;
  }

  // Перерисовываю строки: обработчик редактирования добавляется только админу.
  renderTable();
}

authLogout.addEventListener('click', async () => {
  authLogout.disabled = true;

  try {
    await window.authService.signOut();
  } catch (error) {
    console.error('Ошибка выхода:', error);
  } finally {
    authLogout.disabled = false;
  }
});

document.addEventListener('authChanged', updateAuthUI);

// При запуске страницы сразу рисую таблицу и ставлю правильные подписи.
updateSortButtons();
renderTable();
updateAuthUI();
initFirestore();
