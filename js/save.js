export function read(k, f) {
  try {
    return localStorage.getItem('pd.' + k) ?? f;
  } catch {
    return f;
  }
}
export function save(k, v) {
  try {
    localStorage.setItem('pd.' + k, v);
  } catch {}
}
