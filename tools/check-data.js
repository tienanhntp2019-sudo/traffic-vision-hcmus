// Kiểm tra bộ ảnh dữ liệu: node tools/check-data.js <thu-muc-data>
// Cấu trúc: data/<ten-lop>/*.jpg|png|webp  (mỗi lớp một thư mục)
// Báo: số ảnh mỗi lớp, thiếu bao nhiêu so với 60, ảnh trùng (hash), ảnh quá nhỏ/rỗng.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const root = process.argv[2] || "data";
const MIN_PER_CLASS = 60, MIN_BYTES = 5 * 1024;
if (!fs.existsSync(root)) { console.error("Không thấy thư mục: " + root); process.exit(1); }
const seen = new Map();
let problems = 0;
for (const cls of fs.readdirSync(root).filter(d => fs.statSync(path.join(root, d)).isDirectory())) {
  const files = fs.readdirSync(path.join(root, cls)).filter(f => /\.(jpe?g|png|webp)$/i.test(f));
  let ok = 0;
  for (const f of files) {
    const p = path.join(root, cls, f), buf = fs.readFileSync(p);
    if (buf.length < MIN_BYTES) { console.log(`  [nhỏ/hỏng] ${p}`); problems++; continue; }
    const h = crypto.createHash("md5").update(buf).digest("hex");
    if (seen.has(h)) { console.log(`  [trùng] ${p} = ${seen.get(h)}`); problems++; continue; }
    seen.set(h, p); ok++;
  }
  const need = Math.max(0, MIN_PER_CLASS - ok);
  console.log(`${cls}: ${ok} ảnh hợp lệ / ${files.length} tệp` + (need ? `  → CÒN THIẾU ${need}` : "  ✓ đủ"));
}
console.log(problems ? `\nCó ${problems} vấn đề cần xử lý.` : "\nKhông phát hiện ảnh trùng/hỏng.");
