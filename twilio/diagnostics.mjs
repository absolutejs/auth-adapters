// Package-owned offline checks. Only static call metadata is inspected.
const targets = [
  {
    from: "@absolutejs/auth-twilio",
    name: "createTwilioVerificationProvider",
    methods: ["cancel", "check", "start"],
  },
];
function inspect(input, { absent, unknown }) {
  function twilio(call, r) {
    const { get, callback, text, object } = r;
    if (call.method) {
      verify(
        r,
        get("to"),
        "E.164 destination",
        (v) => typeof v === "string" && /^\+[1-9]\d{7,14}$/.test(v),
      );
      verify(
        r,
        get("channel"),
        "Verify channel",
        (v) => v === "call" || v === "sms" || v === "whatsapp",
      );
      verify(
        r,
        get("purpose"),
        "Verify purpose",
        (v) =>
          typeof v === "string" &&
          [
            "account_recovery",
            "mfa_challenge",
            "mfa_enrollment",
            "phone_change",
            "phone_signup",
            "step_up",
          ].includes(v),
      );
      text("subject");
      if (call.method !== "start")
        verify(
          r,
          get("reference"),
          "VE verification reference",
          (v) => typeof v === "string" && /^VE[\da-fA-F]{32}$/.test(v),
        );
      if (call.method === "check") text("code");
      return;
    }
    if (object("profile")) {
      verify(
        r,
        get("profile.verifyServiceSid"),
        "VA Verify service SID",
        (v) => typeof v === "string" && /^VA[\da-fA-F]{32}$/.test(v),
      );
      if (object("profile.client"))
        callback("profile.client.verify.v2.services");
    }
    verify(
      r,
      get("serviceTokenTtlMs"),
      "serviceTokenTtlMs (120000–86400000)",
      (v) =>
        typeof v === "number" &&
        Number.isInteger(v) &&
        v >= 120000 &&
        v <= 86400000,
    );
    for (const k of ["buildTags", "resolveProfile"]) callback(k, true);
    if (get("templates") !== absent && object("templates")) {
      const purposes = call.members?.("templates", "registry");
      if (!purposes) r.pending.add("templates");
      for (const purpose of purposes ?? []) {
        const channels = purpose.entries?.("$self");
        if (!channels) r.pending.add("template channels");
        for (const channel of channels ?? [])
          verify(
            r,
            channel.literal("$self"),
            "HJ template SID",
            (v) => typeof v === "string" && /^HJ[\da-fA-F]{32}$/.test(v),
          );
      }
    }
  }
  function verify(r, v, label, test) {
    if (v === unknown) r.pending.add(label);
    else if (!test(v)) r.errors.add("Check " + label);
  }
  twilio(input.call, input);
}
export default {
  contract: 1,
  check(context) {
    if (!context.reviewSource)
      return [
        {
          id: "source",
          label: "auth-twilio diagnostics",
          status: "skip",
          detail: "Use Doctor 0.147.0 or later for package source checks.",
        },
      ];
    return context.reviewSource(targets, inspect);
  },
};
