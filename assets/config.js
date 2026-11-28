// Filled in after the Gumroad product exists and a counter account exists.
// Empty gumroadUrl / productId = paid tier hidden ("coming soon"). Sales stay off until Lex clears the name.
// productId is the Gumroad product ID shown in the product's License key settings (not a secret).
// COUNTER_ENDPOINT: leave as COUNTER_TODO so nothing is sent. After a GoatCounter site exists, set this
// to https://CODE.goatcounter.com/count and add that origin to CSP connect-src and img-src
// (see NOTES.md). Only the event name (scan or pro-click) is sent.
window.PE_CONFIG = { gumroadUrl: "", productId: "", COUNTER_ENDPOINT: "https://plate-estimate.goatcounter.com/count" };
