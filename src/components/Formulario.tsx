import { useRef, useState, type FormEvent } from 'react'
import type { Pedido, TipoDownload } from '../api/baixar.ts'
import { normalizarLink } from '../link.ts'
import { Icone } from './Icone.tsx'

const TIPOS = [
  { valor: 'video', rotulo: 'Vídeo (MP4)', detalhe: 'Até 720p', marcado: 'peer-checked:border-blue-600 peer-checked:bg-blue-50 peer-checked:text-blue-800' },
  { valor: 'audio', rotulo: 'Áudio (MP3)', detalhe: '192 kbps', marcado: 'peer-checked:border-green-600 peer-checked:bg-green-50 peer-checked:text-green-800' },
] as const

const CAMPO =
  'block w-full rounded-lg border bg-white py-3 pl-11 text-base text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 disabled:bg-slate-100 disabled:text-slate-500'

export type Campos = { url: string; tipo: TipoDownload; nome: string }

type Props = {
  campos: Campos
  aoMudar: (campos: Campos) => void
  ocupado: boolean
  /** Texto de espera quando o servidor pediu um intervalo antes da próxima tentativa. */
  espera: string | null
  aoEnviar: (pedido: Pedido) => void
}

export function Formulario({ campos, aoMudar, ocupado, espera, aoEnviar }: Props) {
  const [erroLink, setErroLink] = useState('')
  const campoLink = useRef<HTMLInputElement>(null)
  const podeColar = typeof navigator.clipboard?.readText === 'function'

  function mudarLink(url: string) {
    setErroLink('')
    aoMudar({ ...campos, url })
  }

  async function colar() {
    try {
      const texto = (await navigator.clipboard.readText()).trim()
      if (texto) mudarLink(texto)
    } catch {
      // sem permissão para ler a área de transferência: a pessoa cola no campo
    }
    campoLink.current?.focus()
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (ocupado || espera) return
    const url = normalizarLink(campos.url)
    if (!url) {
      setErroLink(campos.url.trim() ? 'Este endereço não corresponde a um vídeo do YouTube.' : 'Informe o link do vídeo.')
      campoLink.current?.focus()
      return
    }
    aoEnviar({ url, tipo: campos.tipo, nome: campos.nome.trim() || undefined })
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-6 p-5 sm:p-8">
      <div>
        <label htmlFor="link" className="mb-2 block font-semibold">
          Link do vídeo
        </label>
        <div className="relative">
          <Icone nome="link" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
          <input
            ref={campoLink}
            id="link"
            type="text"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={campos.url}
            onChange={(e) => mudarLink(e.target.value)}
            disabled={ocupado}
            placeholder="https://www.youtube.com/watch?v=..."
            aria-invalid={erroLink ? true : undefined}
            aria-describedby="link-ajuda"
            className={`${CAMPO} ${podeColar ? 'pr-20' : 'pr-3'} ${erroLink ? 'border-red-600 focus:ring-red-600' : 'border-slate-300 focus:border-blue-600 focus:ring-blue-600'}`}
          />
          {podeColar && (
            <button
              type="button"
              onClick={colar}
              disabled={ocupado}
              className="absolute inset-y-1.5 right-1.5 rounded-md px-3 text-sm font-semibold text-blue-700 hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 disabled:text-slate-400 disabled:hover:bg-transparent"
            >
              Colar
            </button>
          )}
        </div>
        <p id="link-ajuda" role={erroLink ? 'alert' : undefined} className={`mt-2 text-sm ${erroLink ? 'font-medium text-red-700' : 'text-slate-600'}`}>
          {erroLink || 'Vídeos, Shorts e transmissões já encerradas.'}
        </p>
      </div>

      <fieldset disabled={ocupado}>
        <legend className="mb-2 font-semibold">Formato</legend>
        <div className="grid grid-cols-2 gap-3">
          {TIPOS.map(({ valor, rotulo, detalhe, marcado }) => (
            <label key={valor} className={ocupado ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}>
              <input
                type="radio"
                name="tipo"
                value={valor}
                checked={campos.tipo === valor}
                onChange={() => aoMudar({ ...campos, tipo: valor })}
                className="peer sr-only"
              />
              <span
                className={`flex h-full flex-col gap-2 rounded-lg border-2 border-slate-300 bg-white p-3 text-slate-700 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-blue-600 peer-focus-visible:ring-offset-2 sm:flex-row sm:items-center sm:gap-3 ${ocupado ? '' : 'hover:border-slate-400'} ${marcado}`}
              >
                <Icone nome={valor} className="h-6 w-6" />
                <span>
                  <span className="block whitespace-nowrap font-semibold leading-tight">{rotulo}</span>
                  <span className="block text-sm">{detalhe}</span>
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="nome" className="mb-2 block font-semibold">
          Nome do arquivo <span className="font-normal text-slate-600">(opcional)</span>
        </label>
        <div className="relative">
          <Icone nome="arquivo" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
          <input
            id="nome"
            type="text"
            autoComplete="off"
            maxLength={100}
            value={campos.nome}
            onChange={(e) => aoMudar({ ...campos, nome: e.target.value })}
            disabled={ocupado}
            placeholder="Título do vídeo"
            aria-describedby="nome-ajuda"
            className={`${CAMPO} border-slate-300 pr-3 focus:border-blue-600 focus:ring-blue-600`}
          />
        </div>
        <p id="nome-ajuda" className="mt-2 text-sm text-slate-600">
          Em branco, o arquivo recebe o título do vídeo.
        </p>
      </div>

      <button
        type="submit"
        disabled={ocupado || espera !== null}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3.5 font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-600"
      >
        {!ocupado && !espera && <Icone nome="baixar" />}
        <span className="tabular-nums">{ocupado ? 'Download em andamento' : espera ? `Disponível em ${espera}` : 'Iniciar download'}</span>
      </button>
    </form>
  )
}
