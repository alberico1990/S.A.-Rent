(() => {
  'use strict';
  const form = document.getElementById('transfer-form');
  if (!form) return;

  const it = document.documentElement.lang === 'it';
  const fields = it
    ? ['tipo-servizio', 'partenza', 'destinazione', 'data-partenza', 'data-ritorno', 'passeggeri', 'bagagli', 'note']
    : ['service-type', 'departure', 'destination', 'departure-date', 'return-date', 'passengers', 'luggage', 'notes'];
  const [service, pickup, destination, departure, returnDate, passengers, luggage, notes] =
    fields.map(name => form.elements.namedItem(name));
  const contact = form.elements.namedItem('quote-contact');
  const returnGroup = document.getElementById(it ? 'ritorno-group' : 'return-group');
  const status = document.getElementById('quote-status');
  const send = document.getElementById('quote-send');
  const privacy = document.getElementById('quote-privacy');
  const endpoint = /^https:\/\/formspree\.io\/f\/[a-z0-9]+$/i.test(form.dataset.endpoint)
    ? form.dataset.endpoint : '';
  let pending = false;
  const emailLink = document.getElementById('quote-email');
  const whatsappLink = document.getElementById('quote-whatsapp');
  const labels = it
    ? ['Servizio', 'Partenza', 'Destinazione', 'Data e ora di partenza', 'Data e ora di ritorno', 'Passeggeri', 'Bagagli', 'Recapito', 'Note']
    : ['Service', 'Pickup', 'Destination', 'Departure date and time', 'Return date and time', 'Passengers', 'Luggage', 'Contact', 'Notes'];
  const subject = it ? 'Richiesta preventivo S.A. Rent' : 'S.A. Rent quote request';
  const selected = field => field.selectedOptions[0]?.textContent.trim() || field.value;
  const roundTrip = () => service.value === (it ? 'andata-ritorno' : 'round-trip');
  const other = () => [pickup, destination].some(field => field.value === (it ? 'altra-localita' : 'other-location'));
  const time = value => value.replace('T', ' ') + (it ? ' (ora italiana)' : ' (Italy local time)');
  const publicEmail = 'info@sarent.it';
  const publicWhatsapp = 'https://wa.me/393406210835';

  function update() {
    const round = roundTrip();
    returnGroup.style.display = round ? 'block' : 'none';
    returnDate.disabled = !round;
    returnDate.required = round;
    returnDate.min = departure.value;
    notes.required = other();

    returnDate.setCustomValidity(round && returnDate.value && departure.value && returnDate.value <= departure.value
      ? (it ? 'Il ritorno deve essere dopo la partenza.' : 'The return must be after departure.') : '');
    notes.setCustomValidity(other() && !notes.value.trim()
      ? (it ? 'Indica la località nelle note.' : 'Enter the location in the notes.') : '');

    const value = contact.value.trim();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    const isPhone = /^\+?[0-9 .()\-]+$/.test(value) && /^\d{6,15}$/.test(value.replace(/\D/g,''));
    contact.setCustomValidity(value && (isEmail || isPhone) ? '' :
      (it ? 'Inserisci un indirizzo email o un numero di telefono valido.' : 'Enter a valid email address or phone number.'));
    whatsappLink.href = publicWhatsapp;
    if (!pending) status.textContent = '';
  }

  function draft(channel, event) {
    if (pending) { event.preventDefault(); return; }
    update();
    if (!form.reportValidity()) {
      event.preventDefault();
      return;
    }
    const values = [selected(service), selected(pickup), selected(destination), time(departure.value),
      roundTrip() ? time(returnDate.value) : '', selected(passengers), selected(luggage),
      contact.value.trim(), notes.value.trim()];
    const body = labels.map((label, index) => values[index] ? label + ': ' + values[index] : '').filter(Boolean).join('\n');
    if (channel === 'email') {
      event.preventDefault();
      window.location.href = 'mailto:' + publicEmail + '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent(body.replace(/\n/g, '\r\n'));
    } else {
      whatsappLink.href = publicWhatsapp + '?text=' + encodeURIComponent(subject + '\n\n' + body);
    }
    status.textContent = it ? 'La richiesta non è ancora inviata. Premi Invia nell’app che hai scelto.'
      : 'Your request has not been sent yet. Press Send in the app you chose.';
  }

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    if (!endpoint) { draft('email', event); return; }
    update();
    if (!form.reportValidity()) return;

    const value = contact.value.trim();
    const trip = {
      language: it ? 'it' : 'en',
      service: selected(service), pickup: selected(pickup), destination: selected(destination),
      departure: departure.value, timezone: 'Europe/Rome',
      passengers: passengers.value, luggage: luggage.value
    };
    if (roundTrip()) trip.return = returnDate.value;
    if (notes.value.trim()) trip.notes = notes.value.trim();
    trip[/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? 'email' : 'phone'] = value;
    trip._subject = subject;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    pending = true;
    send.disabled = emailLink.disabled = true;
    form.setAttribute('aria-busy', 'true');
    status.textContent = it ? 'Invio in corso…' : 'Sending…';
    try {
      const result = await fetch(endpoint, {method: 'POST', credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin',
        headers: {'Accept': 'application/json', 'Content-Type': 'application/json'},
        body: JSON.stringify(trip), signal: controller.signal});
      const data = await result.json();
      if (!result.ok || !data || data.error || (Array.isArray(data.errors) && data.errors.length) ||
          !(data.ok === true || typeof data.next === 'string')) throw new Error('Unconfirmed submission');
      form.reset();
      update();
      status.textContent = it ? 'Richiesta ricevuta dal servizio. Ti risponderemo al recapito indicato.'
        : 'Your request was received. We will reply using the contact details you provided.';
    } catch {
      status.textContent = it ? 'Non ho potuto confermare l’invio. I dati sono ancora nel modulo. Se non ricevi risposta, puoi contattarci via email o WhatsApp.'
        : 'Sending could not be confirmed. Your details are still in the form. If you get no reply, contact us by email or WhatsApp.';
    } finally {
      clearTimeout(timer);
      pending = false;
      send.disabled = emailLink.disabled = false;
      form.removeAttribute('aria-busy');
    }
  }

  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('submit', submit);
  emailLink.addEventListener('click', event => draft('email', event));
  whatsappLink.addEventListener('click', event => draft('whatsapp', event));
  document.getElementById('national-transfer-card')?.addEventListener('click', () => queueMicrotask(update));
  update();
  emailLink.disabled = false;
  if (endpoint) { send.hidden = privacy.hidden = false; send.disabled = false; }
})();
