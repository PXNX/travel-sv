<script lang="ts">
	type Tone = 'primary' | 'secondary' | 'accent' | 'neutral';

	interface Props {
		value: string | number;
		label: string;
		tone?: Tone;
		icon?: import('svelte').Component<{ class?: string }>;
		delay?: number;
	}

	let { value, label, tone = 'primary', icon: Icon, delay = 0 }: Props = $props();

	const TONE: Record<Tone, string> = {
		primary: 'text-primary',
		secondary: 'text-secondary',
		accent: 'text-accent',
		neutral: 'text-neutral'
	};

	const valueSize = $derived(String(value).length <= 4 ? 'text-2xl' : 'text-lg');
</script>

<div
	class="stat animate-soft-pop bg-base-100/80 relative min-w-0 p-2 text-center sm:p-3.5"
	style={delay ? `animation-delay: ${delay}ms` : ''}
>
	<span
		class="from-accent animate-draw-line absolute top-0 right-3 left-3 h-px origin-left bg-linear-to-r to-transparent"
	></span>
	{#if Icon}
		<div class="text-secondary mb-1 flex justify-center">
			<span
				class="border-base-content/20 bg-base-200 mx-auto flex h-8 w-8 items-center justify-center border"
			>
				<Icon class="h-4 w-4" />
			</span>
		</div>
	{/if}
	<div class="stat-value font-display tracking-[-0.025em] {valueSize} tabular-nums {TONE[tone]}">
		{value}
	</div>
	<div class="stat-title paper-eyebrow mt-0.5 text-[10px]">{label}</div>
</div>
