"use strict";

const byId = (id) => document.getElementById(id);
const asset = (path) => new URL(path, document.baseURI).href;

const vehicleTypes = {
  car: { label: "Ô tô", color: "#67e8bd", icon: "car", aliases: ["oto", "xe oto", "xe con", "xe hoi", "automobile"] },
  motorcycle: { label: "Xe máy", color: "#ffc069", icon: "bike", aliases: ["motorbike", "scooter", "mo to", "xe mo to"] },
  bus: { label: "Xe buýt", color: "#8fcfff", icon: "bus", aliases: ["xe bus", "xe buyt", "xe khach", "coach"] },
  bicycle: { label: "Xe đạp", color: "#f9aacf", icon: "bike", aliases: ["bike", "xe dap"] },
};

const detectorSize = 640;
// YOLOv8 uses zero-based COCO class indices after the four box coordinates.
const vehicleClasses = [
  { column: 1, type: "bicycle", minScore: .30 },
  { column: 2, type: "car", minScore: .30 },
  { column: 3, type: "motorcycle", minScore: .25 },
  { column: 5, type: "bus", minScore: .30 },
];

function normalizeLabel(label) {
  return label.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
    .replaceAll("đ", "d").replace(/[^a-z0-9]+/g, " ").trim();
}

const otherLabels = new Set(["khac", "other", "nen", "background", "vat la", "none"]);

function isOtherLabel(label) {
  return otherLabels.has(normalizeLabel(label || ""));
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
  detectorPromise ??= (async () => {
    if (!window.ort) await loadScript("./assets/vendor/onnxruntime/ort.wasm.min.js");
    ort.env.wasm.wasmPaths = asset("./assets/vendor/onnxruntime/");
    // GitHub Pages can run a single WASM thread without cross-origin isolation.
    ort.env.wasm.numThreads = 1;
    return ort.InferenceSession.create(asset("./assets/yolo/yolov8n.onnx"), {
      executionProviders: ["wasm"],
    });
  })().catch((error) => {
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
      throw new Error("Model cần ít nhất một nhãn phương tiện như Ô tô, Xe máy, Xe buýt hoặc Xe đạp.");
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

function detectionRegions(width, height) {
  const regions = [{ x: 0, y: 0, width, height }];
  if (Math.min(width, height) < 270) return regions;

  // Each crop covers 62% of each axis, giving adjacent crops a 24% overlap.
  const cropWidth = Math.round(width * .62);
  const cropHeight = Math.round(height * .62);
  for (const y of [0, height - cropHeight]) {
    for (const x of [0, width - cropWidth]) {
      regions.push({ x, y, width: cropWidth, height: cropHeight });
    }
  }
  return regions;
}

function prepareDetectorInput(context, source, region) {
  const scale = detectorSize / Math.max(region.width, region.height);
  const width = Math.max(1, Math.round(region.width * scale));
  const height = Math.max(1, Math.round(region.height * scale));
  const padX = Math.floor((detectorSize - width) / 2);
  const padY = Math.floor((detectorSize - height) / 2);
  context.fillStyle = "#727272";
  context.fillRect(0, 0, detectorSize, detectorSize);
  context.drawImage(source, region.x, region.y, region.width, region.height,
    padX, padY, width, height);

  const { data } = context.getImageData(0, 0, detectorSize, detectorSize);
  const plane = detectorSize * detectorSize;
  const channels = new Float32Array(plane * 3);
  for (let pixel = 0; pixel < plane; pixel++) {
    const offset = pixel * 4;
    channels[pixel] = data[offset] / 255;
    channels[plane + pixel] = data[offset + 1] / 255;
    channels[2 * plane + pixel] = data[offset + 2] / 255;
  }
  return { channels, width, height, padX, padY };
}

async function findVehiclesInRegion(detector, context, source, region) {
  const { channels, width, height, padX, padY } = prepareDetectorInput(context, source, region);
  const input = new ort.Tensor("float32", channels, [1, 3, detectorSize, detectorSize]);
  let output;
  try {
    const result = await detector.run({ [detector.inputNames[0]]: input });
    output = result[detector.outputNames[0]];
    const [, featureCount, anchors] = output.dims;
    if (featureCount !== 84 || !anchors) {
      throw new Error("Đầu ra YOLOv8 phải có 4 tọa độ và 80 điểm lớp COCO.");
    }
    const { data } = output;
    const candidates = [];

    for (let index = 0; index < anchors; index++) {
      let category = vehicleClasses[0];
      for (const alternative of vehicleClasses) {
        if (data[(4 + alternative.column) * anchors + index] >
            data[(4 + category.column) * anchors + index]) {
          category = alternative;
        }
      }

      const score = data[(4 + category.column) * anchors + index];
      if (score < category.minScore) continue;
      const centerX = data[index] - padX;
      const centerY = data[anchors + index] - padY;
      const halfWidth = data[2 * anchors + index] / 2;
      const halfHeight = data[3 * anchors + index] / 2;
      const left = (centerX - halfWidth) / width;
      const right = (centerX + halfWidth) / width;
      const top = (centerY - halfHeight) / height;
      const bottom = (centerY + halfHeight) / height;

      // A box clipped by an internal edge can be found intact in another pass.
      const edge = .015;
      if ((region.x > 0 && left <= edge) ||
          (region.y > 0 && top <= edge) ||
          (region.x + region.width < source.width && right >= 1 - edge) ||
          (region.y + region.height < source.height && bottom >= 1 - edge)) {
        continue;
      }

      const x = Math.max(0, left) * region.width;
      const y = Math.max(0, top) * region.height;
      const boxWidth = Math.min(1, right) * region.width - x;
      const boxHeight = Math.min(1, bottom) * region.height - y;
      if (!(boxWidth > 0 && boxHeight > 0)) continue;

      candidates.push({
        type: category.type,
        score,
        bbox: [region.x + x, region.y + y, boxWidth, boxHeight],
      });
    }
    return candidates;
  } finally {
    input.dispose();
    output?.dispose();
  }
}

function sameVehicle(first, second) {
  const [ax, ay, aw, ah] = first.bbox;
  const [bx, by, bw, bh] = second.bbox;
  const intersectionWidth = Math.min(ax + aw, bx + bw) - Math.max(ax, bx);
  const intersectionHeight = Math.min(ay + ah, by + bh) - Math.max(ay, by);
  if (intersectionWidth <= 0 || intersectionHeight <= 0) return false;

  const sharedArea = intersectionWidth * intersectionHeight;
  const firstArea = aw * ah;
  const secondArea = bw * bh;
  const smallerArea = Math.min(firstArea, secondArea);
  const matchingType = first.type === second.type;
  const intersectionOverUnion = sharedArea / (firstArea + secondArea - sharedArea);
  if (intersectionOverUnion >= (matchingType ? .51 : .65)) return true;

  const centerXDistance = Math.abs(ax + aw / 2 - bx - bw / 2);
  const centerYDistance = Math.abs(ay + ah / 2 - by - bh / 2);
  return smallerArea >= .50 * Math.max(firstArea, secondArea) &&
    sharedArea / smallerArea >= (matchingType ? .91 : .95) &&
    centerXDistance <= .16 * Math.max(aw, bw) &&
    centerYDistance <= .16 * Math.max(ah, bh);
}

async function detectVehicles(detector, source, revision) {
  const regions = detectionRegions(source.width, source.height);
  const candidates = [];
  const detectorCanvas = document.createElement("canvas");
  detectorCanvas.width = detectorCanvas.height = detectorSize;
  const context = detectorCanvas.getContext("2d", { willReadFrequently: true });

  for (const [index, region] of regions.entries()) {
    if (revision !== imageRevision) return [];
    byId("result-detail").textContent = index === 0
      ? "YOLOv8n đang tìm phương tiện…"
      : `Đang tìm xe nhỏ ở vùng ${index}/${regions.length - 1}…`;
    await new Promise(resolve => setTimeout(resolve, 0));
    if (revision !== imageRevision) return [];
    candidates.push(...await findVehiclesInRegion(detector, context, source, region));
  }

  const vehicles = [];
  candidates.sort((first, second) => second.score - first.score);
  for (const candidate of candidates) {
    if (!vehicles.some((vehicle) => sameVehicle(candidate, vehicle))) vehicles.push(candidate);
  }
  return vehicles;
}

async function classifyVehicles(model, vehicles, source, revision) {
  const { imageSize, modelName, userMetadata } = model.getMetadata();
  const letterbox = userMetadata?.vehicleCrop === "letterbox";
  const modelTypes = new Set(model.getClassLabels().map((label) => typeByLabel.get(normalizeLabel(label))));
  const crop = document.createElement("canvas");
  const context = crop.getContext("2d", { willReadFrequently: true });
  const refined = [];
  for (const vehicle of vehicles) {
    if (revision !== imageRevision) return [];
    const [x, y, width, height] = vehicle.bbox;
    if (letterbox) {
      // Keep YOLO's motorcycle labels and confident vehicle labels when
      // using the bundled classifier, which is weaker on tight street crops.
      const keepYoloLabel = modelName === "Traffic Vision HCMUS" &&
        (vehicle.type === "motorcycle" || vehicle.score >= .55);
      if (keepYoloLabel || !modelTypes.has(vehicle.type) || Math.min(width, height) < 36) {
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
    if (best && isOtherLabel(best.className) && best.probability >= .75) {
      continue;
    }
    const type = best && typeByLabel.get(normalizeLabel(best.className));
    refined.push(type && best.probability >= .75
      ? { ...vehicle, type, score: best.probability }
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
    const pct = Math.round(score * 100);
    label.textContent = `${category.label} ${pct}%`;
    marker.dataset.score = score.toFixed(3);
    marker.append(label);
    return marker;
  });
  target.replaceChildren(...markers);
}

function renderResults(vehicles, source, modelApplied, modelFailed, wholeImagePredictions) {
  drawBoxes(boxes, vehicles, source.width, source.height);
  const stats = {};
  for (const { type, score } of vehicles) {
    if (!stats[type]) stats[type] = { count: 0, scoreSum: 0 };
    stats[type].count += 1;
    stats[type].scoreSum += score;
  }
  const rows = Object.entries(vehicleTypes).filter(([type]) => stats[type]).map(([type, category]) => {
    const { count, scoreSum } = stats[type];
    const avgPct = Math.round((scoreSum / count) * 100);
    const item = document.createElement("li");
    const dot = document.createElement("span");
    dot.className = "count-dot";
    dot.style.setProperty("--box-color", category.color);
    const label = document.createElement("span");
    label.textContent = `${category.label} (TB ${avgPct}%)`;
    const countEl = document.createElement("strong");
    countEl.textContent = `${count} xe`;
    item.append(dot, svgIcon(category.icon), label, countEl);
    return item;
  });
  let note = "Phân loại và đếm bằng YOLOv8n.";
  if (modelApplied) note = "YOLOv8n định vị và đếm xe. Model AI 5 lớp phân loại lại các vùng phù hợp và lọc vật lạ (lớp Khác) khi đủ độ tin cậy.";
  if (modelFailed) note = "Model Teachable Machine gặp lỗi. Kết quả này dùng YOLOv8n.";
  if (!vehicles.length) {
    const best = wholeImagePredictions?.reduce((winner, item) =>
      !winner || item.probability > winner.probability ? item : winner, null);
    const otherPred = wholeImagePredictions?.find((item) => isOtherLabel(item.className));
    const showAsOther = (best && isOtherLabel(best.className)) || (otherPred && otherPred.probability >= 0.25);
    const shownPred = showAsOther ? (otherPred || best) : best;
    if (shownPred) {
      const pct = Math.round(shownPred.probability * 100);
      const item = document.createElement("li");
      const dot = document.createElement("span");
      dot.className = "count-dot";
      dot.style.setProperty("--box-color", showAsOther ? "#9aa5b4" : "#ffc069");
      const label = document.createElement("span");
      label.textContent = showAsOther ? "Khác (vật lạ / nền)" : `Nghi ngờ: ${shownPred.className}`;
      const scoreEl = document.createElement("strong");
      scoreEl.textContent = pct + "%";
      item.append(dot, svgIcon("focus"), label, scoreEl);
      rows.push(item);
      note = showAsOther
        ? `Không phát hiện phương tiện — AI phân loại ảnh này thuộc lớp Khác (${pct}%).`
        : `YOLOv8n không tìm thấy khung xe. Model 5 lớp đoán gần nhất: ${shownPred.className} (${pct}%).`;
    } else {
      note = "Chưa phát hiện xe đủ độ tin cậy. Thử ảnh sáng hơn hoặc có xe ở gần hơn.";
    }
  }
  byId("total-count").textContent = vehicles.length;
  byId("counts").replaceChildren(...rows);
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
    let vehicles = await detectVehicles(detector, source, revision);
    if (revision !== imageRevision) return;
    let modelApplied = false;
    let modelFailed = false;
    let wholeImagePredictions = null;
    if (classifier && vehicles.length) {
      byId("result-detail").textContent = "Đang phân loại các xe tìm được…";
      try {
        vehicles = await classifyVehicles(classifier, vehicles, source, revision);
        modelApplied = true;
      } catch (error) {
        modelFailed = true;
        console.warn(error);
      }
    }
    if (classifier && !vehicles.length && !modelFailed) {
      try {
        wholeImagePredictions = await classifier.predict(source);
      } catch (error) {
        console.warn(error);
      }
    }
    if (revision === imageRevision) renderResults(vehicles, source, modelApplied, modelFailed, wholeImagePredictions);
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
// ---- Camera ----
const cameraVideo = byId("camera-video");
const cameraStart = byId("camera-start");
const cameraCapture = byId("camera-capture");
const cameraStop = byId("camera-stop");
const cameraError = byId("camera-error");
let cameraStream = null;

function showCameraError(message) {
  cameraError.textContent = message;
  cameraError.hidden = !message;
}

function stopCamera() {
  cameraStream?.getTracks().forEach((track) => track.stop());
  cameraStream = null;
  cameraVideo.srcObject = null;
  cameraVideo.hidden = true;
  cameraCapture.hidden = true;
  cameraStop.hidden = true;
  cameraStart.hidden = false;
}

cameraStart.addEventListener("click", async () => {
  showCameraError("");
  if (!navigator.mediaDevices?.getUserMedia) {
    showCameraError("Trình duyệt không hỗ trợ camera hoặc trang chưa chạy qua HTTPS.");
    return;
  }
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false,
    });
    cameraVideo.srcObject = cameraStream;
    cameraVideo.hidden = false;
    cameraStart.hidden = true;
    cameraCapture.hidden = false;
    cameraStop.hidden = false;
  } catch (error) {
    console.warn(error);
    showCameraError(error.name === "NotAllowedError"
      ? "Bạn chưa cho phép dùng camera. Hãy cấp quyền trong cài đặt trình duyệt."
      : "Không mở được camera. Kiểm tra thiết bị rồi thử lại.");
  }
});

cameraCapture.addEventListener("click", async () => {
  if (!cameraVideo.videoWidth || analyzing || selecting) return;
  const frame = document.createElement("canvas");
  frame.width = cameraVideo.videoWidth;
  frame.height = cameraVideo.videoHeight;
  frame.getContext("2d").drawImage(cameraVideo, 0, 0);
  const loaded = await selectImage(frame.toDataURL("image/jpeg", 0.92), "Ảnh chụp từ camera");
  if (loaded) await analyzeImage();
});

cameraStop.addEventListener("click", stopCamera);
window.addEventListener("pagehide", stopCamera);

if (defaultModel) void connectModel(defaultModel, true);
