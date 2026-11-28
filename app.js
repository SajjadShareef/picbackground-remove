import { removeBackground } from "https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm";

const dropZone = document.getElementById("drop-zone");
const fileInput = document.getElementById("file-input");
const uploadBtn = document.getElementById("upload-btn");
const loadingBox = document.getElementById("loading-box");
const statusText = document.getElementById("status-text");
const progressFill = document.getElementById("progress-fill");
const workspace = document.getElementById("workspace");
const originalImg = document.getElementById("original-img");
const resultCanvas = document.getElementById("result-canvas");
const downloadBtn = document.getElementById("download-btn");
const resetBtn = document.getElementById("reset-btn");
const swatches = document.querySelectorAll(".swatch");
const customColor = document.getElementById("custom-color");

let foregroundBitmap = null;
let selectedBg = "transparent";
let highestPercent = 0;

function setProgress(percent, label) {
  const clamped = Math.max(highestPercent, Math.min(100, Math.round(percent)));
  highestPercent = clamped;
  progressFill.style.width = `${clamped}%`;
  if (label) {
    statusText.textContent = label;
  }
}

uploadBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  fileInput.click();
});

dropZone.addEventListener("click", () => fileInput.click());
dropZone.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    fileInput.click();
  }
});

dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropZone.classList.add("dragover");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("dragover");
});

dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("dragover");
  const files = event.dataTransfer?.files;
  if (files && files.length > 0) {
    processImage(files[0]);
  }
});

fileInput.addEventListener("change", (event) => {
  const files = event.target.files;
  if (files && files.length > 0) {
    processImage(files[0]);
  }
});

async function processImage(file) {
  if (!file.type.startsWith("image/")) {
    alert("Please select a valid JPG, PNG, or WEBP image.");
    return;
  }

  highestPercent = 5;
  originalImg.src = URL.createObjectURL(file);
  dropZone.classList.add("hidden");
  workspace.classList.add("hidden");
  loadingBox.classList.remove("hidden");
  setProgress(5, "Preparing AI background remover (5%)...");

  try {
    const resultBlob = await removeBackground(file, {
      progress: (key, current, total) => {
        const stageName = key.includes("fetch")
          ? "Loading AI model"
          : key.includes("inference")
          ? "Removing background"
          : "Finalizing image";

        if (total && total > 0) {
          const ratio = Math.min(1, Math.max(0, current / total));
          // Map stages cleanly: fetch (5%–55%), inference/other (55%–90%)
          const mapped = key.includes("fetch")
            ? 5 + ratio * 50
            : 55 + ratio * 35;
          setProgress(mapped, `${stageName}: ${Math.round(mapped)}%`);
        } else {
          // Smoothly nudge forward when a sub-step reports 0/total
          setProgress(highestPercent + 4, `${stageName}: ${Math.min(92, highestPercent + 4)}%`);
        }
      }
    });

    setProgress(96, "Rendering final result: 96%...");
    foregroundBitmap = await createImageBitmap(resultBlob);
    drawOutput();

    setProgress(100, "Completed: 100%");
    setTimeout(() => {
      loadingBox.classList.add("hidden");
      workspace.classList.remove("hidden");
    }, 250);
  } catch (error) {
    console.error("Background removal error:", error);
    alert("Could not process this image. Please try another photo.");
    resetWorkspace();
  }
}

function drawOutput() {
  if (!foregroundBitmap) return;
  const ctx = resultCanvas.getContext("2d");
  resultCanvas.width = foregroundBitmap.width;
  resultCanvas.height = foregroundBitmap.height;

  ctx.clearRect(0, 0, resultCanvas.width, resultCanvas.height);

  if (selectedBg !== "transparent") {
    ctx.fillStyle = selectedBg;
    ctx.fillRect(0, 0, resultCanvas.width, resultCanvas.height);
  }

  ctx.drawImage(foregroundBitmap, 0, 0);
}

swatches.forEach((swatch) => {
  swatch.addEventListener("click", () => {
    swatches.forEach((item) => item.classList.remove("active"));
    swatch.classList.add("active");
    selectedBg = swatch.dataset.bg;
    drawOutput();
  });
});

customColor.addEventListener("input", (event) => {
  swatches.forEach((item) => item.classList.remove("active"));
  selectedBg = event.target.value;
  drawOutput();
});

downloadBtn.addEventListener("click", () => {
  const link = document.createElement("a");
  link.download = `picbackground-remove-${Date.now()}.png`;
  link.href = resultCanvas.toDataURL("image/png");
  link.click();
});

function resetWorkspace() {
  fileInput.value = "";
  foregroundBitmap = null;
  selectedBg = "transparent";
  highestPercent = 0;
  progressFill.style.width = "0%";
  swatches.forEach((item) => item.classList.remove("active"));
  if (swatches[0]) swatches[0].classList.add("active");
  loadingBox.classList.add("hidden");
  workspace.classList.add("hidden");
  dropZone.classList.remove("hidden");
}

resetBtn.addEventListener("click", resetWorkspace);