"use strict";

const byId = (id) => document.getElementById(id);
const asset = (path) => new URL(path, document.baseURI).href;

const vehicleTypes = {
  car: { label: "Ô tô", color: "#67e8bd", icon: "car", aliases: ["oto", "xe oto", "xe con", "xe hoi", "automobile"] },
  motorcycle: { label: "Xe máy", color: "#ffc069", icon: "bike", aliases: ["motorbike", "scooter", "mo to", "xe mo to"] },
  bus: { label: "Xe buýt", color: "#8fcfff", icon: "bus", aliases: ["xe bus", "xe buyt", "xe khach", "coach"] },
  truck: { label: "Xe tải", color: "#c9b0ff", icon: "truck", aliases: ["lorry", "xe tai"] },
  bicycle: { label: "Xe đạp", color: "#f9aacf", icon: "bike", aliases: ["bike", "xe dap"] },
};

function normalizeLabel(label) {
  return label.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
    .replaceAll("đ", "d").replace(/[^a-z0-9]+/g, " ").trim();
}

const typeByLabel = new Map();
for (const [type, category] of Object.entries(vehicleTypes)) {
  for (const label of [type, category.label, ...category.aliases]) {
    typeByLabel.set(normalizeLabel(label), type);
  }
}

const fileInput = byId("file-input");
const dropzone = byId("dropzone");
const preview = byId("preview");
const previewWrap = byId("preview-wrap");
const boxes = byId("boxes");
const analyzeButton = byId("analyze-button");
const sampleButton = byId("sample-button");
const modelUrl = byId("model-url");
const modelConnect = byId("model-connect");
const modelReset = byId("model-reset");

let image = null;
let imageUrl = "";
let imageRevision = 0;
let selecting = false;
let analyzing = false;
let connecting = false;
let classifier = null;
let detectorPromise;
let tensorflowPromise;
let classifierLibraryPromise;
const defaultModel = window.trafficVisionConfig?.teachableMachine?.trim();

function svgIcon(name) {
  const namespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(namespace, "svg");
  const use = document.createElementNS(namespace, "use");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  use.setAttribute("href", "#i-" + name);
  svg.append(use);
  return svg;
}

function updateButtons() {
  analyzeButton.disabled = !image || selecting || analyzing || connecting;
  sampleButton.disabled = selecting || analyzing || connecting;
  modelConnect.disabled = analyzing || connecting;
  modelReset.disabled = analyzing || connecting;
  byId("analyze-text").textContent = analyzing ? "Đang phân tích…" : "Phân tích ảnh";
}

function showResultState(mode, detail) {
  const status = {
    idle: ["Chờ ảnh", "Chưa có kết quả", "Chọn ảnh và bấm phân tích để xem từng loại xe cùng số lượng."],
    ready: ["Sẵn sàng", "Ảnh đã sẵn sàng", "Bấm Phân tích ảnh để bắt đầu nhận diện."],
    working: ["Đang xử lý", "Đang phân tích ảnh", "Lần đầu có thể mất thêm thời gian để tải mô hình."],
    done: ["Hoàn tất"],
    error: ["Thử lại", "Phân tích chưa thành công", "Bấm Phân tích ảnh để thử lại."],
  }[mode];
  const state = byId("result-state");
  state.textContent = status[0];
  state.dataset.mode = mode;
  byId("results").hidden = mode !== "done";
  byId("result-placeholder").hidden = mode === "done";
  if (mode === "done") return;

  const placeholderIcon = byId("placeholder-icon");
  if (mode === "working") {
    const spinner = document.createElement("span");
    spinner.className = "spinner";
    spinner.setAttribute("aria-hidden", "true");
    placeholderIcon.replaceChildren(spinner);
  } else {
    placeholderIcon.replaceChildren(svgIcon("chart"));
  }
  byId("result-message").textContent = status[1];
  byId("result-detail").textContent = detail || status[2];
}

function showUploadError(message) {
  const error = byId("upload-error");
  error.textContent = message;
  error.hidden = !message;
}

function clearImage() {
  imageRevision += 1;
  if (imageUrl) URL.revokeObjectURL(imageUrl);
  image = null;
  imageUrl = "";
  selecting = false;
  fileInput.value = "";
  preview.removeAttribute("src");
  previewWrap.hidden = true;
  byId("file-row").hidden = true;
  byId("upload-prompt").hidden = false;
  dropzone.classList.remove("has-image");
  boxes.replaceChildren();
  showUploadError("");
  showResultState("idle");
  updateButtons();
}

async function selectImage(source, name) {
  const revision = ++imageRevision;
  const url = source instanceof File ? URL.createObjectURL(source) : source;
  const nextImage = new Image();
  selecting = true;
  showUploadError("");
  updateButtons();
  nextImage.src = url;
  try {
    await nextImage.decode();
    if (revision !== imageRevision) return false;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = source instanceof File ? url : "";
    image = nextImage;
    preview.src = url;
    previewWrap.style.maxWidth = Math.max(1, Math.round(505 * nextImage.naturalWidth / nextImage.naturalHeight)) + "px";
    previewWrap.hidden = false;
    byId("upload-prompt").hidden = true;
    dropzone.classList.add("has-image");
    byId("file-name").textContent = name;
    byId("file-row").hidden = false;
    boxes.replaceChildren();
    showResultState("ready");
    return true;
  } catch {
    if (revision === imageRevision) {
      if (image && byId("result-state").dataset.mode === "working") showResultState("ready");
      showUploadError("Không đọc được ảnh. Hãy chọn một ảnh JPG, PNG hoặc WEBP hợp lệ.");
    }
    return false;
  } finally {
    if (source instanceof File && imageUrl !== url) URL.revokeObjectURL(url);
    if (revision === imageRevision) {
      selecting = false;
      updateButtons();
    }
  }
}

function useFile(file) {
  if (!file) return;
  const isSupported = /^(image\/(jpeg|png|webp))$/.test(file.type) ||
    (!file.type && /\.(jpe?g|png|webp)$/i.test(file.name));
  if (!isSupported) {
    showUploadError("Định dạng chưa được hỗ trợ. Hãy chọn ảnh JPG, PNG hoặc WEBP.");
    return;
  }
  if (file.size > 15 * 1024 * 1024) {
    showUploadError("Ảnh vượt quá 15 MB. Hãy chọn ảnh có dung lượng nhỏ hơn.");
    return;
  }
  void selectImage(file, file.name);
}

function loadScript(path) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = asset(path);
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error("Không tải được " + path));
    };
    document.head.append(script);
  });
}

function loadTensorflow() {
  tensorflowPromise ??= loadScript("./assets/vendor/tf.min.js").then(async () => {
    await tf.ready();
  }).catch((error) => {
    tensorflowPromise = undefined;
    throw error;
  });
  return tensorflowPromise;
}

function loadDetector() {
  detectorPromise ??= loadTensorflow().then(async () => {
    if (!window.cocoSsd) await loadScript("./assets/vendor/coco-ssd.min.js");
    return cocoSsd.load({
      base: "lite_mobilenet_v2",
      modelUrl: asset("./assets/detector/model.json"),
    });
  }).catch((error) => {
    detectorPromise = undefined;
    throw error;
  });
  return detectorPromise;
}

function loadClassifierLibrary() {
  classifierLibraryPromise ??= loadTensorflow().then(() =>
    loadScript("./assets/vendor/teachablemachine-image.min.js")
  ).catch((error) => {
    classifierLibraryPromise = undefined;
    throw error;
  });
  return classifierLibraryPromise;
}

function publicModelDirectory(input) {
  const url = new URL(input);
  const path = url.pathname.match(/^\/models\/([a-zA-Z0-9_-]+)(?:\/(?:model\.json|metadata\.json)?)?$/);
  if (url.origin !== "https://teachablemachine.withgoogle.com" || !path || url.username || url.password) {
    throw new Error("Dùng URL chia sẻ từ teachablemachine.withgoogle.com/models/.");
  }
  return new URL("/models/" + path[1] + "/", url.origin);
}

function showModelState(mode, headline, message) {
  byId("model-status").dataset.mode = mode;
  byId("model-status").textContent = headline;
  byId("model-feedback").dataset.mode = mode;
  if (message) byId("model-feedback").textContent = message;
}

async function connectModel(input, isLocal = false) {
  if (connecting || analyzing) return;
  let directory;
  try {
    directory = isLocal && !/^https?:/i.test(input)
      ? new URL(input.replace(/\/?$/, "/"), document.baseURI)
      : publicModelDirectory(input);
  } catch {
    showModelState("error", classifier ? "Đã kết nối" : "URL chưa hợp lệ", "Dùng URL chia sẻ từ teachablemachine.withgoogle.com/models/.");
    return;
  }
  connecting = true;
  updateButtons();
  showModelState("working", "Đang kết nối", "Đang tải model phân loại…");
  let loadedModel;
  try {
    await loadClassifierLibrary();
    loadedModel = await tmImage.load(new URL("model.json", directory).href, new URL("metadata.json", directory).href);
    const classes = loadedModel.getClassLabels();
    if (classes.length !== loadedModel.getTotalClasses() || !classes.every((label) => typeof label === "string")) {
      throw new Error("Metadata không khớp với model");
    }
    if (!classes.some((label) => typeByLabel.has(normalizeLabel(label)))) {
      throw new Error("Model cần ít nhất một nhãn phương tiện như Ô tô, Xe máy, Xe buýt, Xe tải hoặc Xe đạp.");
    }

    // Kiểm tra đầu vào và kiến trúc ngay khi kết nối.
    const testCanvas = document.createElement("canvas");
    testCanvas.width = testCanvas.height = 224;
    await loadedModel.predict(testCanvas);
    classifier?.model.dispose();
    classifier = loadedModel;
    loadedModel = null;
    modelReset.hidden = false;
    if (!isLocal) modelUrl.value = directory.href;
    const modelName = classifier.getMetadata().modelName || "Model Teachable Machine";
    showModelState("done", "Đã kết nối", modelName + " · " + classes.join(", ") + ".");
    if (image) {
      boxes.replaceChildren();
      showResultState("ready");
    }
  } catch (error) {
    loadedModel?.model.dispose();
    showModelState("error", classifier ? "Đã kết nối" : "Lỗi kết nối",
      error.message?.startsWith("Model cần") ? error.message : "Không tải được model. Kiểm tra URL chia sẻ hoặc các tệp của bản xuất TensorFlow.js.");
    console.warn(error);
  } finally {
    connecting = false;
    updateButtons();
  }
}

function rasterize(source) {
  const scale = Math.min(1, 1440 / Math.max(source.naturalWidth, source.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(source.naturalHeight * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function asVehicle(prediction, width, height) {
  if (!Object.hasOwn(vehicleTypes, prediction.class)) return null;
  const [x, y, boxWidth, boxHeight] = prediction.bbox;
  const left = Math.max(0, x);
  const top = Math.max(0, y);
  const right = Math.min(width, x + boxWidth);
  const bottom = Math.min(height, y + boxHeight);
  if (right <= left || bottom <= top) return null;
  return { type: prediction.class, score: prediction.score, bbox: [left, top, right - left, bottom - top] };
}

async function classifyVehicles(model, vehicles, source, revision) {
  const { imageSize, userMetadata } = model.getMetadata();
  const letterbox = userMetadata?.vehicleCrop === "letterbox";
  const modelTypes = new Set(model.getClassLabels().map((label) => typeByLabel.get(normalizeLabel(label))));
  const crop = document.createElement("canvas");
  const context = crop.getContext("2d", { willReadFrequently: true });
  const refined = [];
  for (const vehicle of vehicles) {
    if (revision !== imageRevision) return [];
    const [x, y, width, height] = vehicle.bbox;
    if (letterbox) {
      if (!modelTypes.has(vehicle.type) || Math.min(width, height) < 36) {
        refined.push(vehicle);
        continue;
      }
      crop.width = crop.height = imageSize;
      const scale = imageSize / Math.max(width, height);
      const destinationWidth = Math.max(1, Math.round(width * scale));
      const destinationHeight = Math.max(1, Math.round(height * scale));
      context.fillStyle = "#777";
      context.fillRect(0, 0, imageSize, imageSize);
      context.drawImage(source, x, y, width, height,
        Math.floor((imageSize - destinationWidth) / 2), Math.floor((imageSize - destinationHeight) / 2),
        destinationWidth, destinationHeight);
    } else {
      const scale = Math.min(1, 512 / Math.max(width, height));
      crop.width = Math.max(1, Math.round(width * scale));
      crop.height = Math.max(1, Math.round(height * scale));
      context.drawImage(source, x, y, width, height, 0, 0, crop.width, crop.height);
    }
    const predictions = await model.predict(crop);
    const best = predictions.reduce((winner, item) =>
      !winner || item.probability > winner.probability ? item : winner, null);
    const type = best && typeByLabel.get(normalizeLabel(best.className));
    refined.push(type && best.probability >= .75
      ? { ...vehicle, type }
      : vehicle);
  }
  return refined;
}

function drawBoxes(target, vehicles, width, height) {
  const markers = vehicles.map(({ type, score, bbox }) => {
    const category = vehicleTypes[type];
    const [x, y, w, h] = bbox;
    const marker = document.createElement("div");
    marker.className = "detection";
    marker.style.setProperty("--box-color", category.color);
    marker.style.left = (x / width * 100) + "%";
    marker.style.top = (y / height * 100) + "%";
    marker.style.width = (w / width * 100) + "%";
    marker.style.height = (h / height * 100) + "%";
    const label = document.createElement("span");
    label.className = "detection-label";
    label.textContent = category.label;
    marker.dataset.score = score.toFixed(3);
    marker.append(label);
    return marker;
  });
  target.replaceChildren(...markers);
}

function renderResults(vehicles, source, modelApplied, modelFailed) {
  drawBoxes(boxes, vehicles, source.width, source.height);
  const counts = {};
  for (const { type } of vehicles) counts[type] = (counts[type] || 0) + 1;
  const rows = Object.entries(vehicleTypes).filter(([type]) => counts[type]).map(([type, category]) => {
    const item = document.createElement("li");
    const dot = document.createElement("span");
    dot.className = "count-dot";
    dot.style.setProperty("--box-color", category.color);
    const label = document.createElement("span");
    label.textContent = category.label;
    const count = document.createElement("strong");
    count.textContent = counts[type];
    item.append(dot, svgIcon(category.icon), label, count);
    return item;
  });
  byId("total-count").textContent = vehicles.length;
  byId("counts").replaceChildren(...rows);
  let note = "Phân loại và đếm bằng COCO-SSD.";
  if (modelApplied) note = "COCO-SSD định vị và đếm xe. Teachable Machine phân loại lại các vùng phù hợp khi đủ độ tin cậy.";
  if (modelFailed) note = "Model Teachable Machine gặp lỗi. Kết quả này dùng COCO-SSD.";
  if (!vehicles.length) note = "Chưa phát hiện xe đủ độ tin cậy. Thử ảnh sáng hơn hoặc có xe ở gần hơn.";
  byId("result-note").textContent = note;
  showResultState("done");
}

async function analyzeImage() {
  if (analyzeButton.disabled) return;
  const revision = imageRevision;
  const currentImage = image;
  analyzing = true;
  updateButtons();
  boxes.replaceChildren();
  showResultState("working");
  try {
    const detector = await loadDetector();
    if (revision !== imageRevision) return;
    const source = rasterize(currentImage);
    const predictions = await detector.detect(source, 100, .43);
    if (revision !== imageRevision) return;
    let vehicles = predictions.map((prediction) => asVehicle(prediction, source.width, source.height)).filter(Boolean);
    let modelApplied = false;
    let modelFailed = false;
    if (classifier && vehicles.length) {
      try {
        vehicles = await classifyVehicles(classifier, vehicles, source, revision);
        modelApplied = true;
      } catch (error) {
        modelFailed = true;
        console.warn(error);
      }
    }
    if (revision === imageRevision) renderResults(vehicles, source, modelApplied, modelFailed);
  } catch (error) {
    if (revision === imageRevision) showResultState("error");
    console.warn(error);
  } finally {
    analyzing = false;
    updateButtons();
  }
}

for (const id of ["choose-button", "replace-button"]) {
  byId(id).addEventListener("click", () => fileInput.click());
}
fileInput.addEventListener("change", () => {
  const file = fileInput.files[0];
  fileInput.value = "";
  useFile(file);
});
byId("clear-button").addEventListener("click", () => {
  clearImage();
  byId("choose-button").focus();
});
for (const event of ["dragenter", "dragover"]) {
  dropzone.addEventListener(event, (e) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    dropzone.classList.add("dragging");
  });
}
dropzone.addEventListener("dragleave", (event) => {
  if (!dropzone.contains(event.relatedTarget)) dropzone.classList.remove("dragging");
});
dropzone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropzone.classList.remove("dragging");
  useFile(event.dataTransfer.files[0]);
});
sampleButton.addEventListener("click", async () => {
  const loaded = await selectImage(asset("./assets/traffic.webp"), "Đường phố TP.HCM · ảnh minh họa");
  if (loaded) {
    byId("analyze-button").focus({ preventScroll: true });
    await analyzeImage();
  }
});
analyzeButton.addEventListener("click", analyzeImage);
byId("model-form").addEventListener("submit", (event) => {
  event.preventDefault();
  void connectModel(modelUrl.value.trim());
});
modelReset.addEventListener("click", () => {
  classifier?.model.dispose();
  classifier = null;
  modelReset.hidden = true;
  modelUrl.value = "";
  showModelState("idle", "Chưa kết nối", "Bạn có thể kết nối một model Teachable Machine khác.");
  if (image) {
    boxes.replaceChildren();
    showResultState("ready");
  }
  modelUrl.focus();
});
if (defaultModel) void connectModel(defaultModel, true);
