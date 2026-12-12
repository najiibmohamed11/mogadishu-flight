import {
  allowPortrait,
  portrait,
  rotateRequired,
  showFailure,
  touchLayout,
} from "./device.js";

const loading = document.getElementById("startup");
const rotation = document.getElementById("rotate");
let started = false;
document.body.classList.toggle("touch-flight", touchLayout);

async function launch() {
  rotation.hidden = !rotateRequired();
  if (rotateRequired() || started) return;
  started = true;
  loading.querySelector("h1").textContent = "Loading Mogadishu…";
  try {
    await import("./main.js");
    loading.hidden = true;
  } catch (error) {
    console.error("Simulator failed to start", error);
    showFailure(
      "The simulator could not start",
      "Reload to try again. If you opened this inside another app, try Safari or Chrome directly.",
    );
  }
}

document.getElementById("playPortrait").onclick = () => {
  allowPortrait();
  void launch();
};
portrait.addEventListener("change", launch);
void launch();
