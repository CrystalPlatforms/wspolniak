// SPDX-License-Identifier: AGPL-3.0-or-later
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { PostDescriptionField } from "./post-description-field";

/** Edytor pobiera członków przez TanStack Query (dropdown @mention). */
function renderField(ui: ReactNode) {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(ui, {
		wrapper: ({ children }) => (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		),
	});
}

// MDXEditor to ciężka liba 3rd-party — mockujemy ją na granicy systemu.
// Testujemy nasz wrapper (zawsze WYSIWYG), nie wnętrze liby.
vi.mock("@mdxeditor/editor", () => ({
	MDXEditor: ({ markdown }: { markdown: string }) => (
		<div data-testid="mdx-editor" data-markdown={markdown} />
	),
	// Pluginy to czarna skrzynka dla tego testu — zwracamy obiekt.
	markdownShortcutPlugin: () => ({}),
	headingsPlugin: () => ({}),
	listsPlugin: () => ({}),
	linkPlugin: () => ({}),
	linkDialogPlugin: () => ({}),
	quotePlugin: () => ({}),
	tablePlugin: () => ({}),
	toolbarPlugin: () => ({}),
	// Komponenty toolbara — no-op (testujemy wrapper, nie toolbar).
	UndoRedo: () => null,
	BoldItalicUnderlineToggles: () => null,
	StrikeThroughSupSubToggles: () => null,
	BlockTypeSelect: () => null,
	ListsToggle: () => null,
	CreateLink: () => null,
	InsertTable: () => null,
	Separator: () => null,
}));

describe("PostDescriptionField — reviza #187 (formatowanie zawsze włączone)", () => {
	it("ZAWSZE renderuje edytor WYSIWYG — bez switcha formatowania", async () => {
		renderField(<PostDescriptionField value="hello" onChange={vi.fn()} />);

		expect(await screen.findByTestId("mdx-editor")).toBeDefined();
		expect(screen.queryByRole("switch")).toBeNull();
	});

	it("edytor jest uncontrolled — markdown stabilny między rerenderami (reviza #187)", async () => {
		const { rerender } = renderField(<PostDescriptionField value="a" onChange={vi.fn()} />);
		expect(await screen.findByTestId("mdx-editor")).toBeDefined();

		// Zmiana value z zewnątrz NIE przechodzi przez prop markdown — sync
		// idzie przez setMarkdown (editorApi); prop zostaje początkowy.
		rerender(<PostDescriptionField value="dwie linie" onChange={vi.fn()} />);
		expect(screen.getByTestId("mdx-editor").getAttribute("data-markdown")).toBe("a");
	});
});
