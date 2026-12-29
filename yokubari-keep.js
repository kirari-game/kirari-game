// 「よくばり洞くつ隊」だけは途中の記録を残さない作りなので、広場から出入りしても続きから遊べるようにする。
// 本体が使う window.claude.hot (snapshot / ready) と同じ形を用意して、記録を localStorage に置く。
{
  const KEY = 'yokubari-save';
  let snap = null;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null } };
  const save = () => { if (!snap) return; try { const d = snap(); d?.g?.n ? localStorage.setItem(KEY, JSON.stringify(d)) : localStorage.removeItem(KEY) } catch { } };
  const ask = boot => {
    const d = load(), go = x => { boot(x); setInterval(save, 1000); addEventListener('pagehide', save); window.keepNow = save };
    if (!d?.g?.n) return go({});
    const w = document.createElement('div'); w.className = 'ov'; w.style.cssText = 'z-index:99;justify-content:center;align-items:center;padding:24px';
    w.innerHTML = '<div class="box" style="border:4px solid var(--ink);border-radius:18px;width:min(100%,360px);padding:18px"><b style="font-size:20px;text-align:center">さっきの探検が残っているよ</b><button class="go">つづきから</button><button class="go" style="background:#fff;color:var(--ink)">はじめから</button></div>';
    document.body.append(w); const [a, b] = w.querySelectorAll('button');
    a.onclick = () => { w.remove(); go(d) }; b.onclick = () => { w.remove(); go({}) };
  };
  if (!window.claude?.hot) try { window.claude = { hot: { snapshot: f => snap = f, ready: ask } } } catch { }
}
