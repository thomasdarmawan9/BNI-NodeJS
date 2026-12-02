const form = document.querySelector('#transfer');
const result = document.querySelector('#result');
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    const response = await fetch(form.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Channel': 'WEB' },
      body: new URLSearchParams(new FormData(form)),
    });
    result.textContent = `HTTP ${response.status}\n${JSON.stringify(await response.json(), null, 2)}`;
  } catch {
    result.textContent = 'Server tidak dapat dihubungi. Pastikan aplikasi masih berjalan.';
  } finally { button.disabled = false; }
});
