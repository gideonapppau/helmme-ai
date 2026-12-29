/** The search box: it grows with the question, answers while you type, and takes ready-made questions. */
export function searchBox(run: (q: string) => void): (q: string) => void {
  const box = document.querySelector<HTMLTextAreaElement>("#ask")!, form = document.querySelector<HTMLFormElement>("#search")!;
  const fit = () => { box.style.height = "auto"; box.style.height = `${box.scrollHeight}px`; };
  let wait = 0;
  const go = () => { fit(); run(box.value); };
  box.addEventListener("input", () => { fit(); clearTimeout(wait); wait = window.setTimeout(go, 220); });
  box.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); clearTimeout(wait); go(); } });
  form.addEventListener("submit", (e) => { e.preventDefault(); go(); });
  form.addEventListener("click", () => box.focus());
  const set = (q: string) => { box.value = q; go(); };
  document.querySelectorAll<HTMLElement>("[data-ask]").forEach((b) => b.addEventListener("click", () => set(b.dataset.ask!)));
  addEventListener("resize", fit);
  void document.fonts.ready.then(fit);
  go();
  return set;
}
