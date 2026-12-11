// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Założenia kodowane przez te testy (stan przed RED):
 * - Mappery form↔API kalendarza żyją w feature folder (calendar-page.tsx),
 *   nie w pliku trasy — trasy są wyłączone z testów (#254).
 * - formToInput: trim tytułu/opisu, pusty opis → null, day/month jako number.
 * - eventToForm: pola liczbowe jako stringi, brak opisu → "".
 */
import { EMPTY_FORM, eventToForm, formToInput } from "./calendar-page";

const EVENT = {
	id: "e1",
	title: "Urodziny",
	description: null,
	day: 15,
	month: 3,
} as const;

describe("calendar page mappers", () => {
	it("formToInput trims and numericises", () => {
		expect(
			formToInput({ title: "  Urodziny  ", description: "  ", day: "7", month: "09" }),
		).toEqual({
			title: "Urodziny",
			description: null,
			day: 7,
			month: 9,
		});
	});

	it("eventToForm stringifies", () => {
		expect(eventToForm(EVENT)).toEqual({
			title: "Urodziny",
			description: "",
			day: "15",
			month: "3",
		});
	});

	it("EMPTY_FORM is blank", () => {
		expect(EMPTY_FORM).toEqual({ title: "", description: "", day: "", month: "" });
	});
});
