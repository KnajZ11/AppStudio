async function request(method, path, body) {
  const options = { method, headers: {} };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error('Нет связи с Мастерской. Проверьте, что сервер запущен.');
  }
  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    const detail = data && typeof data.error === 'string' ? data.error : `Ошибка сервера (${response.status}).`;
    throw new Error(detail);
  }
  return data;
}

export const api = {
  listApps: () => request('GET', '/api/apps').then((data) => data.apps),
  listTemplates: () => request('GET', '/api/templates').then((data) => data.templates),
  getLibrary: () => request('GET', '/api/library').then((data) => data.items),
  openBaseFolder: (id) => request('POST', `/api/library/${id}/open`),
  launchBase: (id) => request('POST', `/api/library/${id}/launch`),
  removeBase: (id) => request('DELETE', `/api/library/${id}`),
  openBaseInEditor: (id) => request('POST', `/api/library/${id}/open-editor`),
  getBaseFiles: (id) => request('GET', `/api/library/${id}/files`).then((data) => data.files),
  getBaseFile: (id, path) => request('GET', `/api/library/${id}/file?path=${encodeURIComponent(path)}`),
  saveBaseFile: (id, path, content) => request('PUT', `/api/library/${id}/file`, { path, content }),
  getBasePreview: (id) => request('GET', `/api/library/${id}/preview`).then((data) => data.preview),
  createApp: (name, template, kind, scope) =>
    request('POST', '/api/apps', { name, template: template || 'blank', kind: kind || undefined, scope: scope || undefined }),
  getApp: (id) => request('GET', `/api/apps/${id}`).then((data) => data.app),
  saveApp: (id, app) => request('PUT', `/api/apps/${id}`, { app }).then((data) => data.app),
  renameApp: (id, name) => request('PATCH', `/api/apps/${id}`, { name }).then((data) => data.app),
  deleteApp: (id) => request('DELETE', `/api/apps/${id}`),
  duplicateApp: (id) => request('POST', `/api/apps/${id}/duplicate`),
  saveAsTemplate: (id, title, description) =>
    request('POST', `/api/apps/${id}/save-template`, { title: title || '', description: description || '' }),
  uploadAsset: (id, dataBase64) => request('POST', `/api/apps/${id}/assets`, { data: dataBase64 }).then((data) => data.url),
  getChat: (id) => request('GET', `/api/apps/${id}/chat`),
  sendChat: (id, text) => request('POST', `/api/apps/${id}/chat`, { text }),
  stopChat: (id) => request('POST', `/api/apps/${id}/chat/stop`),
  newChat: (id) => request('POST', `/api/apps/${id}/chat/new`),
};
