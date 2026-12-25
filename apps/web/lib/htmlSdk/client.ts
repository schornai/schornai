// Served as a classic script inside the preview's existing CSP path. Each
// request owns a reply port, so a later document never receives its result.
export const sdkSource = String.raw`
(() => {
  "use strict";
  function request(resource, op, args, onChange) {
    return new Promise((resolve, reject) => {
      const {port1, port2} = new MessageChannel();
      let closed = false;
      const close = () => {
        if (closed) return;
        closed = true;
        port1.postMessage("close");
        port1.close();
        window.removeEventListener("pagehide", close);
        clearTimeout(timeout);
      };
      let subscribed = false;
      const fail = code => {
        close();
        const error = Object.assign(new Error(code), {code});
        if (subscribed) onChange(error);
        else reject(error);
      };
      const timeout = setTimeout(() => fail("TIMEOUT"), 120000);
      window.addEventListener("pagehide", close, {once:true});
      port1.onmessage = ({data}) => {
        if (closed) return;
        if (data.error) return fail(data.error);
        if (data.changed) return onChange?.();
        clearTimeout(timeout);
        if (onChange) {
          subscribed = true;
          resolve(close);
        }
        else {
          close();
          resolve(data.value);
        }
      };
      try {
        const payload = JSON.stringify({...args, resource, op});
        parent.postMessage({type:"schornai:sdk", preview:location.pathname, payload},
          location.origin, [port2]);
      } catch {
        fail("INVALID_REQUEST");
      }
    });
  }
  function subscribe(resource, type, callback) {
    if (typeof callback !== "function") throw new TypeError("Expected callback");
    return request(resource, type + ".subscribe", {}, callback);
  }
  window.schornai = {
    user: resource => ({ get: () => request(resource, "user.get", {}) }),
    table: resource => ({
      list: ({offset, limit} = {}) => request(resource, "table.list", {offset, limit}),
      get: rowId => request(resource, "table.get", {rowId}),
      create: values => request(resource, "table.create", {values}),
      update: (rowId, values) => request(resource, "table.update", {rowId, values}),
      delete: rowId => request(resource, "table.delete", {rowId}),
      subscribe: callback => subscribe(resource, "table", callback),
    }),
    files: resource => ({
      list: (path = "") => request(resource, "files.list", {path}),
      read: (path, format) => request(resource, "files.read", {path, format}),
      create: (path, content) => request(resource, "files.create", {...content, path}),
      update: (path, content) => request(resource, "files.update", {...content, path}),
      delete: path => request(resource, "files.delete", {path}),
      mkdir: path => request(resource, "files.mkdir", {path}),
      transcribe: path => request(resource, "files.transcribe", {path}),
      transcript: path => request(resource, "files.transcript", {path}),
      subscribe: callback => subscribe(resource, "files", callback),
    }),
  };
})();
`;
