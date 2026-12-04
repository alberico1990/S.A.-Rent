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
    status.textContent = '';
  }

  function draft(channel, event) {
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

  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('submit', event => { event.preventDefault(); draft('email', event); });
  emailLink.addEventListener('click', event => draft('email', event));
  whatsappLink.addEventListener('click', event => draft('whatsapp', event));
  document.getElementById('national-transfer-card')?.addEventListener('click', () => queueMicrotask(update));
  update();
  emailLink.disabled = false;
})();
