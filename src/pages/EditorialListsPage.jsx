import React, { useEffect, useMemo, useState } from 'react'
import {
  BookOpen, Plus, Pencil, Trash2, Save, X, Search, Eye, EyeOff,
  ChevronUp, ChevronDown, Layers, RefreshCw, CheckCircle2, AlertCircle
} from 'lucide-react'
import { supabase } from '../lib/supabase'

const emptyForm = { title: '', description: '', cover_url: '', is_active: false, show_on_homepage: false, display_order: 0 }

export default function EditorialListsPage({ onNotice }) {
  const [lists, setLists] = useState([])
  const [books, setBooks] = useState([])
  const [coverUrls, setCoverUrls] = useState({})
  const [coverFile, setCoverFile] = useState(null)
  const [coverPreview, setCoverPreview] = useState('')
  const [relations, setRelations] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [selectedBooks, setSelectedBooks] = useState([])
  const [editingId, setEditingId] = useState(null)
  const [search, setSearch] = useState('')
  const [bookSearch, setBookSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')

  const loadData = async () => {
    setLoading(true)
    setFeedback('')
    const [listResult, bookResult, relationResult] = await Promise.all([
      supabase.from('editorial_lists').select('*').order('display_order').order('created_at', { ascending: false }),
      supabase.from('books').select('id,title,author,cover_url,status').eq('status', 'published').order('title'),
      supabase.from('editorial_list_books').select('id,list_id,book_id,display_order').order('display_order')
    ])
    const failed = listResult.error || bookResult.error || relationResult.error
    if (failed) {
      console.error('Erro ao carregar listas editoriais:', failed)
      const failedTable = listResult.error ? 'editorial_lists' : bookResult.error ? 'books' : 'editorial_list_books'
      const detail = `[${failedTable}] ${failed.code || 'ERRO'}: ${failed.message || 'Falha desconhecida'}${failed.details ? ' — ' + failed.details : ''}`
      setFeedback('Falha ao carregar: ' + detail)
      onNotice?.('Erro ao carregar listas personalizadas: ' + detail)
    } else {
      setLists(listResult.data || [])
      const loadedBooks = bookResult.data || []
      setBooks(loadedBooks)
      setRelations(relationResult.data || [])

      // O bucket é privado: resolver caminhos das capas pelo Worker.
      const allCoverPaths = [
        ...loadedBooks.map(book => book.cover_url),
        ...(listResult.data || []).map(list => list.cover_url)
      ]
      const paths = [...new Set(allCoverPaths.filter(path =>
        typeof path === 'string' && path.startsWith('covers/') && !path.includes('..')
      ))]
      const signedEntries = await Promise.all(paths.map(async path => {
        try {
          const response = await fetch(
            'https://book-prime.kaiservlogg.workers.dev/api/storage/cover-url?path=' + encodeURIComponent(path)
          )
          const result = await response.json().catch(() => ({}))
          if (!response.ok) {
            return [path, { url: '', error: 'HTTP ' + response.status + (result.error ? ': ' + result.error : '') }]
          }
          if (!result.signedUrl) return [path, { url: '', error: 'O Worker não retornou signedUrl.' }]
          return [path, { url: result.signedUrl, error: '' }]
        } catch (error) {
          return [path, { url: '', error: error?.message || 'Falha de conexão ou CORS com o Worker.' }]
        }
      }))
      setCoverUrls(Object.fromEntries(signedEntries.map(([path, result]) => [path, result.url])))
      const coverFailure = signedEntries.find(([, result]) => result.error)
      if (coverFailure) setFeedback('Falha ao carregar as capas: ' + coverFailure[1].error)
    }
    setLoading(false)
  }

  useEffect(() => { void loadData() }, [])

  useEffect(() => {
    if (coverFile) {
      const url = URL.createObjectURL(coverFile)
      setCoverPreview(url)
      return () => URL.revokeObjectURL(url)
    }
    if (!form.cover_url) {
      setCoverPreview('')
      return
    }
    setCoverPreview(coverUrls[form.cover_url] || (form.cover_url.startsWith('http') ? form.cover_url : ''))
  }, [coverFile, form.cover_url, coverUrls])

  const resetForm = () => {
    setForm(emptyForm)
    setSelectedBooks([])
    setCoverFile(null)
    setEditingId(null)
    setBookSearch('')
    setFeedback('')
  }

  const startEdit = (list) => {
    setEditingId(list.id)
    setForm({
      title: list.title || '',
      description: list.description || '',
      cover_url: list.cover_url || '',
      is_active: Boolean(list.is_active),
      show_on_homepage: Boolean(list.show_on_homepage),
      display_order: Number(list.display_order || 0)
    })
    setSelectedBooks(
      relations
        .filter(item => item.list_id === list.id)
        .sort((a, b) => a.display_order - b.display_order)
        .map(item => item.book_id)
    )
    setCoverFile(null)
    setFeedback('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const toggleBook = (bookId) => {
    setSelectedBooks(current => current.includes(bookId)
      ? current.filter(id => id !== bookId)
      : [...current, bookId])
  }

  const moveBook = (index, direction) => {
    setSelectedBooks(current => {
      const next = [...current]
      const target = index + direction
      if (target < 0 || target >= next.length) return current
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  const saveList = async (event) => {
    event.preventDefault()
    if (saving) return
    const title = form.title.trim()
    if (!title) {
      setFeedback('Informe um título para a lista.')
      return
    }
    if (selectedBooks.length === 0) {
      setFeedback('Selecione pelo menos um livro publicado para esta lista.')
      return
    }

    setSaving(true)
    setFeedback('')
    try {
      const payload = {
        title,
        description: form.description.trim() || null,
        cover_url: form.cover_url.trim() || null,
        is_active: Boolean(form.is_active),
        show_on_homepage: Boolean(form.show_on_homepage),
        display_order: Math.max(0, Number(form.display_order) || 0),
        updated_at: new Date().toISOString()
      }

      let listId = editingId
      if (editingId) {
        const { error } = await supabase.from('editorial_lists').update(payload).eq('id', editingId)
        if (error) throw error
      } else {
        const { data, error } = await supabase.from('editorial_lists').insert(payload).select('id').single()
        if (error) throw error
        listId = data.id
      }

      if (coverFile) {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
        if (sessionError || !sessionData?.session?.access_token) throw new Error('Sua sessão expirou. Entre novamente no painel.')
        const uploadForm = new FormData()
        uploadForm.append('bookId', listId)
        uploadForm.append('folder', 'covers')
        uploadForm.append('file', coverFile)
        const uploadResponse = await fetch('https://book-prime.kaiservlogg.workers.dev/api/admin/storage/upload', {
          method: 'POST',
          headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
          body: uploadForm
        })
        const uploadResult = await uploadResponse.json().catch(() => ({}))
        if (!uploadResponse.ok || !uploadResult.path) throw new Error(uploadResult.error || 'Não foi possível enviar a capa da lista.')
        const oldCoverPath = form.cover_url
        const { error: coverUpdateError } = await supabase.from('editorial_lists')
          .update({ cover_url: uploadResult.path, updated_at: new Date().toISOString() })
          .eq('id', listId)
        if (coverUpdateError) throw coverUpdateError
        if (oldCoverPath && oldCoverPath.startsWith('covers/') && oldCoverPath !== uploadResult.path) {
          await fetch('https://book-prime.kaiservlogg.workers.dev/api/admin/storage/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionData.session.access_token}` },
            body: JSON.stringify({ paths: [oldCoverPath] })
          }).catch(() => {})
        }
      }

      const { error: deleteError } = await supabase
        .from('editorial_list_books')
        .delete()
        .eq('list_id', listId)
      if (deleteError) throw deleteError

      const rows = selectedBooks.map((bookId, index) => ({
        list_id: listId,
        book_id: bookId,
        display_order: index
      }))
      const { error: insertError } = await supabase.from('editorial_list_books').insert(rows)
      if (insertError) throw insertError

      setFeedback(editingId ? 'Lista atualizada com sucesso.' : 'Lista criada com sucesso.')
      onNotice?.(editingId ? 'Lista personalizada atualizada.' : 'Lista personalizada criada.')
      resetForm()
      await loadData()
    } catch (error) {
      console.error('Erro ao salvar lista editorial:', error)
      setFeedback(error?.message || 'Não foi possível salvar a lista.')
      onNotice?.('Não foi possível salvar a lista personalizada.')
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (list) => {
    const { error } = await supabase
      .from('editorial_lists')
      .update({ is_active: !list.is_active, updated_at: new Date().toISOString() })
      .eq('id', list.id)
    if (error) {
      onNotice?.('Não foi possível alterar a publicação: ' + error.message)
      return
    }
    await loadData()
    onNotice?.(list.is_active ? 'Lista despublicada.' : 'Lista publicada no catálogo.')
  }

  const removeList = async (list) => {
    if (!window.confirm('Excluir a lista “' + list.title + '”? Os livros não serão excluídos.')) return
    const { error } = await supabase.from('editorial_lists').delete().eq('id', list.id)
    if (error) {
      onNotice?.('Não foi possível excluir a lista: ' + error.message)
      return
    }
    if (editingId === list.id) resetForm()
    await loadData()
    onNotice?.('Lista excluída com sucesso.')
  }

  const filteredLists = useMemo(() => lists.filter(list =>
    (list.title || '').toLowerCase().includes(search.trim().toLowerCase())
  ), [lists, search])

  const filteredBooks = useMemo(() => books.filter(book =>
    (book.title || '').toLowerCase().includes(bookSearch.trim().toLowerCase()) ||
    (book.author || '').toLowerCase().includes(bookSearch.trim().toLowerCase())
  ), [books, bookSearch])

  const publishedCount = lists.filter(list => list.is_active).length
  const totalLinks = relations.length

  return (
    <div className="content editorial-admin-page">
      <div className="welcome-row">
        <div>
          <div className="eyebrow"><Layers size={14} /> CURADORIA DO CATÁLOGO</div>
          <h1>Listas personalizadas</h1>
          <p>Monte coleções editoriais, escolha os livros e destaque suas seleções na biblioteca.</p>
        </div>
        <button className="outline-button" type="button" onClick={loadData} disabled={loading}>
          <RefreshCw size={15} className={loading ? 'editorial-spin' : ''} />
          {loading ? 'Atualizando...' : 'Atualizar'}
        </button>
      </div>

      <section className="stats-grid editorial-stats-grid">
        <div className="stat-card"><div className="stat-label">Listas criadas</div><div className="stat-value">{lists.length}</div></div>
        <div className="stat-card"><div className="stat-label">Listas publicadas</div><div className="stat-value">{publishedCount}</div></div>
        <div className="stat-card"><div className="stat-label">Livros associados</div><div className="stat-value">{totalLinks}</div></div>
      </section>

      <section className="panel book-form editorial-form-panel">
        <div className="form-section-title">
          <div className="form-section-icon"><BookOpen size={17} /></div>
          <div>
            <h2>{editingId ? 'Editar lista editorial' : 'Criar nova lista'}</h2>
            <p>Defina a identidade da coleção e selecione os livros que farão parte dela.</p>
          </div>
        </div>

        {feedback && (
          <div className={feedback.includes('sucesso') ? 'editorial-feedback success' : 'editorial-feedback'}>
            {feedback.includes('sucesso') ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{feedback}</span>
          </div>
        )}

        <form onSubmit={saveList}>
          <div className="form-grid">
            <label className="field">
              <span>Nome da lista <b>*</b></span>
              <input value={form.title} onChange={e => setForm(current => ({ ...current, title: e.target.value }))} placeholder="Ex.: Clássicos imperdíveis" maxLength={90} required />
            </label>
            <label className="field">
              <span>Ordem de exibição</span>
              <input type="number" min="0" value={form.display_order} onChange={e => setForm(current => ({ ...current, display_order: e.target.value }))} />
            </label>
            <label className="field full">
              <span>Descrição</span>
              <textarea value={form.description} onChange={e => setForm(current => ({ ...current, description: e.target.value }))} placeholder="Conte aos leitores o que torna esta seleção especial..." maxLength={500} />
            </label>
            <label className="field full">
              <span>Imagem de capa da lista (URL opcional)</span>
              <input value={form.cover_url} onChange={e => { setCoverFile(null); setForm(current => ({ ...current, cover_url: e.target.value })) }} placeholder="https://... ou caminho existente" />
              <small>Ou envie uma imagem JPG, PNG ou WebP (máximo 8 MB).</small>
              <input key={coverFile ? 'cover-selected' : 'cover-empty'} type="file" accept="image/jpeg,image/png,image/webp" onChange={e => {
                const file = e.target.files?.[0] || null
                if (file && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setFeedback('A capa precisa estar em JPG, PNG ou WebP.'); e.target.value = ''; return }
                if (file && file.size > 8 * 1024 * 1024) { setFeedback('A capa deve ter no máximo 8 MB.'); e.target.value = ''; return }
                setFeedback('')
                setCoverFile(file)
              }} />
              {coverPreview && <img className="editorial-cover-preview" src={coverPreview} alt="Prévia da capa da lista" />}
            </label>
          </div>

          <div className="editorial-book-picker">
            <div className="editorial-picker-heading">
              <div><strong>Livros desta lista <b>*</b></strong><small>{selectedBooks.length} selecionado(s) · apenas livros publicados</small></div>
              <div className="editorial-search-wrap"><Search size={15} /><input value={bookSearch} onChange={e => setBookSearch(e.target.value)} placeholder="Buscar por título ou autor..." /></div>
            </div>
            <div className="editorial-book-options">
              {filteredBooks.length === 0 ? <p className="editorial-empty">{books.length ? 'Nenhum livro encontrado.' : 'Ainda não há livros publicados para selecionar.'}</p> :
                filteredBooks.map(book => (
                  <label className="editorial-book-option" key={book.id}>
                    <input type="checkbox" checked={selectedBooks.includes(book.id)} onChange={() => toggleBook(book.id)} />
                    <span className="editorial-checkmark" />
                    {coverUrls[book.cover_url] ? <img className="editorial-book-thumb" src={coverUrls[book.cover_url]} alt="" loading="lazy" onError={() => setFeedback('A URL temporária foi gerada, mas o navegador não conseguiu abrir uma das capas.')} /> : <span className="editorial-book-thumb editorial-book-thumb-empty"><BookOpen size={16} /></span>}
                    <span className="editorial-book-option-copy"><strong>{book.title}</strong><small>{book.author || 'Autor não informado'}</small></span>
                  </label>
                ))
              }
            </div>
            {selectedBooks.length > 0 && (
              <div className="editorial-selected">
                <div className="editorial-selected-head"><strong>Ordem dos livros na lista</strong><small>Use as setas para organizar a sequência.</small></div>
                {selectedBooks.map((id, index) => {
                  const book = books.find(item => item.id === id)
                  if (!book) return null
                  return <div className="editorial-selected-row" key={id}>
                    <span className="editorial-order">{String(index + 1).padStart(2, '0')}</span>
                    {coverUrls[book.cover_url] ? <img className="editorial-selected-thumb" src={coverUrls[book.cover_url]} alt="" loading="lazy" onError={() => setFeedback('A URL temporária foi gerada, mas o navegador não conseguiu abrir uma das capas.')} /> : <span className="editorial-selected-thumb editorial-book-thumb-empty"><BookOpen size={14} /></span>}
                    <div><strong>{book.title}</strong><small>{book.author || 'Autor não informado'}</small></div>
                    <div className="row-actions">
                      <button type="button" title="Mover para cima" disabled={index === 0} onClick={() => moveBook(index, -1)}><ChevronUp size={15} /></button>
                      <button type="button" title="Mover para baixo" disabled={index === selectedBooks.length - 1} onClick={() => moveBook(index, 1)}><ChevronDown size={15} /></button>
                      <button type="button" title="Remover livro" onClick={() => toggleBook(id)}><X size={15} /></button>
                    </div>
                  </div>
                })}
              </div>
            )}
          </div>

          <label className="editorial-publish-toggle">
            <input type="checkbox" checked={form.is_active} onChange={e => setForm(current => ({ ...current, is_active: e.target.checked }))} />
            <span><strong>Publicar esta lista</strong><small>Quando ativa, a coleção fica disponível para os leitores no site.</small></span>
          </label>
          <label className="editorial-publish-toggle editorial-home-toggle">
            <input type="checkbox" checked={form.show_on_homepage} onChange={e => setForm(current => ({ ...current, show_on_homepage: e.target.checked }))} />
            <span><strong>Destacar na página inicial</strong><small>Exibe esta coleção na homepage quando ela também estiver publicada.</small></span>
          </label>

          <div className="form-actions">
            {editingId && <button type="button" className="cancel-button" onClick={resetForm}><X size={15} /> Cancelar</button>}
            <button type="submit" className="primary-button" disabled={saving || loading}>
              <Save size={16} /> {saving ? 'Salvando...' : editingId ? 'Salvar alterações' : 'Criar lista'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel library-panel">
        <div className="library-toolbar editorial-list-toolbar">
          <div><h2>Suas listas</h2><p>{filteredLists.length} de {lists.length} coleção(ões)</p></div>
          <input className="categories-search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar lista..." aria-label="Buscar lista" />
        </div>
        {loading ? <div className="editorial-empty">Carregando listas...</div> :
          filteredLists.length === 0 ? <div className="editorial-empty">Nenhuma lista criada ainda. Use o formulário acima para montar sua primeira coleção.</div> :
          <div className="editorial-list-grid">
            {filteredLists.map(list => {
              const count = relations.filter(item => item.list_id === list.id).length
              return <article className="editorial-list-card" key={list.id}>
                {(coverUrls[list.cover_url] || (list.cover_url?.startsWith('http') ? list.cover_url : '')) ? <img src={coverUrls[list.cover_url] || list.cover_url} alt="" onError={e => { e.currentTarget.style.display = 'none' }} /> : <div className="editorial-list-art"><Layers size={27} /></div>}
                <div className="editorial-list-card-body">
                  <div className="editorial-list-card-top"><span className={list.is_active ? 'editorial-status active' : 'editorial-status'}>{list.is_active ? 'Publicada' : 'Rascunho'}</span>{list.show_on_homepage && <span className="editorial-home-badge">Na homepage</span>}<small>Ordem {list.display_order}</small></div>
                  <h3>{list.title}</h3>
                  <p>{list.description || 'Sem descrição cadastrada.'}</p>
                  <div className="editorial-list-card-bottom"><span><BookOpen size={14} /> {count} livro(s)</span><div className="row-actions">
                    <button type="button" title={list.is_active ? 'Despublicar lista' : 'Publicar lista'} onClick={() => toggleActive(list)}>{list.is_active ? <EyeOff size={15} /> : <Eye size={15} />}</button>
                    <button type="button" title="Editar lista" onClick={() => startEdit(list)}><Pencil size={15} /></button>
                    <button type="button" title="Excluir lista" onClick={() => removeList(list)}><Trash2 size={15} /></button>
                  </div></div>
                </div>
              </article>
            })}
          </div>
        }
      </section>
      <footer>© 2026 BOOK PRIME <span>•</span> Feito para quem ama ler.</footer>
    </div>
  )
}
