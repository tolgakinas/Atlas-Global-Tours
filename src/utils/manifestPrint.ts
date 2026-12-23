import type { Booking, Departure } from '../context/AuthContext';
import { resolveTourCode } from './bookingReference';

export interface PrintManifestResult {
  mode: 'printed' | 'downloaded';
  filename: string;
}

function escapeHtml(value: unknown): string {
  const str = value == null ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeFilenameSegment(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'manifest'
  );
}

const MANIFEST_STYLES = `
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    margin: 0;
    padding: 24px;
    font-size: 12px;
    line-height: 1.45;
  }
  .toolbar {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-bottom: 18px;
    padding-bottom: 12px;
    border-bottom: 1px solid #e2e8f0;
  }
  .toolbar button {
    background: #0f172a;
    color: #ffffff;
    border: none;
    border-radius: 6px;
    padding: 8px 14px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    border-bottom: 2px solid #0f172a;
    padding-bottom: 14px;
    margin-bottom: 18px;
  }
  .brand {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #475569;
  }
  h1 {
    margin: 4px 0 0;
    font-size: 20px;
    font-weight: 700;
    color: #0f172a;
  }
  .meta-right {
    text-align: right;
    font-size: 11px;
    color: #475569;
  }
  .meta-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 12px 14px;
    margin-bottom: 18px;
  }
  .meta-label {
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #64748b;
    display: block;
    margin-bottom: 2px;
  }
  .meta-value {
    font-size: 12px;
    font-weight: 600;
    color: #0f172a;
  }
  .mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }
  h2 {
    font-size: 13px;
    font-weight: 700;
    margin: 0 0 10px;
    color: #0f172a;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    border: 1px solid #cbd5e1;
  }
  th, td {
    text-align: left;
    vertical-align: top;
    padding: 8px 10px;
    border-bottom: 1px solid #e2e8f0;
    font-size: 11px;
  }
  th {
    background: #f1f5f9;
    font-weight: 700;
    color: #334155;
    text-transform: uppercase;
    font-size: 10px;
    letter-spacing: 0.04em;
  }
  .sub {
    color: #475569;
    font-size: 10.5px;
    margin-top: 3px;
  }
  .alert {
    color: #92400e;
    font-weight: 600;
  }
  .empty {
    border: 1px dashed #cbd5e1;
    border-radius: 8px;
    padding: 20px;
    text-align: center;
    color: #64748b;
  }
  .footer {
    margin-top: 22px;
    padding-top: 10px;
    border-top: 1px solid #e2e8f0;
    display: flex;
    justify-content: space-between;
    font-size: 10px;
    color: #64748b;
  }
  @media print {
    body { padding: 0; }
    .toolbar { display: none !important; }
  }
`;

export function buildDepartureManifestHtml(
  departure: Departure,
  travelers: Booking[]
): string {
  const tourCode = departure.tourCode || resolveTourCode(departure);
  const totalPax = travelers.reduce((sum, b) => sum + b.guests, 0);
  const generatedAt = new Date().toLocaleString();

  const rowsHtml = travelers
    .map((b) => {
      const paxLines =
        b.travellers && b.travellers.length > 0
          ? b.travellers
              .map(
                (pax, idx) =>
                  `<div class="sub">${idx + 1}. ${escapeHtml(pax.fullName)} · PP: <span class="mono">${escapeHtml(
                    pax.passportNumber || 'Not given'
                  )}</span> (Exp ${escapeHtml(pax.passportExpiry || 'not given')})${
                    pax.insuranceProvider
                      ? ` · Ins: ${escapeHtml(pax.insuranceProvider)} #${escapeHtml(
                          pax.insurancePolicyNumber || ''
                        )}`
                      : ''
                  }</div>`
              )
              .join('')
          : b.advisorDetails?.clients && b.advisorDetails.clients.length > 0
            ? b.advisorDetails.clients
                .map(
                  (c, idx) =>
                    `<div class="sub">${idx + 1}. ${escapeHtml(
                      `${c.firstName} ${c.middleName ? `${c.middleName} ` : ''}${c.lastName}`
                    )} · PP: <span class="mono">${escapeHtml(c.passportNumber || 'Not given')}</span> (Exp ${escapeHtml(
                      c.passportExpiry || 'not given'
                    )})</div>`
                )
                .join('')
            : '';

      const flightHtml = b.flightDetails?.arrival?.airlineFlightNumber
        ? `<div class="sub"><strong>Arrival:</strong> ${escapeHtml(
            b.flightDetails.arrival.airlineFlightNumber
          )} ${escapeHtml(b.flightDetails.arrival.date)} ${escapeHtml(b.flightDetails.arrival.time)}</div>`
        : '';

      const emergency = b.emergencyContactName
        ? `${escapeHtml(b.emergencyContactName)} (${escapeHtml(b.emergencyContactPhone || '')})`
        : 'Not given';

      return `
        <tr>
          <td class="mono"><strong>${escapeHtml(b.reference)}</strong></td>
          <td>
            <strong>${escapeHtml(b.leadName)}</strong>
            ${
              b.isAdvisorBooking && b.advisorDetails?.agencyName
                ? `<div class="sub">Agency: ${escapeHtml(b.advisorDetails.agencyName)}</div>`
                : ''
            }
            ${paxLines}
            ${flightHtml}
          </td>
          <td class="mono">${escapeHtml(b.leadPhone || b.leadEmail)}</td>
          <td class="mono">${escapeHtml(b.guests)} pax</td>
          <td>${escapeHtml(b.dietaryNotes || b.specialRequests || 'Not given')}</td>
          <td>${emergency}</td>
        </tr>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Departure Manifest — ${escapeHtml(tourCode)} (${escapeHtml(departure.startDate)})</title>
  <style>${MANIFEST_STYLES}</style>
</head>
<body>
  <div class="toolbar">
    <button type="button" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="header">
    <div>
      <div class="brand">Atlas Global Tours · Official Operations Dispatch</div>
      <h1>Departure Passenger Manifest</h1>
    </div>
    <div class="meta-right">
      <div class="mono"><strong>${escapeHtml(tourCode)}</strong></div>
      <div>Generated: ${escapeHtml(generatedAt)}</div>
    </div>
  </div>

  <div class="meta-grid">
    <div>
      <span class="meta-label">Tour Expedition</span>
      <span class="meta-value">${escapeHtml(departure.tourTitle)}</span>
    </div>
    <div>
      <span class="meta-label">Departure Dates</span>
      <span class="meta-value mono">${escapeHtml(departure.startDate)} → ${escapeHtml(departure.endDate)}</span>
    </div>
    <div>
      <span class="meta-label">Lead Guide</span>
      <span class="meta-value">${escapeHtml(departure.assignedGuide || 'TBA')}</span>
    </div>
    <div>
      <span class="meta-label">Vehicle / Transport</span>
      <span class="meta-value">${escapeHtml(departure.driverVehicle || 'TBA')}</span>
    </div>
  </div>

  <h2>Confirmed Passengers (${totalPax} pax / ${escapeHtml(departure.capacity)} max)</h2>

  ${
    travelers.length > 0
      ? `<table>
          <thead>
            <tr>
              <th>Reference</th>
              <th>Lead Traveler & Passports</th>
              <th>Contact</th>
              <th>Guests</th>
              <th>Dietary & Special Requests</th>
              <th>Emergency Contact</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>`
      : `<div class="empty">No confirmed bookings on this departure yet. Scheduled seats available: ${escapeHtml(
          departure.capacity
        )}.</div>`
  }

  ${
    departure.notes
      ? `<div style="margin-top:14px;"><strong>Operations Notes:</strong> ${escapeHtml(departure.notes)}</div>`
      : ''
  }

  <div class="footer">
    <span>Atlas Global Tours · Field Operations Manifest (No Financial Figures)</span>
    <span>Status: ${escapeHtml(departure.status.replace('_', ' ').toUpperCase())}</span>
  </div>
</body>
</html>`;
}

export function buildBookingManifestHtml(booking: Booking, isDayTour: boolean): string {
  const tourCode = booking.tourCode || resolveTourCode(booking);
  const generatedAt = new Date().toLocaleString();
  const advisorClients = booking.advisorDetails?.clients || [];
  const directTravellers = booking.travellers || [];

  let bodyTableHtml = '';

  if (advisorClients.length > 0) {
    const rows = advisorClients
      .map(
        (c, idx) => `
      <tr>
        <td>
          <strong>${idx + 1}. ${escapeHtml(
            `${c.firstName} ${c.middleName ? `${c.middleName} ` : ''}${c.lastName}`
          )}</strong>
          ${c.phone ? `<div class="sub mono">${escapeHtml(c.phone)}</div>` : ''}
          ${c.email ? `<div class="sub">${escapeHtml(c.email)}</div>` : ''}
        </td>
        <td>
          <span class="mono">${escapeHtml(c.dob || 'Not given')}</span>
          <div class="sub">${escapeHtml(c.gender || 'Not given')}</div>
        </td>
        <td>
          <strong class="mono">${escapeHtml(c.passportNumber || 'Not given')}</strong>
          <div class="sub">Exp: ${escapeHtml(c.passportExpiry || 'not given')} (${escapeHtml(
            c.passportCountry || 'country not given'
          )})</div>
        </td>
        <td>${isDayTour ? 'Day Excursion (No Rooming)' : escapeHtml(c.roomPreference || 'Double')}</td>
        <td class="alert">${escapeHtml(c.dietaryRequirements || 'Not given')}</td>
        <td>${escapeHtml(c.medicalConditions || 'Not given')}</td>
      </tr>
    `
      )
      .join('');

    bodyTableHtml = `<table>
      <thead>
        <tr>
          <th>Passenger</th>
          <th>DOB & Gender</th>
          <th>Passport & Expiry</th>
          <th>Rooming</th>
          <th>Dietary Notes</th>
          <th>Medical Notes</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
  } else if (directTravellers.length > 0) {
    const rows = directTravellers
      .map(
        (t, idx) => `
      <tr>
        <td>
          <strong>${idx + 1}. ${escapeHtml(t.fullName)}</strong>
          ${t.phone ? `<div class="sub mono">${escapeHtml(t.phone)}</div>` : ''}
        </td>
        <td class="mono">${escapeHtml(t.dateOfBirth || 'Not given')}</td>
        <td>
          <strong class="mono">${escapeHtml(t.passportNumber || 'Not given')}</strong>
          <div class="sub">Exp: ${escapeHtml(t.passportExpiry || 'not given')} (${escapeHtml(
            t.nationality || 'Intl'
          )})</div>
        </td>
        <td class="alert">${escapeHtml(t.dietaryNotes || booking.dietaryNotes || 'Not given')}</td>
        <td>${
          t.insuranceProvider
            ? `${escapeHtml(t.insuranceProvider)} #${escapeHtml(t.insurancePolicyNumber || '')}`
            : 'Not given'
        }</td>
        <td>${
          t.nextOfKinName
            ? `${escapeHtml(t.nextOfKinName)} (${escapeHtml(t.nextOfKinPhone || '')})`
            : 'Not given'
        }</td>
      </tr>
    `
      )
      .join('');

    bodyTableHtml = `<table>
      <thead>
        <tr>
          <th>Passenger</th>
          <th>DOB</th>
          <th>Passport & Expiry</th>
          <th>Dietary Notes</th>
          <th>Insurance</th>
          <th>Emergency Contact</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
  } else {
    bodyTableHtml = `<table>
      <thead>
        <tr>
          <th>Lead Traveler</th>
          <th>Contact</th>
          <th>Guests</th>
          <th>Dietary Notes</th>
          <th>Special Requests</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>${escapeHtml(booking.leadName)}</strong></td>
          <td>${escapeHtml(booking.leadEmail)} · <span class="mono">${escapeHtml(booking.leadPhone)}</span></td>
          <td class="mono">${escapeHtml(booking.guests)} pax</td>
          <td class="alert">${escapeHtml(booking.dietaryNotes || 'Not given')}</td>
          <td>${escapeHtml(booking.specialRequests || 'None')}</td>
        </tr>
      </tbody>
    </table>`;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Passenger Manifest — ${escapeHtml(booking.reference)}</title>
  <style>${MANIFEST_STYLES}</style>
</head>
<body>
  <div class="toolbar">
    <button type="button" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="header">
    <div>
      <div class="brand">Atlas Global Tours · Official Traveler Manifest</div>
      <h1>Passenger Manifest — Ref #${escapeHtml(booking.reference)}</h1>
    </div>
    <div class="meta-right">
      <div class="mono"><strong>${escapeHtml(tourCode)}</strong></div>
      <div>Generated: ${escapeHtml(generatedAt)}</div>
    </div>
  </div>

  <div class="meta-grid">
    <div>
      <span class="meta-label">Tour Expedition</span>
      <span class="meta-value">${escapeHtml(booking.tourTitle)}</span>
    </div>
    <div>
      <span class="meta-label">Departure Date</span>
      <span class="meta-value mono">${escapeHtml(booking.departureDate)}</span>
    </div>
    <div>
      <span class="meta-label">Party Size</span>
      <span class="meta-value mono">${escapeHtml(booking.guests)} pax · ${
        isDayTour ? 'Day Excursion' : 'Multi-Day Lodging'
      }</span>
    </div>
    <div>
      <span class="meta-label">Channel / Agency</span>
      <span class="meta-value">${escapeHtml(
        booking.isAdvisorBooking && booking.advisorDetails?.agencyName
          ? booking.advisorDetails.agencyName
          : 'Direct Booking'
      )}</span>
    </div>
  </div>

  <h2>Passenger Credentials & Field Notes</h2>
  ${bodyTableHtml}

  <div class="footer">
    <span>Atlas Global Tours · Official Passenger Manifest (Price-Free)</span>
    <span>Booking Status: ${escapeHtml(booking.status.toUpperCase())}</span>
  </div>
</body>
</html>`;
}

export function downloadManifestHtml(html: string, filename: string): void {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  window.setTimeout(() => {
    anchor.remove();
    URL.revokeObjectURL(url);
  }, 1500);
}

/**
 * Prints an isolated, clean A4 HTML document via a hidden iframe.
 * If the host iframe sandbox blocks `print()`, automatically falls back to
 * downloading the print-ready HTML document so the user always gets an immediate action.
 */
export function printHtmlDocument(html: string, filename: string): Promise<PrintManifestResult> {
  return new Promise((resolve) => {
    let settled = false;
    let printTriggered = false;

    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '1px';
    iframe.style.height = '1px';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';

    const cleanup = () => {
      window.setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 1500);
    };

    const finish = (mode: 'printed' | 'downloaded') => {
      if (settled) return;
      settled = true;
      if (mode === 'downloaded') {
        downloadManifestHtml(html, filename);
      }
      cleanup();
      resolve({ mode, filename });
    };

    iframe.onload = () => {
      try {
        const win = iframe.contentWindow;
        if (!win) {
          finish('downloaded');
          return;
        }

        win.addEventListener('beforeprint', () => {
          printTriggered = true;
        });
        win.addEventListener('afterprint', () => {
          finish('printed');
        });

        win.focus();
        win.print();

        if (printTriggered) {
          finish('printed');
          return;
        }

        // Wait briefly for browsers that fire beforeprint asynchronously;
        // if still not triggered (e.g. sandboxed preview iframe blocking print()),
        // automatically download the printable manifest file.
        window.setTimeout(() => {
          finish(printTriggered ? 'printed' : 'downloaded');
        }, 350);
      } catch {
        finish('downloaded');
      }
    };

    iframe.srcdoc = html;
    document.body.appendChild(iframe);
  });
}

export function printDepartureManifest(
  departure: Departure,
  travelers: Booking[]
): Promise<PrintManifestResult> {
  const code = sanitizeFilenameSegment(departure.tourCode || resolveTourCode(departure));
  const date = sanitizeFilenameSegment(departure.startDate || 'date');
  const filename = `manifest-${code}-${date}.html`;
  const html = buildDepartureManifestHtml(departure, travelers);
  return printHtmlDocument(html, filename);
}

export function downloadDepartureManifest(departure: Departure, travelers: Booking[]): string {
  const code = sanitizeFilenameSegment(departure.tourCode || resolveTourCode(departure));
  const date = sanitizeFilenameSegment(departure.startDate || 'date');
  const filename = `manifest-${code}-${date}.html`;
  const html = buildDepartureManifestHtml(departure, travelers);
  downloadManifestHtml(html, filename);
  return filename;
}

export function printBookingManifest(
  booking: Booking,
  isDayTour: boolean
): Promise<PrintManifestResult> {
  const ref = sanitizeFilenameSegment(booking.reference || 'booking');
  const filename = `manifest-${ref}.html`;
  const html = buildBookingManifestHtml(booking, isDayTour);
  return printHtmlDocument(html, filename);
}

export function downloadBookingManifest(booking: Booking, isDayTour: boolean): string {
  const ref = sanitizeFilenameSegment(booking.reference || 'booking');
  const filename = `manifest-${ref}.html`;
  const html = buildBookingManifestHtml(booking, isDayTour);
  downloadManifestHtml(html, filename);
  return filename;
}
