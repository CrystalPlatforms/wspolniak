// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { seedRow, setupTestDb, testDb } from "@/test/db";
import {
	clearYoutubeConnection,
	completeSetup,
	getMaintenanceConfig,
	getShareCode,
	getYoutubeConnection,
	getYoutubeRefreshToken,
	invalidateMaintenanceCache,
	isSetupCompleted,
	setShareCode,
	setYoutubeConnection,
	updateMaintenance,
} from "./queries";
import { instanceConfig } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

beforeEach(() => {
	invalidateMaintenanceCache();
});

async function storedConfig() {
	const rows = await testDb().select().from(instanceConfig);
	expect(rows).toHaveLength(1);
	return rows[0] ?? expect.unreachable();
}

describe("setup", () => {
	it("reports setup as not completed while the instance has no config row", async () => {
		expect(await isSetupCompleted()).toBe(false);
	});

	it("completes the setup with the family name and flags the instance as set up", async () => {
		const before = Date.now();

		const row = await completeSetup("Kowalscy");

		expect(row).toMatchObject({
			familyName: "Kowalscy",
			setupCompleted: true,
			shareCode: null,
			maintenanceMode: false,
		});
		expect(row.createdAt.getTime()).toBeGreaterThanOrEqual(before);
		expect(await isSetupCompleted()).toBe(true);
		expect(await storedConfig()).toEqual(row);
	});

	it("does not count an unfinished config row as a completed setup", async () => {
		await seedRow(instanceConfig, { id: "inst-1", familyName: "Kowalscy", setupCompleted: false });

		expect(await isSetupCompleted()).toBe(false);
	});
});

describe("share code", () => {
	it("returns null while no code is set", async () => {
		await completeSetup("Kowalscy");

		expect(await getShareCode()).toBeNull();
	});

	it("stores the code and reads it back", async () => {
		await completeSetup("Kowalscy");

		await setShareCode("4827");

		expect(await getShareCode()).toBe("4827");
		await setShareCode("4828");
		expect(await getShareCode()).toBe("4828");
	});

	it("throws when the instance has no config row", async () => {
		await expect(setShareCode("4827")).rejects.toThrow(/instance_config/);
	});
});

describe("maintenance config", () => {
	it("returns the defaults while the maintenance fields are empty", async () => {
		await completeSetup("Kowalscy");

		expect(await getMaintenanceConfig()).toEqual({
			enabled: false,
			message: "Wspólniak jest w trakcie naprawy",
			subtitle: "Wróć za chwilę",
			icon: "alert-triangle",
		});
	});

	it("returns the defaults when the instance has no config row yet", async () => {
		expect(await getMaintenanceConfig()).toEqual({
			enabled: false,
			message: "Wspólniak jest w trakcie naprawy",
			subtitle: "Wróć za chwilę",
			icon: "alert-triangle",
		});
	});

	it("serves the cached config on a second call and re-reads after invalidation", async () => {
		await completeSetup("Kowalscy");
		expect((await getMaintenanceConfig()).enabled).toBe(false);

		await testDb().update(instanceConfig).set({ maintenanceMode: true });
		expect((await getMaintenanceConfig()).enabled).toBe(false);

		invalidateMaintenanceCache();
		expect((await getMaintenanceConfig()).enabled).toBe(true);
	});
});

describe("updateMaintenance", () => {
	it("persists every provided field and the next read sees it without invalidation by hand", async () => {
		await completeSetup("Kowalscy");
		await getMaintenanceConfig();

		await updateMaintenance({ enabled: true, message: "X", subtitle: "Y", icon: "wrench" });

		expect(await getMaintenanceConfig()).toEqual({
			enabled: true,
			message: "X",
			subtitle: "Y",
			icon: "wrench",
		});
		expect(await storedConfig()).toMatchObject({
			maintenanceMode: true,
			maintenanceMessage: "X",
			maintenanceSubtitle: "Y",
			maintenanceIcon: "wrench",
		});
	});

	it("changes only the provided fields and leaves the rest as they were", async () => {
		await completeSetup("Kowalscy");
		await updateMaintenance({ enabled: true, message: "X" });

		await updateMaintenance({ subtitle: "Y" });

		expect(await storedConfig()).toMatchObject({
			maintenanceMode: true,
			maintenanceMessage: "X",
			maintenanceSubtitle: "Y",
			maintenanceIcon: null,
		});
	});

	it("throws when the instance has no config row", async () => {
		await expect(updateMaintenance({ enabled: true })).rejects.toThrow(/instance_config/);
	});
});

describe("YouTube connection storage", () => {
	it("reports the instance as disconnected until a channel is stored", async () => {
		await completeSetup("Kowalscy");

		expect(await getYoutubeConnection()).toEqual({
			connected: false,
			channelId: null,
			channelTitle: null,
			connectedAt: null,
			connectedBy: null,
		});
		expect(await getYoutubeRefreshToken()).toBeNull();
	});

	it("stores the channel, the opaque encrypted token, who connected and when", async () => {
		await completeSetup("Kowalscy");
		const before = Date.now();

		await setYoutubeConnection({
			channelId: "UC123",
			channelTitle: "Wspólniak Wideo",
			encryptedRefreshToken: "enc-blob",
			connectedBy: "admin-1",
		});

		expect(await getYoutubeConnection()).toMatchObject({
			connected: true,
			channelId: "UC123",
			channelTitle: "Wspólniak Wideo",
			connectedBy: "admin-1",
		});
		expect((await getYoutubeConnection()).connectedAt?.getTime() ?? 0).toBeGreaterThanOrEqual(
			before,
		);
		expect(await getYoutubeRefreshToken()).toEqual({
			encryptedRefreshToken: "enc-blob",
			channelId: "UC123",
		});
	});

	it("has no refresh token to decrypt without a channel, even if a token blob lingers", async () => {
		await completeSetup("Kowalscy");
		await testDb().update(instanceConfig).set({ youtubeRefreshToken: "enc-orphan" });

		expect(await getYoutubeRefreshToken()).toBeNull();
	});

	it("throws when the instance has no config row", async () => {
		await expect(
			setYoutubeConnection({
				channelId: "UC1",
				channelTitle: "T",
				encryptedRefreshToken: "enc",
				connectedBy: "admin-1",
			}),
		).rejects.toThrow(/instance_config/);
		await expect(clearYoutubeConnection()).rejects.toThrow(/instance_config/);
	});

	it("clearing the connection nulls every YouTube field", async () => {
		await completeSetup("Kowalscy");
		await setYoutubeConnection({
			channelId: "UC1",
			channelTitle: "T",
			encryptedRefreshToken: "enc",
			connectedBy: "admin-1",
		});

		await clearYoutubeConnection();

		expect(await getYoutubeConnection()).toEqual({
			connected: false,
			channelId: null,
			channelTitle: null,
			connectedAt: null,
			connectedBy: null,
		});
		expect(await getYoutubeRefreshToken()).toBeNull();
	});
});
