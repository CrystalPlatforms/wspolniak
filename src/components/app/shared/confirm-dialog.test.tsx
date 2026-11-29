// SPDX-License-Identifier: AGPL-3.0-or-later
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConfirmDialog } from "./confirm-dialog";

function renderDialog(props: Partial<React.ComponentProps<typeof ConfirmDialog>> = {}) {
	const onOpenChange = vi.fn();
	const onConfirm = vi.fn();
	const utils = render(
		<ConfirmDialog
			open
			onOpenChange={onOpenChange}
			title="Usuń post"
			description="Czy na pewno chcesz usunąć ten post?"
			confirmLabel="Usuń"
			pendingLabel="Usuwanie..."
			pending={false}
			onConfirm={onConfirm}
			{...props}
		/>,
	);
	return { ...utils, onOpenChange, onConfirm };
}

afterEach(() => cleanup());

describe("ConfirmDialog", () => {
	it("otwarcie stawia fokus na przycisku potwierdzenia", async () => {
		renderDialog();

		await waitFor(() =>
			expect(document.activeElement).toBe(screen.getByRole("button", { name: "Usuń" })),
		);
	});

	it("„Anuluj” zamyka przez onOpenChange(false) bez wołania onConfirm", async () => {
		const user = userEvent.setup();
		const { onOpenChange, onConfirm } = renderDialog();

		await user.click(screen.getByRole("button", { name: "Anuluj" }));

		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect(onConfirm).not.toHaveBeenCalled();
	});

	it("klik w potwierdzenie woła onConfirm", async () => {
		const user = userEvent.setup();
		const { onConfirm } = renderDialog();

		await user.click(screen.getByRole("button", { name: "Usuń" }));

		expect(onConfirm).toHaveBeenCalledTimes(1);
	});

	it("w trakcie mutacji przycisk pokazuje stan trwania i jest zablokowany", () => {
		renderDialog({ pending: true });

		// Loader dokłada do nazwy przycisku „Ładowanie” — stąd dopasowanie fragmentem.
		const button = screen.getByRole("button", { name: /usuwanie/i });
		expect(button.hasAttribute("disabled")).toBe(true);
	});

	it("komunikat błędu ostatniej próby pokazuje się nad przyciskami", () => {
		renderDialog({ error: "Brak uprawnień do usunięcia tego posta" });

		expect(screen.getByRole("alert").textContent).toBe("Brak uprawnień do usunięcia tego posta");
	});

	it("bez opisu nagłówek ma tylko tytuł", () => {
		renderDialog({ description: undefined });

		expect(screen.getByText("Usuń post")).toBeTruthy();
		expect(screen.queryByText(/czy na pewno/i)).toBeNull();
	});
});
