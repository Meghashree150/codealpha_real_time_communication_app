export async function api(path, { token, body, method = 'GET' } = {}) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch('/api' + path, {
    method, headers, body: body ? body instanceof FormData ? body : JSON.stringify(body) : undefined
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}
export async function downloadFile(id, name, token) {
  const response = await fetch('/api/files/' + id, { headers: { Authorization: 'Bearer ' + token } });
  if (!response.ok) throw new Error('Unable to download file.');
  const url = URL.createObjectURL(await response.blob());
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
