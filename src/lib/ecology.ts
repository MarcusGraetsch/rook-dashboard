/**
 * Data-source registry for the ecology page.
 *
 * There is currently no connected telemetry source for energy, CO2, water, or
 * hardware lifecycle data. Public research calculators such as EcoLogits can
 * provide estimates, but they do not measure this installation's workload and
 * are therefore intentionally not used as live values here.
 */

export type EcologyMetric = 'energy' | 'co2' | 'water' | 'hardware'

export interface EcologySource {
  id: string
  name: string
  url: string
  status: 'not_connected'
  metrics: EcologyMetric[]
  reason: string
}

export const ECOLOGY_SOURCES: EcologySource[] = [
  {
    id: 'host-energy-telemetry',
    name: 'Host-/VM-Energiezähler',
    url: '',
    status: 'not_connected',
    metrics: ['energy', 'co2', 'water'],
    reason: 'Kein Energie-, Standort- oder Rechenzentrums-Telemetrieadapter vorhanden.',
  },
  {
    id: 'hardware-inventory-lifecycle',
    name: 'Hardware-Inventar und Lebenszyklusdaten',
    url: '',
    status: 'not_connected',
    metrics: ['hardware'],
    reason: 'Kein belastbares Hardware-Inventar mit Herstellungs- und Lebenszyklusdaten angebunden.',
  },
]

/**
 * The only connected source used by the page: local OpenClaw session files.
 * It supplies observed session/token counts, not ecological impact factors.
 */
export const SESSION_USAGE_SOURCE = {
  id: 'openclaw-local-session-files',
  name: 'OpenClaw lokale Session-Dateien',
  path: '/root/.openclaw/agents/*/sessions/sessions.json',
}
