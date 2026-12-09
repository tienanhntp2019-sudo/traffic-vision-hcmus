// Huấn luyện chuyển giao kiểu Teachable Machine: node train.js <data-dir> <out-dir> [epochs]
// Chia train/test theo ảnh (80/20, cố định seed), lưu model.json + weights.bin + metadata.json + report.json
const tf = require("@tensorflow/tfjs");
const jpeg = require("jpeg-js");
const fs = require("fs"), path = require("path");
const dataDir = process.argv[2] || "data", outDir = process.argv[3] || "out", EPOCHS = +process.argv[4] || 30;
const BASE = "https://storage.googleapis.com/tfjs-models/tfjs/mobilenet_v1_0.25_224/model.json";
const LABELS = { khac: "Khác", oto: "Ô tô", xemay: "Xe máy", xebuyt: "Xe buýt", xedap: "Xe đạp" };
let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;

function load(file, flip) {
  const { data, width, height } = jpeg.decode(fs.readFileSync(file), { useTArray: true });
  const rgb = new Uint8Array(width * height * 3);
  for (let i = 0, j = 0; i < data.length; i += 4) { rgb[j++] = data[i]; rgb[j++] = data[i + 1]; rgb[j++] = data[i + 2]; }
  return tf.tidy(() => {
    let t = tf.tensor3d(rgb, [height, width, 3]);
    // cắt vuông ở giữa như Teachable Machine rồi resize 224
    const s = Math.min(width, height), y0 = Math.floor((height - s) / 2), x0 = Math.floor((width - s) / 2);
    t = tf.image.resizeBilinear(t.slice([y0, x0, 0], [s, s, 3]), [224, 224]);
    if (flip) t = tf.reverse(t, 1);
    return t.div(127.5).sub(1);
  });
}

(async () => {
  const classes = fs.readdirSync(dataDir).filter(d => fs.statSync(path.join(dataDir, d)).isDirectory()).sort();
  const base = await tf.loadLayersModel(BASE);
  const layer = base.getLayer("conv_pw_13_relu");
  const trunc = tf.model({ inputs: base.inputs, outputs: layer.output });
  const feats = (t) => tf.tidy(() => trunc.predict(t.expandDims(0)).squeeze().clone());

  const train = [], test = [], perClass = {};
  for (const [ci, cls] of classes.entries()) {
    const files = fs.readdirSync(path.join(dataDir, cls)).filter(f => /\.jpe?g$/i.test(f)).sort();
    for (let i = files.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [files[i], files[j]] = [files[j], files[i]]; }
    const nTest = Math.round(files.length * 0.2);
    perClass[cls] = { total: files.length, test: nTest, train: files.length - nTest };
    files.forEach((f, i) => (i < nTest ? test : train).push({ f: path.join(dataDir, cls, f), y: ci }));
  }
  console.log("Phân chia:", JSON.stringify(perClass));

  const X = [], Y = [];
  for (const [k, s] of train.entries()) {
    for (const flip of [false, true]) {
      try { const t = load(s.f, flip); X.push(feats(t)); Y.push(s.y); t.dispose(); } catch (e) { console.log("bỏ qua", s.f); break; }
    }
    if (k % 100 === 0) console.log("đặc trưng train", k, "/", train.length);
  }
  const TX = [], TY = [];
  for (const s of test) { try { const t = load(s.f, false); TX.push(feats(t)); TY.push(s.y); t.dispose(); } catch {} }

  const head = tf.sequential({ layers: [
    tf.layers.flatten({ inputShape: trunc.outputs[0].shape.slice(1) }),
    tf.layers.dense({ units: 100, activation: "relu", kernelInitializer: "varianceScaling", useBias: true }),
    tf.layers.dense({ units: classes.length, activation: "softmax", kernelInitializer: "varianceScaling", useBias: false }),
  ] });
  head.compile({ optimizer: tf.train.adam(0.0005), loss: "categoricalCrossentropy", metrics: ["accuracy"] });
  const xs = tf.stack(X), ys = tf.oneHot(tf.tensor1d(Y, "int32"), classes.length);
  await head.fit(xs, ys, { epochs: EPOCHS, batchSize: 32, shuffle: true, validationSplit: 0.0,
    callbacks: { onEpochEnd: (e, l) => console.log(`epoch ${e + 1}/${EPOCHS} loss=${l.loss.toFixed(3)} acc=${l.acc?.toFixed(3) ?? l.accuracy?.toFixed(3)}`) } });

  // đánh giá trên tập test (ảnh chưa dùng để huấn luyện)
  const pred = head.predict(tf.stack(TX)).argMax(1).dataSync();
  const conf = classes.map(() => classes.map(() => 0)); let ok = 0;
  pred.forEach((p, i) => { conf[TY[i]][p]++; if (p === TY[i]) ok++; });
  const report = { classes, perClass, testAccuracy: ok / TY.length, testCount: TY.length, confusion: conf, epochs: EPOCHS };
  console.log("Độ chính xác test:", (report.testAccuracy * 100).toFixed(1) + "%", "trên", TY.length, "ảnh");

  const merged = tf.model({ inputs: trunc.inputs, outputs: head.apply(trunc.outputs[0]) });
  fs.mkdirSync(outDir, { recursive: true });
  await merged.save(tf.io.withSaveHandler(async (a) => {
    const wf = "weights.bin";
    fs.writeFileSync(path.join(outDir, wf), Buffer.from(a.weightData));
    fs.writeFileSync(path.join(outDir, "model.json"), JSON.stringify({
      modelTopology: a.modelTopology, format: a.format, generatedBy: a.generatedBy, convertedBy: a.convertedBy,
      weightsManifest: [{ paths: [wf], weights: a.weightSpecs }] }));
    return { modelArtifactsInfo: { dateSaved: new Date(), modelTopologyType: "JSON" } };
  }));
  fs.writeFileSync(path.join(outDir, "metadata.json"), JSON.stringify({
    modelName: "Traffic Vision HCMUS", tfjsVersion: tf.version.tfjs, packageVersion: "0.8.5", packageName: "@teachablemachine/image",
    imageSize: 224, labels: classes.map(c => LABELS[c] || c), userMetadata: { dataset: "Wikimedia Commons (CC), xem data/ATTRIBUTION.csv" },
    timeStamp: new Date().toISOString() }, null, 2));
  fs.writeFileSync(path.join(outDir, "report.json"), JSON.stringify(report, null, 2));
  console.log("Đã lưu vào", outDir);
})();
