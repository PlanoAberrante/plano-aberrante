/* Formulario de contacto compartido por los prototipos del laboratorio (mismo envío que la web). */
(function () {
  var f = document.getElementById('lab-form');
  if (!f) return;
  var st = document.getElementById('lab-status');
  var t0 = Date.now();
  function hex(b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function pow(em) {
    var ts = Date.now(), n = 0, enc = new TextEncoder();
    function step() {
      var tries = [];
      for (var i = 0; i < 64; i++) tries.push(n + i);
      return Promise.all(tries.map(function (k) { return crypto.subtle.digest('SHA-256', enc.encode(ts + ':' + em.toLowerCase() + ':' + k)); }))
        .then(function (hs) {
          for (var i = 0; i < hs.length; i++) if (hex(hs[i]).slice(0, 3) === '000') return { ts: ts, nonce: tries[i] };
          n += 64; return step();
        });
    }
    return step();
  }
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = new FormData(f);
    var data = { name: (d.get('name') || '').trim(), email: (d.get('email') || '').trim(), budget: d.get('budget') || '',
      message: (d.get('message') || '').trim(), website: d.get('website') || '', elapsed: Date.now() - t0, lang: 'es', page: location.pathname };
    if (!data.name || !data.message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) { st.textContent = 'Revisa el nombre, el correo y el mensaje.'; return; }
    var b = f.querySelector('button[type=submit]'); b.disabled = true; st.textContent = 'Enviando…';
    pow(data.email).then(function (p) { data.ts = p.ts; data.nonce = p.nonce;
      return fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }); })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.ok) throw 0; }); })
      .then(function () { f.reset(); st.textContent = '¡Recibido! Te respondo lo antes posible.'; })
      .catch(function () { st.textContent = 'No se ha podido enviar. Escríbeme a yago@planoaberrante.com'; })
      .then(function () { b.disabled = false; });
  });
})();
