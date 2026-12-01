
import React, { useEffect, useState } from 'react'
import {
  CloudUpload,
  Activity,
  ImagePlus,
  FileText,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  X,
  ShieldCheck,
  FolderOpen,
  Sparkles,
  ChevronDown
} from 'lucide-react'
import { supabase } from '../lib/supabase'

const BUCKET = 'book-prime-files'

export default function UploadsPage({ onNotice }) {
  const [books, setBooks] = useState([])
  const [bookId, setBookId] = useState('')
  const [cover, setCover] = useState(null)
  const [pdf, setPdf] = useState(null)
  const [coverPreview, setCoverPreview] = useState('')
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    loadBooks()
  }, [])

  useEffect(() => {
    if (!cover) {
      setCoverPreview('')
      return
    }

    const url = URL.createObjectURL(cover)
    setCoverPreview(url)

    return () => URL.revokeObjectURL(url)
  }, [cover])

  async function loadBooks() {
    setLoading(true)
    setError('')

    const { data, error } = await supabase
      .from('books')
      .select('id, title, author, cover_url, file_url, updated_at')
      .order('title')

    if (error) {
      setError('Não foi possível carregar os livros: ' + error.message)
    } else {
      setBooks(data || [])
    }

    setLoading(false)
  }

  function validateFiles() {
    if (!bookId) {
      setError('Selecione um livro antes de enviar os arquivos.')
      return false
    }

    if (!cover && !pdf) {
      setError('Selecione uma capa ou um arquivo PDF.')
      return false
    }

    if (
      cover &&
      !['image/jpeg', 'image/png', 'image/webp'].includes(cover.type)
    ) {
      setError('A capa precisa estar em JPG, PNG ou WebP.')
      return false
    }

    if (pdf && pdf.type !== 'application/pdf') {
      setError('O arquivo do livro precisa estar no formato PDF.')
      return false
    }

    return true
  }

  function getExtension(file) {
    return file.name.split('.').pop().toLowerCase()
  }

  async function uploadFile(file, folder) {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
    if (sessionError || !sessionData?.session?.access_token) {
      throw new Error('Sua sessão expirou. Entre novamente no painel.')
    }

    const form = new FormData()
    form.append('bookId', bookId)
    form.append('folder', folder)
    form.append('file', file)

    const response = await fetch('https://book-prime.kaiservlogg.workers.dev/api/admin/storage/upload', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${sessionData.session.access_token}`
      },
      body: form
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(result.error || 'Não foi possível enviar o arquivo.')
    if (!result.path) throw new Error('O armazenamento não retornou o caminho do arquivo.')
    return result.path
  }

  async function handleUpload(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!validateFiles()) return

    setUploading(true)

    const uploadedPaths = []
    const updates = {}

    try {
      const selectedBook = books.find(book => book.id === bookId)

      if (!selectedBook) {
        throw new Error('Livro selecionado não encontrado.')
      }

      if (cover) {
        const path = await uploadFile(cover, 'covers')
        uploadedPaths.push(path)
        updates.cover_url = path
      }

      if (pdf) {
        const path = await uploadFile(pdf, 'books')
        uploadedPaths.push(path)
        updates.file_url = path
      }

      const { error: updateError } = await supabase
        .from('books')
        .update(updates)
        .eq('id', bookId)

      if (updateError) throw updateError

      const oldPaths = []

      if (cover && selectedBook.cover_url) {
        oldPaths.push(selectedBook.cover_url)
      }

      if (pdf && selectedBook.file_url) {
        oldPaths.push(selectedBook.file_url)
      }

      const removableOldPaths = oldPaths.filter(
        path => !path.startsWith('http')
      )

      if (removableOldPaths.length) {
        const { data: sessionData } = await supabase.auth.getSession()
        const removal = await fetch('https://book-prime.kaiservlogg.workers.dev/api/admin/storage/delete', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionData?.session?.access_token || ''}`
          },
          body: JSON.stringify({ paths: removableOldPaths })
        })
        if (!removal.ok) {
          console.warn('Não foi possível remover arquivos antigos:', await removal.text())
        }
      }

      setBooks(previous =>
        previous.map(book =>
          book.id === bookId ? { ...book, ...updates } : book
        )
      )

      setCover(null)
      setPdf(null)

      setSuccess('Arquivos enviados e associados ao livro com sucesso!')
      onNotice?.('Upload concluído com sucesso.')
    } catch (err) {
      if (uploadedPaths.length) {
        const { data: sessionData } = await supabase.auth.getSession()
        await fetch('https://book-prime.kaiservlogg.workers.dev/api/admin/storage/delete', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionData?.session?.access_token || ''}`
          },
          body: JSON.stringify({ paths: uploadedPaths })
        }).catch(() => {})
      }

      setError('Erro no upload: ' + err.message)
    } finally {
      setUploading(false)
    }
  }

  function clearSelection() {
    setCover(null)
    setPdf(null)
    setError('')
    setSuccess('')
  }

  const selectedBook = books.find(book => book.id === bookId)

  return (
    <div className="bp-upload">
      <style>{`
        .bp-upload {
          width: 100%;
          min-width: 0;
          padding: 4px 0 24px;
          color: var(--white);
          font-family: inherit;
        }

        .bp-upload,
        .bp-upload * {
          box-sizing: border-box;
        }

        .bp-upload button,
        .bp-upload input,
        .bp-upload select {
          font-family: inherit;
        }

        .bp-upload .bp-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 18px;
          margin-bottom: 25px;
        }

        .bp-upload .bp-eyebrow {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 10px;
          color: var(--blue);
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.7px;
        }

        .bp-upload .bp-heading h1 {
          margin: 0;
          color: var(--white);
          font-family: 'Manrope', sans-serif;
          font-size: clamp(23px, 2.5vw, 29px);
          font-weight: 800;
          letter-spacing: -.8px;
          overflow-wrap: anywhere;
        }

        .bp-upload .bp-heading p {
          margin: 8px 0 0;
          color: var(--muted);
          font-size: 12px;
          line-height: 1.7;
        }

        .bp-upload .bp-heading-icon {
          display: grid;
          place-items: center;
          flex-shrink: 0;
          width: 49px;
          height: 49px;
          color: #70afff;
          border: 1px solid rgba(49,136,255,.25);
          border-radius: 14px;
          background: linear-gradient(145deg, #142c4b, #0c1728);
          box-shadow: 0 0 25px rgba(49,136,255,.09);
        }

        .bp-upload .bp-storage {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          min-width: 0;
          padding: 17px 19px;
          margin-bottom: 19px;
          border: 1px solid rgba(49,136,255,.19);
          border-radius: 13px;
          background:
            radial-gradient(ellipse at 0% 0%, rgba(49,136,255,.13), transparent 65%),
            var(--panel);
        }

        .bp-upload .bp-storage-left {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
        }

        .bp-upload .bp-storage-icon {
          display: grid;
          place-items: center;
          flex-shrink: 0;
          width: 40px;
          height: 40px;
          color: #70afff;
          border: 1px solid rgba(49,136,255,.16);
          border-radius: 11px;
          background: rgba(49,136,255,.11);
        }

        .bp-upload .bp-storage strong {
          display: block;
          color: var(--white);
          font-size: 12px;
          font-weight: 700;
        }

        .bp-upload .bp-storage small {
          display: block;
          margin-top: 5px;
          color: var(--muted);
          font-size: 10px;
          overflow-wrap: anywhere;
        }

        .bp-upload .bp-storage-status {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          flex-shrink: 0;
          color: #72b4ff;
          font-size: 10px;
          font-weight: 700;
        }

        .bp-upload .bp-panel {
          min-width: 0;
          padding: 22px;
          border: 1px solid var(--line);
          border-radius: 14px;
          background: linear-gradient(145deg, var(--panel), #090e17);
          box-shadow: 0 12px 32px rgba(0,0,0,.13);
        }

        .bp-upload .bp-section-heading {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 21px;
        }

        .bp-upload .bp-section-icon {
          display: grid;
          place-items: center;
          flex-shrink: 0;
          width: 39px;
          height: 39px;
          color: #60a7ff;
          border: 1px solid rgba(49,136,255,.2);
          border-radius: 10px;
          background: rgba(49,136,255,.1);
        }

        .bp-upload .bp-section-heading h2,
        .bp-upload .bp-files-heading h2 {
          margin: 0;
          color: var(--white);
          font-family: 'Manrope', sans-serif;
          font-size: 13px;
          font-weight: 800;
        }

        .bp-upload .bp-section-heading p,
        .bp-upload .bp-files-heading p {
          margin: 5px 0 0;
          color: var(--muted);
          font-size: 10px;
          line-height: 1.5;
        }

        .bp-upload .bp-field-label {
          display: block;
          margin-bottom: 9px;
          color: #c9d6e8;
          font-size: 11px;
          font-weight: 700;
        }

        .bp-upload .bp-required {
          color: var(--blue);
        }

        .bp-upload .bp-select-wrap {
          position: relative;
          min-width: 0;
        }

        .bp-upload select {
          display: block;
          width: 100%;
          min-width: 0;
          height: 45px;
          appearance: none;
          padding: 0 42px 0 13px;
          color: var(--white);
          outline: none;
          border: 1px solid #1e2e44;
          border-radius: 9px;
          background: #080e18;
          font-size: 11px;
          transition: .2s ease;
        }

        .bp-upload select:focus {
          border-color: var(--blue);
          box-shadow: 0 0 0 3px rgba(49,136,255,.1);
        }

        .bp-upload select option {
          color: white;
          background: #101927;
        }

        .bp-upload .bp-select-arrow {
          position: absolute;
          top: 50%;
          right: 14px;
          color: #8295b2;
          transform: translateY(-50%);
          pointer-events: none;
        }

        .bp-upload .bp-book-selected {
          display: flex;
          align-items: center;
          gap: 11px;
          min-width: 0;
          padding: 12px 14px;
          margin-top: 11px;
          border: 1px solid rgba(49,136,255,.17);
          border-radius: 9px;
          background: rgba(49,136,255,.07);
        }

        .bp-upload .bp-book-selected-icon {
          flex-shrink: 0;
          color: #70afff;
        }

        .bp-upload .bp-book-selected strong {
          display: block;
          color: #e8f1ff;
          font-size: 11px;
          overflow-wrap: anywhere;
        }

        .bp-upload .bp-book-selected span {
          display: block;
          margin-top: 4px;
          color: #8396b1;
          font-size: 10px;
          overflow-wrap: anywhere;
        }

        .bp-upload .bp-divider {
          height: 1px;
          margin: 23px 0;
          background: var(--line);
        }

        .bp-upload .bp-files-heading {
          margin-bottom: 15px;
        }

        .bp-upload .bp-files-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0,1fr));
          gap: 14px;
        }

        .bp-upload .bp-file-card {
          min-width: 0;
          padding: 17px;
          border: 1px solid var(--line);
          border-radius: 12px;
          background: linear-gradient(145deg, var(--panel2), #0a101a);
          transition: border-color .2s ease;
        }

        .bp-upload .bp-file-card:hover {
          border-color: rgba(49,136,255,.38);
        }

        .bp-upload .bp-file-heading {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
          margin-bottom: 14px;
        }

        .bp-upload .bp-file-icon {
          display: grid;
          place-items: center;
          flex-shrink: 0;
          width: 36px;
          height: 36px;
          color: #70afff;
          border: 1px solid rgba(49,136,255,.17);
          border-radius: 10px;
          background: rgba(49,136,255,.1);
        }

        .bp-upload .bp-file-heading h3 {
          margin: 0;
          color: var(--white);
          font-size: 11px;
          font-weight: 700;
        }

        .bp-upload .bp-file-heading p {
          margin: 4px 0 0;
          color: var(--muted);
          font-size: 9px;
        }

        .bp-upload .bp-dropzone {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-direction: column;
          gap: 9px;
          min-width: 0;
          min-height: 155px;
          padding: 16px 12px;
          overflow: hidden;
          text-align: center;
          border: 1px dashed rgba(91,151,231,.38);
          border-radius: 10px;
          background: rgba(49,136,255,.045);
          cursor: pointer;
          transition: .2s ease;
        }

        .bp-upload .bp-dropzone:hover {
          border-color: var(--blue);
          background: rgba(49,136,255,.1);
        }

        .bp-upload .bp-dropzone > svg {
          color: #70aaff;
        }

        .bp-upload .bp-dropzone strong {
          max-width: 100%;
          color: #e8f1ff;
          font-size: 11px;
          overflow-wrap: anywhere;
          word-break: break-word;
        }

        .bp-upload .bp-dropzone span {
          color: var(--muted);
          font-size: 9px;
          line-height: 1.5;
        }

        .bp-upload .bp-dropzone input {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          opacity: 0;
          cursor: pointer;
        }

        .bp-upload .bp-preview {
          width: 66px;
          height: 82px;
          object-fit: cover;
          border: 1px solid rgba(119,168,232,.35);
          border-radius: 7px;
          box-shadow: 0 5px 15px rgba(0,0,0,.3);
        }

        .bp-upload .bp-pdf-preview {
          display: grid;
          place-items: center;
          width: 49px;
          height: 57px;
          color: #76b2ff;
          border: 1px solid rgba(92,157,255,.2);
          border-radius: 8px;
          background: #1b3454;
        }

        .bp-upload .bp-clear {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 7px 0;
          margin-top: 5px;
          color: var(--red);
          font-size: 10px;
          border: 0;
          background: transparent;
          cursor: pointer;
        }

        .bp-upload .bp-file-status {
          display: flex;
          align-items: flex-start;
          gap: 7px;
          margin-top: 12px;
          color: #8d9bb0;
          font-size: 9px;
          line-height: 1.5;
        }

        .bp-upload .bp-file-status svg {
          flex-shrink: 0;
          color: var(--green);
        }

        .bp-upload .bp-message {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 12px 14px;
          margin-top: 17px;
          border-radius: 9px;
          font-size: 11px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .bp-upload .bp-message svg {
          flex-shrink: 0;
          margin-top: 1px;
        }

        .bp-upload .bp-error {
          color: #ffabb4;
          border: 1px solid rgba(255,101,120,.2);
          background: rgba(255,101,120,.07);
        }

        .bp-upload .bp-success {
          color: #83e3b5;
          border: 1px solid rgba(53,212,154,.2);
          background: rgba(53,212,154,.07);
        }

        .bp-upload .bp-note {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 12px 13px;
          margin-top: 18px;
          color: var(--muted);
          font-size: 10px;
          line-height: 1.7;
          border: 1px solid var(--line);
          border-radius: 9px;
          background: rgba(8,14,23,.6);
        }

        .bp-upload .bp-note svg {
          flex-shrink: 0;
          color: #6caaff;
        }

        .bp-upload .bp-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          flex-wrap: wrap;
          gap: 9px;
          margin-top: 20px;
          padding-top: 17px;
          border-top: 1px solid var(--line);
        }

        .bp-upload .bp-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 40px;
          padding: 0 14px;
          color: white;
          font-size: 10px;
          font-weight: 700;
          border: 1px solid transparent;
          border-radius: 9px;
          cursor: pointer;
          transition: .2s ease;
        }

        .bp-upload .bp-button:disabled {
          opacity: .55;
          cursor: not-allowed;
        }

        .bp-upload .bp-button-secondary {
          color: #aab7ca;
          border-color: #26364b;
          background: #101722;
        }

        .bp-upload .bp-button-secondary:hover:not(:disabled) {
          color: white;
          background: #182538;
        }

        .bp-upload .bp-button-primary {
          color: white;
          border-color: #3287f4;
          background: linear-gradient(135deg, var(--blue), var(--blue2));
          box-shadow: 0 5px 18px rgba(49,136,255,.17);
        }

        .bp-upload .bp-button-primary:hover:not(:disabled) {
          filter: brightness(1.1);
          transform: translateY(-1px);
        }

        .bp-upload .bp-empty {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 15px;
          color: #9aaac1;
          font-size: 11px;
          border: 1px solid var(--line);
          border-radius: 9px;
          background: #0b111b;
        }

        .bp-upload .bp-inventory {
          padding: 19px;
          margin-bottom: 19px;
          border: 1px solid var(--line);
          border-radius: 14px;
          background: linear-gradient(145deg, var(--panel), #090e17);
        }

        .bp-upload .bp-inventory-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 15px;
        }

        .bp-upload .bp-inventory-heading h2 {
          margin: 0;
          color: var(--white);
          font: 800 13px 'Manrope', sans-serif;
        }

        .bp-upload .bp-inventory-heading p {
          margin: 5px 0 0;
          color: var(--muted);
          font-size: 10px;
          line-height: 1.5;
        }

        .bp-upload .bp-inventory-refresh,
        .bp-upload .bp-inventory-select {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          min-height: 34px;
          padding: 0 11px;
          color: #c8dcf7;
          border: 1px solid #29466a;
          border-radius: 8px;
          background: #101d2d;
          font-size: 10px;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
        }

        .bp-upload .bp-inventory-refresh:disabled {
          opacity: .55;
          cursor: not-allowed;
        }

        .bp-upload .bp-inventory-stats {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 9px;
          margin-bottom: 13px;
        }

        .bp-upload .bp-inventory-stats > div {
          min-width: 0;
          padding: 12px;
          border: 1px solid rgba(49,136,255,.13);
          border-radius: 9px;
          background: rgba(49,136,255,.045);
        }

        .bp-upload .bp-inventory-stats span,
        .bp-upload .bp-inventory-stats strong {
          display: block;
        }

        .bp-upload .bp-inventory-stats span {
          color: var(--muted);
          font-size: 9px;
          line-height: 1.4;
        }

        .bp-upload .bp-inventory-stats strong {
          margin-top: 5px;
          color: #eaf3ff;
          font: 800 20px 'Manrope', sans-serif;
        }

        .bp-upload .bp-inventory-list {
          display: grid;
          gap: 7px;
        }

        .bp-upload .bp-inventory-row {
          display: grid;
          grid-template-columns: minmax(150px, 1fr) auto auto;
          align-items: center;
          gap: 12px;
          padding: 11px 12px;
          border: 1px solid var(--line);
          border-radius: 9px;
          background: rgba(5,10,17,.35);
        }

        .bp-upload .bp-inventory-book {
          display: flex;
          align-items: center;
          gap: 9px;
          min-width: 0;
          color: #70afff;
        }

        .bp-upload .bp-inventory-book > div {
          min-width: 0;
        }

        .bp-upload .bp-inventory-book strong,
        .bp-upload .bp-inventory-book span {
          display: block;
          overflow-wrap: anywhere;
        }

        .bp-upload .bp-inventory-book strong {
          color: #e8f1ff;
          font-size: 10px;
        }

        .bp-upload .bp-inventory-book span {
          margin-top: 3px;
          color: var(--muted);
          font-size: 9px;
        }

        .bp-upload .bp-inventory-assets {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }

        .bp-upload .bp-inventory-assets span {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 5px 7px;
          border-radius: 6px;
          font-size: 9px;
          white-space: nowrap;
        }

        .bp-upload .bp-asset-ready {
          color: #85ddb3;
          border: 1px solid rgba(53,212,154,.17);
          background: rgba(53,212,154,.06);
        }

        .bp-upload .bp-asset-missing {
          color: #f0bd79;
          border: 1px solid rgba(240,189,121,.17);
          background: rgba(240,189,121,.06);
        }

        .bp-upload .bp-inventory-empty {
          padding: 15px;
          color: var(--muted);
          font-size: 10px;
          text-align: center;
        }

        @media (max-width: 720px) {
          .bp-upload .bp-inventory-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .bp-upload .bp-inventory-row {
            grid-template-columns: minmax(0, 1fr) auto;
          }

          .bp-upload .bp-inventory-assets {
            grid-column: 1 / -1;
            grid-row: 2;
          }

          .bp-upload .bp-inventory-select {
            grid-column: 2;
            grid-row: 1;
          }
        }

        .bp-upload .bp-footer {
          padding-top: 22px;
          color: #64748a;
          font-size: 9px;
          text-align: center;
          letter-spacing: .3px;
        }

        .bp-upload .bp-footer span {
          color: var(--blue);
          padding: 0 4px;
        }

        .bp-upload .bp-spin {
          animation: bp-rotate 1s linear infinite;
        }

        @keyframes bp-rotate {
          to { transform: rotate(360deg); }
        }

        @media (max-width: 900px) {
          .bp-upload .bp-panel {
            padding: 19px;
          }

          .bp-upload .bp-files-grid {
            gap: 11px;
          }

          .bp-upload .bp-file-card {
            padding: 14px;
          }
        }

        @media (max-width: 720px) {
          .bp-upload {
            padding-top: 0;
          }

          .bp-upload .bp-heading {
            margin-bottom: 20px;
          }

          .bp-upload .bp-storage {
            padding: 14px;
          }

          .bp-upload .bp-panel {
            padding: 16px;
          }

          .bp-upload .bp-files-grid {
            grid-template-columns: 1fr;
          }

          .bp-upload .bp-file-card {
            padding: 16px;
          }

          .bp-upload .bp-dropzone {
            min-height: 145px;
          }

          .bp-upload .bp-actions {
            align-items: stretch;
            flex-direction: column-reverse;
          }

          .bp-upload .bp-button {
            width: 100%;
          }
        }

        @media (max-width: 420px) {
          .bp-upload .bp-heading-icon {
            width: 41px;
            height: 41px;
            border-radius: 11px;
          }

          .bp-upload .bp-heading-icon svg {
            width: 21px;
            height: 21px;
          }

          .bp-upload .bp-eyebrow {
            font-size: 8px;
            letter-spacing: 1.1px;
          }

          .bp-upload .bp-heading h1 {
            font-size: 22px;
          }

          .bp-upload .bp-heading p {
            font-size: 11px;
          }

          .bp-upload .bp-storage {
            align-items: flex-start;
            gap: 9px;
            padding: 12px;
          }

          .bp-upload .bp-storage-icon {
            width: 35px;
            height: 35px;
          }

          .bp-upload .bp-storage strong {
            font-size: 10px;
          }

          .bp-upload .bp-storage small {
            font-size: 9px;
          }

          .bp-upload .bp-storage-status {
            font-size: 0;
          }

          .bp-upload .bp-storage-status svg {
            width: 17px;
            height: 17px;
          }

          .bp-upload .bp-panel {
            padding: 13px;
          }

          .bp-upload .bp-file-card {
            padding: 12px;
          }

          .bp-upload .bp-divider {
            margin: 19px 0;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .bp-upload *,
          .bp-upload *::before,
          .bp-upload *::after {
            animation-duration: .01ms !important;
            transition-duration: .01ms !important;
          }
        }
      `}</style>

      <header className="bp-heading">
        <div>
          <div className="bp-eyebrow">
            <Sparkles size={13} />
            BOOK PRIME / BIBLIOTECA DIGITAL
          </div>

          <h1>Central de uploads</h1>
          <p>Gerencie capas e arquivos digitais dos seus livros.</p>
        </div>

        <div className="bp-heading-icon">
          <CloudUpload size={24} />
        </div>
      </header>

      <div className="bp-storage">
        <div className="bp-storage-left">
          <div className="bp-storage-icon">
            <FolderOpen size={20} />
          </div>

          <div>
            <strong>Armazenamento de arquivos</strong>
            <small>Bucket configurado: {BUCKET}</small>
          </div>
        </div>

        <div className="bp-storage-status">
          <ShieldCheck size={15} />
          Configurado
        </div>
      </div>

      <section className="bp-inventory">
        <div className="bp-inventory-heading">
          <div>
            <h2>Arquivos vinculados ao catálogo</h2>
            <p>Confira rapidamente quais livros já possuem capa e PDF cadastrados.</p>
          </div>
          <button type="button" className="bp-inventory-refresh" onClick={loadBooks} disabled={loading || uploading}>
            <Activity size={14} /> Atualizar inventário
          </button>
        </div>

        <div className="bp-inventory-stats">
          <div><span>Livros cadastrados</span><strong>{loading ? '—' : books.length}</strong></div>
          <div><span>Capas vinculadas</span><strong>{loading ? '—' : books.filter(book => Boolean(book.cover_url)).length}</strong></div>
          <div><span>PDFs vinculados</span><strong>{loading ? '—' : books.filter(book => Boolean(book.file_url)).length}</strong></div>
          <div><span>Arquivos pendentes</span><strong>{loading ? '—' : books.filter(book => !book.cover_url || !book.file_url).length}</strong></div>
        </div>

        <div className="bp-inventory-list">
          {loading ? (
            <div className="bp-inventory-empty">Carregando inventário de arquivos...</div>
          ) : books.length === 0 ? (
            <div className="bp-inventory-empty">Nenhum livro cadastrado no catálogo.</div>
          ) : books.map(book => (
            <div className="bp-inventory-row" key={book.id}>
              <div className="bp-inventory-book">
                <BookOpen size={16} />
                <div><strong>{book.title}</strong><span>{book.author || 'Autor não informado'}</span></div>
              </div>
              <div className="bp-inventory-assets">
                <span className={book.cover_url ? 'bp-asset-ready' : 'bp-asset-missing'}>
                  <ImagePlus size={13} /> Capa {book.cover_url ? 'vinculada' : 'pendente'}
                </span>
                <span className={book.file_url ? 'bp-asset-ready' : 'bp-asset-missing'}>
                  <FileText size={13} /> PDF {book.file_url ? 'vinculado' : 'pendente'}
                </span>
              </div>
              <button type="button" className="bp-inventory-select" onClick={() => {
                setBookId(book.id)
                setError('')
                setSuccess('')
                document.getElementById('bp-upload-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }}>Gerenciar</button>
            </div>
          ))}
        </div>
      </section>

      <form id="bp-upload-form" className="bp-panel" onSubmit={handleUpload}>
        <div className="bp-section-heading">
          <div className="bp-section-icon">
            <BookOpen size={18} />
          </div>

          <div>
            <h2>Livro de destino</h2>
            <p>Escolha onde os arquivos serão associados.</p>
          </div>
        </div>

        {loading ? (
          <div className="bp-empty">
            <LoaderCircle size={17} className="bp-spin" />
            Carregando biblioteca...
          </div>
        ) : (
          <>
            <label className="bp-field-label">
              Selecione um livro <span className="bp-required">*</span>
            </label>

            <div className="bp-select-wrap">
              <select
                value={bookId}
                onChange={event => {
                  setBookId(event.target.value)
                  setError('')
                  setSuccess('')
                }}
              >
                <option value="">Escolha um livro cadastrado...</option>

                {books.map(book => (
                  <option key={book.id} value={book.id}>
                    {book.title} — {book.author}
                  </option>
                ))}
              </select>

              <ChevronDown
                className="bp-select-arrow"
                size={16}
              />
            </div>
          </>
        )}

        {selectedBook && (
          <div className="bp-book-selected">
            <BookOpen
              className="bp-book-selected-icon"
              size={18}
            />

            <div>
              <strong>{selectedBook.title}</strong>
              <span>{selectedBook.author}</span>
            </div>
          </div>
        )}

        <div className="bp-divider" />

        <div className="bp-files-heading">
          <h2>Arquivos do livro</h2>
          <p>Selecione os arquivos que deseja enviar.</p>
        </div>

        <div className="bp-files-grid">
          <section className="bp-file-card">
            <div className="bp-file-heading">
              <div className="bp-file-icon">
                <ImagePlus size={18} />
              </div>

              <div>
                <h3>Capa do livro</h3>
                <p>Imagem JPG, PNG ou WebP</p>
              </div>
            </div>

            <label className="bp-dropzone">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={event => {
                  setCover(event.target.files?.[0] || null)
                  setError('')
                  setSuccess('')
                }}
              />

              {coverPreview ? (
                <img
                  className="bp-preview"
                  src={coverPreview}
                  alt="Prévia da capa"
                />
              ) : (
                <ImagePlus size={27} />
              )}

              <strong>
                {cover ? cover.name : 'Selecionar imagem'}
              </strong>

              <span>
                {cover
                  ? 'Imagem pronta para envio'
                  : 'Clique para escolher a capa'}
              </span>
            </label>

            {cover && (
              <button
                type="button"
                className="bp-clear"
                onClick={() => setCover(null)}
              >
                <X size={13} />
                Remover imagem
              </button>
            )}

            <div className="bp-file-status">
              <CheckCircle2 size={14} />

              {selectedBook?.cover_url
                ? 'O livro já possui uma capa'
                : 'Nenhuma capa cadastrada'}
            </div>
          </section>

          <section className="bp-file-card">
            <div className="bp-file-heading">
              <div className="bp-file-icon">
                <FileText size={18} />
              </div>

              <div>
                <h3>Arquivo digital</h3>
                <p>Documento PDF</p>
              </div>
            </div>

            <label className="bp-dropzone">
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={event => {
                  setPdf(event.target.files?.[0] || null)
                  setError('')
                  setSuccess('')
                }}
              />

              {pdf ? (
                <div className="bp-pdf-preview">
                  <FileText size={27} />
                </div>
              ) : (
                <FileText size={27} />
              )}

              <strong>
                {pdf ? pdf.name : 'Selecionar PDF'}
              </strong>

              <span>
                {pdf
                  ? 'Documento pronto para envio'
                  : 'Clique para escolher o arquivo'}
              </span>
            </label>

            {pdf && (
              <button
                type="button"
                className="bp-clear"
                onClick={() => setPdf(null)}
              >
                <X size={13} />
                Remover PDF
              </button>
            )}

            <div className="bp-file-status">
              <CheckCircle2 size={14} />

              {selectedBook?.file_url
                ? 'O livro já possui um PDF'
                : 'Nenhum PDF cadastrado'}
            </div>
          </section>
        </div>

        {error && (
          <div className="bp-message bp-error">
            <AlertCircle size={17} />
            {error}
          </div>
        )}

        {success && (
          <div className="bp-message bp-success">
            <CheckCircle2 size={17} />
            {success}
          </div>
        )}

        <div className="bp-note">
          <ShieldCheck size={16} />

          <span>
            Os arquivos serão enviados ao bucket configurado e associados
            ao livro selecionado. O acesso direto aos arquivos depende
            das políticas de armazenamento.
          </span>
        </div>

        <div className="bp-actions">
          <button
            type="button"
            className="bp-button bp-button-secondary"
            disabled={uploading}
            onClick={clearSelection}
          >
            <X size={14} />
            Limpar seleção
          </button>

          <button
            type="submit"
            className="bp-button bp-button-primary"
            disabled={loading || uploading || books.length === 0}
          >
            {uploading ? (
              <>
                <LoaderCircle
                  size={15}
                  className="bp-spin"
                />
                Enviando arquivos...
              </>
            ) : (
              <>
                <CloudUpload size={16} />
                Enviar arquivos
              </>
            )}
          </button>
        </div>
      </form>

      <footer className="bp-footer">
        © 2026 BOOK PRIME <span>•</span> Feito para quem ama ler.
      </footer>
    </div>
  )
}
