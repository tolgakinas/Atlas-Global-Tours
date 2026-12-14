/**
 * Builds src/data/galleryAlts.json: descriptive alt text for tour gallery
 * photos, derived from their file names.
 *
 * Most stock photos are named after what they show
 * ("hot-air-balloon-in-cappadocia-valleys-turkey-2026-01-11-…-utc-scaled.jpg").
 * This turns those names into readable alt text. File names that carry no
 * description (camera numbers, Pexels/Unsplash ids, UUIDs) are left out, and
 * the site falls back to a tour-based description for them
 * (src/utils/imageAlt.ts).
 *
 * Existing entries are kept, so alt text edited by hand in the JSON is never
 * overwritten. Run: node scripts/generate-gallery-alts.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataPath = path.join(root, 'src/data/toursData.ts');
const outPath = path.join(root, 'src/data/galleryAlts.json');

const source = fs.readFileSync(dataPath, 'utf8');

// Every gallery URL in the catalogue.
const urls = new Set();
for (const block of source.matchAll(/"gallery":\s*\[([\s\S]*?)\]/g)) {
  for (const m of block[1].matchAll(/"([^"]+)"/g)) urls.add(m[1]);
}

// Place names whose usual English spelling the catalogue may lack.
const PLACES = {
  turkey: 'Turkey', turkiye: 'Türkiye', istanbul: 'Istanbul', cappadocia: 'Cappadocia',
  gobeklitepe: 'Göbekli Tepe', sanliurfa: 'Şanlıurfa', bosphorus: 'Bosphorus', kas: 'Kaş',
  jordan: 'Jordan', petra: 'Petra', egypt: 'Egypt', cairo: 'Cairo', morocco: 'Morocco',
  marrakech: 'Marrakech', kenya: 'Kenya', vietnam: 'Vietnam', hanoi: 'Hanoi', sri: 'Sri',
  lanka: 'Lanka', georgia: 'Georgia', tbilisi: 'Tbilisi', armenia: 'Armenia', azerbaijan: 'Azerbaijan',
  baku: 'Baku', oman: 'Oman', dubai: 'Dubai', tunisia: 'Tunisia', romania: 'Romania',
  transylvania: 'Transylvania', hungary: 'Hungary', budapest: 'Budapest', croatia: 'Croatia',
  montenegro: 'Montenegro', kotor: 'Kotor', bosnia: 'Bosnia', mostar: 'Mostar', serbia: 'Serbia',
  belgrade: 'Belgrade', ephesus: 'Ephesus', pamukkale: 'Pamukkale', hattusa: 'Hattusa',
  bogazkale: 'Boğazkale', pergamon: 'Pergamon', sardis: 'Sardis', troy: 'Troy',
  gallipoli: 'Gallipoli', antalya: 'Antalya', ankara: 'Ankara', konya: 'Konya', mardin: 'Mardin',
  nemrut: 'Nemrut', van: 'Van', ararat: 'Ararat', kars: 'Kars', ani: 'Ani', fatih: 'Fatih',
  kiz: 'Kız', kulesi: 'Kulesi', sultan: 'Sultan', ahmet: 'Ahmet', hagia: 'Hagia', sophia: 'Sophia',
  wadi: 'Wadi', rum: 'Rum', nile: 'Nile', sahara: 'Sahara', fatima: 'Fatima', halong: 'Halong',
  hoi: 'Hoi', an: 'An', maasai: 'Maasai', mara: 'Mara', lycian: 'Lycian', israeli: 'Israeli',
  syrian: 'Syrian', turkish: 'Turkish', ottoman: 'Ottoman', byzantine: 'Byzantine', roman: 'Roman',
  ahmed: 'Ahmed', camii: 'Camii', blue: 'blue', kefalonia: 'Kefalonia', fiskardo: 'Fiskardo',
  haghpat: 'Haghpat', haghpatarmenia: 'Haghpat, Armenia', ngorongoro: 'Ngorongoro',
  pinnawala: 'Pinnawala', fagaras: 'Făgăraș', saint: 'Saint', john: 'John', masai: 'Masai',
  tanzania: 'Tanzania', charleston: 'Charleston', glenfinnan: 'Glenfinnan', korcula: 'Korčula',
  quebec: 'Quebec', thailand: 'Thailand', spain: 'Spain', sithonia: 'Sithonia', hoan: 'Hoan',
  kiem: 'Kiem', hierapolis: 'Hierapolis', anzac: 'Anzac', ramses: 'Ramses', vietnamese: 'Vietnamese',
  caucasian: 'Caucasian', egyptian: 'Egyptian', greece: 'Greece', aegean: 'Aegean',
  mediterranean: 'Mediterranean', capadoccia: 'Cappadocia', moroccan: 'Moroccan', berber: 'Berber',
  amman: 'Amman', jerash: 'Jerash', aqaba: 'Aqaba', luxor: 'Luxor', aswan: 'Aswan', giza: 'Giza',
  karnak: 'Karnak', sigiriya: 'Sigiriya', kandy: 'Kandy', ella: 'Ella', galle: 'Galle',
  yerevan: 'Yerevan', kazbegi: 'Kazbegi', gergeti: 'Gergeti', mtskheta: 'Mtskheta', sheki: 'Sheki',
  muscat: 'Muscat', nizwa: 'Nizwa', wahiba: 'Wahiba', abu: 'Abu', dhabi: 'Dhabi', hue: 'Hue',
  sapa: 'Sapa', mekong: 'Mekong', carthage: 'Carthage', tunis: 'Tunis', sidi: 'Sidi', bou: 'Bou',
  said: 'Said', bran: 'Bran', sibiu: 'Sibiu', brasov: 'Brașov', sighisoara: 'Sighișoara',
  dubrovnik: 'Dubrovnik', sarajevo: 'Sarajevo', danube: 'Danube', bodrum: 'Bodrum',
  fethiye: 'Fethiye', olympos: 'Olympos', dalyan: 'Dalyan', aphrodisias: 'Aphrodisias',
  izmir: 'Izmir', kusadasi: 'Kuşadası', selcuk: 'Selçuk', galata: 'Galata', balat: 'Balat',
  topkapi: 'Topkapı', basilica: 'Basilica', cistern: 'Cistern', mevlana: 'Mevlana',
  nemrut: 'Nemrut', harran: 'Harran', zeugma: 'Zeugma', gaziantep: 'Gaziantep', urfa: 'Urfa',
  karahantepe: 'Karahan Tepe', europe: 'Europe', asia: 'Asia', africa: 'Africa',
};
const LOWER = new Set(['a', 'an', 'the', 'of', 'in', 'on', 'at', 'and', 'with', 'by', 'to', 'for', 'from', 'or']);
// Words a cut-off stock name often ends on, which read as unfinished.
const DANGLING = new Set([
  'their', 'his', 'her', 'its', 'young', 'unique', 'inside', 'back', 'each', 'other', 'between',
  'through', 'over', 'under', 'near', 'during', 'while', 'enjoying', 'traditional', 'beautiful',
  'old', 'man', 'woman', 'tourist', 'green', 'standing', 'is', 'are', 'was',
]);

function spell(word) {
  return PLACES[word] ?? word;
}

/** Readable alt text from a file name, or null when the name describes nothing. */
function altFromFileName(url) {
  let name = decodeURIComponent(url.split('/').pop() || '')
    .replace(/\.(jpe?g|png|webp|gif|avif)$/i, '')
    .toLowerCase();

  // Pexels / Unsplash / camera / UUID names carry no description.
  if (/^pexels-/.test(name) || /-unsplash/.test(name)) return null;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-/.test(name)) return null;
  if (/^(img|dsc|dscf|pxl|photo|image|whatsapp)[-_ ]?\d/.test(name)) return null;

  const stamped = /-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}-utc/.test(name);
  name = name
    .replace(/-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}-utc.*$/, '') // stock-library time stamp
    .replace(/-scaled$/, '')
    .replace(/-\d+x\d+$/, '')
    .replace(/-\d+$/, '') // "-2" duplicate suffix
    .replace(/\d+$/, ''); // "pergamon2"

  let words = name.split(/[-_\s]+/).filter(Boolean);
  // Stock names are cut at about 50 characters, often mid-word.
  if (stamped && (name.length >= 47 || (words[words.length - 1] || '').length <= 2)) {
    words = words.slice(0, -1);
  }
  const trimmable = (w) => LOWER.has(w) || (stamped && DANGLING.has(w));
  while (words.length > 2 && trimmable(words[words.length - 1])) words.pop();
  while (words.length && LOWER.has(words[words.length - 1])) words.pop();

  const meaningful = words.filter((w) => /[a-z]/.test(w) && !/^\d+$/.test(w));
  if (meaningful.length === 0) return null;
  if (meaningful.length < 2 && !PLACES[meaningful[0]]) return null;
  if (words.some((w) => /^[a-z]*\d+[a-z\d]*$/.test(w) && w.length > 4)) return null; // ids like "rt7j3ihnpuo"

  const text = words
    .map((w, i) => {
      const spelled = spell(w);
      if (i === 0) return spelled.charAt(0).toUpperCase() + spelled.slice(1);
      return spelled;
    })
    .join(' ');
  return text;
}

const existing = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, 'utf8')) : {};
const result = {};
let derived = 0;
let skipped = 0;
for (const url of [...urls].sort()) {
  if (existing[url]) {
    result[url] = existing[url];
    continue;
  }
  const alt = altFromFileName(url);
  if (alt) {
    result[url] = alt;
    derived += 1;
  } else {
    skipped += 1;
  }
}

fs.writeFileSync(outPath, JSON.stringify(result, null, 2) + '\n');
console.log(
  `galleryAlts.json: ${Object.keys(result).length} described (${derived} new), ` +
    `${skipped} without a usable file name (tour-based fallback).`
);
