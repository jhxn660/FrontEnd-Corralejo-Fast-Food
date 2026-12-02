import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

import { enlaceCalificar } from './servicio'

/**
 * QR del tiquete de una venta, dibujado EN EL NAVEGADOR con la librería `qrcode`.
 *
 * El QR lleva el enlace /calificar/<qr>, y ese código es la llave para publicar un comentario:
 * generarlo con un servicio externo (p. ej. api.qrserver.com) le mostraría cada código a un
 * tercero y dejaría el tiquete sin QR cuando no hay internet.
 */
export default function CodigoQr({ venta, tamano = 110, className = '' }) {
  const enlace = enlaceCalificar(venta)
  const [imagen, setImagen] = useState({ enlace: '', url: '' })

  useEffect(() => {
    if (!enlace) return undefined
    let vigente = true
    QRCode.toDataURL(enlace, { width: tamano * 2, margin: 1, errorCorrectionLevel: 'M' })
      .then((url) => vigente && setImagen({ enlace, url }))
      .catch(() => vigente && setImagen({ enlace, url: '' }))
    return () => {
      vigente = false
    }
  }, [enlace, tamano])

  // Mientras se dibuja (o si la venta no trae código), un recuadro del mismo tamaño
  if (!enlace || imagen.enlace !== enlace || !imagen.url) {
    return <div className={`bg-body-tertiary rounded ${className}`} style={{ width: tamano, height: tamano }} aria-hidden="true" />
  }

  return (
    <img
      src={imagen.url}
      width={tamano}
      height={tamano}
      alt={`Código QR del ticket ${venta.ticketId}`}
      className={className}
    />
  )
}
