/* 동기화 데이터(data/parts.json) 검사기 — window.PartGuard
   parts.json 은 신뢰하지 않는다. 부품 하나라도 형식이 틀리면 전체를 버리고 data.js 의 내장 데이터를 쓴다.
   계약은 sync/notion-sync.mjs 의 출력과 같다 (tests/sync.test.mjs 가 실제 출력으로 확인한다).
   - 필수: id(영문 소문자·숫자·하이픈, 중복 시 붙는 -2 같은 번호 허용), name, spec, status, category, quests
   - 상태·분류·퀘스트는 문자열이면서 허용 목록에 있는 값만 (상속 프로퍼티 제외)
   - 선택: note, source, urlLabel, eta(문자열), etaDate(YYYY-MM-DD), price(양의 정수), url(https)
   - 알려진 필드만 골라 담고, 선택 필드가 틀리면 그 필드만 버린다 */
(function () {
  const ID_RE = /^[a-z0-9][a-z0-9-]{0,40}(?:-[0-9]{1,4})?$/;
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const MAX = { parts: 2000, name: 120, spec: 240, note: 1000, source: 80, urlLabel: 80, eta: 40, url: 2048 };
  const isStr = v => typeof v === 'string';
  const oneOf = (v, table) => isStr(v) && Object.hasOwn(table, v);

  function clean(p, T) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
    if (!isStr(p.id) || !ID_RE.test(p.id) || !isStr(p.name) || !p.name.trim() || p.name.length > MAX.name || !isStr(p.spec) || p.spec.length > MAX.spec) return null;
    if (!oneOf(p.status, T.status) || !oneOf(p.category, T.categories) || !Array.isArray(p.quests)) return null;
    const questIds = new Set(T.quests.map(q => q.id));
    const out = {
      id: p.id, name: p.name, spec: p.spec, status: p.status, category: p.category,
      quests: p.quests.filter(q => isStr(q) && questIds.has(q))
    };
    for (const k of ['note', 'source', 'urlLabel', 'eta']) if (isStr(p[k]) && p[k]) out[k] = p[k].slice(0, MAX[k]);
    if (isStr(p.etaDate) && DATE_RE.test(p.etaDate)) out.etaDate = p.etaDate;
    if (Number.isInteger(p.price) && p.price > 0) out.price = p.price;
    try {
      if (isStr(p.url) && p.url.length <= MAX.url && !/[\s\u0000-\u001f]/.test(p.url)) {
        const u = new URL(p.url);
        if (u.protocol === 'https:' && !u.username && !u.password) out.url = p.url;
      }
    } catch { /* 잘못된 주소는 버린다 */ }
    return out;
  }

  /* 목록 전체를 검사한다. 하나라도 틀리거나 id 가 겹치면 null */
  function cleanAll(list, T) {
    if (!Array.isArray(list) || !list.length || list.length > MAX.parts) return null;
    const parts = list.map(p => clean(p, T));
    if (parts.includes(null) || new Set(parts.map(p => p.id)).size !== parts.length) return null;
    return parts;
  }

  window.PartGuard = { clean, cleanAll };

  /* 갤러리 목록(media/gallery.json, deploy/gallery.sh 가 씀) 검사.
     항목마다 따로 검사해 틀린 항목만 버린다. 파일 이름은 media/ 안의 영상·포스터만 가리키게 제한한다. */
  const GID_RE = /^[a-z0-9][a-z0-9-]{0,60}$/;
  const FILE_RE = ext => new RegExp(`^[a-z0-9][a-z0-9-]{0,80}\\.${ext}$`);
  const realDate = s => isStr(s) && DATE_RE.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z')) &&
    new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
  function cleanShot(g, T) {
    if (!g || typeof g !== 'object' || Array.isArray(g)) return null;
    if (!isStr(g.id) || !GID_RE.test(g.id) || !realDate(g.date) || !isStr(g.title) || !g.title.trim() || g.title.length > 80) return null;
    if (!isStr(g.video) || !FILE_RE('mp4').test(g.video)) return null;
    const out = { id: g.id, date: g.date, title: g.title, video: g.video, desc: isStr(g.desc) ? g.desc.slice(0, 2000) : '' };
    if (isStr(g.poster) && FILE_RE('jpg').test(g.poster)) out.poster = g.poster;
    if (isStr(g.quest) && T.quests.some(q => q.id === g.quest)) out.quest = g.quest;
    if (Number.isInteger(g.seconds) && g.seconds > 0 && g.seconds < 36000) out.seconds = g.seconds;
    if (g.orientation === 'portrait' || g.orientation === 'landscape') out.orientation = g.orientation;
    return out;
  }
  /* 날짜 내림차순, 같은 날은 목록 순서. id 가 겹치면 앞의 것만 */
  function cleanGallery(d, T) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.items)) return [];
    const seen = new Set(), out = [];
    d.items.forEach((g, i) => { const c = cleanShot(g, T); if (c && !seen.has(c.id)) { seen.add(c.id); out.push({ ...c, _i: i }); } });
    return out.sort((a, b) => b.date.localeCompare(a.date) || a._i - b._i).map(({ _i, ...g }) => g);
  }
  window.GalleryGuard = { cleanShot, cleanGallery };
})();
