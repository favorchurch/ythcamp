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

  // Live availability (and price, when the events system reports one) from the events system.
  const api = form.dataset.api;
  rows.forEach((row) => {
    fetch(api + row.dataset.ticketId, { mode: 'cors' })
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((ticket) => {
        // The events feed can report ₱0 for a WooCommerce ticket even though the events page charges for it
        // (the Full ticket does), so its price is only used when it's above zero; otherwise the HTML price stays.
        const value = Number(ticket.cost_details && ticket.cost_details.values && ticket.cost_details.values[0]);
        if (value > 0) {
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

/* Header (same behaviour as favor.church): campus picker dropdown + MENU panel */
(() => {
  const campus = document.getElementById('fc-campus');
  if (campus) {
    const btn = campus.querySelector('.fc-campus__btn');
    const setCampus = (open) => {
      campus.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
    };
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      setCampus(!campus.classList.contains('is-open'));
    });
    document.addEventListener('click', (event) => {
      if (!campus.contains(event.target)) setCampus(false);
    });
    campus.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && campus.classList.contains('is-open')) {
        setCampus(false);
        btn.focus();
      }
    });
    campus.addEventListener('focusout', (event) => {
      if (!campus.contains(event.relatedTarget)) setCampus(false);
    });
  }

  const menu = document.getElementById('fc-menu');
  const opener = document.querySelector('.fc-menu-btn');
  if (!menu || !opener) return;
  const panel = menu.querySelector('.fc-menu__panel');
  const closeBtn = menu.querySelector('.fc-menu__close');
  const focusables = () => [...panel.querySelectorAll('a[href], button')];

  const setMenu = (open) => {
    menu.classList.toggle('is-open', open);
    opener.setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('fc-lock', open);
    if (open) {
      closeBtn.focus({ preventScroll: true });
    } else {
      opener.focus({ preventScroll: true });
    }
  };

  opener.addEventListener('click', () => setMenu(true));
  menu.querySelectorAll('[data-menu-close]').forEach((el) => el.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (event) => {
    if (!menu.classList.contains('is-open')) return;
    if (event.key === 'Escape') {
      setMenu(false);
    } else if (event.key === 'Tab') {
      // keep keyboard focus inside the open panel
      const items = focusables();
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
})();

/* Footer: keep the copyright year current */
document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });

/* "We believe…" moving background: plays only while it's on screen (saves data and battery),
   and stays a still for visitors whose device asks for reduced motion. */
(() => {
  const video = document.querySelector('.believe-video');
  if (!video) return;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let onScreen = false;

  const update = () => {
    if (onScreen && !reduceMotion.matches) {
      const playing = video.play();
      // If the browser refuses (e.g. iPhone Low Power Mode), the still image simply stays.
      if (playing && playing.catch) playing.catch(() => {});
    } else {
      video.pause();
    }
  };

  video.addEventListener('playing', () => video.classList.add('is-playing'), { once: true });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      update();
    }, { rootMargin: '25% 0px' }).observe(video);
  } else {
    onScreen = true;
    update();
  }

  if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', update);
})();

/* YouTube only plays embedded videos when it can see which website they're on. A page opened straight
   from a file on your computer (or inside an app preview) can't tell it, so the player shows
   "Error 153". There, swap the player for the video's thumbnail, which opens the video on YouTube.
   On the live site nothing changes. */
(() => {
  const frame = document.querySelector('.video-embed iframe');
  if (!frame) return;
  const hasWebAddress = /^https?:$/.test(location.protocol) && location.origin !== 'null';
  const id = ((frame.getAttribute('src') || '').match(/\/embed\/([\w-]{11})/) || [])[1];
  if (hasWebAddress || !id) return;

  const link = document.createElement('a');
  link.className = 'video-fallback';
  link.href = `https://www.youtube.com/watch?v=${id}`;
  link.target = '_blank';
  link.rel = 'noopener';
  link.setAttribute('aria-label', `${frame.title || 'Video'} (opens on YouTube)`);

  // Full-size thumbnail if the video has one (YouTube sends a tiny placeholder when it doesn't).
  const thumb = document.createElement('img');
  thumb.alt = '';
  const useSmaller = () => {
    if (thumb.dataset.retried) return;
    thumb.dataset.retried = '1';
    thumb.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  };
  thumb.addEventListener('load', () => { if (thumb.naturalWidth <= 120) useSmaller(); });
  thumb.addEventListener('error', useSmaller);
  thumb.src = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;

  link.append(thumb);
  link.insertAdjacentHTML('beforeend',
    '<span class="video-fallback__play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z"/></svg></span>' +
    '<span class="video-fallback__label" aria-hidden="true">Watch on YouTube \u2197</span>');
  frame.replaceWith(link);
})();
