// Trains the message model: npm run train:text
// Reads data/messages/messages.json: { scam: string[], normal: string[], normalEmails: string[] }. The file is not in the
// repository, because it contains other people's messages. It was built from:
//   IndiaScam-9 (Arnab Saha), CC BY 4.0        huggingface.co/datasets/ArnabSaha1996/indiascam-9
//   Kavach India Scam SMS, CC BY 4.0           huggingface.co/datasets/rajehsravi332/kavach-india-scam-sms
//   scam-ham-india, Apache 2.0, normal only    huggingface.co/datasets/anmolshrivastav/scam-ham-india
//   SMS Spam Collection, CC BY 4.0, normal only   archive.ics.uci.edu/dataset/228
//   SpamAssassin public corpus, normal only    spamassassin.apache.org/old/publiccorpus
import fs from 'node:fs';
import { plain } from '../src/analyzers/text-rules';
import { train } from '../src/ml/linear-model';
import { predictText, TEXT_MODEL_SIZE, textFeatures } from '../src/ml/text-model';
import { hash32 } from '../src/shared/site';

const data: Record<'scam' | 'normal' | 'normalEmails', string[]> = JSON.parse(fs.readFileSync('data/messages/messages.json', 'utf8'));
const normal = [...data.normal, ...data.normalEmails.map((t) => t.slice(0, 1200))];
const balance = data.scam.length / normal.length;
const row = (y: 0 | 1) => (text: string) => {
  const t = plain(text);
  // Near copies of a message share their first words, so they land on the same side
  return { t, y, f: textFeatures(t), weight: y ? 1 : balance, held: hash32(t.toLowerCase().replace(/[^\p{L}]/gu, '').slice(0, 24)) % 10 === 0 };
};
const rows = [...data.scam.map(row(1)), ...normal.map(row(0))].filter((r) => r.f.length > 0);

let seed = 1;
const random = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32;
const fit = (r: typeof rows) => train(r, TEXT_MODEL_SIZE, 6, random);

const check = fit(rows.filter((r) => !r.held));
const rate = (y: number, p: number) => {
  const s = rows.filter((r) => r.held && r.y === y);
  return `${((100 * s.filter((r) => predictText(check, r.t) >= p).length) / s.length).toFixed(1)}% of ${s.length}`;
};
console.log(`${data.scam.length} scams, ${normal.length} normal messages`);
for (const p of [0.5, 0.7, 0.8, 0.9, 0.95, 0.98]) console.log(`p >= ${p}: scams ${rate(1, p)}, normal ${rate(0, p)}`);

const model = fit(rows);
const weights = Buffer.from(model.weights.buffer).toString('base64');
fs.writeFileSync('public/models/text-model.json', JSON.stringify({ bias: model.bias, scale: model.scale, weights }));
