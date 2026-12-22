// サイト全体の動き：スムーススクロール、オープニング、スクロール表示、視差、ページ切り替え
import Lenis from "lenis";

declare global {
	interface Window { __bAnim?: boolean; __lenis?: Lenis }
}

const root = document.documentElement;
const animate = root.classList.contains("b-anim");
window.__bAnim = true;

const $$ = <T extends Element = HTMLElement>(sel: string, scope: ParentNode = document) =>
	Array.from(scope.querySelectorAll<T>(sel) as NodeListOf<T>);

/* ---------- 文字分割 ---------- */
function splitChars(el: HTMLElement, base = 0) {
	if (el.dataset.split) return;
	el.dataset.split = "1";
	const text = el.textContent ?? "";
	el.setAttribute("aria-label", text.trim());
	el.textContent = "";
	let i = 0;
	for (const word of text.split(/(\s+)/)) {
		if (!word) continue;
		if (/^\s+$/.test(word)) { el.append(" "); continue; }
		const w = document.createElement("span");
		w.className = "b-split";
		w.setAttribute("aria-hidden", "true");
		for (const ch of word) {
			const c = document.createElement("i");
			c.textContent = ch;
			c.style.setProperty("--i", String(i++));
			w.append(c);
		}
		el.append(w);
	}
	el.style.setProperty("--base", `${base}s`);
}

// <br> 区切りで1行ずつのマスクにする
function splitLines(el: HTMLElement, base = 0) {
	if (el.dataset.split) return;
	el.dataset.split = "1";
	const lines: Node[][] = [[]];
	for (const n of Array.from(el.childNodes)) {
		if (n.nodeName === "BR") lines.push([]);
		else lines[lines.length - 1].push(n);
	}
	el.textContent = "";
	lines.forEach((nodes, i) => {
		const outer = document.createElement("span");
		outer.className = "b-line";
		const inner = document.createElement("span");
		inner.style.setProperty("--i", String(i));
		inner.append(...nodes);
		outer.append(inner);
		el.append(outer);
	});
	el.style.setProperty("--base", `${base}s`);
}

/* ---------- スムーススクロール ---------- */
let lenis: Lenis | null = null;
if (animate) {
	lenis = new Lenis({
		duration: 1.25,
		easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
		anchors: { offset: -90 },
		autoRaf: true,
	});
	window.__lenis = lenis;
}

// メニューを開いている間はスクロールを止める
const menuBtn = document.querySelector<HTMLButtonElement>(".b-menu-btn");
menuBtn?.addEventListener("click", () => {
	requestAnimationFrame(() => {
		if (document.body.classList.contains("is-menu-open")) lenis?.stop();
		else lenis?.start();
	});
});
$$("#b-drawer a").forEach((a) => a.addEventListener("click", () => lenis?.start()));

/* ---------- ヘッダー・スクロール量 ---------- */
const header = document.querySelector<HTMLElement>(".b-header");
const progress = document.querySelector<HTMLElement>(".b-progress");
let lastY = window.scrollY;
function onScroll() {
	const y = window.scrollY;
	if (header) {
		header.classList.toggle("is-scrolled", y > 80);
		const down = y > lastY + 2;
		const up = y < lastY - 2;
		if (down && y > 480) header.classList.add("is-hidden");
		else if (up || y < 480) header.classList.remove("is-hidden");
	}
	if (progress) {
		const max = document.documentElement.scrollHeight - window.innerHeight;
		progress.style.setProperty("--p", String(max > 0 ? Math.min(1, y / max) : 0));
	}
	lastY = y;
	parallax();
}

/* ---------- 視差 ---------- */
const parallaxEls: { el: HTMLElement; speed: number }[] = [];
function setupParallax() {
	const add = (sel: string, speed: number) =>
		$$(sel).forEach((el) => { el.dataset.parallax = ""; parallaxEls.push({ el, speed }); });
	add(".b-mv__img", 0.32);
	add(".b-hero > img", 0.25);
	add(".b-mission__bg", 0.12);
}
function parallax() {
	if (!animate) return;
	const vh = window.innerHeight;
	for (const { el, speed } of parallaxEls) {
		const box = el.parentElement!.getBoundingClientRect();
		if (box.bottom < -100 || box.top > vh + 100) continue;
		// 区画の中心が画面中央に来たとき 0 になるようにずらす
		const off = (box.top + box.height / 2 - vh / 2) * -speed;
		el.style.setProperty("--py", `${off.toFixed(1)}px`);
	}
}

/* ---------- スクロール表示 ---------- */
function tag(sel: string, type: string) {
	$$(sel).forEach((el) => { if (!el.dataset.a && !el.closest(".b-mv")) el.dataset.a = type; });
}
function setupReveal() {
	// 見出し
	$$(".b-section h2, .b-mission h2, .b-cta h2, .b-svc__desc").forEach((el) => {
		if (el.closest(".b-mv")) return;
		splitLines(el);
		el.dataset.a = "lines";
	});
	$$(".b-svc__name, .b-detail__name, .b-hero h1 .b-en").forEach((el) => { splitChars(el); el.dataset.a = "chars"; });

	tag(".b-tick", "tick");
	tag(".b-lbl, .b-lead, .b-quote, .b-mission p, .b-more, .b-btn, .b-pill, .b-svc__no", "up");
	tag(".b-reno__list li, .b-other > span, .b-cols4 > div, .b-table dl > div, .b-tel, .b-tags, .b-note", "up");
	tag(".b-card, .b-detail h2, .b-detail p, .b-hero .b-crumb, .b-hero h1 .b-min, .b-hero p, .b-news li, .b-access > div, .b-form > *, .b-prose > *", "up");
	tag(".b-section > .b-wrap > p, .b-two p, .b-two h2 + p", "up");
	tag(".b-footer .b-wrap > *", "fade");

	// 写真
	$$(".b-svc__img").forEach((el) => (el.dataset.a = "img-x"));
	tag(".b-work img, .b-reno__photos img, .b-detail img, .b-gallery img, .b-two img, .b-article img", "img");

	// 隠している写真は自分では交差を検知できないので、親要素で見張る
	const watch = new Map<Element, HTMLElement[]>();
	for (const el of $$("[data-a]")) {
		const key = el.dataset.a!.startsWith("img") ? el.parentElement ?? el : el;
		watch.set(key, [...(watch.get(key) ?? []), el]);
	}
	const io = new IntersectionObserver(
		(entries) => {
			// 同時に入ったものは少しずつずらす
			let n = 0;
			for (const e of entries) {
				if (!e.isIntersecting) continue;
				io.unobserve(e.target);
				for (const el of watch.get(e.target) ?? []) {
				if (el.dataset.a === "img" || el.dataset.a === "img-x" || el.dataset.a === "up" || el.dataset.a === "tick") {
					el.style.setProperty("--delay", `${Math.min(n, 6) * 0.09}s`);
					n++;
				}
				el.classList.add("is-in");
				// 写真は出し終わったら通常の状態に戻す（ホバーの動きを残すため）
				if (el.dataset.a?.startsWith("img")) {
					window.setTimeout(() => {
						el.removeAttribute("data-a");
						el.classList.remove("is-in");
						el.style.removeProperty("--delay");
					}, 2600);
				}
				}
			}
		},
		{ rootMargin: "0px 0px -12% 0px", threshold: 0.01 },
	);
	watch.forEach((_, key) => io.observe(key));
}

/* ---------- メインビジュアル ---------- */
function setupMV() {
	const mv = document.querySelector<HTMLElement>(".b-mv");
	if (!mv) return;
	// 製図線：実線は描くように、破線と網掛けはふわっと
	let k = 0;
	$$<SVGGElement>(".b-mv__lines > g, .b-mv__lines > rect", mv).forEach((g) => {
		const dashed = g.getAttribute("stroke-dasharray") || g.tagName === "rect";
		const delay = 0.25 + k++ * 0.12;
		if (dashed) {
			g.classList.add("b-fadein");
			g.style.setProperty("--o", g.getAttribute("opacity") ?? "1");
			g.style.setProperty("--d", `${delay + 0.6}s`);
			return;
		}
		g.querySelectorAll("path").forEach((p) => {
			p.setAttribute("pathLength", "1");
			p.classList.add("b-draw");
			p.style.setProperty("--d", `${delay}s`);
		});
	});
	const [en1, en2] = $$(".b-mv__en", mv);
	if (en1) splitChars(en1, 0.45);
	if (en2) splitChars(en2, 1.3);
	$$(".b-mv__copy", mv).forEach((el) => splitLines(el, 0.9));
	[en1, en2, ...$$(".b-mv__copy", mv)].forEach((el) => el && (el.dataset.mv = "1"));
}
function playMV() {
	root.classList.add("is-ready");
	$$("[data-mv]").forEach((el) => el.classList.add("is-in"));
}

/* ---------- ページ切り替えの幕 ---------- */
const curtain = document.querySelector<HTMLElement>(".b-curtain");
function openCurtain(after: () => void) {
	if (!curtain) return after();
	const isHome = !!document.querySelector(".b-mv");
	let first = false;
	try { first = isHome && !sessionStorage.getItem("b-intro"); sessionStorage.setItem("b-intro", "1"); } catch { /* 保存できない環境 */ }
	const wait = first ? 1400 : 80;
	if (first) curtain.classList.add("is-intro");
	window.setTimeout(() => {
		curtain.classList.add("is-leaving");
		window.setTimeout(after, 250);
	}, wait);
}
function isInternal(a: HTMLAnchorElement, ev: MouseEvent) {
	if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return false;
	if (a.target && a.target !== "_self") return false;
	if (a.hasAttribute("download")) return false;
	const url = new URL(a.href, location.href);
	if (url.origin !== location.origin) return false;
	if (url.pathname.startsWith("/_emdash")) return false;
	if (url.pathname === location.pathname && url.hash) return false;
	return true;
}
document.addEventListener("click", (ev) => {
	if (!animate || !curtain) return;
	const a = (ev.target as Element).closest?.("a") as HTMLAnchorElement | null;
	if (!a || !a.href || !isInternal(a, ev)) return;
	ev.preventDefault();
	curtain.classList.remove("is-leaving", "is-intro");
	curtain.classList.add("is-entering");
	void curtain.offsetWidth;
	curtain.classList.add("is-cover");
	window.setTimeout(() => (location.href = a.href), 620);
});
// 戻るボタンでキャッシュから表示されたとき、幕を開け直す
window.addEventListener("pageshow", (e) => {
	if (e.persisted && curtain) {
		curtain.classList.remove("is-entering", "is-cover", "is-intro");
		curtain.classList.add("is-leaving");
	}
});

/* ---------- 開始 ---------- */
if (animate) {
	setupParallax();
	setupMV();
	setupReveal();
	lenis?.on("scroll", onScroll);
	window.addEventListener("resize", parallax, { passive: true });
	onScroll();
	let started = false;
	const start = () => { if (started) return; started = true; openCurtain(playMV); };
	if (document.readyState === "complete") start();
	else window.addEventListener("load", start, { once: true });
	// 画像の読み込みが遅くても待ちすぎない
	window.setTimeout(start, 3500);
} else {
	window.addEventListener("scroll", onScroll, { passive: true });
	onScroll();
}
