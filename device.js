export const touchLayout = matchMedia(
  "(any-pointer: coarse) and (max-width: 1024px), (any-pointer: coarse) and (max-height: 1024px)",
).matches;
export const portrait = matchMedia("(orientation: portrait)");
let portraitAllowed = false;
export const rotateRequired = () =>
  touchLayout && portrait.matches && !portraitAllowed;

export function allowPortrait() {
  portraitAllowed = true;
}

export function showFailure(title, message, retry = () => location.reload()) {
  const loading = document.getElementById("startup");
  loading.querySelector("h1").textContent = title;
  loading.querySelector("p").textContent = message;
  const button = loading.querySelector("button");
  button.onclick = retry;
  button.hidden = false;
  loading.hidden = false;
}
