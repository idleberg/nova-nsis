type PreprocessMode = 'none' | 'ppo' | 'safeppo';

interface InitializationOptions {
	diagnostics: {
		preprocess_mode: PreprocessMode;
		enabled_on_save: boolean;
	};
	makensis: {
		path: string;
	};
	formatter: {
		comment_style?: string;
		end_of_line?: string;
		print_width?: number;
		single_quote?: boolean;
		trim_empty_lines?: boolean;
	};
}

export function isLanguageServerEnabled(): boolean {
	return nova.config.get('nsis.languageServer.enabled') !== false;
}

// The binary ships inside the extension (see fetch-server.sh); the setting
// overrides it, e.g. to test a local build. It isn't checked here: nova.fs
// needs a filesystem entitlement, so a broken path surfaces via onDidStop.
function resolveServerPath(): string {
	const configured = (nova.config.get('nsis.languageServer.path') as string | null)?.trim();

	return configured?.length ? configured : nova.path.join(nova.extension.path, 'Server', 'nsis-lsp');
}

function getPreprocessMode(): PreprocessMode {
	const mode = nova.config.get('nsis.preprocessMode');

	return mode === 'ppo' || mode === 'safeppo' ? mode : 'none';
}

// Only options nsis-lsp accepts belong here; unknown keys are ignored silently,
// so a typo fails quietly. Indentation is left out — it travels per request in
// textDocument/formatting, taken from the editor's tab settings.
function getFormatterOptions(): InitializationOptions['formatter'] {
	const options: InitializationOptions['formatter'] = {};

	const printWidth = nova.config.get('nsis.format.printWidth');
	if (typeof printWidth === 'number' && printWidth > 0) options.print_width = printWidth;

	const singleQuote = nova.config.get('nsis.format.singleQuote');
	if (typeof singleQuote === 'boolean') options.single_quote = singleQuote;

	const trimEmptyLines = nova.config.get('nsis.format.trimEmptyLines');
	if (typeof trimEmptyLines === 'boolean') options.trim_empty_lines = trimEmptyLines;

	// 'auto' (the default) is omitted, letting the server detect from the file
	const endOfLine = nova.config.get('nsis.format.endOfLine');
	if (endOfLine === 'lf' || endOfLine === 'crlf') options.end_of_line = endOfLine;

	// 'preserve' (the default) is omitted
	const commentStyle = nova.config.get('nsis.format.commentStyle');
	if (commentStyle === 'hash' || commentStyle === 'semi') options.comment_style = commentStyle;

	return options;
}

function getInitializationOptions(): InitializationOptions {
	const makensis = nova.config.get('nsis.pathToMakensis') as string | null;

	return {
		diagnostics: {
			preprocess_mode: getPreprocessMode(),
			enabled_on_save: (nova.config.get('nsis.validate') as string | null) !== 'off',
		},
		makensis: {
			path: makensis?.length ? makensis : '',
		},
		formatter: getFormatterOptions(),
	};
}

export class NsisLanguageServer {
	private languageClient: LanguageClient | null = null;
	private stopListener: Disposable | null = null;
	private isActive = false;
	private generation = 0;

	// While this is false the extension provides no diagnostics and no
	// formatting — both come from the server, there are no built-in fallbacks.
	get active(): boolean {
		return this.isActive;
	}

	get client(): LanguageClient | null {
		return this.isActive ? this.languageClient : null;
	}

	// Nova refuses a second client with the same identifier while the old one is
	// still shutting down, so wait for it; the generation drops starts that were
	// superseded meanwhile (several settings changing at once, or deactivation).
	async start(): Promise<boolean> {
		const stopped = this.stop();
		const generation = ++this.generation;
		await stopped;

		if (generation !== this.generation || !isLanguageServerEnabled()) return false;

		const path = resolveServerPath();

		// nsis-lsp only reads its settings from the initialize request, so any
		// config change has to go through a restart.
		const client = new LanguageClient(
			'nsis-lsp',
			'NSIS Language Server',
			{
				path,
				type: 'stdio',
			},
			{
				syntaxes: ['nsis'],
				initializationOptions: getInitializationOptions(),
				debug: nova.inDevMode(),
			},
		);

		this.stopListener = client.onDidStop((error) => {
			if (!this.isActive) return;

			console.error(`[NSIS] Language server at ${path} stopped:`, error?.message ?? 'unknown reason');

			this.isActive = false;
		});

		this.languageClient = client;

		if (!(await this.launch(client, generation))) return false;

		// onDidStop may already have fired if the server died on launch.
		return this.isActive;
	}

	// After an extension reload the previous context's client may still be
	// shutting down — Nova doesn't await deactivate() — and it's out of reach
	// here, so all we can do is retry until it's gone.
	private async launch(client: LanguageClient, generation: number): Promise<boolean> {
		for (let attempt = 1; ; attempt++) {
			this.isActive = true;

			try {
				client.start();

				return true;
			} catch (err) {
				this.isActive = false;

				if (attempt < 10 && String(err).includes('already running')) {
					await new Promise<void>((resolve) => {
						setTimeout(resolve, 300);
					});
					if (generation !== this.generation) return false;
					continue;
				}

				console.error('[NSIS] Could not start language server:', err);
				await this.stop();

				return false;
			}
		}
	}

	stop(): Promise<void> {
		this.generation++;
		this.isActive = false;

		if (this.stopListener) {
			this.stopListener.dispose();
			this.stopListener = null;
		}

		const client = this.languageClient;
		this.languageClient = null;
		if (!client) return Promise.resolve();

		if (!client.running) {
			client.stop();

			return Promise.resolve();
		}

		return new Promise((resolve) => {
			const listener = client.onDidStop(() => {
				listener.dispose();
				resolve();
			});
			client.stop();
		});
	}
}
