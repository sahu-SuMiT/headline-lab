// Sends the conversion to our server, which forwards it to Flagsmith with the visitor's id.
document.getElementById('free-cta').addEventListener('click', async () => {
  try {
    await fetch('/api/free-plan-click', { method: 'POST' });
  } finally {
    document.getElementById('thanks').hidden = false;
  }
});
