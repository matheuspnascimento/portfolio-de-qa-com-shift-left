const TOKEN_KEY = 'lojaqa.token';
const NAME_KEY = 'lojaqa.userName';

export const getToken = () => sessionStorage.getItem(TOKEN_KEY);
export const getUserName = () => sessionStorage.getItem(NAME_KEY);

export function saveSession({ token, user }) {
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(NAME_KEY, user.name);
}

export function clearSession() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(NAME_KEY);
}
