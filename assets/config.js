// Empty gumroadUrl / productId = paid tier hidden ("coming soon"). Sales stay off until Lex clears the name.
// productId is the Gumroad product ID shown in the product's License key settings (not a secret).
// COUNTER_ENDPOINT is the live GoatCounter URL (https://plate-estimate.goatcounter.com/count).
// Pings send only the event name (scan or pro-click) as ?p=EVENT&e=true. The origin is in CSP connect-src
// (see NOTES.md). Leave the value empty or set it to COUNTER_TODO to send nothing.
window.PE_CONFIG = { gumroadUrl: "", productId: "", COUNTER_ENDPOINT: "https://plate-estimate.goatcounter.com/count" };
