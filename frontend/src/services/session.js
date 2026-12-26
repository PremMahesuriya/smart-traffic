// The login session, kept until the browser tab is closed
const KEY = 'smart-traffic-session';

const read = () => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
};

export const saveSession = ({ token, user }) => sessionStorage.setItem(KEY, JSON.stringify({ token, user }));
export const clearSession = () => sessionStorage.removeItem(KEY);
export const getToken = () => read()?.token ?? null;
export const getUser = () => read()?.user ?? null;
