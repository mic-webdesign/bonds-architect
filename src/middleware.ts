import { defineMiddleware } from "astro:middleware";

// 管理画面のHTMLに、アップロード前に写真を軽量化するスクリプトを差し込む
const TAG = '<script src="/admin/resize-upload.js" defer></script>';

export const onRequest = defineMiddleware(async (context, next) => {
	const res = await next();
	const path = context.url.pathname;
	if (!path.startsWith("/_emdash/admin")) return res;
	if (!(res.headers.get("content-type") ?? "").includes("text/html")) return res;
	const html = await res.text();
	if (!html.includes("</head>") || html.includes(TAG)) return new Response(html, res);
	const headers = new Headers(res.headers);
	headers.delete("content-length");
	return new Response(html.replace("</head>", `${TAG}</head>`), { status: res.status, statusText: res.statusText, headers });
});
