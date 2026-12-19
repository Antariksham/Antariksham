'use client'

import Script from 'next/script'
import { useEffect, useRef, useState } from 'react'
import { recordCloudinaryUpload } from '@/actions/cloudinary-media'
import { requestUploadSignature, uploadedImage } from './cloudinaryUpload'

type Widget = { open(): void; destroy(): void }
type Cloudinary = {
  createUploadWidget(
    options: Record<string, unknown>,
    callback: (error: unknown, result?: { event: string; info?: unknown }) => void,
  ): Widget
}

const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
const apiKey = process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY
const loadError = 'Cloudinary could not load. Refresh the page to retry.'

export function CloudinaryButton({
  onDone, onUploaded,
}: {
  onDone: () => void
  onUploaded?: (asset: { id: string; url: string; title: string | null }) => void
}) {
  const widget = useRef<Widget | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // The widget owns an iframe. Remove it when switching providers or closing
  // the picker, and bind the next upload to the current media search.
  useEffect(() => () => {
    widget.current?.destroy()
    widget.current = null
  }, [onDone, onUploaded])

  async function handleResult(failure: unknown, result?: { event: string; info?: unknown }) {
    if (failure) return setError('Cloudinary upload failed. Please try again.')
    if (result?.event !== 'success') return
    const info = uploadedImage(result.info)
    if (!info) return setError('Cloudinary returned incomplete image details.')
    try {
      const saved = await recordCloudinaryUpload(info)
      if (!saved.id) throw new Error('Upload was not recorded')
      onUploaded?.({ id: saved.id, url: info.secure_url, title: info.original_filename ?? null })
      onDone()
    } catch {
      setError('Image uploaded to Cloudinary, but could not be saved in the media library.')
    }
  }

  function open() {
    setError(null)
    const { cloudinary } = window as Window & { cloudinary?: Cloudinary }
    if (!cloudinary) return setError(loadError)
    try {
      widget.current ??= cloudinary.createUploadWidget({
        cloudName, apiKey,
        uploadPreset: process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET,
        folder: 'cosmos',
        sources: ['local', 'url'],
        multiple: true,
        maxFiles: 10,
        clientAllowedFormats: ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'tiff'],
        maxFileSize: 20_000_000,
        uploadSignature: async (sign: (signature: string) => void, params: Record<string, string>) => {
          const active = widget.current
          try {
            const signature = await requestUploadSignature(params)
            if (active && active === widget.current) sign(signature)
          } catch {
            if (active !== widget.current) return
            // A rejected signature must not leave a pending upload in the iframe.
            active?.destroy()
            widget.current = null
            setError('Could not authorize the upload. Check your session and try again.')
          }
        },
      }, handleResult)
      widget.current.open()
    } catch {
      setError(loadError)
    }
  }

  if (!cloudName || !apiKey) return <span role="alert">Cloudinary uploads are not configured.</span>

  return (
    <div>
      <Script
        src="https://upload-widget.cloudinary.com/global/all.js"
        onReady={() => setReady(true)}
        onError={() => setError(loadError)}
      />
      <button
        type="button"
        disabled={!ready}
        onClick={open}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: '7px',
          padding: '9px 16px', borderRadius: '7px', border: 'none',
          background: 'var(--accent)', color: 'var(--black)',
          fontFamily: 'var(--font-mono)', fontSize: '14px',
          letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 700,
          cursor: ready ? 'pointer' : 'wait',
        }}
      >
        ↑ Upload to Cloudinary
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
