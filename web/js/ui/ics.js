/** Arquivo .ics para salvar a reserva na agenda do celular. */
const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const clean = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/[,;]/g, (c) => '\\' + c).replace(/\r?\n/g, '\\n');

export function reservationIcs({ code, title, venue, address, startsAt, endsAt, guests, offer, now = Date.now() }) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//RADAR//Reservas//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${code}@radar`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(startsAt)}`,
    `DTEND:${stamp(endsAt)}`,
    `SUMMARY:${clean(title + ' · ' + venue)}`,
    `LOCATION:${clean(address ? venue + ', ' + address : venue)}`,
    `DESCRIPTION:${clean(`Reserva ${code} · ${offer} · ${guests} ${guests === 1 ? 'pessoa' : 'pessoas'}. O QR está no app RADAR.`)}`,
    'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', `DESCRIPTION:${clean(title)} em 2 horas`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', ''
  ].join('\r\n');
}
