/*
 * 管理画面で写真をアップロードする前に、ブラウザの中で軽量化する。
 * - 長辺 2560px まで縮小し、JPEG（画質 85%）に変換
 * - スマホ写真に含まれる位置情報などのメタデータも消える
 * - 小さい画像・PNGの透過画像・GIF/SVGはそのまま
 * ファイル選択（input）とドラッグ＆ドロップの両方に対応。
 */
(function () {
	"use strict";
	var MAX_EDGE = 2560;
	var QUALITY = 0.85;
	var SKIP_BYTES = 1.5 * 1024 * 1024; // これ以下で、かつ長辺が MAX_EDGE 以下なら触らない
	var MARK = "__bondsResized";

	function isTarget(file) {
		return /^image\/(jpeg|jpg|png|webp|heic|heif)$/i.test(file.type);
	}

	function toast(text) {
		var el = document.getElementById("b-resize-toast");
		if (!text) { if (el) el.remove(); return; }
		if (!el) {
			el = document.createElement("div");
			el.id = "b-resize-toast";
			el.setAttribute("role", "status");
			el.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;background:#17181B;color:#fff;font:14px/1.5 system-ui,sans-serif;padding:12px 20px;border-radius:999px;box-shadow:0 6px 24px rgba(0,0,0,.25)";
			document.body.appendChild(el);
		}
		el.textContent = text;
	}

	function hasAlpha(ctx, w, h) {
		// 縮小後の画像を間引いて透明なピクセルがあるか調べる
		var data = ctx.getImageData(0, 0, w, h).data;
		var step = Math.max(4, Math.floor(data.length / 4 / 20000)) * 4;
		for (var i = 3; i < data.length; i += step) if (data[i] < 255) return true;
		return false;
	}

	function shrink(file) {
		if (!isTarget(file)) return Promise.resolve(file);
		var decode = window.createImageBitmap
			? createImageBitmap(file, { imageOrientation: "from-image" })
			: Promise.reject(new Error("no createImageBitmap"));
		return decode.then(function (bmp) {
			var w = bmp.width, h = bmp.height;
			var scale = Math.min(1, MAX_EDGE / Math.max(w, h));
			if (scale === 1 && file.size <= SKIP_BYTES) { bmp.close && bmp.close(); return file; }
			var cw = Math.round(w * scale), ch = Math.round(h * scale);
			var canvas = document.createElement("canvas");
			canvas.width = cw; canvas.height = ch;
			var ctx = canvas.getContext("2d");
			ctx.imageSmoothingQuality = "high";
			ctx.drawImage(bmp, 0, 0, cw, ch);
			bmp.close && bmp.close();
			var keepPng = /png/i.test(file.type) && hasAlpha(ctx, cw, ch);
			var type = keepPng ? "image/png" : "image/jpeg";
			return new Promise(function (resolve) {
				canvas.toBlob(function (blob) {
					if (!blob || blob.size >= file.size) return resolve(file); // 大きくなるなら元のまま
					var name = keepPng ? file.name : file.name.replace(/\.(png|webp|heic|heif|jpe?g)$/i, "") + ".jpg";
					resolve(new File([blob], name, { type: type, lastModified: Date.now() }));
				}, type, QUALITY);
			});
		}).catch(function () { return file; }); // 読めない形式は元のまま送る
	}

	function shrinkAll(files) {
		var list = Array.prototype.slice.call(files);
		if (!list.some(isTarget)) return Promise.resolve(null);
		toast("写真を軽量化しています…");
		return Promise.all(list.map(shrink)).then(function (out) {
			toast(null);
			var dt = new DataTransfer();
			out.forEach(function (f) { dt.items.add(f); });
			return dt;
		});
	}

	// ファイル選択
	document.addEventListener("change", function (e) {
		var input = e.target;
		if (!(input instanceof HTMLInputElement) || input.type !== "file" || e[MARK]) return;
		if (!input.files || !input.files.length) return;
		var files = input.files;
		if (!Array.prototype.some.call(files, isTarget)) return;
		e.stopImmediatePropagation();
		shrinkAll(files).then(function (dt) {
			if (dt) input.files = dt.files;
			var ev = new Event("change", { bubbles: true });
			ev[MARK] = true;
			input.dispatchEvent(ev);
			var ev2 = new Event("input", { bubbles: true });
			ev2[MARK] = true;
			input.dispatchEvent(ev2);
		});
	}, true);

	// ドラッグ＆ドロップ
	document.addEventListener("drop", function (e) {
		if (e[MARK] || !e.dataTransfer || !e.dataTransfer.files.length) return;
		var files = e.dataTransfer.files;
		if (!Array.prototype.some.call(files, isTarget)) return;
		var target = e.target;
		var opts = { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY };
		e.preventDefault();
		e.stopImmediatePropagation();
		shrinkAll(files).then(function (dt) {
			var ev = new DragEvent("drop", Object.assign({ dataTransfer: dt || e.dataTransfer }, opts));
			ev[MARK] = true;
			target.dispatchEvent(ev);
		});
	}, true);
})();
