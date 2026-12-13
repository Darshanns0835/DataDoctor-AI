let csrf = ''
function expired() {
  csrf = ''
  window.dispatchEvent(new Event('session-expired'))
}
export async function api(path, body, method = body ? 'POST' : 'GET') {
  const form = body instanceof FormData
  const r = await fetch('/api/' + path, {
    method,
    headers: {
      'x-csrf': csrf,
      ...(form ? {} : { 'content-type': 'application/json' }),
    },
    body: form ? body : JSON.stringify(body),
  })
  const data = await r.json().catch(() => ({}))
  if (r.status === 401 && !['login', 'register', 'session'].includes(path))
    expired()
  if (!r.ok)
    throw Error(
      data.error ||
        {
          401: 'Please sign in again.',
          409: 'The project changed. Reload before trying again.',
          413: 'Choose a smaller file.',
          422: 'Check the file, sheet and selected options.',
        }[r.status] ||
        'Could not finish. Check your input and try again.',
    )
  if (data.csrf) csrf = data.csrf
  return data
}
export const steps = [
  'Upload',
  'Understand',
  'Clean',
  'Explore',
  'Select models',
  'Train & evaluate',
  'Predict',
  'Export',
]
export function transfer(path, data, signal, progress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/' + path)
    xhr.setRequestHeader('x-csrf', csrf)
    xhr.responseType = 'json'
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.floor((e.loaded * 100) / e.total))
    }
    xhr.onload = () => {
      if (xhr.status === 401) {
        expired()
        return reject(Error('Please sign in again.'))
      }
      return xhr.status === 200
        ? resolve(xhr.response)
        : reject(
            Error(
              xhr.response?.error ||
                (xhr.status === 413
                  ? 'File exceeds the upload limit.'
                  : 'Check file size, format and sheet.'),
            ),
          )
    }
    xhr.onerror = () => reject(Error('Upload interrupted'))
    xhr.onabort = () => reject(Error('Upload cancelled'))
    if (signal.aborted) return reject(Error('Upload cancelled'))
    signal.addEventListener('abort', () => xhr.abort(), { once: true })
    xhr.send(data)
  })
}
