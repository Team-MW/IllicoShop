import { getStore } from '../src/lib/db';
const db = await getStore().read();
for (const p of [...db.payments, ...db.deposits]) for (const [k, v] of Object.entries(p)) if (typeof v === 'string' && /\d[\d -]{11,22}\d/.test(v)) console.log(k, v.replace(/[A-Za-z0-9]{6}$/, '******'));
