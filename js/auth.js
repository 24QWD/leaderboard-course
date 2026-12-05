// ================= АВТОРИЗАЦИЯ FIREBASE =================
// Здесь я проверяю, кто вошёл на сайт, и определяю его роль.
// Роль хранится в Firestore: коллекция users, документ с uid пользователя, поле role.
// admin — может управлять игроками, user — только смотрит таблицу.

const auth = firebase.auth();
const usersCollection = db.collection('users');

// Это состояние читают app.js (главная) и admin.js (страница входа).
const authState = {
  ready: false,
  user: null,
  role: null,
  profile: null,
};

window.authState = authState;
window.authService = auth;
window.usersCollection = usersCollection;

// Проверка прав: true только для роли admin.
function isAdmin() {
  return authState.role === 'admin';
}

window.isAdmin = isAdmin;

// Сообщаю странице, что статус входа изменился.
function notifyAuthChanged() {
  document.dispatchEvent(new CustomEvent('authChanged'));
}

// Загружаю профиль из коллекции users.
// Если документа нет (например, аккаунт создан в консоли Firebase),
// создаю его с ролью user.
async function loadUserProfile(user) {
  if (!user) {
    authState.role = null;
    authState.profile = null;
    return;
  }

  const profileRef = usersCollection.doc(user.uid);
  const profileSnapshot = await profileRef.get();

  if (profileSnapshot.exists) {
    authState.profile = profileSnapshot.data();
    authState.role = authState.profile.role || 'user';
    return;
  }

  const profile = {
    email: user.email || '',
    role: 'user',
    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
  };

  await profileRef.set(profile);
  authState.profile = profile;
  authState.role = 'user';
}

// Firebase сам вызывает этот обработчик при входе, выходе и обновлении страницы.
auth.onAuthStateChanged(async (user) => {
  authState.user = user;
  authState.ready = false;
  notifyAuthChanged();

  try {
    await loadUserProfile(user);
  } catch (error) {
    console.error('Ошибка загрузки профиля:', error);
    authState.role = null;
    authState.profile = null;
  } finally {
    authState.ready = true;
    notifyAuthChanged();
  }
});
