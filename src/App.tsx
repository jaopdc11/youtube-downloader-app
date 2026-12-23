import { useEffect, useRef, useState } from 'react'
import type { Pedido } from './api/baixar.ts'
import { Formulario, type Campos } from './components/Formulario.tsx'
import { anuncio, Painel } from './components/Painel.tsx'
import { useDownload } from './useDownload.ts'

function formatarEspera(segundos: number): string {
  const minutos = Math.floor(segundos / 60)
  return minutos ? `${minutos} min ${String(segundos % 60).padStart(2, '0')} s` : `${segundos} s`
}

/** Contagem regressiva até o instante informado; null quando não há o que esperar. */
function useEspera(liberaEm: number | null): string | null {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    if (liberaEm === null) return
    setAgora(Date.now())
    const relogio = setInterval(() => {
      setAgora(Date.now())
      if (Date.now() >= liberaEm) clearInterval(relogio)
    }, 1000)
    return () => clearInterval(relogio)
  }, [liberaEm])
  const restante = liberaEm === null ? 0 : Math.ceil((liberaEm - agora) / 1000)
  return restante > 0 ? formatarEspera(restante) : null
}

export default function App() {
  const [campos, setCampos] = useState<Campos>({ url: '', tipo: 'video', nome: '' })
  const { situacao, iniciar, cancelar } = useDownload(() => setCampos((atuais) => ({ ...atuais, url: '', nome: '' })))
  const espera = useEspera(situacao.fase === 'erro' ? situacao.liberaEm : null)
  const painel = useRef<HTMLElement>(null)

  function comecar(pedido: Pedido) {
    void iniciar(pedido)
    // No celular o painel fica abaixo do formulário; o foco vai junto porque o botão usado é desativado.
    painel.current?.focus({ preventScroll: true })
    painel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-8 sm:px-6 sm:py-12 lg:justify-center">
      <header className="mb-7 flex items-center gap-4 sm:mb-9 sm:gap-5">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-red-600 text-white shadow-lg shadow-red-900/20 sm:h-16 sm:w-16" aria-hidden="true">
          <svg className="h-8 w-8 sm:h-9 sm:w-9" fill="currentColor" viewBox="0 0 24 24">
            <path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z" />
          </svg>
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">YouTube Downloader</h1>
          <p className="mt-0.5 text-slate-700 sm:text-lg">Baixe vídeos e áudio do YouTube gratuitamente.</p>
        </div>
      </header>

      <main className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-painel md:grid md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Formulario campos={campos} aoMudar={setCampos} ocupado={situacao.fase === 'andamento'} espera={espera} aoEnviar={comecar} />
        <section
          ref={painel}
          tabIndex={-1}
          aria-label="Situação do download"
          className="border-t border-slate-200 bg-slate-50 p-5 focus:outline-none sm:p-8 md:border-l md:border-t-0"
        >
          <Painel situacao={situacao} espera={espera} aoCancelar={cancelar} aoRepetir={() => situacao.fase === 'erro' && comecar(situacao.pedido)} />
        </section>
      </main>
      <p className="sr-only" role="status">
        {anuncio(situacao)}
      </p>

      <footer className="mt-6 text-sm text-slate-600">
        <p>Baixe somente conteúdo que você tem o direito de baixar. Site independente, sem vínculo com o YouTube.</p>
      </footer>
    </div>
  )
}
