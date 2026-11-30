'use client';

import { driverRequestAction } from '@/app/(site)/actions';
import { ActionForm, SubmitButton } from './forms';

export function DriverRequestForm({ minDate }: { minDate: string }) {
  return (
    <ActionForm action={driverRequestAction} className="grid gap-4 sm:grid-cols-2" resetOnSuccess>
      <div className="hidden" aria-hidden="true">
        <label>
          Ne pas remplir <input name="site" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div>
        <label className="label" htmlFor="d-name">
          Nom et prénom
        </label>
        <input id="d-name" name="name" className="input" required minLength={2} maxLength={120} autoComplete="name" />
      </div>
      <div>
        <label className="label" htmlFor="d-phone">
          Téléphone
        </label>
        <input id="d-phone" name="phone" type="tel" className="input" required maxLength={30} autoComplete="tel" />
      </div>
      <div>
        <label className="label" htmlFor="d-email">
          E-mail
        </label>
        <input id="d-email" name="email" type="email" className="input" required maxLength={200} autoComplete="email" />
      </div>
      <div>
        <label className="label" htmlFor="d-date">
          Date souhaitée (facultatif)
        </label>
        <input id="d-date" name="date" type="date" min={minDate} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="d-from">
          Lieu de départ
        </label>
        <input id="d-from" name="from" className="input" maxLength={200} />
      </div>
      <div>
        <label className="label" htmlFor="d-to">
          Lieu d’arrivée
        </label>
        <input id="d-to" name="to" className="input" maxLength={200} />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="d-need">
          Votre besoin
        </label>
        <textarea id="d-need" name="need" rows={5} className="input" required minLength={10} maxLength={2000} placeholder="Ce qu’il faut transporter, volume approximatif, contraintes d’accès…" />
      </div>
      <div className="sm:col-span-2">
        <SubmitButton className="btn btn-primary btn-lg">Envoyer ma demande</SubmitButton>
      </div>
    </ActionForm>
  );
}
