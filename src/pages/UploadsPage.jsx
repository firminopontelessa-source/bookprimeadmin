
import React, { useEffect, useState } from 'react'
import {
  CloudUpload,
  ImagePlus,
  FileText,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  X
} from 'lucide-react'
import { supabase } from '../lib/supabase'

const BUCKET = 'book-prime-files'

export default function UploadsPage({ onNotice }) {
  const [books, setBooks] = useState([])
  const [bookId, setBookId] = useState('')
  const [cover, setCover] = useState(null)
  const [pdf, setPdf] = useState(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    loadBooks()
  }, [])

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

    if (cover) {
      const validTypes = ['image/jpeg', 'image/png', 'image/webp']

      if (!validTypes.includes(cover.type)) {
        setError('A capa precisa estar em JPG, PNG ou WebP.')
        return false
      }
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
        await supabase.storage
          .from(BUCKET)
          .remove(removableOldPaths)
      }

      setBooks(previous =>
        previous.map(book =>
          book.id === bookId
            ? { ...book, ...updates }
            : book
        )
      )

      setCover(null)
      setPdf(null)

      setSuccess('Arquivos enviados e associados ao livro com sucesso!')
      onNotice?.('Upload concluído com sucesso.')
    } catch (err) {
      if (uploadedPaths.length) {
        await supabase.storage
          .from(BUCKET)
          .remove(uploadedPaths)
      }

      setError('Erro no upload: ' + err.message)
    } finally {
      setUploading(false)
    }
  }

  const selectedBook = books.find(book => book.id === bookId)

  return (
    <div className="content">
      <div className="welcome-row">
        <div>
          <div className="eyebrow">
            <CloudUpload size={14} /> ARQUIVOS DA BIBLIOTECA
          </div>
          <h1>Central de uploads</h1>
          <p>Envie capas e arquivos PDF diretamente para o armazenamento privado.</p>
        </div>
      </div>

      <div className="upload-summary">
        <div className="upload-summary-icon">
          <CloudUpload size={22} />
        </div>
        <div>
          <strong>Supabase Storage</strong>
          <span>Bucket privado: {BUCKET}</span>
        </div>
        <div className="upload-private">
          <CheckCircle2 size={15} />
          Armazenamento privado
        </div>
      </div>

      <form className="panel upload-panel" onSubmit={handleUpload}>
        <div className="form-section-title">
          <div className="form-section-icon">
            <BookOpen size={17} />
          </div>
          <div>
            <h2>Selecionar livro</h2>
            <p>Escolha o livro que receberá os arquivos.</p>
          </div>
        </div>

        {loading ? (
          <div className="empty-state">
            <LoaderCircle className="upload-spinner" size={19} />
            Carregando biblioteca...
          </div>
        ) : (
          <label className="field">
            <span>Livro <b>*</b></span>
            <select
              value={bookId}
              onChange={event => {
                setBookId(event.target.value)
                setError('')
                setSuccess('')
              }}
            >
              <option value="">Selecione um livro</option>
              {books.map(book => (
                <option key={book.id} value={book.id}>
                  {book.title} — {book.author}
                </option>
              ))}
            </select>
          </label>
        )}

        {selectedBook && (
          <div className="upload-selected-book">
            <BookOpen size={17} />
            <div>
              <strong>{selectedBook.title}</strong>
              <span>{selectedBook.author}</span>
            </div>
          </div>
        )}

        <div className="upload-files-grid">
          <div className="upload-file-card">
            <div className="upload-file-heading">
              <div className="form-section-icon">
                <ImagePlus size={18} />
              </div>
              <div>
                <h3>Capa do livro</h3>
                <p>JPG, PNG ou WebP</p>
              </div>
            </div>

            <label className="upload-dropzone">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={event => {
                  setCover(event.target.files?.[0] || null)
                  setError('')
                  setSuccess('')
                }}
              />
              <ImagePlus size={25} />
              <strong>
                {cover ? cover.name : 'Selecionar imagem'}
              </strong>
              <span>
                {cover ? 'Imagem selecionada' : 'Clique para escolher a capa'}
              </span>
            </label>

            {cover && (
              <button
                type="button"
                className="upload-clear"
                onClick={() => setCover(null)}
              >
                <X size={14} /> Remover seleção
              </button>
            )}

            <div className="upload-file-status">
              <CheckCircle2 size={14} />
              {selectedBook?.cover_url
                ? 'Este livro já possui uma capa'
                : 'Nenhuma capa cadastrada'}
            </div>
          </div>

          <div className="upload-file-card">
            <div className="upload-file-heading">
              <div className="form-section-icon">
                <FileText size={18} />
              </div>
              <div>
                <h3>Arquivo do livro</h3>
                <p>Documento PDF</p>
              </div>
            </div>

            <label className="upload-dropzone">
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={event => {
                  setPdf(event.target.files?.[0] || null)
                  setError('')
                  setSuccess('')
                }}
              />
              <FileText size={25} />
              <strong>
                {pdf ? pdf.name : 'Selecionar PDF'}
              </strong>
              <span>
                {pdf ? 'Arquivo selecionado' : 'Clique para escolher o arquivo'}
              </span>
            </label>

            {pdf && (
              <button
                type="button"
                className="upload-clear"
                onClick={() => setPdf(null)}
              >
                <X size={14} /> Remover seleção
              </button>
            )}

            <div className="upload-file-status">
              <CheckCircle2 size={14} />
              {selectedBook?.file_url
                ? 'Este livro já possui um PDF'
                : 'Nenhum PDF cadastrado'}
            </div>
          </div>
        </div>

        {error && (
          <div className="upload-message error">
            <AlertCircle size={17} />
            {error}
          </div>
        )}

        {success && (
          <div className="upload-message success">
            <CheckCircle2 size={17} />
            {success}
          </div>
        )}

        <div className="form-note">
          <AlertCircle size={17} />
          <span>
            Os arquivos serão armazenados no bucket privado e vinculados ao livro selecionado.
            O acesso público direto aos arquivos não será permitido.
          </span>
        </div>

        <div className="form-actions">
          <button
            type="button"
            className="cancel-button"
            disabled={uploading}
            onClick={() => {
              setCover(null)
              setPdf(null)
              setError('')
              setSuccess('')
            }}
          >
            Limpar seleção
          </button>

          <button
            className="primary-button"
            type="submit"
            disabled={loading || uploading || books.length === 0}
          >
            {uploading ? (
              <>
                <LoaderCircle className="upload-spinner" size={16} />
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

      <footer>© 2026 BOOK PRIME <span>•</span> Feito para quem ama ler.</footer>
    </div>
  )
}
