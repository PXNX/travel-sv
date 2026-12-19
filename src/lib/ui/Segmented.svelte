<script lang="ts" generics="T extends string">
	import type { Component } from 'svelte';

	interface Option {
		value: T;
		label: string;
		icon?: Component<{ class?: string }>;
	}

	interface Props {
		options: Option[];
		value: T;
		disabled?: boolean;
		ariaLabel?: string;
		onchange?: (value: T) => void;
	}

	let { options, value, disabled = false, ariaLabel, onchange }: Props = $props();
</script>

<div class="join" role="radiogroup" aria-label={ariaLabel}>
	{#each options as option (option.value)}
		{const selected = $derived(option.value === value)}
		{const Icon = $derived(option.icon)}
		<button
			type="button"
			role="radio"
			aria-checked={selected}
			class="btn btn-xs join-item gap-1 {selected ? 'btn-active btn-primary' : ''}"
			{disabled}
			title={option.label}
			onclick={() => onchange?.(option.value)}
		>
			{#if Icon}
				<Icon class="size-3.5" />
			{/if}
			{option.label}
		</button>
	{/each}
</div>
