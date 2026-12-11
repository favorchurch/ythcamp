/* YTH Camp 2027 | site behaviour */

// Photo slots: if an image file goes missing, show a neutral striped box instead of a broken image.
document.querySelectorAll('.ph img').forEach((img) => {
  const slot = img.closest('.ph');
  const markEmpty = () => slot.classList.add('is-empty');
  if (img.complete && img.naturalWidth === 0) markEmpty();
  img.addEventListener('error', markEmpty);
  img.addEventListener('load', () => slot.classList.remove('is-empty'));
});

// Marquees: duplicate the logos once so the loop is seamless.
document.querySelectorAll('.marquee-track').forEach((track) => {
  Array.from(track.children).forEach((item) => track.appendChild(item.cloneNode(true)));
});

/* ------------------------------------------------------------------
   Tickets: this box is the front end, events.favor.church is the backend.
   - Prices and availability load live from the Event Tickets REST API.
   - "Get tickets" posts the chosen quantities to the events site exactly the
     way its own ticket form does, so parents continue there with attendee
     details and checkout.
   ------------------------------------------------------------------ */
(() => {
  const form = document.getElementById('ticket-form');
  if (!form) return;

  const MAX_PER_TICKET = 10;
  const note = document.getElementById('ticket-note');
  const submitBtn = document.getElementById('get-tickets');
  const rows = Array.from(form.querySelectorAll('.ticket-row'));
  const counts = new Map(rows.map((row) => [row, 0]));

  const peso = (value) => '₱' + Number(value).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const total = () => Array.from(counts.values()).reduce((a, b) => a + b, 0);

  function render(row) {
    const count = counts.get(row);
    const soldOut = row.classList.contains('is-sold-out');
    row.querySelector('.step-count').textContent = String(count);
    row.querySelector('[data-step="-1"]').disabled = count === 0;
    row.querySelector('[data-step="1"]').disabled = soldOut || count >= MAX_PER_TICKET;
  }

  rows.forEach((row) => {
    row.querySelectorAll('.step-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = counts.get(row) + Number(btn.dataset.step);
        counts.set(row, Math.min(MAX_PER_TICKET, Math.max(0, next)));
        render(row);
        if (total() > 0) note.textContent = '';
      });
    });
    render(row);
  });

  // Live prices + availability from the events system (falls back to the amounts in the HTML).
  const api = form.dataset.api;
  rows.forEach((row) => {
    fetch(api + row.dataset.ticketId, { mode: 'cors' })
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((ticket) => {
        const value = ticket.cost_details && ticket.cost_details.values && ticket.cost_details.values[0];
        if (value !== undefined && !Number.isNaN(Number(value))) {
          row.querySelector('.ticket-price').textContent = peso(value);
        }
        // Sold out only when the system says so. (Note: "on_sale" in this API means
        // "has a discounted sale price", not "can be bought", so it is ignored here.)
        const left = ticket.capacity_details && ticket.capacity_details.available; // -1 = unlimited
        if (ticket.is_available === false || left === 0) {
          row.classList.add('is-sold-out');
          row.querySelector('.ticket-price').textContent = 'Sold out';
          counts.set(row, 0);
          render(row);
        }
      })
      .catch(() => { /* keep the fallback prices */ });
  });

  // Hand the selection to the events site (same payload its own "Get Tickets" button sends).
  form.addEventListener('submit', (event) => {
    if (total() === 0) {
      event.preventDefault();
      note.textContent = 'Choose at least one ticket first.';
      return;
    }
    const tickets = rows.map((row) => ({
      ticket_id: Number(row.dataset.ticketId),
      quantity: String(counts.get(row)),
      optout: '1',
    }));
    form.elements.tribe_tickets_ar_data.value = JSON.stringify({
      tribe_tickets_provider: 'woo',
      tribe_tickets_tickets: tickets,
      tribe_tickets_meta: {},
      tribe_tickets_post_id: Number(form.dataset.postId),
    });
    submitBtn.classList.add('is-loading');
    submitBtn.textContent = 'One moment…';
  });

  // Coming back with the browser's Back button: reset the button.
  window.addEventListener('pageshow', () => {
    submitBtn.classList.remove('is-loading');
    submitBtn.textContent = 'Get tickets';
  });
})();
