# Certificate generation

## Templates

Upload PNG or JPG (checked by extension, declared MIME, magic bytes, size ≤ 4 MB, 600–6000 px per side).
The visual editor stores geometry in pixels of the **original** image, never viewport pixels.

`configuration` (validated by Zod, `src/lib/certificates/template-config.ts`):

```json
{
  "version": 1,
  "fields": [
    { "id": "participantName", "type": "participantName",
      "x": 420, "y": 620, "width": 900, "height": 140,
      "fontFamily": "Montserrat", "fontSize": 52, "fontWeight": 700, "fontStyle": "normal",
      "color": "#000000", "letterSpacing": 0,
      "horizontalAlign": "center", "verticalAlign": "center",
      "autoFit": true, "minFontSize": 24, "maxFontSize": 72 }
  ],
  "qr": { "enabled": true, "x": 1700, "y": 1100, "size": 160 }
}
```

Field types: `participantName`, `eventName`, `eventDate`, `certificateId`, `organization`. Adding a type means
adding it to `FIELD_TYPES` and supplying its value in `generateCertificate`.

Auto-fit (`fit.ts`) is shared by the editor preview and the PDF renderer: start at the configured size clamped to
`[min, max]` and shrink until the text fits the box, never below the minimum.

## Eligibility

`checkCertificateEligibility({ participantId, eventId })`: participant exists AND registered AND attendance
`PRESENT` AND `certificateEnabled` AND a template is set.

## Generation (`generateCertificate`)

1. Participant comes from the verified session. Eligibility is re-checked on the server.
2. If a certificate exists for `(eventId, participantId, type)`, return it (even if revoked).
3. Allocate an ID from an atomic counter: `CERT-{CODE}-{YEAR}-{000001}`.
4. Render the PDF with pdf-lib and bundled fonts (`src/assets/fonts`, Inter, Montserrat, Poppins, Roboto in 400 and 700).
5. Upload to `certificates/{eventId}/{certificateId}.pdf`, then insert in a transaction with an audit entry.
6. On a unique-constraint race the loser deletes its file and returns the winner's certificate.

Fonts have Regular and Bold only; other weights map to the nearest. Characters outside the bundled Latin set are
dropped from the rendered name rather than failing generation.

## Verification and revocation

`/verify/{certificateId}` shows participant name, event, type, issue date and ID only. Revoked certificates stay in
the database, show "Certificate Revoked", and can no longer be downloaded. The QR code on each certificate links to
this page.
