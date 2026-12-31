(() => {
  'use strict';
  // Tabel TER bulanan (PP 58/2023), format: batas atas dalam ribuan rupiah : tarif %
  const T = {
    A: '5400:0,5650:.25,5950:.5,6300:.75,6750:1,7500:1.25,8550:1.5,9650:1.75,10050:2,10350:2.25,10700:2.5,11050:3,11600:3.5,12500:4,13750:5,15100:6,16950:7,19750:8,24150:9,26450:10,28000:11,30050:12,32400:13,35400:14,39100:15,43850:16,47800:17,51400:18,56300:19,62200:20,68600:21,77500:22,89000:23,103000:24,125000:25,157000:26,206000:27,337000:28,454000:29,550000:30,695000:31,910000:32,1400000:33',
    B: '6200:0,6500:.25,6850:.5,7300:.75,9200:1,10750:1.5,11250:2,11600:2.5,12600:3,13600:4,14950:5,16400:6,18450:7,21850:8,26000:9,27700:10,29350:11,31450:12,33950:13,37100:14,41100:15,45800:16,49500:17,53800:18,58500:19,64000:20,71000:21,80000:22,93000:23,109000:24,129000:25,163000:26,211000:27,374000:28,459000:29,555000:30,704000:31,957000:32,1405000:33',
    C: '6600:0,6950:.25,7350:.5,7800:.75,8850:1,9800:1.25,10950:1.5,11200:1.75,12050:2,12950:3,14150:4,15550:5,17050:6,19500:7,22700:8,26600:9,28100:10,30100:11,32600:12,35400:13,38900:14,43000:15,47400:16,51200:17,55800:18,60400:19,66700:20,74500:21,83200:22,95600:23,110000:24,134000:25,169000:26,221000:27,390000:28,463000:29,561000:30,709000:31,965000:32,1419000:33',
  };
  for (const k in T)
    T[k] = T[k]
      .split(',')
      .map((x) => x.split(':').map(Number))
      .map(([u, r]) => [u * 1000, r])
      .concat([[Infinity, 34]]);
  // PTKP setahun dan kategori TER per status
  const PT = {
    'TK/0': [54e6, 'A'],
    'TK/1': [58.5e6, 'A'],
    'TK/2': [63e6, 'B'],
    'TK/3': [67.5e6, 'B'],
    'K/0': [58.5e6, 'A'],
    'K/1': [63e6, 'B'],
    'K/2': [67.5e6, 'B'],
    'K/3': [72e6, 'C'],
  };
  // Lapisan tarif progresif Pasal 17: dari, sampai, tarif %, label
  const L = [
    [0, 60e6, 5, 'sampai Rp60 juta'],
    [60e6, 250e6, 15, 'Rp60–250 juta'],
    [250e6, 500e6, 25, 'Rp250–500 juta'],
    [500e6, 5e9, 30, 'Rp500 juta–5 miliar'],
    [5e9, Infinity, 35, 'di atas Rp5 miliar'],
  ];
  const M = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
    /* batas upah JP sejak Maret 2026 */ JP = 11086300,
    KS = 12e6;
  const ter = (b, k) => Math.floor((b * T[k].find((r) => b <= r[0])[1]) / 100);
  const pens = (g) => 0.02 * g + 0.01 * Math.min(g, JP);
  const layers = (p) => L.map((l) => (Math.max(0, Math.min(p, l[1]) - l[0]) * l[2]) / 100);
  const tax = (n) => layers(Math.floor(Math.max(0, n) / 1000) * 1000).reduce((a, b) => a + b, 0);
  // Mengubah gaji bersih menjadi gaji kotor
  const gross = (net, k, bp) => {
    let lo = 0;
    for (const [u, r] of T[k]) {
      const f = (g) => g - (bp ? pens(g) + 0.01 * Math.min(g, KS) : 0) - (g * r) / 100;
      const hi = u === Infinity ? net * 3 + 1e6 : u;
      if (f(hi) >= net) {
        let a = lo,
          b = hi;
        for (let i = 0; i < 60; i++) {
          const m = (a + b) / 2;
          f(m) < net ? (a = m) : (b = m);
        }
        return Math.round(b);
      }
      lo = u;
    }
  };
  const num = (v) => +String(v).replace(/\D/g, '') || 0,
    mul = (v) => parseFloat(String(v).replace(',', '.')) || 0;
  // Hitungan utama: pajak setahun, potongan tiap kantor, kurang bayar SPT
  const calc = (S) => {
    const [ptkp, k] = PT[S.st];
    const c = S.c.map((x, i) => {
      const s = num(x.sal),
        g = !s ? 0 : x.kind === 'net' ? gross(s, k, x.bp) : s,
        ex = (v, u) => (u === 'x' ? mul(v) * g : num(v));
      const thr = ex(x.thr, x.thrU),
        bon = ex(x.bon, x.bonU),
        n = x.b - x.a + 1,
        br = g * n + thr + bon,
        bj = Math.min(0.05 * br, 5e5 * n),
        pn = x.bp ? pens(g) * n : 0;
      let t = 0;
      for (let m = x.a; m < x.b; m++)
        t += ter(g + (m == x.thrM ? thr : 0) + (m == x.bonM ? bon : 0), k);
      return {
        i,
        x,
        g,
        thr,
        bon,
        n,
        br,
        bj,
        pn,
        net: br - bj - pn,
        ter: t,
        ov: String(x.ov).trim() === '' ? null : num(x.ov),
      };
    });
    const sum = (f) => c.reduce((a, o) => a + o[f], 0),
      net = sum('net'),
      pkp = Math.floor(Math.max(0, net - ptkp) / 1000) * 1000,
      total = tax(net - ptkp);
    let li = 0;
    c.forEach((o, i) => {
      if (o.x.b >= c[li].x.b) li = i;
    });
    c.forEach((o) => (o.cut = o.ov ?? tax(o.net - ptkp)));
    const lst = c[li];
    if (S.gab === '1' && lst.ov === null)
      lst.cut = total - c.reduce((a, o) => a + (o === lst ? 0 : o.cut), 0);
    const cut = sum('cut');
    return {
      c,
      ptkp,
      br: sum('br'),
      bj: sum('bj'),
      pn: sum('pn'),
      pkp,
      total,
      lay: layers(pkp),
      lst,
      cut,
      due: Math.round(total - cut),
    };
  };
  const $ = (i) => document.getElementById(i),
    rp = (x) =>
      (Math.round(x) < 0 ? '−' : '') + 'Rp' + Math.abs(Math.round(x)).toLocaleString('id-ID'),
    esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';'),
    fmt = (v) => {
      const d = String(v).replace(/\D/g, '').slice(0, 12);
      return d ? (+d).toLocaleString('id-ID') : '';
    };
  const blank = (n, a, b) => ({
    nm: n,
    a,
    b,
    sal: '',
    kind: 'gross',
    thr: '',
    thrU: 'rp',
    thrM: a,
    bon: '',
    bonU: 'rp',
    bonM: b,
    bp: true,
    ov: '',
  });
  // Data contoh saat halaman pertama dibuka
  const demo = () => ({
    st: 'TK/0',
    gab: '0',
    c: [
      {
        ...blank('Perusahaan A', 0, 5),
        sal: '10.000.000',
        thr: '1',
        thrU: 'x',
        thrM: 2,
        bon: '1',
        bonU: 'x',
        bonM: 1,
      },
      { ...blank('Perusahaan B', 6, 11), sal: '15.000.000' },
    ],
  });
  let S = demo();
  const KEY = 'pajak-multi-2026';
  const opt = (a, b, v) =>
    M.map((m, i) =>
      i < a || i > b ? '' : `<option value="${i}"${i == v ? ' selected' : ''}>${m}</option>`,
    ).join('');
  const sel = (v, o) =>
    o.map(([a, t]) => `<option value="${a}"${a === v ? ' selected' : ''}>${t}</option>`).join('');
  // Menggambar formulir
  const draw = () => {
    $('st').innerHTML = Object.keys(PT)
      .map((k) => `<option${k === S.st ? ' selected' : ''}>${k}</option>`)
      .join('');
    $('gab').value = S.gab;
    const extra = (x, i, k, t) =>
      `<div><span class="lb">${t}</span><div class="pair p3"><input id="c${i}${k}" data-i="${i}" data-k="${k}" inputmode="decimal" aria-label="${t}, jumlah" placeholder="0" value="${esc(x[k])}"><select id="c${i}${k}U" data-i="${i}" data-k="${k}U" aria-label="${t}, satuan">${sel(
        x[k + 'U'],
        [
          ['rp', 'Rupiah'],
          ['x', '× gaji'],
        ],
      )}</select><select id="c${i}${k}M" data-i="${i}" data-k="${k}M" aria-label="${t}, bulan">${opt(x.a, x.b, x[k + 'M'])}</select></div></div>`;
    $('cos').innerHTML = S.c
      .map(
        (
          x,
          i,
        ) => `<section class="co"><div class="hd"><label>Nama perusahaan<input id="c${i}nm" data-i="${i}" data-k="nm" maxlength="40" value="${esc(x.nm)}"></label>${S.c.length > 1 ? `<button type="button" data-del="${i}" aria-label="Hapus ${esc(x.nm)}">Hapus</button>` : ''}</div><div class="g">
<div><span class="lb">Masa kerja, dari–sampai</span><div class="pair"><select id="c${i}a" data-i="${i}" data-k="a" aria-label="Bulan mulai">${opt(0, 11, x.a)}</select><select id="c${i}b" data-i="${i}" data-k="b" aria-label="Bulan selesai">${opt(x.a, 11, x.b)}</select></div></div>
<div><span class="lb">Gaji per bulan (Rp)</span><div class="pair"><input id="c${i}sal" data-i="${i}" data-k="sal" inputmode="numeric" aria-label="Gaji per bulan" aria-describedby="h${i}" placeholder="0" value="${esc(x.sal)}"><select id="c${i}kind" data-i="${i}" data-k="kind" aria-label="Jenis gaji">${sel(
          x.kind,
          [
            ['gross', 'Kotor'],
            ['net', 'Bersih'],
          ],
        )}</select></div><p class="hint" id="h${i}"></p></div>
${extra(x, i, 'thr', 'THR')}${extra(x, i, 'bon', 'Bonus')}
<label>PPh 21 di bukti potong (opsional)<input id="c${i}ov" data-i="${i}" data-k="ov" inputmode="numeric" placeholder="Kosong = dihitung otomatis" value="${esc(x.ov)}"></label>
<label class="chk"><input type="checkbox" id="c${i}bp" data-i="${i}" data-k="bp"${x.bp ? ' checked' : ''}>Gaji dipotong iuran BPJS (JHT, JP, Kesehatan)</label></div></section>`,
      )
      .join('');
    $('add').hidden = S.c.length > 2;
    show();
  };
  const row = (a, b, s) => `<div${s ? ' class="s"' : ''}><dt>${a}</dt><dd>${b}</dd></div>`;
  let txt = '';
  // Menampilkan hasil
  const show = () => {
    const R = calc(S);
    R.c.forEach((o) => {
      const h = $('h' + o.i);
      h.className = 'hint' + (o.g ? '' : ' err');
      h.textContent = !o.g
        ? 'Isi gaji per bulan'
        : o.x.kind === 'net'
          ? 'Perkiraan gaji kotor ' + rp(o.g)
          : 'Total kotor ' + o.n + ' bulan + THR + bonus: ' + rp(o.br);
    });
    $('tot').textContent = rp(R.total);
    const v =
      R.due > 0
        ? `Kurang bayar saat lapor SPT: ${rp(R.due)}.`
        : R.due < 0
          ? `Lebih potong ${rp(-R.due)}.`
          : 'SPT nihil, semua sudah dipotong kantor.';
    $('verd').textContent = v;
    const mx = Math.max(...R.lay, 1);
    $('bars').innerHTML = L.map(
      (l, i) =>
        `<div class="bar${R.lay[i] ? '' : ' off'}"><b>${l[2]}%</b><div class="trk"><i style="width:${(R.lay[i] / mx) * 100}%"></i></div><span>${rp(R.lay[i])}</span><small>Lapisan ${l[3]}</small></div>`,
    ).join('');
    $('calc').innerHTML =
      R.c.map((o) => row(esc(o.x.nm || 'Perusahaan') + ', kotor', rp(o.br))).join('') +
      row('Biaya jabatan', rp(-R.bj)) +
      row('Iuran JHT dan JP', rp(-R.pn)) +
      row('PTKP ' + S.st, rp(-R.ptkp)) +
      row('Penghasilan kena pajak', rp(R.pkp), 1) +
      row('Pajak setahun', rp(R.total), 1);
    $('paid').innerHTML =
      R.c
        .map((o) =>
          row(esc(o.x.nm || 'Perusahaan') + (o.ov !== null ? ' (bukti potong)' : ''), rp(o.cut)),
        )
        .join('') +
      row('Total dipotong', rp(R.cut), 1) +
      row(R.due < 0 ? 'Lebih potong' : 'Kurang bayar di SPT', rp(Math.abs(R.due)), 1);
    const d = R.lst.cut - R.lst.ter,
      nm = R.lst.x.nm || 'Kantor terakhir';
    $('last').textContent = R.lst.g
      ? `${nm} ${d < 0 ? 'mengembalikan' : 'memotong'} sekitar ${rp(Math.abs(d))} di gaji ${M[R.lst.x.b]}, setelah potongan bulanan ${rp(R.lst.ter)}.` +
        (R.due > 0 && R.c.length > 1 && S.gab === '0'
          ? ' Kurang bayar muncul karena tiap kantor memakai PTKP penuh dan memulai lagi dari tarif 5%.'
          : '')
      : '';
    txt =
      `PPh 21 2026 (${S.st})\n` +
      R.c.map((o) => `${o.x.nm}: kotor ${rp(o.br)}, dipotong ${rp(o.cut)}`).join('\n') +
      `\nPenghasilan kena pajak: ${rp(R.pkp)}\nPajak setahun: ${rp(R.total)}\n${v}`;
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
    } catch {}
  };
  const ed = (e) => {
    const t = e.target,
      k = t.dataset.k;
    if (t.id === 'st' || t.id === 'gab') {
      S[t.id] = t.value;
      return show();
    }
    if (!k) return;
    const x = S.c[t.dataset.i];
    if (k === 'bp') x.bp = t.checked;
    else if ('a b thrM bonM'.split(' ').includes(k)) {
      x[k] = +t.value;
      if (k === 'a' || k === 'b') {
        x.b = Math.max(x.a, x.b);
        for (const q of ['thrM', 'bonM']) x[q] = Math.min(x.b, Math.max(x.a, x[q]));
        const id = t.id;
        draw();
        $(id).focus();
        return;
      }
    } else if (k === 'thrU' || k === 'bonU') {
      x[k] = t.value;
      const q = k.slice(0, 3);
      x[q] = '';
      $(`c${t.dataset.i}${q}`).value = '';
    } else {
      if (k === 'sal' || k === 'ov' || ((k === 'thr' || k === 'bon') && x[k + 'U'] === 'rp'))
        t.value = fmt(t.value);
      x[k] = t.value;
    }
    show();
  };
  document.querySelector('main').addEventListener('input', ed);
  $('cos').addEventListener('click', (e) => {
    const d = e.target.dataset.del;
    if (d !== undefined) {
      S.c.splice(d, 1);
      draw();
    }
  });
  $('add').onclick = () => {
    const e = Math.max(...S.c.map((x) => x.b)),
      a = Math.min(11, e + 1);
    S.c.push(blank('Perusahaan ' + 'ABC'[S.c.length], a, 11));
    draw();
    $(`c${S.c.length - 1}nm`).focus();
  };
  $('clr').onclick = () => {
    S = { st: 'TK/0', gab: '0', c: [blank('Perusahaan A', 0, 11)] };
    draw();
  };
  $('cp').onclick = async () => {
    try {
      await navigator.clipboard.writeText(txt);
      $('cpo').textContent = 'Tersalin';
    } catch {
      $('cpo').textContent = 'Gagal menyalin';
    }
  };
  const ok = (d) => d && PT[d.st] && Array.isArray(d.c) && d.c.length > 0 && d.c.length < 4;
  const start = (d) => {
    if (!ok(d)) {
      try {
        d = JSON.parse(localStorage.getItem(KEY));
      } catch {}
    }
    if (ok(d)) S = d;
    draw();
  };
  start();
})();
