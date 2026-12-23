# @absolutejs/auth-twilio

Twilio Verify implementation of the `auth/verification-provider` contract from
`@absolutejs/auth`. Twilio owns OTP generation, delivery, fraud evaluation, and
verification status; Absolute Auth owns enrollment, MFA policy, and session
promotion.

This is intentionally separate from `@absolutejs/dispatch-twilio`, which sends
application-authored alerts through Programmable Messaging.

## Install

```sh
bun add @absolutejs/auth @absolutejs/auth-twilio twilio
```

## Usage

```ts
import { auth } from "@absolutejs/auth";
import { createTwilioVerificationProvider } from "@absolutejs/auth-twilio";
import { Twilio } from "twilio";

const client = new Twilio(
  process.env.TWILIO_ACCOUNT_SID!,
  process.env.TWILIO_AUTH_TOKEN!,
);

const authPlugin = await auth({
  // credentials, mfa, stores, providersConfiguration, etc.
  verificationProvider: createTwilioVerificationProvider({
    profile: {
      client,
      verifyServiceSid: process.env.TWILIO_VERIFY_SERVICE_SID!,
    },
    // Must match the token lifetime configured on the Verify Service.
    serviceTokenTtlMs: 10 * 60 * 1000,
  }),
});
```

Optional per-purpose templates keep enrollment and login copy distinct:

```ts
createTwilioVerificationProvider({
  profile: { client, verifyServiceSid },
  serviceTokenTtlMs: 600_000,
  templates: {
    mfa_enrollment: { sms: "HJ...", whatsapp: "HJ..." },
    mfa_challenge: { call: "HJ...", sms: "HJ..." },
  },
});
```

The adapter supports SMS, WhatsApp, and voice-call OTP channels, locale,
rate-limit buckets, and tenant-to-account/Verify-Service routing. Twilio's
Fraud Guard risk check is enabled only for SMS, the channel Twilio supports it
on. By default tags contain only the purpose; `buildTags` is an
explicit opt-in and should never return direct personal data. Unknown Verify
statuses fail closed.

## Boundaries

- `@absolutejs/auth` enforces enrollment state, resend cooldown, failed-attempt
  policy, audit events, and session promotion.
- Twilio Verify generates and checks the code and applies service-level fraud
  and rate-limit policy.
- The configured `serviceTokenTtlMs` is an application assertion because
  Twilio's start response does not expose the service token lifetime.
- Prefer Twilio API keys in production when constructing the SDK client.

## Failures and health

Failures are `VerificationProviderError`s from `@absolutejs/auth`, which
records them for `@absolutejs/auth/health` under `send:sms`: only
`unavailable` counts as the provider failing. Errors about one phone number
are typed so they don't read as an outage: an invalid or non-mobile number,
a landline, or a number Fraud Guard blocks (21211, 21614, 60205, 60410) is
`invalid_destination`, and too many attempts or concurrent requests for one
number (60203, 60212) is `rate_limited`. Bad credentials, a disabled channel
or country, account-wide throttling and anything unknown stay `unavailable`.
A failed check for an expired verification (20404) or too many wrong codes
(60202) is a result, not an error. The Twilio client's own 30-second default
deadline applies; pass `timeout` when creating the client to change it.

## License

Apache-2.0.
