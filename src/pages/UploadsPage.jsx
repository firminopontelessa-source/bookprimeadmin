
import React, { useEffect, useState } from 'react'
import {
  CloudUpload,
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
  ArrowUpRight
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
      .select('id, title, author, cover_url, file_url')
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

    if (cover && !['image/jpeg', 'image/png', 'image/webp'].includes(cover.type)) {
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
    const extension = getExtension(file)
    const uniqueName = `${crypto.randomUUID()}.${extension}`
    const path = `${folder}/${bookId}/${uniqueName}`

    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(path, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type
      })

    if (error) throw error

    return path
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
        const { error: removeError } = await supabase.storage
          .from(BUCKET)
          .remove(removableOldPaths)

        if (removeError) {
          console.error('Não foi possível remover arquivos antigos:', removeError)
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
        await supabase.storage.from(BUCKET).remove(uploadedPaths)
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
          --bp-blue: #3687ff;
          --bp-blue-light: #69a9ff;
          --bp-bg: #080b12;
          --bp-card: #101621;
          --bp-border: rgba(130,160,205,.13);
          --bp-muted: #8492a8;
          color: #f2f6ff;
          width: 100%;
          min-height: 100%;
          padding: 8px 0 30px;
          font-family: inherit;
        }

        .bp-upload * { box-sizing: border-box; }

        .bp-upload .bp-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 20px;
          margin-bottom: 28px;
        }

        .bp-upload .bp-eyebrow {
          display: flex;
          align-items: center;
          gap: 8px;
          color: #69a9ff;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 2px;
          margin-bottom: 12px;
        }

        .bp-upload .bp-heading h1 {
          margin: 0;
          font-size: clamp(25px, 3vw, 34px);
          font-weight: 850;
          letter-spacing: -1.3px;
          color: #f5f8ff;
        }

        .bp-upload .bp-heading p {
          margin: 9px 0 0;
          color: #8996aa;
          font-size: 13px;
          line-height: 1.7;
        }

        .bp-upload .bp-heading-icon {
          width: 54px;
          height: 54px;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          border-radius: 17px;
          color: #70afff;
          background: linear-gradient(145deg, #17345d, #101b30);
          border: 1px solid rgba(74,151,255,.3);
          box-shadow: 0 0 28px rgba(38,119,255,.12);
        }

        .bp-upload .bp-storage {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          padding: 19px 21px;
          margin-bottom: 23px;
          border: 1px solid rgba(60,139,255,.2);
          border-radius: 17px;
          background:
            radial-gradient(ellipse at 0% 0%, rgba(39,111,220,.17), transparent 60%),
            #101724;
        }

        .bp-upload .bp-storage-left {
          display: flex;
          align-items: center;
          gap: 14px;
          min-width: 0;
        }

        .bp-upload .bp-storage-icon {
          width: 43px;
          height: 43px;
          display: grid;
          place-items: center;
          border-radius: 13px;
          color: #70afff;
          background: #172d4c;
          flex-shrink: 0;
        }

        .bp-upload .bp-storage strong {
          display: block;
          font-size: 13px;
          color: #f0f5ff;
        }

        .bp-upload .bp-storage small {
          display: block;
          margin-top: 5px;
          color: #8292aa;
          font-size: 11px;
          overflow-wrap: anywhere;
        }

        .bp-upload .bp-private {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #68d6a1;
          font-size: 11px;
          font-weight: 700;
          white-space: nowrap;
        }

        .bp-upload .bp-panel {
          padding: 25px;
          border: 1px solid var(--bp-border);
          border-radius: 20px;
          background:
            radial-gradient(ellipse at 100% 0%, rgba(35,88,159,.08), transparent 40%),
            #10151f;
          box-shadow: 0 15px 50px rgba(0,0,0,.19);
        }

        .bp-upload .bp-section-heading {
          display: flex;
          align-items: center;
          gap: 13px;
          margin-bottom: 21px;
        }

        .bp-upload .bp-section-icon {
          width: 40px;
          height: 40px;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          color: #72afff;
          background: #192b45;
          border: 1px solid rgba(76,145,255,.17);
          border-radius: 12px;
        }

        .bp-upload .bp-section-heading h2 {
          margin: 0;
          font-size: 15px;
          font-weight: 800;
          color: #f1f5ff;
        }

        .bp-upload .bp-section-heading p {
          margin: 5px 0 0;
          color: #8390a5;
          font-size: 11px;
        }

        .bp-upload .bp-field-label {
          display: block;
          margin-bottom: 9px;
          color: #c4cee0;
          font-size: 12px;
          font-weight: 700;
        }

        .bp-upload .bp-required { color: #70aaff; }

        .bp-upload .bp-select-wrap { position: relative; }

        .bp-upload select {
          width: 100%;
          height: 51px;
          appearance: none;
          padding: 0 45px 0 15px;
          border: 1px solid rgba(127,153,190,.2);
          border-radius: 12px;
          background: #0b111b;
          color: #edf3ff;
          outline: none;
          font: inherit;
          font-size: 13px;
          transition: border .2s, box-shadow .2s;
        }

        .bp-upload select:focus {
          border-color: #398cff;
          box-shadow: 0 0 0 3px rgba(57,140,255,.12);
        }

        .bp-upload select option {
          background: #101621;
          color: white;
        }

        .bp-upload .bp-select-arrow {
          position: absolute;
          right: 16px;
          top: 50%;
          transform: translateY(-50%);
          color: #8295b2;
          pointer-events: none;
        }

        .bp-upload .bp-book-selected {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-top: 12px;
          padding: 13px 15px;
          border-radius: 12px;
          background: rgba(42,116,211,.09);
          border: 1px solid rgba(67,143,255,.17);
        }

        .bp-upload .bp-book-selected-icon {
          color: #70afff;
        }

        .bp-upload .bp-book-selected strong {
          display: block;
          font-size: 12px;
          color: #e8f1ff;
        }

        .bp-upload .bp-book-selected span {
          display: block;
          margin-top: 4px;
          color: #8396b1;
          font-size: 11px;
        }

        .bp-upload .bp-divider {
          height: 1px;
          background: rgba(139,160,193,.12);
          margin: 26px 0;
        }

        .bp-upload .bp-files-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 16px;
        }

        .bp-upload .bp-files-heading h2 {
          margin: 0;
          font-size: 15px;
          color: #f0f5ff;
        }

        .bp-upload .bp-files-heading p {
          margin: 5px 0 0;
          font-size: 11px;
          color: #8390a5;
        }

        .bp-upload .bp-files-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0,1fr));
          gap: 16px;
        }

        .bp-upload .bp-file-card {
          min-width: 0;
          padding: 19px;
          border: 1px solid rgba(126,155,197,.14);
          border-radius: 16px;
          background: linear-gradient(145deg, #131c2a, #0d131d);
          transition: border-color .2s, transform .2s;
        }

        .bp-upload .bp-file-card:hover {
          border-color: rgba(76,149,255,.35);
          transform: translateY(-2px);
        }

        .bp-upload .bp-file-heading {
          display: flex;
          align-items: center;
          gap: 11px;
          margin-bottom: 17px;
        }

        .bp-upload .bp-file-icon {
          width: 38px;
          height: 38px;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          color: #70afff;
          background: #192f4d;
          border-radius: 11px;
        }

        .bp-upload .bp-file-heading h3 {
          margin: 0;
          font-size: 13px;
          color: #edf3ff;
        }

        .bp-upload .bp-file-heading p {
          margin: 4px 0 0;
          font-size: 10px;
          color: #8290a6;
        }

        .bp-upload .bp-dropzone {
          position: relative;
          min-height: 170px;
          padding: 18px 12px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 10px;
          text-align: center;
          border: 1px dashed rgba(91,151,231,.38);
          border-radius: 13px;
          background: rgba(37,102,184,.055);
          cursor: pointer;
          overflow: hidden;
          transition: background .2s, border-color .2s;
        }

        .bp-upload .bp-dropzone:hover {
          border-color: #4a9aff;
          background: rgba(37,102,184,.13);
        }

        .bp-upload .bp-dropzone > svg {
          color: #70aaff;
        }

        .bp-upload .bp-dropzone strong {
          max-width: 100%;
          overflow-wrap: anywhere;
          font-size: 12px;
          color: #e8f1ff;
        }

        .bp-upload .bp-dropzone span {
          font-size: 10px;
          color: #8293ad;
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
          width: 76px;
          height: 94px;
          border-radius: 8px;
          object-fit: cover;
          border: 1px solid rgba(119,168,232,.35);
          box-shadow: 0 7px 20px rgba(0,0,0,.3);
        }

        .bp-upload .bp-pdf-preview {
          width: 55px;
          height: 65px;
          display: grid;
          place-items: center;
          color: #76b2ff;
          background: #1b3454;
          border: 1px solid rgba(92,157,255,.2);
          border-radius: 9px;
        }

        .bp-upload .bp-clear {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 7px 0;
          margin-top: 7px;
          border: 0;
          background: none;
          color: #f18b96;
          font-size: 10px;
          cursor: pointer;
        }

        .bp-upload .bp-file-status {
          display: flex;
          align-items: center;
          gap: 7px;
          margin-top: 13px;
          color: #8d9bb0;
          font-size: 10px;
        }

        .bp-upload .bp-file-status svg {
          color: #62cba0;
          flex-shrink: 0;
        }

        .bp-upload .bp-message {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 14px 16px;
          margin-top: 19px;
          border-radius: 12px;
          font-size: 12px;
          line-height: 1.6;
        }

        .bp-upload .bp-message svg { flex-shrink: 0; margin-top: 1px; }

        .bp-upload .bp-error {
          color: #ffabb4;
          background: rgba(222,70,88,.09);
          border: 1px solid rgba(222,70,88,.2);
        }

        .bp-upload .bp-success {
          color: #83e3b5;
          background: rgba(46,183,121,.09);
          border: 1px solid rgba(46,183,121,.2);
        }

        .bp-upload .bp-note {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 14px;
          margin-top: 21px;
          border: 1px solid rgba(112,143,185,.12);
          border-radius: 11px;
          background: rgba(8,14,23,.6);
          color: #8796ad;
          font-size: 10px;
          line-height: 1.7;
        }

        .bp-upload .bp-note svg {
          flex-shrink: 0;
          color: #6caaff;
        }

        .bp-upload .bp-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 23px;
        }

        .bp-upload .bp-button {
          min-height: 44px;
          padding: 0 17px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          border-radius: 11px;
          font: inherit;
          font-size: 11px;
          font-weight: 750;
          cursor: pointer;
          transition: .2s;
        }

        .bp-upload .bp-button:disabled {
          opacity: .55;
          cursor: not-allowed;
        }

        .bp-upload .bp-button-secondary {
          color: #aab7ca;
          background: #171f2c;
          border: 1px solid rgba(132,157,192,.16);
        }

        .bp-upload .bp-button-secondary:hover:not(:disabled) {
          background: #202c3c;
          color: white;
        }

        .bp-upload .bp-button-primary {
          color: white;
          border: 1px solid #438fff;
          background: linear-gradient(135deg, #398fff, #1763d2);
          box-shadow: 0 5px 20px rgba(35,117,235,.23);
        }

        .bp-upload .bp-button-primary:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 8px 25px rgba(35,117,235,.35);
        }

        .bp-upload .bp-empty {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 17px;
          border-radius: 12px;
          background: #0b111b;
          color: #9aaac1;
          font-size: 12px;
        }

        .bp-upload .bp-footer {
          padding-top: 23px;
          text-align: center;
          color: #59677d;
          font-size: 10px;
          letter-spacing: .5px;
        }

        .bp-upload .bp-footer span { color: #448fff; }

        .bp-upload .bp-spin {
          animation: bp-rotate 1s linear infinite;
        }

        @keyframes bp-rotate {
          to { transform: rotate(360deg); }
        }

        @media(max-width: 680px) {
          .bp-upload .bp-panel { padding: 17px; }
          .bp-upload .bp-files-grid { grid-template-columns: 1fr; }
          .bp-upload .bp-heading-icon { width: 45px; height: 45px; }
          .bp-upload .bp-private { font-size: 0; }
          .bp-upload .bp-private svg { width: 19px; height: 19px; }
          .bp-upload .bp-storage { padding: 15px; }
          .bp-upload .bp-actions { flex-direction: column-reverse; }
          .bp-upload .bp-button { width: 100%; }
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
          <CloudUpload size={26} />
        </div>
      </header>

      <div className="bp-storage">
        <div className="bp-storage-left">
          <div className="bp-storage-icon">
            <FolderOpen size={22} />
          </div>
          <div>
            <strong>Armazenamento de arquivos</strong>
            <small>Bucket configurado: {BUCKET}</small>
          </div>
        </div>

        <div className="bp-private">
          <ShieldCheck size={16} />
          Privado
        </div>
      </div>

      <form className="bp-panel" onSubmit={handleUpload}>
        <div className="bp-section-heading">
          <div className="bp-section-icon">
            <BookOpen size={19} />
          </div>
          <div>
            <h2>Livro de destino</h2>
            <p>Escolha onde os arquivos serão associados.</p>
          </div>
        </div>

        {loading ? (
          <div className="bp-empty">
            <LoaderCircle size={18} className="bp-spin" />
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
              <ArrowUpRight className="bp-select-arrow" size={17} />
            </div>
          </>
        )}

        {selectedBook && (
          <div className="bp-book-selected">
            <BookOpen className="bp-book-selected-icon" size={19} />
            <div>
              <strong>{selectedBook.title}</strong>
              <span>{selectedBook.author}</span>
            </div>
          </div>
        )}

        <div className="bp-divider" />

        <div className="bp-files-heading">
          <div>
            <h2>Arquivos do livro</h2>
            <p>Selecione os arquivos que deseja enviar.</p>
          </div>
        </div>

        <div className="bp-files-grid">
          <section className="bp-file-card">
            <div className="bp-file-heading">
              <div className="bp-file-icon">
                <ImagePlus size={19} />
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
                <img className="bp-preview" src={coverPreview} alt="Prévia da capa" />
              ) : (
                <ImagePlus size={29} />
              )}

              <strong>{cover ? cover.name : 'Selecionar imagem'}</strong>
              <span>
                {cover ? 'Imagem pronta para envio' : 'Clique para escolher a capa'}
              </span>
            </label>

            {cover && (
              <button
                type="button"
                className="bp-clear"
                onClick={() => setCover(null)}
              >
                <X size={13} /> Remover imagem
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
                <FileText size={19} />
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
                  <FileText size={29} />
                </div>
              ) : (
                <FileText size={29} />
              )}

              <strong>{pdf ? pdf.name : 'Selecionar PDF'}</strong>
              <span>
                {pdf ? 'Documento pronto para envio' : 'Clique para escolher o arquivo'}
              </span>
            </label>

            {pdf && (
              <button
                type="button"
                className="bp-clear"
                onClick={() => setPdf(null)}
              >
                <X size={13} /> Remover PDF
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
          <ShieldCheck size={17} />
          <span>
            Os arquivos serão enviados ao bucket configurado e associados ao livro selecionado.
            O acesso direto aos arquivos depende das políticas de armazenamento.
          </span>
        </div>

        <div className="bp-actions">
          <button
            type="button"
            className="bp-button bp-button-secondary"
            disabled={uploading}
            onClick={clearSelection}
          >
            <X size={15} />
            Limpar seleção
          </button>

          <button
            type="submit"
            className="bp-button bp-button-primary"
            disabled={loading || uploading || books.length === 0}
          >
            {uploading ? (
              <>
                <LoaderCircle size={16} className="bp-spin" />
                Enviando arquivos...
              </>
            ) : (
              <>
                <CloudUpload size={17} />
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
