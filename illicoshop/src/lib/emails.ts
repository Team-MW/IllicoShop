import { computeTotals } from './finance';
import { getConfig } from './config';
import { fmtDateTime } from './time';
import type { Db, Reservation } from './types';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const euro = (cents: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);

/** E-mail « réservation confirmée » envoyé au client quand l'agence valide sa réservation. */
export function confirmationEmail(db: Db, res: Reservation): { subject: string; html: string; text: string } {
  const a = db.settings.agency;
  const t = computeTotals(res, db.payments);
  const track = `${getConfig().publicUrl}/suivi?token=${res.token}`;
  const first = res.customer.name.trim().split(/\s+/)[0] || res.customer.name;
  const where = `${a.address}, ${a.zip} ${a.city}`;
  const deposit = res.depositCents === null ? 'montant communiqué par l’agence avant le départ' : res.depositCents === 0 ? 'aucune' : `${euro(res.depositCents)} (empreinte bancaire, non débitée)`;
  const contact = [a.phone ? `Téléphone : ${a.phone}` : null, a.email ? `E-mail : ${a.email}` : null].filter(Boolean) as string[];
  const rows: [string, string][] = [
    ['Numéro de réservation', res.number],
    ['Véhicule', res.vehicleName],
    ['Départ', fmtDateTime(res.startUtc)],
    ['Retour', fmtDateTime(res.endUtc)],
    ['Lieu de retrait', where],
    ['Total de la location', euro(t.totalCents)],
    ['Déjà réglé', euro(t.netCents)],
    ...(t.dueCents > 0 ? ([['Reste à régler avant le départ', euro(t.dueCents)]] as [string, string][]) : []),
    ['Caution', deposit],
  ];
  const subject = `Réservation ${res.number} confirmée — ${res.vehicleName}`;
  const text = [
    `Bonjour ${first},`,
    '',
    `Bonne nouvelle : votre réservation est confirmée par ${a.name}.`,
    '',
    ...rows.map(([k, v]) => `${k} : ${v}`),
    '',
    'Le jour du départ, présentez-vous à l’agence avec :',
    '- votre permis de conduire original, en cours de validité ;',
    '- une pièce d’identité (carte d’identité ou passeport) ;',
    '- la carte bancaire à votre nom, pour la caution si elle n’est pas encore déposée.',
    '',
    `Suivez votre réservation, réglez un éventuel solde ou ajoutez une journée : ${track}`,
    '',
    ...(contact.length ? ['Une question ?', ...contact, ''] : []),
    `À très vite,`,
    `L’équipe ${a.name}`,
    where,
  ].join('\n');
  const tr = rows
    .map(
      ([k, v], i) =>
        `<tr><td style="padding:10px 0;border-top:${i ? '1px solid #e2e4da' : '0'};color:#5a6373;font-size:14px;vertical-align:top">${esc(k)}</td><td style="padding:10px 0 10px 16px;border-top:${i ? '1px solid #e2e4da' : '0'};color:#0c1222;font-size:14px;font-weight:600;text-align:right;vertical-align:top">${esc(v)}</td></tr>`,
    )
    .join('');
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;background:#f5f6f1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0c1222">
<div style="display:none;max-height:0;overflow:hidden">Votre ${esc(res.vehicleName)} vous attend le ${esc(fmtDateTime(res.startUtc))}.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f6f1;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#0c1222;padding:22px 28px">
<span style="font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.5px">illico<span style="color:#d4f53c">shop</span></span>
</td></tr>
<tr><td style="padding:28px 28px 8px">
<p style="margin:0 0 6px;font-size:13px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#5d7a00">Réservation confirmée</p>
<h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;color:#0c1222">Bonjour ${esc(first)}, votre véhicule vous attend.</h1>
<p style="margin:0;font-size:15px;line-height:1.6;color:#33394a">Votre réservation est confirmée par ${esc(a.name)}. Voici le récapitulatif, à garder sous la main.</p>
</td></tr>
<tr><td style="padding:18px 28px 6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f6f1;border-radius:12px;padding:6px 18px">${tr}</table></td></tr>
<tr><td style="padding:18px 28px 4px">
<p style="margin:0 0 8px;font-size:15px;font-weight:700">Le jour du départ, apportez :</p>
<ul style="margin:0;padding-left:20px;font-size:14px;line-height:1.7;color:#33394a">
<li>votre permis de conduire original, en cours de validité ;</li>
<li>une pièce d’identité (carte d’identité ou passeport) ;</li>
<li>la carte bancaire à votre nom, pour la caution si elle n’est pas encore déposée.</li>
</ul></td></tr>
<tr><td style="padding:22px 28px 6px" align="left">
<a href="${esc(track)}" style="display:inline-block;background:#d4f53c;color:#0c1222;text-decoration:none;font-weight:700;font-size:15px;padding:13px 22px;border-radius:10px">Suivre ma réservation</a>
<p style="margin:10px 0 0;font-size:12px;color:#5a6373">Depuis ce lien : régler un éventuel solde, déposer la caution ou ajouter une journée.</p>
</td></tr>
<tr><td style="padding:22px 28px 26px;font-size:13px;line-height:1.6;color:#5a6373;border-top:1px solid #e2e4da">
${contact.length ? `Une question ? ${contact.map(esc).join(' · ')}<br>` : ''}${esc(a.name)} · ${esc(where)}
</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, html, text };
}
