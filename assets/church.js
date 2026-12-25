// 네 시안이 함께 쓰는 코드: 유튜브 목록, 다음 예배 안내, 사진
{
  const CHANNEL = 'https://www.youtube.com/@suwonwoori';
  const SERVICES = [ // 요일(0=일), 시작 시각(분), 이름
    [0, 11 * 60, '주일예배', '오전 11시'],
    [3, 20 * 60, '수요예배', '오후 8시'],
    [5, 21 * 60, '금요예배', '오후 9시'],
  ];
  const LENGTH = 90; // 예배 시간으로 보는 길이(분)
  const $ = s => document.querySelector(s);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };

  // ---- 다음 예배 (한국 시간 기준) ----
  const showNext = () => {
    const kst = new Date(Date.now() + 9 * 3600e3);
    const week = 7 * 1440;
    const now = kst.getUTCDay() * 1440 + kst.getUTCHours() * 60 + kst.getUTCMinutes();
    const list = SERVICES.map(([d, m, name, label]) => {
      const since = (now - (d * 1440 + m) + week) % week;
      const live = since < LENGTH;
      return { d, name, label, live, wait: live ? 0 : week - since };
    }).sort((a, b) => a.wait - b.wait);
    const n = list[0];
    const days = Math.floor((now % 1440 + n.wait) / 1440);
    const when = days === 0 ? '오늘' : days === 1 ? '내일' : '일월화수목금토'[n.d] + '요일';
    const a = el('a', '', n.live ? `지금 ${n.name} 시간입니다. 실시간으로 함께하기` : `다음 예배: ${when} ${n.label} ${n.name}`);
    a.href = n.live ? CHANNEL + '/live' : '#worship';
    if (n.live) { a.target = '_blank'; a.rel = 'noopener'; }
    $('.next')?.replaceChildren(a);
    document.querySelectorAll('.times li').forEach(li => li.classList.toggle('on', +li.dataset.day === n.d));
  };
  showNext();
  setInterval(showNext, 60000);

  // ---- 올해의 표어 (유튜브 설명란에서 가져온 data/motto.json) ----
  fetch('../data/motto.json', { cache: 'no-cache' }).then(r => r.json()).then(m => {
    document.querySelectorAll('[data-m]').forEach(e => { e.textContent = e.dataset.m === 'year' ? m.year : m.lines[e.dataset.m]; });
    document.documentElement.style.setProperty('--n', Math.max(...m.lines.map(s => s.length)));
  }).catch(() => {});

  // ---- 유튜브 ----
  // 채널의 제목 규칙: "수원우리교회 | 주일예배 | 본문 | (날짜)" 또는 "수원우리교회 | 본문 | 설교 제목 | 류호영 목사"
  const parse = v => {
    const parts = v.title.split('|').map(s => s.trim()).filter(s => s && s !== '수원우리교회');
    const kind = parts.find(s => /예배$/.test(s));
    const rest = parts.filter(s => s !== kind && !/^\(.*\)$/.test(s) && !/목사$/.test(s));
    // 제목에 예배 날짜가 있으면 그 날짜를, 없으면 올린 날짜를 씁니다
    const t = v.title.match(/\((\d\d)\.(\d{1,2})\.(\d{1,2})\)/);
    const date = t ? `${+t[2]}월 ${+t[3]}일`
      : new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' }).format(new Date(v.published));
    const thumb = v.thumb || `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`;
    return { id: v.id, thumb, big: v.big || thumb, kind: kind || '설교', ref: rest[0] || v.title, topic: rest[1] || '', date };
  };
  const dlg = $('#player');
  const play = v => {
    const f = el('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?autoplay=1&rel=0`;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.title = v.ref;
    dlg.querySelector('.frame').replaceChildren(f);
    dlg.querySelector('.ptitle').textContent = [v.kind, v.ref, v.topic].filter(Boolean).join(' · ');
    dlg.querySelector('.onyt').href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(v.id);
    dlg.showModal();
  };
  dlg.addEventListener('close', () => dlg.querySelector('.frame').replaceChildren());
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('.close')) dlg.close(); });
  const card = (v, big) => {
    const b = el('button');
    b.type = 'button';
    const th = el('span', 'th'), tx = el('span', 'tx'), img = el('img');
    img.src = big ? v.big : v.thumb;
    img.alt = '';
    if (!big) img.loading = 'lazy';
    img.onerror = () => img.remove();
    th.append(img);
    tx.append(el('small', '', `${v.date} ${v.kind}`), el('span', 'ref', v.ref));
    if (v.topic) tx.append(el('span', '', v.topic));
    if (big) tx.append(el('span', 'go', '영상 보기'));
    b.append(th, tx);
    b.onclick = () => play(v);
    return b;
  };

  fetch('../data/videos.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw r.status; return r.json(); }).then(raw => {
    const all = raw.map(parse), box = $('.videos'), max = +box.dataset.max;
    if (!all.length) throw 'empty';
    $('.latest').replaceChildren(card(all[0], true));
    const show = kind => {
      box.replaceChildren(...all.slice(1).filter(v => !kind || v.kind === kind).slice(0, max).map(v => card(v)));
      document.querySelectorAll('.filters button').forEach(b => b.setAttribute('aria-pressed', b.value === kind));
    };
    const kinds = ['주일예배', '수요예배', '금요예배', '설교'].filter(k => all.slice(1).some(v => v.kind === k));
    $('.filters').replaceChildren(...['', ...kinds].map(k => {
      const b = el('button', '', k ? k.replace('예배', '') : '전체');
      b.type = 'button'; b.value = k; b.onclick = () => show(k);
      return b;
    }));
    show('');
  }).catch(() => {
    const a = el('a', 'btn', '유튜브에서 예배 영상 보기');
    a.href = CHANNEL;
    $('.latest').replaceChildren(a);
  });

  // ---- 사진 (photos 폴더) ----
  fetch('../data/photos.json', { cache: 'no-cache' }).then(r => r.json()).then(list => {
    const items = list.slice(0, 12).map(name => {
      const fig = el('figure'), img = el('img');
      const caption = name.replace(/\.[^.]+$/, '').replace(/^\d{4}-\d\d-\d\d\s*/, '');
      img.src = '../photos/' + encodeURIComponent(name);
      img.alt = caption;
      img.loading = 'lazy';
      fig.append(img);
      if (caption) fig.append(el('figcaption', '', caption));
      return fig;
    });
    // 시안 단계에서만: 사진이 적을 때 들어갈 자리를 보여 줍니다
    while (items.length < 5) items.push(el('div', 'slot', '밴드 사진이 들어갈 자리'));
    $('.photos').replaceChildren(...items);
  }).catch(() => {});
}
