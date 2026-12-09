import { InstanceBase, InstanceStatus, type SomeCompanionConfigField } from '@companion-module/base'
import { GetConfigFields, type ModuleConfig } from './config.js'
import { UpdateVariableDefinitions, variableValues, type VariablesSchema } from './variables.js'
import { UpgradeScripts } from './upgrades.js'
import { UpdateActions, type ActionsSchema } from './actions.js'
import { UpdateFeedbacks, type FeedbacksSchema } from './feedbacks.js'
import { UpdatePresets } from './presets.js'
import { BridgeClient, type LinkProblem } from './client.js'
import type { Health, PlayerState } from './protocol.js'

export type ModuleSchema = {
	config: ModuleConfig
	secrets: undefined
	actions: ActionsSchema
	feedbacks: FeedbacksSchema
	variables: VariablesSchema
}

export { UpgradeScripts }

export default class ModuleInstance extends InstanceBase<ModuleSchema> {
	config!: ModuleConfig // Set in init()
	playerState: PlayerState | null = null
	#client: BridgeClient | undefined
	#health: Health | undefined

	constructor(internal: unknown) {
		super(internal)
	}

	async init(config: ModuleConfig): Promise<void> {
		this.config = config
		this.UpdateAll()
		this.#connect()
	}

	async destroy(): Promise<void> {
		this.#client?.stop()
		this.#client = undefined
	}

	async configUpdated(config: ModuleConfig): Promise<void> {
		this.config = config
		this.#connect()
	}

	getConfigFields(): SomeCompanionConfigField[] {
		return GetConfigFields()
	}

	UpdateAll(): void {
		UpdateActions(this)
		UpdateFeedbacks(this)
		UpdatePresets(this)
		UpdateVariableDefinitions(this)
		this.setVariableValues(variableValues(null))
	}

	#connect(): void {
		this.#client?.stop()
		this.playerState = null
		this.#health = undefined
		this.#publish()

		const host = this.config.host.trim()
		if (host === '' || !Number.isInteger(this.config.port)) {
			this.updateStatus(InstanceStatus.BadConfig, 'Enter the Mac address and the bridge port')
			return
		}

		this.#client = new BridgeClient(
			{ host, port: this.config.port },
			{
				connecting: () => this.updateStatus(InstanceStatus.Connecting),
				info: (info) => this.log('info', `Connected to apple-music-bridge ${info.version}`),
				health: (h) => {
					this.#health = h
					this.#applyHealth()
				},
				state: (s) => {
					this.playerState = s
					this.#publish()
				},
				down: (p) => this.#linkDown(p),
				log: (level, message) => this.log(level, message),
			},
		)
		this.#client.start()
	}

	#linkDown(p: LinkProblem): void {
		this.playerState = null
		this.#health = undefined
		this.#publish()
		const status =
			p.kind === 'api' || p.kind === 'refused' || p.kind === 'rejected'
				? InstanceStatus.BadConfig
				: InstanceStatus.ConnectionFailure
		this.updateStatus(status, p.message)
	}

	#applyHealth(): void {
		const h = this.#health
		if (!h) return
		if (h.ok) {
			this.updateStatus(InstanceStatus.Ok)
		} else if (h.error_code === 'not_running') {
			this.updateStatus(InstanceStatus.UnknownWarning, 'Music is not running on that Mac')
		} else {
			this.updateStatus(InstanceStatus.UnknownError, h.message ?? h.error_code ?? 'The bridge cannot control Music')
		}
		this.#publish()
	}

	#publish(): void {
		this.setVariableValues(variableValues(this.playerState))
		this.checkAllFeedbacks()
	}

	/** Sends one command to the bridge; a failure is logged and shown, and the action stops there. */
	async send(name: string, args: Record<string, unknown> = {}): Promise<void> {
		if (!this.#client) throw new Error('Not connected to the bridge')
		const result = await this.#client.command(name, args)
		if (!result.ok) {
			const why = result.message ?? result.error_code ?? 'unknown error'
			this.log('warn', `${name} failed: ${why}`)
			throw new Error(why)
		}
	}
}
