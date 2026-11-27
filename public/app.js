// Sends conversions to our server, which forwards them to Flagsmith with the visitor's id.
function track(buttonId, endpoint, messageId) {
  document.getElementById(buttonId).addEventListener('click', async () => {
    try {
      await fetch(endpoint, { method: 'POST' });
    } finally {
      document.getElementById(messageId).hidden = false;
    }
  });
}

track('free-cta', '/api/free-plan-click', 'thanks'); // primary metric
track('team-cta', '/api/team-plan-interest', 'team-thanks'); // guardrail metric
