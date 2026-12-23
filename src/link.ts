const ID = /^[\w-]{11}$/

/** Devolve o endereço canônico do vídeo, sem lista de reprodução nem rastreadores, ou null se não for um vídeo do YouTube. */
export function normalizarLink(texto: string): string | null {
  const bruto = texto.trim()
  if (!bruto) return null

  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(bruto) ? bruto : `https://${bruto}`)
  } catch {
    return null
  }

  const host = url.hostname.replace(/^(www|m|music)\./, '')
  const partes = url.pathname.split('/').filter(Boolean)
  let id: string | null | undefined

  if (host === 'youtu.be') {
    id = partes[0]
  } else if (host === 'youtube.com') {
    if (partes[0] === 'watch') id = url.searchParams.get('v')
    else if (['shorts', 'live', 'embed'].includes(partes[0] ?? '')) id = partes[1]
  }

  return id && ID.test(id) ? `https://www.youtube.com/watch?v=${id}` : null
}
