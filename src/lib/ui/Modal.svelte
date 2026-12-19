<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import { fromAction } from 'svelte/attachments';
	import IconClose from '~icons/material-symbols/close-rounded';
	import IconButton from './IconButton.svelte';
	import { focusTrap, isTopOverlay, registerOverlay, unregisterOverlay } from './overlay';

	type Size = 'xs' | 'sm' | 'md' | 'lg' | 'full';
	type Layer = 'base' | 'raised' | 'top';

	interface Props {
		open: boolean;
		title?: string;
		icon?: Component<{ class?: string }>;
		size?: Size;
		layer?: Layer;
		sheet?: boolean;
		padded?: boolean;
		dismissible?: boolean;
		ariaLabel?: string;
		onclose?: () => void;
		subtitle?: Snippet;
		footer?: Snippet;
		children: Snippet;
	}

	let {
		open = $bindable(false),
		title,
		icon: Icon,
		size = 'md',
		layer = 'base',
		sheet = true,
		padded = true,
		dismissible = true,
		ariaLabel,
		onclose,
		subtitle,
		footer,
		children
	}: Props = $props();

	const id = Symbol('modal');
	const titleId = `modal-title-${Math.random().toString(36).slice(2, 9)}`;

	const LAYER: Record<Layer, string> = {
		base: 'z-[3000]',
		raised: 'z-[4000]',
		top: 'z-[5000]'
	};
	const SIZE: Record<Size, string> = {
		xs: 'sm:max-w-xs',
		sm: 'sm:max-w-sm',
		md: 'sm:max-w-lg',
		lg: 'sm:max-w-2xl',
		full: 'h-[100dvh] sm:h-auto sm:max-w-lg'
	};

	$effect(() => {
		if (!open) return;
		registerOverlay(id);
		return () => unregisterOverlay(id);
	});

	function close() {
		open = false;
		onclose?.();
	}

	function handleWindowKeydown(event: KeyboardEvent) {
		if (!open || !dismissible || event.key !== 'Escape') return;
		if (!isTopOverlay(id)) return;
		event.stopPropagation();
		close();
	}

	function handleBackdropClick(event: MouseEvent) {
		if (dismissible && event.target === event.currentTarget) close();
	}
</script>

<svelte:window onkeydown={handleWindowKeydown} />

{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div
		class="animate-fade-in fixed inset-0 flex justify-center bg-[#1b2b3a]/70 backdrop-blur-[2px] {LAYER[
			layer
		]} {sheet ? 'items-end sm:items-center sm:p-4' : 'items-center p-4'}"
		onclick={handleBackdropClick}
	>
		<div
			class="relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-xl border border-t-4 border-[#1b2b3a]/50 border-t-[#c98a1f] bg-[#fffdf7] shadow-[10px_12px_0_rgba(27,43,58,0.18)] outline-none sm:max-h-[88dvh] sm:rounded-lg {SIZE[
				size
			]} {sheet ? 'animate-slide-up sm:animate-fade-in-scale' : 'animate-fade-in-scale'}"
			role="dialog"
			aria-modal="true"
			aria-label={title ? undefined : ariaLabel}
			aria-labelledby={title ? titleId : undefined}
			tabindex="-1"
			{@attach fromAction(focusTrap)}
		>
			{#if title}
				<header
					class="flex shrink-0 items-start justify-between gap-3 border-b border-[#1b2b3a]/15 px-5 py-3.5"
				>
					<div class="min-w-0">
						<h2
							id={titleId}
							class="font-display flex items-center gap-2 text-lg leading-tight tracking-[-0.025em] text-[#1b2b3a]"
						>
							{#if Icon}
								<span
									class="flex h-8 w-8 items-center justify-center border border-[#1b2b3a]/20 bg-[#f4ecdc] text-[#a24e2c]"
									><Icon class="size-4" /></span
								>
							{/if}
							{title}
						</h2>
						{#if subtitle}
							<div class="mt-0.5 text-xs text-[#1b2b3a]/55">{@render subtitle()}</div>
						{/if}
					</div>
					{#if dismissible}
						<IconButton
							icon={IconClose}
							label="Close"
							size="sm"
							class="-mr-1.5 shrink-0"
							onclick={close}
						/>
					{/if}
				</header>
			{/if}

			<div class="min-h-0 flex-1 overflow-y-auto {padded ? 'px-5 py-4' : ''}">
				{@render children()}
			</div>

			{#if footer}
				<footer class="shrink-0 border-t border-[#1b2b3a]/15 bg-[#f4ecdc]/40 px-5 py-3">
					{@render footer()}
				</footer>
			{/if}
		</div>
	</div>
{/if}
