<script lang="ts">
	// Date + time field built on daisyUI's calendar skin for the Cally web
	// component, wrapped in a daisyUI dropdown. Value is a `datetime-local`
	// string (`YYYY-MM-DDTHH:mm`), matching the hidden form input.
	import IconCalendar from '~icons/material-symbols/calendar-today-rounded';

	interface Props {
		value?: string;
		label?: string;
	}

	let { value = $bindable(''), label = 'Departure' }: Props = $props();

	let ready = $state(false);
	let details = $state<HTMLDetailsElement>();

	// The calendar is only needed once the dropdown is opened; loading it on
	// mount made every planner visit fetch the cally chunk.
	function loadCalendar() {
		if (ready) return;
		import('cally').then(() => (ready = true)).catch(() => (ready = false));
	}

	function onToggle(event: Event) {
		if ((event.currentTarget as HTMLDetailsElement).open) loadCalendar();
	}

	const datePart = $derived(value.includes('T') ? value.slice(0, 10) : value);
	const timePart = $derived(value.includes('T') ? value.slice(11, 16) : '');

	const display = $derived(
		value
			? new Date(value).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })
			: 'Any time'
	);

	function onDateChange(event: Event) {
		const date = (event.currentTarget as HTMLElement & { value: string }).value;
		value = date ? `${date}T${timePart || '00:00'}` : '';
	}

	function onTimeInput(event: Event) {
		const time = (event.currentTarget as HTMLInputElement).value;
		if (!datePart) return;
		value = `${datePart}T${time || '00:00'}`;
	}

	function clear() {
		value = '';
		if (details) details.open = false;
	}

	function close() {
		details?.removeAttribute('open');
	}
</script>

<details bind:this={details} class="dropdown w-full" ontoggle={onToggle}>
	<summary class="input w-full cursor-pointer list-none items-center gap-2" aria-label={label}>
		<IconCalendar class="text-secondary h-4 w-4 shrink-0" />
		<span class="grow truncate text-left text-sm {value ? '' : 'opacity-40'}">{display}</span>
	</summary>

	<div
		class="dropdown-content rounded-box border-base-300 bg-base-100 z-30 mt-1 w-full border p-3 shadow-lg"
	>
		{#if ready}
			<calendar-date class="cally w-full" value={datePart} onchange={onDateChange}>
				<!-- slot is a light-DOM attribute; spread keeps svelte-check happy for svg -->
				<svg {...{ slot: 'previous' }} class="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
					<path fill="currentColor" d="M15.4 7.4 14 6l-6 6 6 6 1.4-1.4-4.6-4.6z" />
				</svg>
				<calendar-month></calendar-month>
				<svg {...{ slot: 'next' }} class="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
					<path fill="currentColor" d="m8.6 16.6 1.4 1.4 6-6-6-6-1.4 1.4 4.6 4.6z" />
				</svg>
			</calendar-date>
		{:else}
			<div class="rounded-box bg-base-200 h-48 w-full animate-pulse"></div>
		{/if}

		<label class="input input-sm mt-2 w-full">
			<span class="text-[10px] font-bold uppercase opacity-60">Time</span>
			<input
				type="time"
				class="grow"
				value={timePart}
				oninput={onTimeInput}
				disabled={!datePart}
				aria-label="Departure time"
			/>
		</label>

		<div class="mt-2 flex items-center justify-between">
			<button type="button" class="btn btn-ghost btn-sm" onclick={clear} disabled={!value}>
				Clear
			</button>
			<button type="button" class="btn btn-primary btn-sm" onclick={close}>Done</button>
		</div>
	</div>
</details>
