"use strict";

// 自動保存先（Cloudflare Worker）のURL。設定するまでは空のまま。
const KNOWLEDGE_API_URL = "https://favorite-places-knowledge.k-sugihara106.workers.dev";

// 地方と47都道府県（ピンの位置は県庁所在地あたり）
const REGIONS = {
  "北海道": [["北海道", 43.06, 141.35]],
  "東北": [["青森県",40.82,140.74],["岩手県",39.70,141.15],["宮城県",38.27,140.87],["秋田県",39.72,140.10],["山形県",38.24,140.36],["福島県",37.75,140.47]],
  "関東": [["茨城県",36.34,140.45],["栃木県",36.57,139.88],["群馬県",36.39,139.06],["埼玉県",35.86,139.65],["千葉県",35.61,140.12],["東京都",35.68,139.69],["神奈川県",35.45,139.64]],
  "中部": [["新潟県",37.90,139.02],["富山県",36.70,137.21],["石川県",36.59,136.63],["福井県",36.07,136.22],["山梨県",35.66,138.57],["長野県",36.65,138.18],["岐阜県",35.39,136.72],["静岡県",34.98,138.38],["愛知県",35.18,136.91]],
  "近畿": [["三重県",34.73,136.51],["滋賀県",35.00,135.87],["京都府",35.02,135.76],["大阪府",34.69,135.50],["兵庫県",34.69,135.18],["奈良県",34.69,135.83],["和歌山県",34.23,135.17]],
  "中国": [["鳥取県",35.50,134.24],["島根県",35.47,133.05],["岡山県",34.66,133.93],["広島県",34.40,132.46],["山口県",34.19,131.47]],
  "四国": [["徳島県",34.07,134.56],["香川県",34.34,134.04],["愛媛県",33.84,132.77],["高知県",33.55,133.53]],
  "九州・沖縄": [["福岡県",33.61,130.42],["佐賀県",33.25,130.30],["長崎県",32.75,129.87],["熊本県",32.79,130.74],["大分県",33.24,131.61],["宮崎県",31.91,131.42],["鹿児島県",31.56,130.56],["沖縄県",26.21,127.68]],
};

const GENRES = {
  "音楽": ["ロック", "ジャズ", "クラシック", "ポップス", "アニソン", "ヒップホップ", "クラブ・DJ", "ライブハウス", "レコード店"],
  "食べ物": ["ラーメン", "寿司", "焼肉", "カフェ・スイーツ", "居酒屋", "パン", "その他"],
  "お酒": ["日本酒", "ワイン", "ウイスキー", "ビール", "焼酎", "カクテル", "その他"],
  "洋服": ["ストリート", "アメカジ", "古着", "モード", "アウトドア", "その他"],
  "その他": ["雑貨", "本・漫画", "映画", "温泉", "観光", "その他"],
};

const PREFECTURES = Object.values(REGIONS).flat();
const regionOf = (pref) => Object.keys(REGIONS).find((r) => REGIONS[r].some(([p]) => p === pref)) || "";

let places = JSON.parse(localStorage.getItem("favoritePlaces") || "[]");
let filter = { region: "", prefecture: "", genre: "", subgenre: "", search: "" };

const $ = (id) => document.getElementById(id);
const save = () => localStorage.setItem("favoritePlaces", JSON.stringify(places));

// 登録内容をテキスト形式のナレッジにする
function knowledgeText(place) {
  return [
    `店名・場所名: ${place.name}`,
    `ジャンル: ${place.genre} > ${place.subgenre}`,
    `場所: ${regionOf(place.prefecture)} / ${place.prefecture}${place.area ? " " + place.area : ""}`,
    `状態: ${place.status}`,
    `おすすめ度: ${"★".repeat(Number(place.rating))}${"☆".repeat(5 - Number(place.rating))}`,
    place.address ? `住所: ${place.address}` : "",
    place.lat && place.lng ? `緯度: ${place.lat}` : "",
    place.lat && place.lng ? `経度: ${place.lng}` : "",
    place.memo ? `おすすめポイント: ${place.memo}` : "",
    place.url ? `リンク: ${place.url}` : "",
    `登録日: ${place.createdAt}`,
  ].filter(Boolean).join("\n");
}
const allKnowledge = () => places.map(knowledgeText).join("\n\n---\n\n");

// 貯まったテキストを非公開リポジトリへ自動保存する（合言葉なし）
async function syncKnowledge() {
  if (!KNOWLEDGE_API_URL) return;
  try {
    const res = await fetch(KNOWLEDGE_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: allKnowledge() }),
    });
    if (!res.ok) alert("自動保存に失敗しました。あとでもう一度登録・編集すると再送されます");
  } catch {
    alert("自動保存に失敗しました。通信を確認してください");
  }
}

// ナレッジのテキストを登録データに戻す
function parseKnowledge(text) {
  return text.split(/\n---\n/).map((block) => block.trim()).filter(Boolean).map((block, i) => {
    const field = (label) => (block.match(new RegExp(`^${label}: (.*)$`, "m")) || [])[1] || "";
    const [genre = "その他", subgenre = "その他"] = field("ジャンル").split(" > ");
    const placeText = field("場所");
    const prefecture = PREFECTURES.map(([name]) => name).find((name) => placeText.includes(name)) || "東京都";
    const area = placeText.split(prefecture)[1]?.trim() || "";
    return {
      id: `knowledge-${i}-${field("店名・場所名")}`,
      name: field("店名・場所名"),
      genre, subgenre, prefecture, area,
      status: field("状態") || "行きたい",
      rating: String((field("おすすめ度").match(/★/g) || []).length || 5),
      address: field("住所"),
      lat: field("緯度"),
      lng: field("経度"),
      memo: field("おすすめポイント"),
      url: field("リンク"),
      createdAt: field("登録日") || new Date().toISOString().slice(0, 10),
    };
  }).filter((place) => place.name);
}

// 住所から緯度・経度を求める（実際の住所にピンを打つため）
async function geocode(place) {
  if (!place.address || (place.lat && place.lng)) return false;
  try {
    const res = await fetch(`https://msearch.gsi.go.jp/address-search/AddressSearch?q=${encodeURIComponent(place.address)}`);
    const [hit] = await res.json();
    if (!hit) return false;
    [place.lng, place.lat] = hit.geometry.coordinates;
    return true;
  } catch { return false; }
}

let lastKnowledgeText = null;
// ナレッジを定期的に読み取り、Webサイトへ反映する
async function loadKnowledge() {
  if (!KNOWLEDGE_API_URL || document.querySelector("dialog[open]")) return;
  try {
    const res = await fetch(KNOWLEDGE_API_URL);
    if (!res.ok) return;
    const { text } = await res.json();
    if (typeof text !== "string" || text === lastKnowledgeText) return;
    lastKnowledgeText = text;
    if (!text.trim()) return;
    places = parseKnowledge(text);
    save(); render();
    let changed = false;
    for (const place of places) changed = (await geocode(place)) || changed;
    if (changed) { save(); render(); syncKnowledge(); }
  } catch { /* 通信できないときは今の表示のまま */ }
}

// 日本限定の地図
const japanBounds = L.latLngBounds([23.5, 122.5], [46.0, 146.5]);
const map = L.map("map", { maxBounds: japanBounds, maxBoundsViscosity: 1.0, minZoom: 5, maxZoom: 18, worldCopyJump: false });
map.fitBounds(japanBounds, { padding: [0, 0] });
map.setMinZoom(map.getBoundsZoom(japanBounds));
L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
  attribution: "Tiles &copy; Esri",
  maxNativeZoom: 16,
  bounds: japanBounds,
  noWrap: true,
}).addTo(map);

// 日本の陸地以外を海の色で覆い、周辺国を表示しない
L.polygon(
  [[[-90, -180], [-90, 180], [90, 180], [90, -180]], ...JAPAN_POLYGONS],
  { stroke: false, fillColor: "#aad3df", fillOpacity: 1, interactive: false },
).addTo(map);

// 住所ごとのピン（表示範囲が近いものはまとめる。該当は赤、それ以外はグレー）
const pinLayer = L.layerGroup().addTo(map);
const pinIcon = (color, count) => L.divIcon({
  className: "area-pin",
  html: count > 1
    ? `<span class="cluster" style="background:${color}">${count}</span>`
    : `<span style="background:${color}"></span>`,
  iconSize: [30, 30],
  iconAnchor: [15, 27],
});
function renderPins() {
  pinLayer.clearLayers();
  const judge = $("pinJudge")?.checked !== false;
  const matched = new Set(filtered().map((place) => place.id));
  const points = places.map((place) => {
    const pref = PREFECTURES.find(([name]) => name === place.prefecture);
    const lat = Number(place.lat) || pref?.[1];
    const lng = Number(place.lng) || pref?.[2];
    return lat && lng ? { place, latlng: L.latLng(lat, lng) } : null;
  }).filter(Boolean);
  // 今の表示範囲で、画面上48px以内にあるピンをまとめる
  const clusters = [];
  for (const point of points) {
    const px = map.latLngToContainerPoint(point.latlng);
    const cluster = clusters.find((c) => c.px.distanceTo(px) < 48);
    if (cluster) cluster.items.push(point);
    else clusters.push({ px, items: [point] });
  }
  for (const cluster of clusters) {
    const group = cluster.items.map((item) => item.place);
    const center = L.latLng(
      cluster.items.reduce((sum, item) => sum + item.latlng.lat, 0) / cluster.items.length,
      cluster.items.reduce((sum, item) => sum + item.latlng.lng, 0) / cluster.items.length,
    );
    const isMatched = !judge || group.some((place) => matched.has(place.id));
    const popup = document.createElement("div");
    popup.className = "pin-popup";
    const title = document.createElement("strong");
    title.textContent = group.length > 1 ? `この付近のおすすめ（${group.length}件）` : group[0].name;
    popup.appendChild(title);
    for (const place of group) {
      const item = document.createElement("div");
      item.className = "pin-popup-item";
      const name = document.createElement("div");
      name.className = "pin-popup-name";
      name.textContent = place.name;
      item.appendChild(name);
      if (place.address) {
        const address = document.createElement("div");
        address.className = "pin-popup-address";
        address.textContent = place.address;
        item.appendChild(address);
      }
      popup.appendChild(item);
    }
    const marker = L.marker(center, { icon: pinIcon(isMatched ? "#d93025" : "#9aa0a6", group.length) }).addTo(pinLayer)
      .bindPopup(popup, { maxWidth: 320 });
    if (group.length === 1 && map.getZoom() >= 15) {
      marker.bindTooltip(group[0].name, { permanent: true, direction: "right", offset: [14, -12], className: "pin-label" });
    } else {
      marker.bindTooltip(group.length > 1 ? `${group.length}件` : group[0].name);
    }
  }
}
map.on("zoomend moveend", () => renderPins());

function chips(el, items, active, onClick) {
  el.innerHTML = "";
  for (const item of items) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip" + (item === active ? " active" : "");
    b.textContent = item || "すべて";
    b.onclick = () => onClick(item);
    el.appendChild(b);
  }
}

function filtered() {
  return places.filter((p) =>
    (!filter.region || regionOf(p.prefecture) === filter.region) &&
    (!filter.prefecture || p.prefecture === filter.prefecture) &&
    (!filter.genre || p.genre === filter.genre) &&
    (!filter.subgenre || p.subgenre === filter.subgenre) &&
    (!filter.search || `${p.name} ${p.area} ${p.memo}`.includes(filter.search))
  );
}

function render() {
  chips($("regions"), ["", ...Object.keys(REGIONS)], filter.region, (r) => {
    filter.region = r; filter.prefecture = ""; render();
  });
  const prefs = filter.region ? REGIONS[filter.region].map(([p]) => p) : PREFECTURES.map(([p]) => p);
  chips($("prefectures"), ["", ...prefs], filter.prefecture, (p) => {
    filter.prefecture = p; if (p) filter.region = regionOf(p); render();
  });
  chips($("genres"), ["", ...Object.keys(GENRES)], filter.genre, (g) => {
    filter.genre = g; filter.subgenre = ""; render();
  });
  chips($("subgenres"), filter.genre ? ["", ...GENRES[filter.genre]] : [], filter.subgenre, (s) => {
    filter.subgenre = s; render();
  });

  renderPins();
  const list = filtered();
  $("listTitle").textContent = `一覧（${list.length}件）`;
  $("places").innerHTML = list.length ? "" : "<p>まだ登録がありません。「＋ 追加する」から最初のお気に入りを追加してください。</p>";
  for (const p of list) {
    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `<h3></h3><p class="meta"></p><p class="address"></p><p class="memo"></p>`;
    card.querySelector("h3").textContent = p.name;
    card.querySelector(".meta").textContent =
      `${p.genre} > ${p.subgenre} / ${p.prefecture}${p.area ? " " + p.area : ""} / ${p.status} / おすすめ度${p.rating}`;
    card.querySelector(".address").textContent = p.address || "";
    card.querySelector(".memo").textContent = p.memo || "";
    if (p.url) {
      const a = document.createElement("a");
      a.href = p.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = "リンクを開く";
      card.appendChild(a);
    }
    const edit = document.createElement("button");
    edit.textContent = "編集";
    edit.onclick = () => openForm(p);
    const del = document.createElement("button");
    del.textContent = "削除";
    del.onclick = () => { places = places.filter((x) => x.id !== p.id); save(); render(); syncKnowledge(); };
    card.append(edit, del);
    $("places").appendChild(card);
  }
}

// 追加・編集フォーム
function fillSelect(el, items) {
  el.innerHTML = "";
  for (const item of items) el.add(new Option(item, item));
}
fillSelect($("genre"), Object.keys(GENRES));
fillSelect($("prefecture"), PREFECTURES.map(([p]) => p));
const syncSubgenres = () => fillSelect($("subgenre"), GENRES[$("genre").value]);
$("genre").onchange = () => { syncSubgenres(); };
syncSubgenres();

function formPlace() {
  const existing = places.find((p) => p.id === $("placeId").value);
  return {
    id: $("placeId").value || crypto.randomUUID(),
    name: $("name").value.trim(),
    genre: $("genre").value,
    subgenre: $("subgenre").value,
    prefecture: $("prefecture").value,
    area: $("area").value.trim(),
    address: $("address").value.trim(),
    status: $("status").value,
    rating: $("rating").value,
    memo: $("memo").value.trim(),
    url: $("url").value.trim(),
    createdAt: existing?.createdAt || new Date().toISOString().slice(0, 10),
  };
}

function openForm(place) {
  $("placeForm").reset();
  $("placeId").value = place?.id || "";
  if (place) {
    $("name").value = place.name; $("genre").value = place.genre; syncSubgenres();
    $("subgenre").value = place.subgenre; $("prefecture").value = place.prefecture;
    $("area").value = place.area; $("address").value = place.address || ""; $("status").value = place.status;
    $("rating").value = place.rating; $("memo").value = place.memo; $("url").value = place.url;
  } else {
    syncSubgenres();
    if (filter.prefecture) $("prefecture").value = filter.prefecture;
    if (filter.genre) { $("genre").value = filter.genre; syncSubgenres(); }
    if (filter.subgenre) $("subgenre").value = filter.subgenre;
  }
  $("placeDialog").showModal();
}
$("openForm").onclick = () => openForm(null);

$("placeForm").addEventListener("submit", async (e) => {
  if (e.submitter?.id !== "savePlace") return;
  const place = formPlace();
  const i = places.findIndex((p) => p.id === place.id);
  if (i >= 0 && places[i].address === place.address) { place.lat = places[i].lat; place.lng = places[i].lng; }
  if (i >= 0) places[i] = place; else places.unshift(place);
  save(); render();
  await geocode(place);
  save(); render(); syncKnowledge();
});

$("search").oninput = (e) => { filter.search = e.target.value.trim(); render(); };
$("pinJudge").onchange = () => renderPins();
render();
(async () => {
  let changed = false;
  for (const place of places) changed = (await geocode(place)) || changed;
  if (changed) { save(); render(); }
})();
loadKnowledge();
setInterval(loadKnowledge, 60000);
