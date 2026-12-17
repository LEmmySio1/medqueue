const escapeHtml = (value: unknown) =>
    String(value ?? 'Not recorded')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');

/** Produces the per-visit PDF used by protected care-timeline cards. */
export function careTimelineReport(data: Record<string, unknown>): string {
    const item = (label: string, value: unknown) => `<dt>${label}</dt><dd>${escapeHtml(value)}</dd>`;
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>body{font:13px Arial,sans-serif;color:#163a3f}header{border-bottom:3px solid #0f766e;padding-bottom:16px}h1{margin:8px 0;font-size:25px}.eyebrow{font-size:10px;font-weight:bold;letter-spacing:1.6px;text-transform:uppercase;color:#0f766e}.meta{color:#475569}dl{display:grid;grid-template-columns:155px 1fr;gap:0;margin-top:22px;border:1px solid #dbe4e8}dt,dd{margin:0;padding:10px;border-bottom:1px solid #dbe4e8}dt{font-weight:bold;background:#f0fdfa}dd{white-space:pre-wrap}.outcome{margin-top:20px;padding:14px;border:1px solid #cbd5e1;border-radius:6px}.label{font-size:10px;font-weight:bold;text-transform:uppercase;color:#0f766e}footer{position:fixed;bottom:0;font-size:9px;color:#64748b}</style></head><body><header><div class="eyebrow">MedQueue Flow · Authorized care record</div><h1>Care timeline visit report</h1><div class="meta">Generated ${escapeHtml(new Date().toLocaleString('en-PH', { timeZone: 'Asia/Manila' }))}</div></header><dl>${item('Patient', data.patientName)}${item('Reference', data.referenceCode)}${item('Appointment date', data.appointmentDate)}${item('Appointment time', data.appointmentTime)}${item('Status', data.status)}${item('Facility', data.facilityName)}${item('Doctor', `Dr. ${data.doctorName ?? ''}`)}${item('Specialization', data.specialization)}</dl><section class="outcome"><p class="label">Outcome information</p><p><strong>Diagnosis</strong><br>${escapeHtml(data.diagnosis)}</p><p><strong>Prescription</strong><br>${escapeHtml(data.prescription)}</p></section><footer>Private and confidential · Authorized access only</footer></body></html>`;
}
