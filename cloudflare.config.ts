import { bindings, defineConfig, exports } from "cf/config";

export default defineConfig({
	worker: {
		name: "bonds-architect",
		compatibilityDate: "2026-02-24",
		compatibilityFlags: ["nodejs_compat"],
		entrypoint: "./src/worker.ts",
		// Site imports and exports need Workers Paid; Free's 10 ms CPU limit is unsuitable for media hashing.
		// For larger transfers, optionally set a higher CPU limit and redeploy after changing the plan or setting.
		// limits: {
		// 	cpuMs: 300000,
		// },
		// No cron trigger: the account is at the Workers Free limit (5 per account).
		// Scheduled publishing, plugin tasks and scheduled backups need it. To restore, import
		// `triggers` from "cf/config" and add:
		// triggers: [triggers.scheduled({ schedule: "* * * * *" })],
		env: {
			DB: bindings.d1({
				name: "bonds-architect-db",
			}),
			MEDIA: bindings.r2({
				name: "bonds-architect-media",
			}),
			// Reuse the KV namespace created by the first deploy ("bonds-architect-session").
			SESSION: bindings.kv({
				id: "4f276c90102a4609ab052d7267e707df",
			}),
			EMDASH_ROOMS: bindings.durableObject({
				worker: "bonds-architect",
				exportName: "EmDashRoom",
			}),
			// Sandboxed plugins require Worker Loader, available on Workers paid plans. Uncomment to enable:
			// LOADER: bindings.workerLoader(),
		},
		exports: {
			EmDashRoom: exports.durableObject({
				storage: "sqlite",
			}),
		},
	},
});
