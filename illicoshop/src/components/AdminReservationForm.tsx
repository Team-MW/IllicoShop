'use client';

import { useEffect, useState } from 'react';
import { createReservationAdminAction } from '@/app/admin/actions';
import { ActionForm, SubmitButton } from './forms';

export function AdminReservationForm({ vehicles, options, debut, fin }: { vehicles: { id: string; label: string }[]; options: { id: string; label: string }[]; debut: string; fin: string }) {
  const [idem, setIdem] = useState('');
  useEffect(() => setIdem(crypto.randomUUID()), []);
  return (
    <ActionForm action={createReservationAdminAction} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="idem" value={idem} />
      <div className="sm:col-span-2">
        <label className="label" htmlFor="vehicleId">
          Véhicule (publiés et tarifés uniquement)
        </label>
        <select id="vehicleId" name="vehicleId" className="input" required>
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="debut">
          Départ (heure de Paris)
        </label>
        <input id="debut" name="debut" type="datetime-local" className="input" required defaultValue={debut} />
      </div>
      <div>
        <label className="label" htmlFor="fin">
          Retour
        </label>
        <input id="fin" name="fin" type="datetime-local" className="input" required defaultValue={fin} />
      </div>
      {options.length > 0 && (
        <fieldset className="sm:col-span-2">
          <legend className="label">Options</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {options.map((o) => (
              <label key={o.id} className="flex items-center gap-2">
                <input type="checkbox" name="options" value={o.id} className="size-4 accent-ink" /> {o.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div>
        <label className="label" htmlFor="name">
          Nom du client
        </label>
        <input id="name" name="name" className="input" required />
      </div>
      <div>
        <label className="label" htmlFor="phone">
          Téléphone
        </label>
        <input id="phone" name="phone" type="tel" className="input" required />
      </div>
      <div>
        <label className="label" htmlFor="email">
          E-mail
        </label>
        <input id="email" name="email" type="email" className="input" required />
      </div>
      <div>
        <label className="label" htmlFor="license">
          N° de permis (facultatif ici)
        </label>
        <input id="license" name="license" className="input" />
      </div>
      <div className="sm:col-span-2">
        <SubmitButton className="btn btn-primary">Créer la réservation (confirmée)</SubmitButton>
      </div>
    </ActionForm>
  );
}
