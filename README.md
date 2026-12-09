# Sufra_Shop
Develop Branch For Development and Maintenance

---

## Email Domain DNS Setup (`sufra.site`)

Sufra uses two dedicated sender addresses via Resend while keeping `ceo@sufra.site` unchanged:

- **Transactional (`support@sufra.site`)**: Order confirmations, status updates, email verification codes, password resets (`Reply-To: support@sufra.site`, routed to the shared support inbox).
- **Marketing (`hello@sufra.site`)**: Campaigns and promotional blasts (with one-click HMAC `List-Unsubscribe` header + body link).

### Required DNS Records on `sufra.site`

| Type | Host / Name | Value / Target | Purpose |
| :--- | :--- | :--- | :--- |
| `TXT` | `@` (or `send` per Resend verified domain) | `v=spf1 include:amazonses.com include:_spf.resend.com ~all` (append alongside your existing Google Workspace / Zoho SPF `include:` — never duplicate `v=spf1`) | **SPF**: Authorize Resend sending servers alongside `ceo@sufra.site` mailbox provider |
| `TXT` | `resend._domainkey` | *(Exact 2048-bit RSA public key provided by Resend Dashboard -> Domains -> sufra.site)* | **DKIM**: Cryptographic signing for `support@sufra.site` and `hello@sufra.site` |
| `MX` | `send` | `feedback-smtp.us-east-1.amazonses.com` (Priority `10`, per Resend domain settings) | **Return-Path / Bounce Handling** |
| `TXT` | `_dmarc` | `v=DMARC1; p=quarantine; pct=100; adkim=r; aspf=r; rua=mailto:support@sufra.site; ruf=mailto:support@sufra.site` | **DMARC**: Aggregate/forensic reporting without dropping transactional mail (`p=none` initially while verifying, then `p=quarantine`) |
| `MX` | `@` | Keep existing inbound MX records for `@sufra.site` so replies to `support@sufra.site` and `hello@sufra.site` deliver directly into the shared team inbox | **Inbound Mail & Reply-To Delivery** |

### Environment Variables

```env
RESEND_API_KEY="re_..."
RESEND_FROM_TRANSACTIONAL="support@sufra.site"
RESEND_REPLY_TO="support@sufra.site"
RESEND_FROM_MARKETING="hello@sufra.site"
```

Default sender names, reply-to, and verification flags are also editable live in `/admin/settings` (`AppSettings`).
