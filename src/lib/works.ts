// 施工実績（CMSの works コレクション）の共通処理
import { getEmDashCollection } from "emdash";

export type WorkPhoto = { image?: any; caption?: string | null };
export type WorkEntry = {
	id: string; // スラッグ（URL）
	data: {
		title: string;
		kind?: string | null;
		filter?: string | null;
		work_types?: string[] | null;
		photos?: WorkPhoto[] | null;
		summary?: string | null;
		location?: string | null;
		builder?: string | null;
		scope?: string | null;
		materials?: string | null;
		period?: string | null;
		completed?: string | null;
		featured?: boolean | null;
		publishedAt?: Date | null;
	};
};

// 一覧の絞り込みボタン（管理画面の「一覧の絞り込み」の選択肢と同じ並び）
export const WORK_FILTERS = [
	{ key: "all", label: "すべて" },
	{ key: "exterior", label: "外装一式" },
	{ key: "wall", label: "外壁" },
	{ key: "interior", label: "内装" },
	{ key: "reno", label: "店舗・リノベーション" },
] as const;

export function filterKey(label?: string | null): string {
	return WORK_FILTERS.find((f) => f.label === label)?.key ?? "exterior";
}

export function photosOf(w: WorkEntry): WorkPhoto[] {
	return (w.data.photos ?? []).filter((p) => p?.image);
}

export function coverOf(w: WorkEntry) {
	return photosOf(w)[0]?.image ?? null;
}

// 一覧のラベル（例：新築／外装一式）
export function labelOf(w: WorkEntry): string {
	return [w.data.kind, w.data.filter].filter(Boolean).join("／");
}

// 元請け・地域の一行。どちらも空なら工事の種類を出す
export function metaOf(w: WorkEntry): string {
	const parts = [w.data.builder ? `元請け ${w.data.builder}` : "", w.data.location ?? ""].filter(Boolean);
	if (parts.length) return parts.join("／");
	return (w.data.work_types ?? []).join("・");
}

export async function getWorks() {
	const { entries, cacheHint, error } = await getEmDashCollection("works", {
		status: "published",
		orderBy: { published_at: "desc" },
	});
	return { works: (entries ?? []) as unknown as WorkEntry[], cacheHint, error };
}

// 表示幅に合わせた高さ（元の縦横比を保つ。Imageに幅だけ渡すと元の高さのまま切り抜かれるため）
export function hOf(image: any, width: number): number | undefined {
	if (!image?.width || !image?.height) return undefined;
	return Math.round((width * image.height) / image.width);
}
