// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconCheck, IconCopy } from "@tabler/icons-react";
import { useForm } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { setupInstance } from "@/api/setup";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { useCopied } from "@/lib/use-copied";

export function SetupPage() {
	const { copied, copy } = useCopied();
	const mutation = useMutation({
		mutationFn: setupInstance,
	});

	const form = useForm({
		defaultValues: { familyName: "", adminName: "" },
		onSubmit: async ({ value }) => {
			mutation.reset();
			mutation.mutate(value);
		},
	});

	if (mutation.isSuccess) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background px-6">
				<div className="mx-auto w-full max-w-md space-y-6 text-center">
					<h1 className="text-2xl font-bold tracking-tight text-foreground">
						Instancja skonfigurowana
					</h1>
					<p className="text-muted-foreground">Skopiuj poniższy link i wyślij go do admina:</p>
					<div className="flex items-center gap-2 rounded-md border border-border bg-muted p-3">
						<code className="flex-1 break-all text-sm text-foreground">
							{mutation.data.magicLink}
						</code>
						<Button variant="ghost" size="icon" onClick={() => copy(mutation.data.magicLink)}>
							{copied ? (
								<IconCheck className="h-4 w-4" aria-hidden="true" />
							) : (
								<IconCopy className="h-4 w-4" aria-hidden="true" />
							)}
						</Button>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className="flex min-h-screen items-center justify-center bg-background px-6">
			<div className="mx-auto w-full max-w-md space-y-6">
				<div className="text-center">
					<h1 className="text-2xl font-bold tracking-tight text-foreground">
						Skonfiguruj instancję
					</h1>
					<p className="mt-2 text-muted-foreground">Ustaw nazwę rodziny i konto administratora</p>
				</div>

				{mutation.isError && (
					<Alert variant="destructive">
						<AlertDescription>{mutation.error.message}</AlertDescription>
					</Alert>
				)}

				<form
					onSubmit={(e) => {
						e.preventDefault();
						form.handleSubmit();
					}}
					className="space-y-4"
				>
					<form.Field name="familyName">
						{(field) => (
							<div className="space-y-2">
								<Label htmlFor="familyName">Nazwa rodziny</Label>
								<Input
									id="familyName"
									value={field.state.value}
									onChange={(e) => field.handleChange(e.target.value)}
									onBlur={field.handleBlur}
								/>
							</div>
						)}
					</form.Field>

					<form.Field name="adminName">
						{(field) => (
							<div className="space-y-2">
								<Label htmlFor="adminName">Imię administratora</Label>
								<Input
									id="adminName"
									value={field.state.value}
									onChange={(e) => field.handleChange(e.target.value)}
									onBlur={field.handleBlur}
								/>
							</div>
						)}
					</form.Field>

					<form.Subscribe selector={(s) => s.canSubmit}>
						{(canSubmit) => (
							<Button type="submit" className="w-full" disabled={!canSubmit || mutation.isPending}>
								<Loader loading={mutation.isPending} />
								{mutation.isPending ? "Konfigurowanie..." : "Skonfiguruj"}
							</Button>
						)}
					</form.Subscribe>
				</form>
			</div>
		</div>
	);
}
