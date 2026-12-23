import type { TipoDownload } from './api/baixar.ts'

type Props = Record<string, string | number | boolean | null>

type Analytics = { track?: (nome: string, props?: Props) => void }

// Os tipos abaixo são fechados de propósito: o link, o título e o nome do arquivo nunca vão ao analytics.
type Evento =
  | { nome: 'pedido_download'; props: { tipo: TipoDownload } }
  | { nome: 'download_sucesso'; props: { tipo: TipoDownload; segundos: number } }
  | { nome: 'download_erro'; props: { tipo: TipoDownload; erro: string } }
  | { nome: 'download_cancelado'; props: { tipo: TipoDownload } }

// O analytics (a.js no index.html) nunca pode quebrar o site: ausente ou bloqueado, nada acontece.
export function registrar({ nome, props }: Evento): void {
  try {
    ;(globalThis as { analytics?: Analytics }).analytics?.track?.(nome, props)
  } catch {
    // ignorado
  }
}
