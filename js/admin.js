// ================= СТРАНИЦА ВХОДА И РОЛЕЙ =================
// Здесь я включаю вход, регистрацию, выход и управление ролями пользователей.
// Обычный пользователь видит только свою учётную запись.
// Администратор дополнительно видит список пользователей и может менять роли.

const authCard = document.querySelector('#authCard');
const accountCard = document.querySelector('#accountCard');
const usersSection = document.querySelector('#usersSection');
const authForm = document.querySelector('#authForm');
const authEmail = document.querySelector('#authEmail');
const authPassword = document.querySelector('#authPassword');
const authPasswordConfirm = document.querySelector('#authPasswordConfirm');
const passwordToggle = document.querySelector('#togglePassword');
const confirmField = document.querySelector('#confirmField');
const authError = document.querySelector('#authError');
const authSuccess = document.querySelector('#authSuccess');
const authSubmit = document.querySelector('#authSubmit');
const accountEmail = document.querySelector('#accountEmail');
const accountRole = document.querySelector('#accountRole');
const adminNote = document.querySelector('#adminNote');
const logoutButton = document.querySelector('#logoutButton');
const usersError = document.querySelector('#usersError');
const usersTableBody = document.querySelector('#usersTableBody');
const authTabs = document.querySelectorAll('.auth-tab');

// Текущий режим формы: вход или регистрация.
let authMode = 'login';

// Переключаю вкладки «Вход» и «Регистрация».
function setAuthMode(mode) {
  authMode = mode;
  authForm.reset();
  authError.textContent = '';
  authSuccess.textContent = '';

  authTabs.forEach((tab) => {
    const isActive = tab.dataset.mode === mode;
    tab.classList.toggle('is-active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
  });

  const isRegister = mode === 'register';
  confirmField.hidden = !isRegister;
  authPassword.autocomplete = isRegister ? 'new-password' : 'current-password';
  authSubmit.textContent = isRegister ? 'Зарегистрироваться' : 'Войти';

  // При смене вкладки пароль снова скрыт.
  authPassword.type = 'password';
  passwordToggle.classList.remove('is-visible');
  passwordToggle.setAttribute('aria-pressed', 'false');
  passwordToggle.setAttribute('aria-label', 'Показать пароль');
}

// Перевожу коды ошибок Firebase на понятный русский текст.
function getAuthErrorMessage(error) {
  const messages = {
    'auth/invalid-email': 'Некорректный email.',
    'auth/user-not-found': 'Пользователь с таким email не найден.',
    'auth/wrong-password': 'Неверный пароль.',
    'auth/invalid-credential': 'Неверный email или пароль.',
    'auth/email-already-in-use': 'Этот email уже зарегистрирован.',
    'auth/weak-password': 'Пароль должен быть не короче 6 символов.',
    'auth/too-many-requests': 'Слишком много попыток. Попробуйте позже.',
    'auth/network-request-failed': 'Нет связи с Firebase. Проверьте интернет.',
    'auth/unauthorized-domain': 'Домен сайта не добавлен в Firebase → Authentication → Authorized domains.',
    'auth/operation-not-allowed': 'Вход по email и паролю отключён в Firebase. Включите его в Authentication → Sign-in method.',
    'auth/configuration-not-found': 'В Firebase не включён вход по email и паролю. Включите его в Authentication → Sign-in method.',
  };

  return messages[error.code] || 'Не удалось выполнить вход. Попробуйте ещё раз.';
}

// Показываю форму входа или карточку вошедшего пользователя.
function renderAuthState() {
  const state = window.authState;

  if (!state || !state.ready) {
    authCard.hidden = false;
    accountCard.hidden = true;
    usersSection.hidden = true;
    authSubmit.disabled = true;
    authSubmit.textContent = 'Проверка входа…';
    return;
  }

  authSubmit.disabled = false;
  authSubmit.textContent = authMode === 'register'
    ? 'Зарегистрироваться'
    : 'Войти';

  if (!state.user) {
    authCard.hidden = false;
    accountCard.hidden = true;
    usersSection.hidden = true;
    return;
  }

  const admin = Boolean(window.isAdmin && window.isAdmin());

  authCard.hidden = true;
  accountCard.hidden = false;
  accountEmail.textContent = state.user.email || 'без email';
  accountRole.textContent = admin ? 'Администратор' : 'Пользователь';

  if (admin) {
    adminNote.textContent = 'Права администратора подтверждены. Управление игроками доступно на главной странице.';
    usersSection.hidden = false;
    loadUsers();
  } else {
    adminNote.innerHTML = 'Вы вошли как обычный пользователь. Чтобы управлять игроками, назначьте роль admin в Firestore: коллекция users → ваш документ → поле role. <a href="https://console.firebase.google.com/project/leaderboardkc/firestore/data" target="_blank" rel="noopener">Открыть Firestore</a>.';
    usersSection.hidden = true;
  }
}

// Загружаю список пользователей. Этот блок видит только администратор.
async function loadUsers() {
  usersError.textContent = '';
  usersTableBody.replaceChildren();

  const loadingRow = document.createElement('tr');
  const loadingCell = document.createElement('td');
  loadingCell.colSpan = 3;
  loadingCell.className = 'users-table__empty';
  loadingCell.textContent = 'Загрузка пользователей…';
  loadingRow.append(loadingCell);
  usersTableBody.append(loadingRow);

  try {
    const snapshot = await usersCollection.orderBy('email').get();

    usersTableBody.replaceChildren();

    if (snapshot.empty) {
      const emptyRow = document.createElement('tr');
      const emptyCell = document.createElement('td');
      emptyCell.colSpan = 3;
      emptyCell.className = 'users-table__empty';
      emptyCell.textContent = 'Пользователей пока нет.';
      emptyRow.append(emptyCell);
      usersTableBody.append(emptyRow);
      return;
    }

    snapshot.forEach((doc) => {
      const data = doc.data();
      const role = data.role === 'admin' ? 'admin' : 'user';
      const row = document.createElement('tr');

      const emailCell = document.createElement('td');
      emailCell.textContent = data.email || 'без email';

      const roleCell = document.createElement('td');
      roleCell.className = role === 'admin'
        ? 'users-table__role users-table__role--admin'
        : 'users-table__role';
      roleCell.textContent = role === 'admin' ? 'Администратор' : 'Пользователь';

      const actionCell = document.createElement('td');
      const isSelf = window.authState.user && window.authState.user.uid === doc.id;

      if (isSelf) {
        const selfNote = document.createElement('span');
        selfNote.className = 'users-table__self';
        selfNote.textContent = 'Это вы';
        actionCell.append(selfNote);
      } else {
        const nextRole = role === 'admin' ? 'user' : 'admin';
        const roleButton = document.createElement('button');
        roleButton.className = 'button button--ghost';
        roleButton.type = 'button';
        roleButton.textContent = role === 'admin' ? 'Снять права' : 'Сделать админом';
        roleButton.addEventListener('click', () => {
          changeUserRole(doc.id, nextRole, roleButton);
        });
        actionCell.append(roleButton);
      }

      row.append(emailCell, roleCell, actionCell);
      usersTableBody.append(row);
    });
  } catch (error) {
    console.error('Ошибка загрузки пользователей:', error);
    usersTableBody.replaceChildren();
    usersError.textContent = 'Не удалось загрузить пользователей. Проверьте правила Firestore.';
  }
}

// Меняю роль пользователя. Себя понизить нельзя — кнопка для своей строки отключена.
async function changeUserRole(uid, nextRole, button) {
  const confirmed = window.confirm(
    nextRole === 'admin'
      ? 'Выдать этому пользователю права администратора?'
      : 'Снять права администратора у этого пользователя?',
  );

  if (!confirmed) {
    return;
  }

  button.disabled = true;

  try {
    await usersCollection.doc(uid).update({ role: nextRole });
    await loadUsers();
  } catch (error) {
    console.error('Ошибка изменения роли:', error);
    usersError.textContent = 'Не удалось изменить роль. Проверьте права Firestore.';
  } finally {
    button.disabled = false;
  }
}

// Отправка формы: вход или регистрация.
authForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  authError.textContent = '';
  authSuccess.textContent = '';

  const email = authEmail.value.trim();
  const password = authPassword.value;

  if (!email || !email.includes('@')) {
    authError.textContent = 'Введите корректный email.';
    authEmail.focus();
    return;
  }

  if (password.length < 6) {
    authError.textContent = 'Пароль должен быть не короче 6 символов.';
    authPassword.focus();
    return;
  }

  if (authMode === 'register' && password !== authPasswordConfirm.value) {
    authError.textContent = 'Пароли не совпадают.';
    authPasswordConfirm.focus();
    return;
  }

  authSubmit.disabled = true;

  try {
    if (authMode === 'register') {
      await window.authService.createUserWithEmailAndPassword(email, password);
    } else {
      await window.authService.signInWithEmailAndPassword(email, password);
    }

    authForm.reset();
  } catch (error) {
    console.error('Ошибка авторизации:', error);
    authError.textContent = getAuthErrorMessage(error);
  } finally {
    authSubmit.disabled = false;
  }
});

// Вкладки переключают режим формы.
authTabs.forEach((tab) => {
  tab.addEventListener('click', () => setAuthMode(tab.dataset.mode));
});

// Кнопка «глаз» переключает видимость пароля.
passwordToggle.addEventListener('click', () => {
  const isVisible = authPassword.type === 'text';

  authPassword.type = isVisible ? 'password' : 'text';
  passwordToggle.classList.toggle('is-visible', !isVisible);
  passwordToggle.setAttribute('aria-pressed', String(!isVisible));
  passwordToggle.setAttribute('aria-label', isVisible ? 'Показать пароль' : 'Скрыть пароль');
  authPassword.focus();
});

// Кнопка «Выйти» завершает сеанс.
logoutButton.addEventListener('click', async () => {
  logoutButton.disabled = true;

  try {
    await window.authService.signOut();
  } catch (error) {
    console.error('Ошибка выхода:', error);
  } finally {
    logoutButton.disabled = false;
  }
});

// auth.js сообщает об изменении входа — перерисовываю страницу.
document.addEventListener('authChanged', renderAuthState);

// Первая отрисовка до ответа Firebase: форма показана, кнопка заблокирована.
setAuthMode('login');
renderAuthState();
