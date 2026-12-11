// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconMailQuestion, IconPencil, IconPlus, IconTrash } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
	type CalendarEventDTO,
	calendarKeys,
	createCalendarEvent,
	deleteCalendarEvent,
	fetchCalendarEvents,
	updateCalendarEvent,
} from "@/api/calendar";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/ui/loader";
import type { CreateCalendarEventRequest } from "@/db/calendar";
import { CalendarGrid, formatEventDate } from "./calendar-grid";

export interface EventForm {
	title: string;
	description: string;
	day: string;
	month: string;
}

export const EMPTY_FORM: EventForm = { title: "", description: "", day: "", month: "" };

/** Wydarzenie API → stan formularza (input edycji). */
export function eventToForm(event: CalendarEventDTO): EventForm {
	return {
		title: event.title,
		description: event.description ?? "",
		day: String(event.day),
		month: String(event.month),
	};
}

/** Stan formularza → ładunek API: trim tekstu, pola liczbowe jako number. */
export function formToInput(form: EventForm): CreateCalendarEventRequest {
	return {
		title: form.title.trim(),
		description: form.description.trim() || null,
		day: Number(form.day),
		month: Number(form.month),
	};
}

interface CalendarPageProps {
	isAdmin: boolean;
}

/** Strona Kalendarz — wyjęta z trasy (/app/calendar), by testy i knip widziały kod poza routes/**. */
export function CalendarPage({ isAdmin }: CalendarPageProps) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const [addOpen, setAddOpen] = useState(false);
	const [addForm, setAddForm] = useState<EventForm>(EMPTY_FORM);
	const [editing, setEditing] = useState<CalendarEventDTO | null>(null);
	const [editForm, setEditForm] = useState<EventForm>(EMPTY_FORM);
	const [deleting, setDeleting] = useState<CalendarEventDTO | null>(null);

	const eventsQuery = useQuery({
		queryKey: calendarKeys.events,
		queryFn: fetchCalendarEvents,
	});

	const createMutation = useMutation({
		mutationFn: createCalendarEvent,
		onSuccess: async () => {
			setAddForm(EMPTY_FORM);
			setAddOpen(false);
			await queryClient.invalidateQueries({ queryKey: calendarKeys.events });
		},
	});

	const updateMutation = useMutation({
		mutationFn: ({ id, input }: { id: string; input: CreateCalendarEventRequest }) =>
			updateCalendarEvent(id, input),
		onSuccess: async () => {
			setEditing(null);
			await queryClient.invalidateQueries({ queryKey: calendarKeys.events });
		},
	});

	const deleteMutation = useMutation({
		mutationFn: deleteCalendarEvent,
		onSuccess: async () => {
			setDeleting(null);
			await queryClient.invalidateQueries({ queryKey: calendarKeys.events });
		},
	});

	function handleCreate(e: React.FormEvent) {
		e.preventDefault();
		createMutation.reset();
		createMutation.mutate(formToInput(addForm));
	}

	function openEdit(event: CalendarEventDTO) {
		updateMutation.reset();
		setEditForm(eventToForm(event));
		setEditing(event);
	}

	function handleUpdate(e: React.FormEvent) {
		e.preventDefault();
		if (!editing) return;
		updateMutation.mutate({ id: editing.id, input: formToInput(editForm) });
	}

	return (
		<>
			<div className="mb-6 flex items-center gap-2">
				<h1 className="text-2xl font-bold text-foreground">Kalendarz</h1>
				<div className="flex-1" />
				{/* „Zaproponuj datę" (#163, #245): czat zniknął — przycisk prowadzi
			    bezpośrednio do formularza posta z szablonem propozycji (prefilled
			    opis w /app/new?calendar=1). */}
				<Button
					variant="ghost"
					size="lg"
					title="Zaproponuj datę"
					onClick={() => navigate({ to: "/app/new", search: { calendar: true } })}
				>
					<IconMailQuestion className="h-4 w-4" aria-hidden="true" />
					<span className="hidden sm:inline">Zaproponuj datę</span>
				</Button>
				{isAdmin && (
					<Button
						variant="ghost"
						size="lg"
						onClick={() => setAddOpen(true)}
						title="Dodaj wydarzenie"
					>
						<IconPlus className="size-6" aria-hidden="true" />
					</Button>
				)}
			</div>

			<Dialog
				open={addOpen}
				onOpenChange={(open) => {
					setAddOpen(open);
					if (!open) {
						setAddForm(EMPTY_FORM);
						createMutation.reset();
					}
				}}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Dodaj wydarzenie</DialogTitle>
					</DialogHeader>

					{createMutation.isError && (
						<Alert variant="destructive">{createMutation.error.message}</Alert>
					)}

					<form onSubmit={handleCreate} className="space-y-3">
						<EventFormFields form={addForm} setForm={setAddForm} />
						<Button type="submit" disabled={createMutation.isPending} className="w-full">
							{createMutation.isPending ? (
								<Loader loading={createMutation.isPending} />
							) : (
								<IconPlus className="h-4 w-4" aria-hidden="true" />
							)}
							{createMutation.isPending ? "Dodaję..." : "Dodaj"}
						</Button>
					</form>
				</DialogContent>
			</Dialog>

			<Dialog
				open={!!editing}
				onOpenChange={(open) => {
					if (!open) {
						setEditing(null);
						updateMutation.reset();
					}
				}}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Edytuj wydarzenie</DialogTitle>
					</DialogHeader>

					{updateMutation.isError && (
						<Alert variant="destructive">{updateMutation.error.message}</Alert>
					)}

					<form onSubmit={handleUpdate} className="space-y-3">
						<EventFormFields form={editForm} setForm={setEditForm} />
						<Button type="submit" disabled={updateMutation.isPending} className="w-full">
							{updateMutation.isPending ? (
								<Loader loading={updateMutation.isPending} />
							) : (
								<IconPencil className="h-4 w-4" aria-hidden="true" />
							)}
							{updateMutation.isPending ? "Zapisuję..." : "Zapisz zmiany"}
						</Button>
					</form>
				</DialogContent>
			</Dialog>

			<Dialog
				open={!!deleting}
				onOpenChange={(open) => {
					if (!open) {
						setDeleting(null);
						deleteMutation.reset();
					}
				}}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Usunąć wydarzenie?</DialogTitle>
					</DialogHeader>

					{deleting && (
						<p className="text-sm text-muted-foreground">
							Wydarzenie <span className="font-medium text-foreground">{deleting.title}</span> (
							{formatEventDate(deleting.day, deleting.month)}) zostanie trwale usunięte.
						</p>
					)}

					{deleteMutation.isError && (
						<Alert variant="destructive">{deleteMutation.error.message}</Alert>
					)}

					<div className="flex gap-2">
						<Button
							variant="outline"
							className="flex-1"
							onClick={() => setDeleting(null)}
							disabled={deleteMutation.isPending}
						>
							Anuluj
						</Button>
						<Button
							variant="destructive"
							className="flex-1"
							disabled={deleteMutation.isPending}
							onClick={() => deleting && deleteMutation.mutate(deleting.id)}
						>
							{deleteMutation.isPending ? (
								<Loader loading={deleteMutation.isPending} />
							) : (
								<IconTrash className="h-4 w-4" aria-hidden="true" />
							)}
							{deleteMutation.isPending ? "Usuwam..." : "Usuń"}
						</Button>
					</div>
				</DialogContent>
			</Dialog>

			{eventsQuery.data && (
				<CalendarGrid
					events={eventsQuery.data}
					isAdmin={isAdmin}
					onEdit={openEdit}
					onDelete={setDeleting}
				/>
			)}
		</>
	);
}

interface EventFormFieldsProps {
	form: EventForm;
	setForm: React.Dispatch<React.SetStateAction<EventForm>>;
}

function EventFormFields({ form, setForm }: EventFormFieldsProps) {
	return (
		<>
			<Input
				value={form.title}
				onChange={(e) => setForm({ ...form, title: e.target.value })}
				placeholder="Tytuł"
				autoFocus
				required
			/>
			<Input
				value={form.description}
				onChange={(e) => setForm({ ...form, description: e.target.value })}
				placeholder="Opis (opcjonalnie)"
			/>
			<div className="flex gap-2">
				<Input
					type="number"
					min={1}
					max={31}
					value={form.day}
					onChange={(e) => setForm({ ...form, day: e.target.value })}
					placeholder="Dzień (1–31)"
					required
					className="flex-1"
				/>
				<Input
					type="number"
					min={1}
					max={12}
					value={form.month}
					onChange={(e) => setForm({ ...form, month: e.target.value })}
					placeholder="Miesiąc (1–12)"
					required
					className="flex-1"
				/>
			</div>
		</>
	);
}
