// Única porta de entrada para a API de download. Contrato: POST /download e GET /progress/{jobId}.
const BASE = (import.meta.env.VITE_API_URL || 'https://baixar.api.jaopd.dev').replace(/\/+$/, '')

const INTERVALO_ANDAMENTO = 1500

export type TipoDownload = 'audio' | 'video'

export type Etapa = 'fila' | 'preparando' | 'baixando' | 'convertendo' | 'recebendo'

export type Andamento = {
  etapa: Etapa | null
  posicao: number | null
  titulo: string | null
  porcentagem: number | null
}

export type Pedido = {
  url: string
  tipo: TipoDownload
  nome?: string
}

export type Arquivo = {
  conteudo: Blob
  nome: string
  titulo: string | null
}

export type MotivoErro = 'pedido_invalido' | 'tempo_esgotado' | 'indisponivel' | 'limite' | 'ocupado' | 'servidor' | 'conexao'

export class ErroDownload extends Error {
  readonly motivo: MotivoErro
  /** Segundos até uma nova tentativa ser aceita. */
  readonly esperar: number | null

  constructor(motivo: MotivoErro, mensagem: string, esperar: number | null = null) {
    super(mensagem)
    this.motivo = motivo
    this.esperar = esperar
  }
}

const POR_STATUS: Record<number, [MotivoErro, string]> = {
  400: ['pedido_invalido', 'O link informado não foi aceito. Confira o endereço do vídeo.'],
  408: ['tempo_esgotado', 'O vídeo demorou mais do que o permitido. Tente novamente.'],
  422: ['indisponivel', 'Este vídeo não pode ser baixado.'],
  429: ['limite', 'O limite de downloads foi atingido.'],
  503: ['ocupado', 'O serviço está ocupado no momento.'],
}

const SEM_CONEXAO = 'Não foi possível falar com o servidor. Verifique a conexão e tente novamente.'

async function lerErro(resposta: Response): Promise<ErroDownload> {
  const [motivo, padrao] = POR_STATUS[resposta.status] ?? ['servidor', 'O servidor não concluiu o download. Tente novamente mais tarde.']
  let mensagem = padrao
  try {
    const corpo: unknown = await resposta.json()
    const detalhe = (corpo as { detail?: unknown } | null)?.detail
    if (typeof detalhe === 'string' && detalhe.trim()) mensagem = detalhe
  } catch {
    // corpo que não é JSON: fica a mensagem padrão
  }
  const espera = Number(resposta.headers.get('Retry-After'))
  return new ErroDownload(motivo, mensagem, Number.isFinite(espera) && espera > 0 ? Math.ceil(espera) : null)
}

function decodificar(texto: string | null | undefined): string | null {
  if (!texto) return null
  try {
    return decodeURIComponent(texto)
  } catch {
    return texto
  }
}

function nomeDoArquivo(cabecalho: string | null): string | null {
  if (!cabecalho) return null
  const estendido = /filename\*\s*=\s*utf-8''([^;]+)/i.exec(cabecalho)
  if (estendido) return decodificar(estendido[1]?.trim())
  return /filename\s*=\s*"?([^";]+)"?/i.exec(cabecalho)?.[1]?.trim() ?? null
}

async function receber(resposta: Response, aoReceber: (porcentagem: number | null) => void): Promise<Blob> {
  const tipo = resposta.headers.get('Content-Type') ?? 'application/octet-stream'
  if (!resposta.body) return resposta.blob()

  const total = Number(resposta.headers.get('Content-Length')) || 0
  const leitor = resposta.body.getReader()
  const pedacos: Uint8Array<ArrayBuffer>[] = []
  let recebido = 0
  let ultima = -1
  for (;;) {
    const { done, value } = await leitor.read()
    if (done) break
    pedacos.push(value)
    recebido += value.byteLength
    const porcentagem = total ? Math.min(100, Math.floor((recebido / total) * 100)) : null
    if (porcentagem !== null && porcentagem !== ultima) {
      ultima = porcentagem
      aoReceber(porcentagem)
    }
  }
  return new Blob(pedacos, { type: tipo })
}

const ETAPAS_DO_SERVIDOR: readonly string[] = ['fila', 'preparando', 'baixando', 'convertendo']

/** Consulta o andamento até o sinal ser abortado. Falhas e 404 são ignorados: quem decide o resultado é o POST. */
async function acompanhar(jobId: string, sinal: AbortSignal, aoAndar: (andamento: Andamento) => void): Promise<void> {
  while (!sinal.aborted) {
    await new Promise((resolver) => setTimeout(resolver, INTERVALO_ANDAMENTO))
    if (sinal.aborted) return
    try {
      const resposta = await fetch(`${BASE}/progress/${jobId}`, { signal: sinal, cache: 'no-store' })
      if (!resposta.ok) continue
      const { estado, posicao, titulo, porcentagem } = await resposta.json()
      if (sinal.aborted || !ETAPAS_DO_SERVIDOR.includes(estado)) continue
      aoAndar({
        etapa: estado,
        posicao: typeof posicao === 'number' ? posicao : null,
        titulo: typeof titulo === 'string' ? titulo : null,
        porcentagem: typeof porcentagem === 'number' ? Math.min(100, Math.max(0, Math.round(porcentagem))) : null,
      })
    } catch {
      // tenta de novo na próxima volta
    }
  }
}

/** Pede o arquivo e o devolve inteiro. Abortar o sinal cancela também no servidor (rejeita com AbortError). */
export async function baixar(pedido: Pedido, sinal: AbortSignal, aoAndar: (andamento: Andamento) => void): Promise<Arquivo> {
  // randomUUID só existe em contexto seguro; sem ele, o download funciona sem o andamento detalhado.
  const jobId = globalThis.crypto?.randomUUID?.()
  const consulta = new AbortController()
  const pararConsulta = () => consulta.abort()
  sinal.addEventListener('abort', pararConsulta, { once: true })

  try {
    if (jobId) void acompanhar(jobId, consulta.signal, aoAndar)

    const resposta = await fetch(`${BASE}/download`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: pedido.url, downloadType: pedido.tipo, finalName: pedido.nome, jobId }),
      signal: sinal,
    })
    pararConsulta()
    if (!resposta.ok) throw await lerErro(resposta)

    const titulo = decodificar(resposta.headers.get('X-Video-Title'))
    const relatar = (porcentagem: number | null) => aoAndar({ etapa: 'recebendo', posicao: null, titulo, porcentagem })
    relatar(null)
    const conteudo = await receber(resposta, relatar)
    const extensao = pedido.tipo === 'audio' ? 'mp3' : 'mp4'
    return {
      conteudo,
      titulo,
      nome: nomeDoArquivo(resposta.headers.get('Content-Disposition')) ?? `${pedido.nome || titulo || 'download'}.${extensao}`,
    }
  } catch (erro) {
    if (sinal.aborted || erro instanceof ErroDownload) throw erro
    throw new ErroDownload('conexao', SEM_CONEXAO)
  } finally {
    pararConsulta()
    sinal.removeEventListener('abort', pararConsulta)
  }
}
