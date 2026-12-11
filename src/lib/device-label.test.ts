// SPDX-License-Identifier: AGPL-3.0-or-later
import { deviceLabelFromUserAgent, UNKNOWN_DEVICE_LABEL } from "./device-label";

describe("deviceLabelFromUserAgent", () => {
	it("labels iPhone Safari", () => {
		const ua =
			"Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
		expect(deviceLabelFromUserAgent(ua)).toBe("iPhone · Safari");
	});

	it("labels Android Chrome", () => {
		const ua =
			"Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
		expect(deviceLabelFromUserAgent(ua)).toBe("Android · Chrome");
	});

	it("labels Windows Firefox", () => {
		const ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0";
		expect(deviceLabelFromUserAgent(ua)).toBe("Windows · Firefox");
	});

	it("labels Mac Chrome", () => {
		const ua =
			"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
		expect(deviceLabelFromUserAgent(ua)).toBe("Mac · Chrome");
	});

	it("labels Windows Edge before the Chrome token wins", () => {
		const ua =
			"Mozilla/5.0 (Windows NT 10.0; U; ) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0";
		expect(deviceLabelFromUserAgent(ua)).toBe("Windows · Edge");
	});

	it("labels Android Samsung Internet", () => {
		const ua =
			"Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/131.0.0.0 Mobile Safari/537.36";
		expect(deviceLabelFromUserAgent(ua)).toBe("Android · Samsung Internet");
	});

	it("labels iPhone Chrome (CriOS) before Safari token wins", () => {
		const ua =
			"Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.0.0 Mobile/15E148 Safari/604.1";
		expect(deviceLabelFromUserAgent(ua)).toBe("iPhone · Chrome");
	});

	it("labels iPhone Firefox (FxiOS)", () => {
		const ua =
			"Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/604.1";
		expect(deviceLabelFromUserAgent(ua)).toBe("iPhone · Firefox");
	});

	it("labels Linux Firefox", () => {
		const ua = "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0";
		expect(deviceLabelFromUserAgent(ua)).toBe("Linux · Firefox");
	});

	it("falls back to the unknown-device label for a missing, empty or alien UA", () => {
		expect(deviceLabelFromUserAgent(undefined)).toBe(UNKNOWN_DEVICE_LABEL);
		expect(deviceLabelFromUserAgent(null)).toBe(UNKNOWN_DEVICE_LABEL);
		expect(deviceLabelFromUserAgent("")).toBe(UNKNOWN_DEVICE_LABEL);
		expect(deviceLabelFromUserAgent("curl/8.4.0")).toBe(UNKNOWN_DEVICE_LABEL);
	});
});
