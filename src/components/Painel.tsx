import type { ReactNode } from 'react'
import type { Andamento, Etapa, MotivoErro, TipoDownload } from '../api/baixar.ts'
import type { Situacao } from '../useDownload.ts'
import { Icone } from './Icone.tsx'

const LIMITES = [
  ['Duração', 'até 15 minutos'],
  ['Tamanho', 'até 350 MB'],
  ['Vídeo', 'MP4, até 720p'],
  ['Áudio', 'MP3, 192 kbps'],
  ['Uso', '6 downloads por hora'],
] as const

const TITULOS_ERRO: Record<MotivoErro, string> = {
  pedido_invalido: 'Link não aceito',
  tempo_esgotado: 'Tempo esgotado',
  indisponivel: 'Vídeo não disponível para download',
  limite: 'Limite de uso atingido',
  ocupado: 'Serviço ocupado',
  servidor: 'Download não concluído',
  conexao: 'Sem resposta do servidor',
}

const ETAPAS: readonly Etapa[] = ['fila', 'preparando', 'baixando', 'convertendo', 'recebendo']

function rotuloEtapa(etapa: Etapa, tipo: TipoDownload): string {
  switch (etapa) {
    case 'fila':
      return 'Fila de espera'
    case 'preparando':
      return 'Leitura do vídeo'
    case 'baixando':
      return 'Obtenção no YouTube'
    case 'convertendo':
      return tipo === 'audio' ? 'Conversão para MP3' : 'Montagem do MP4'
    case 'recebendo':
      return 'Envio para o seu dispositivo'
  }
}

const formatarTamanho = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
    : `${Math.max(1, Math.round(bytes / 1024)).toLocaleString('pt-BR')} KB`

const SECUNDARIO =
  'rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-semibold text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500'

function Barra({ porcentagem, rotulo }: { porcentagem: number | null; rotulo: string }) {
  return (
    <div
      role="progressbar"
      aria-label={rotulo}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={porcentagem ?? undefined}
      className="mt-2 h-1.5 overflow-hidden rounded-full bg-blue-100"
    >
      {porcentagem === null ? (
        <div className="h-full w-1/3 animate-percorrer rounded-full bg-blue-600" />
      ) : (
        <div className="h-full rounded-full bg-blue-600 transition-[width] duration-300" style={{ width: `${porcentagem}%` }} />
      )}
    </div>
  )
}

function EmAndamento({ tipo, andamento, aoCancelar }: { tipo: TipoDownload; andamento: Andamento; aoCancelar: () => void }) {
  const { etapa, posicao, titulo, porcentagem } = andamento
  const indice = etapa ? ETAPAS.indexOf(etapa) : -1

  return (
    <>
      <h2 className="text-lg font-bold">Preparando o arquivo</h2>
      <p className="mt-1 line-clamp-2 break-words text-slate-700">{titulo ?? 'Mantenha esta página aberta até o fim.'}</p>

      {etapa === null ? (
        <Barra porcentagem={null} rotulo="Pedido enviado" />
      ) : (
        <ol className="mt-5 space-y-3.5">
          {ETAPAS.map((item, i) => {
            const atual = i === indice
            const feita = i < indice
            const rotulo = rotuloEtapa(item, tipo)
            return (
              <li key={item} aria-current={atual ? 'step' : undefined} className="flex gap-3">
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                    feita ? 'border-blue-600 bg-blue-600 text-white' : atual ? 'border-blue-600' : 'border-slate-300'
                  }`}
                >
                  {feita && <Icone nome="certo" className="h-3 w-3" />}
                  {atual && <span className="h-2 w-2 rounded-full bg-blue-600" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className={`flex justify-between gap-3 ${atual ? 'font-semibold' : 'text-slate-600'}`}>
                    <span>{rotulo}</span>
                    {atual && item === 'fila' && posicao !== null && <span className="tabular-nums">Posição {posicao}</span>}
                    {atual && item !== 'fila' && porcentagem !== null && <span className="tabular-nums">{porcentagem}%</span>}
                  </div>
                  {atual && <Barra porcentagem={item === 'fila' ? null : porcentagem} rotulo={rotulo} />}
                </div>
              </li>
            )
          })}
        </ol>
      )}

      <button type="button" onClick={aoCancelar} className={`${SECUNDARIO} mt-6 w-full`}>
        Cancelar
      </button>
    </>
  )
}

type Props = {
  situacao: Situacao
  espera: string | null
  aoCancelar: () => void
  aoRepetir: () => void
}

export function Painel({ situacao, espera, aoCancelar, aoRepetir }: Props) {
  let conteudo: ReactNode

  switch (situacao.fase) {
    case 'inicial':
      conteudo = (
        <>
          {situacao.cancelado && <p className="mb-5 rounded-lg bg-slate-200/70 px-3 py-2 font-medium text-slate-800">Download cancelado.</p>}
          <h2 className="text-lg font-bold">Limites do serviço</h2>
          <dl className="mt-3 divide-y divide-slate-200">
            {LIMITES.map(([termo, valor]) => (
              <div key={termo} className="flex justify-between gap-4 py-2.5">
                <dt className="text-slate-600">{termo}</dt>
                <dd className="text-right font-medium">{valor}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-slate-600">É feito um download por vez para cada pessoa. Havendo outros pedidos, o seu entra na fila.</p>
        </>
      )
      break

    case 'andamento':
      conteudo = <EmAndamento tipo={situacao.tipo} andamento={situacao.andamento} aoCancelar={aoCancelar} />
      break

    case 'sucesso':
      conteudo = (
        <>
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-green-100 text-green-700">
            <Icone nome="certo" className="h-6 w-6" />
          </span>
          <h2 className="mt-4 text-lg font-bold">Arquivo pronto</h2>
          <p className="mt-1 break-words font-medium text-slate-800">{situacao.nome}</p>
          <p className="text-sm text-slate-600">{formatarTamanho(situacao.tamanho)}</p>
          <p className="mt-4 text-slate-700">O arquivo foi entregue ao navegador. Se ele não aparecer nos seus downloads, salve novamente.</p>
          <a href={situacao.endereco} download={situacao.nome} className={`${SECUNDARIO} mt-5 block text-center`}>
            Salvar novamente
          </a>
        </>
      )
      break

    case 'erro':
      conteudo = (
        <>
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-red-100 text-red-700">
            <Icone nome="alerta" className="h-6 w-6" />
          </span>
          <h2 className="mt-4 text-lg font-bold">{TITULOS_ERRO[situacao.motivo]}</h2>
          <p className="mt-1 break-words text-slate-700">{situacao.mensagem}</p>
          {situacao.motivo !== 'pedido_invalido' && situacao.motivo !== 'indisponivel' && (
            <button type="button" onClick={aoRepetir} disabled={espera !== null} className={`${SECUNDARIO} mt-5 w-full tabular-nums`}>
              {espera ? `Nova tentativa em ${espera}` : 'Tentar novamente'}
            </button>
          )}
        </>
      )
  }

  return conteudo
}

/** Texto curto para leitores de tela; muda só a cada etapa, não a cada ponto percentual. */
export function anuncio(situacao: Situacao): string {
  switch (situacao.fase) {
    case 'inicial':
      return situacao.cancelado ? 'Download cancelado.' : ''
    case 'andamento': {
      const { etapa, posicao } = situacao.andamento
      if (!etapa) return 'Pedido enviado.'
      return etapa === 'fila' && posicao !== null ? `Na fila, posição ${posicao}.` : `${rotuloEtapa(etapa, situacao.tipo)}.`
    }
    case 'sucesso':
      return `Arquivo pronto: ${situacao.nome}.`
    case 'erro':
      return `${TITULOS_ERRO[situacao.motivo]}. ${situacao.mensagem}`
  }
}
