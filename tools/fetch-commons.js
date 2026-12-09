// node tools/fetch-commons.js  -> tải ảnh Wikimedia Commons theo lớp vào data/<lop>/ và ghi ATTRIBUTION.csv
const fs = require("fs"), path = require("path");
const classes = {
  oto: ["car street Vietnam", "sedan parked road", "hatchback car", "SUV car road", "taxi car city", "car traffic jam", "pickup car street", "car front view", "car side view parking"],
  xemay: ["motorbike Vietnam street", "motorcycle parked", "scooter Vietnam", "Honda motorcycle", "motorbikes traffic Hanoi", "Yamaha motorcycle", "motorcycle rider road", "Vespa scooter"],
  xebuyt: ["bus Ho Chi Minh City", "city bus street", "coach bus road", "public bus stop", "double decker bus", "school bus", "articulated bus", "bus station"],
  xedap: ["bicycle street", "bicycle parked", "cyclist road", "bike Vietnam", "city bike rack", "mountain bike", "road bicycle", "bike lane cyclists"],
};
const PER = 300, UA = { "User-Agent": "traffic-vision-edu/1.0 (class project)" };
const api = (q, off) => "https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=50&gsroffset=" + off +
  "&gsrsearch=" + encodeURIComponent(q + " filetype:bitmap") + "&prop=imageinfo&iiprop=url|extmetadata|mime|size&iiurlwidth=640";
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const rows = ["lop,tep,tac_gia,giay_phep,nguon"];
  for (const [cls, queries] of Object.entries(classes)) {
    fs.mkdirSync(path.join("data", cls), { recursive: true });
    const have = new Set(); let n = 0;
    for (const q of queries) for (let off = 0; off < 600 && n < PER; off += 50) {
      let js; try { js = await (await fetch(api(q, off), { headers: UA })).json(); } catch { continue; }
      for (const p of Object.values(js.query?.pages || {})) {
        if (n >= PER) break;
        const ii = p.imageinfo?.[0]; if (!ii || have.has(p.pageid) || !/^image\/(jpeg|png)$/.test(ii.mime) || ii.width < 500) continue;
        const lic = ii.extmetadata?.LicenseShortName?.value || ""; if (!/CC|Public domain|PD/i.test(lic)) continue;
        try {
          const r = await fetch(ii.thumburl, { headers: UA }); if (!r.ok) { await sleep(1500); continue; }
          const buf = Buffer.from(await r.arrayBuffer()); if (buf.length < 8000) continue;
          const name = `${cls}_${String(++n).padStart(3, "0")}.jpg`;
          fs.writeFileSync(path.join("data", cls, name), buf); have.add(p.pageid);
          const au = (ii.extmetadata?.Artist?.value || "").replace(/<[^>]+>/g, "").replace(/[",\n]/g, " ").trim();
          rows.push([cls, name, au, lic, ii.descriptionurl].join(","));
          await sleep(400);
        } catch {}
      }
    }
    console.log(cls + ": " + n);
  }
  fs.writeFileSync(path.join("data", "ATTRIBUTION.csv"), rows.join("\n"));
})();
