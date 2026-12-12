/** Mock of `$app/forms` for component tests. */

type SubmitFn = (input: {
	action: URL;
	formData: FormData;
	formElement: HTMLFormElement;
	controller: AbortController;
	submitter: HTMLElement | null;
	cancel: () => void;
}) => unknown;

type Enhance = (form: HTMLFormElement, submit?: SubmitFn) => { destroy(): void };
type ApplyAction = (result: { type: string; [key: string]: unknown }) => Promise<void>;
type Deserialize = (data: {
	status?: number;
	location?: string;
	type?: string;
	[key: string]: unknown;
}) => {
	type: string;
	status: number;
	[key: string]: unknown;
};

export const enhance: Enhance = () => ({
	destroy() {}
});

export const applyAction: ApplyAction = async () => {};

export const deserialize: Deserialize = (data) => ({
	type: data.type ?? 'success',
	status: data.status ?? 200,
	...data
});
