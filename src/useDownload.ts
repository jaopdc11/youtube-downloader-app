import { useCallback, useEffect, useRef, useState } from 'react'
import { registrar } from './analytics.ts'
import { baixar, ErroDownload, type Andamento, type MotivoErro, type Pedido, type TipoDownload } from './api/baixar.ts'

export type Situacao =
  | { fase: 'inicial'; cancelado: boolean }
  | { fase: 'andamento'; tipo: TipoDownload; andamento: Andamento }
  | { fase: 'sucesso'; tipo: TipoDownload; nome: string; endereco: string; tamanho: number }
  | { fase: 'erro'; motivo: MotivoErro; mensagem: string; liberaEm: number | null; pedido: Pedido }

const SEM_ANDAMENTO: Andamento = { etapa: null, posicao: null, titulo: null, porcentagem: null }

function salvar(endereco: string, nome: string) {
  const ancora = document.createElement('a')
  ancora.href = endereco
  ancora.download = nome
  document.body.append(ancora)
  ancora.click()
  ancora.remove()
}

export function useDownload(aoConcluir: () => void) {
  const [situacao, setSituacao] = useState<Situacao>({ fase: 'inicial', cancelado: false })
  const controle = useRef<AbortController | null>(null)
  const endereco = useRef<string | null>(null)

  const liberar = useCallback(() => {
    if (endereco.current) URL.revokeObjectURL(endereco.current)
    endereco.current = null
  }, [])

  useEffect(
    () => () => {
      controle.current?.abort()
      liberar()
    },
    [liberar],
  )

  const emAndamento = situacao.fase === 'andamento'
  useEffect(() => {
    if (!emAndamento) return
    const avisar = (evento: BeforeUnloadEvent) => evento.preventDefault()
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [emAndamento])

  async function iniciar(pedido: Pedido) {
    if (controle.current) return
    const atual = new AbortController()
    controle.current = atual
    liberar()

    const { tipo } = pedido
    const inicio = Date.now()
    registrar({ nome: 'pedido_download', props: { tipo } })
    setSituacao({ fase: 'andamento', tipo, andamento: SEM_ANDAMENTO })

    try {
      const arquivo = await baixar(pedido, atual.signal, (novo) => {
        if (atual.signal.aborted) return
        setSituacao((anterior) =>
          anterior.fase === 'andamento'
            ? { ...anterior, andamento: { ...novo, titulo: novo.titulo ?? anterior.andamento.titulo } }
            : anterior,
        )
      })
      endereco.current = URL.createObjectURL(arquivo.conteudo)
      salvar(endereco.current, arquivo.nome)
      registrar({ nome: 'download_sucesso', props: { tipo, segundos: Math.round((Date.now() - inicio) / 1000) } })
      setSituacao({ fase: 'sucesso', tipo, nome: arquivo.nome, endereco: endereco.current, tamanho: arquivo.conteudo.size })
      aoConcluir()
    } catch (erro) {
      if (atual.signal.aborted) {
        registrar({ nome: 'download_cancelado', props: { tipo } })
        setSituacao({ fase: 'inicial', cancelado: true })
        return
      }
      const falha = erro instanceof ErroDownload ? erro : new ErroDownload('servidor', 'Não foi possível concluir o download.')
      registrar({ nome: 'download_erro', props: { tipo, erro: falha.motivo } })
      setSituacao({
        fase: 'erro',
        motivo: falha.motivo,
        mensagem: falha.message,
        liberaEm: falha.esperar === null ? null : Date.now() + falha.esperar * 1000,
        pedido,
      })
    } finally {
      controle.current = null
    }
  }

  return { situacao, iniciar, cancelar: () => controle.current?.abort() }
}
