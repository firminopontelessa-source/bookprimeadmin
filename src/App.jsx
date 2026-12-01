
import React, { useEffect, useMemo, useState } from 'react'
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams
} from 'react-router-dom'
import { supabase } from './lib/supabase'
import { storageSupabase } from './lib/storageSupabase'
import UploadsPage from './pages/UploadsPage'
import EditorialListsPage from './pages/EditorialListsPage'

import {
  LayoutDashboard, BookOpen, CloudUpload, Tags, Layers, Users, Crown, HardDrive,
  Settings, Search, Bell, ChevronDown, Plus, ArrowUpRight,
  MoreHorizontal, Eye, Activity, Menu, X, Sparkles, ShieldCheck, Filter, Mail,
  ArrowLeft, Save, ImagePlus, FileText, Pencil, Trash2, Download
} from 'lucide-react'

const ADMIN_EMAIL = 'firminopontelessa@gmail.com'
const BUCKET = 'book-prime-files'

const navMain = [
  { label: 'Dashboard', icon: LayoutDashboard, to: '/' },
  { label: 'Livros', icon: BookOpen, to: '/livros' },
  { label: 'Uploads', icon: CloudUpload, to: '/uploads' },
  { label: 'Categorias', icon: Tags, to: '/categorias' },
  { label: 'Listas personalizadas', icon: Layers, to: '/listas' },
  { label: 'Usuários', icon: Users, to: '/usuarios' },
  { label: 'Notificações', icon: Bell, to: '/notificacoes' },
  { label: 'Atendimento', icon: Mail, to: '/atendimento' },
  { label: 'Apoiadores', icon: Crown, to: '/vip', vip: true },
]

const navSystem = [
  { label: 'Armazenamento', icon: HardDrive, to: '/armazenamento' },
  { label: 'Configurações', icon: Settings, to: '/configuracoes' },
]

const initialBooks = [
  {
    id: '1',
    title: 'A Arte da Guerra',
    author: 'Sun Tzu',
    category: 'Estratégia',
    status: 'Publicado',
    reads: '2.481',
    color: 'cover-blue',
    initials: 'AG'
  },
  {
    id: '2',
    title: 'O Príncipe',
    author: 'Nicolau Maquiavel',
    category: 'Filosofia',
    status: 'Publicado',
    reads: '1.936',
    color: 'cover-violet',
    initials: 'OP'
  },
  {
    id: '3',
    title: 'Dom Casmurro',
    author: 'Machado de Assis',
    category: 'Literatura',
    status: 'Publicado',
    reads: '1.204',
    color: 'cover-copper',
    initials: 'DC'
  },
  {
    id: '4',
    title: 'Meditações',
    author: 'Marco Aurélio',
    category: 'Filosofia',
    status: 'Processando',
    reads: '—',
    color: 'cover-green',
    initials: 'ME'
  },
]

const activity = [
  {
    icon: BookOpen,
    title: 'Novo livro adicionado',
    detail: 'A Arte da Guerra · há 12 min',
    tone: 'blue'
  },
  {
    icon: Crown,
    title: 'Apoiador ativado',
    detail: 'contato@exemplo.com · há 38 min',
    tone: 'gold'
  },
  {
    icon: Users,
    title: 'Novo usuário cadastrado',
    detail: 'há 1 hora',
    tone: 'purple'
  },
  {
    icon: CloudUpload,
    title: 'Upload concluído',
    detail: 'meditacoes.pdf · há 2 horas',
    tone: 'green'
  },
]

// ======================================================
// CONVERSÃO DOS DADOS DO SUPABASE
// ======================================================

function mapBookFromDatabase(book) {
  return {
    id: book.id,
    title: book.title || '',
    author: book.author || '',
    category: book.category || book.genre || '',
    description: book.description || book.synopsis || '',
    accessLevel: book.access_level || 'public',
    status: ['published', 'Publicado'].includes(book.status) ? 'Publicado' : 'Processando',
    cover_url: book.cover_url,
    file_url: book.file_url,
    created_at: book.created_at,
    reads: '—',
    initials: (book.title || 'BK')
      .split(' ')
      .slice(0, 2)
      .map(word => word[0])
      .join('')
      .toUpperCase(),
    color: 'cover-blue'
  }
}

function mapBookToDatabase(book) {
  return {
    title: book.title.trim(),
    author: book.author.trim(),
    genre: book.category,
    synopsis: book.description.trim(),
    access_level: book.accessLevel || 'public',
    status: book.status === 'Publicado' ? 'published' : 'processing'
  }
}

// ======================================================
// APLICAÇÃO PRINCIPAL E AUTENTICAÇÃO
// ======================================================

const ADMIN_API = 'https://book-prime.kaiservlogg.workers.dev'

async function requestAdminApi(path, options = {}) {
  const { data } = await supabase.auth.getSession()
  const token = data?.session?.access_token
  if (!token) throw new Error('Sua sessão expirou. Entre novamente.')
  const response = await fetch(`${ADMIN_API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
      ...(options.body && typeof options.body === 'string' ? { 'Content-Type': 'application/json' } : {})
    }
  })
  const contentType = response.headers.get('content-type') || ''
  const result = contentType.includes('application/json') ? await response.json().catch(() => ({})) : {}
  if (!response.ok || !contentType.includes('application/json')) throw new Error(result.error || 'O serviço administrativo ainda não está atualizado.')
  return result
}

function App() {
  const [session, setSession] = useState(null)
  const [adminAccess, setAdminAccess] = useState(null)
  const [checkingSession, setCheckingSession] = useState(true)

  useEffect(() => {
    let active = true

    const validateSession = async (currentSession) => {
      if (!currentSession) {
        if (active) {
          setSession(null)
          setAdminAccess(null)
        }
        return
      }
      try {
        const accessResponse = await fetch(`${ADMIN_API}/api/admin/access`, {
          headers: { Authorization: `Bearer ${currentSession.access_token}` }
        })
        const contentType = accessResponse.headers.get('content-type') || ''
        const access = contentType.includes('application/json') ? await accessResponse.json().catch(() => ({})) : {}
        if (!accessResponse.ok && accessResponse.status !== 404) throw new Error(access.error || 'Conta sem permissão administrativa.')
        if (!active) return
        if (!['owner', 'admin'].includes(access.role)) {
          const email = currentSession.user?.email?.trim().toLowerCase()
          if (email !== ADMIN_EMAIL || (accessResponse.ok && contentType.includes('application/json'))) {
            throw new Error(access.error || 'Conta sem permissão administrativa.')
          }
          setSession(currentSession)
          setAdminAccess({ role: 'owner', email, allowNewAdmins: false, backendPending: true })
          return
        }
        setSession(currentSession)
        setAdminAccess(access)
      } catch (error) {
        console.error('Acesso administrativo recusado:', error.message)
        if (!active) return
        setSession(null)
        setAdminAccess(null)
        Promise.resolve().then(() => supabase.auth.signOut())
      }
    }

    const checkSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession()
        if (!active) return
        if (error) throw error
        await validateSession(data?.session || null)
      } catch (error) {
        console.error('Erro ao verificar autenticação:', error)
        if (active) {
          setSession(null)
          setAdminAccess(null)
        }
      } finally {
        if (active) setCheckingSession(false)
      }
    }

    void checkSession()
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return
      if (event === 'SIGNED_OUT' || !nextSession) {
        setSession(null)
        setAdminAccess(null)
        setCheckingSession(false)
        return
      }
      void validateSession(nextSession).finally(() => {
        if (active) setCheckingSession(false)
      })
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  if (checkingSession) {
    return (
      <div className="auth-loading">
        <div className="auth-logo"><BookOpen size={27} /></div>
        <p>Verificando acesso...</p>
      </div>
    )
  }

  if (!session || !adminAccess) return <AuthScreen />

  return (
    <AdminPanel
      userEmail={session.user.email}
      adminAccess={adminAccess}
      onLogout={async () => {
        const { error } = await supabase.auth.signOut()
        if (error) console.error('Erro ao sair:', error.message)
      }}
    />
  )
}

// ======================================================
// TELA DE LOGIN
// ======================================================

function AuthScreen() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setError('')

    if (!password) {
      setError('Informe sua senha.')
      return
    }

    setLoading(true)

    try {
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password
      })

      if (loginError) {
        setError('Não foi possível entrar. Confira seu e-mail e sua senha.')
      }
    } catch {
      setError('Ocorreu um erro ao conectar. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <BookOpen size={27} />
        </div>

        <div className="auth-brand">BOOK <span>PRIME</span></div>
        <div className="auth-caption">PAINEL ADMINISTRATIVO</div>

        <div className="auth-heading">
          <h1>Bem-vindo de volta</h1>
          <p>Entre com suas credenciais administrativas.</p>
        </div>

        <form onSubmit={submit}>
          <label className="auth-field">
            <span>E-mail</span>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="Seu e-mail administrativo"
              autoComplete="username"
              required
            />
          </label>

          <label className="auth-field">
            <span>Senha</span>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Sua senha"
              autoComplete="current-password"
              required
            />
          </label>

          {error && <div className="auth-error">{error}</div>}

          <button className="auth-button" type="submit" disabled={loading}>
            {loading ? 'Entrando...' : 'Entrar no painel'}
          </button>
        </form>

        <div className="auth-footer">
          <ShieldCheck size={15} />
          Acesso restrito ao administrador
        </div>
      </div>
    </div>
  )
}

// ======================================================
// PAINEL ADMINISTRATIVO
// ======================================================

function AdminPanel({ onLogout, userEmail, adminAccess }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const [categories, setCategories] = useState([])
  const [unreadSupportCount, setUnreadSupportCount] = useState(0)

  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    let previousCount = null

    const checkNewSupportMessages = async () => {
      const { count, error } = await supabase
        .from('support_messages')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'new')

      if (!active || error) return
      const nextCount = count || 0
      if (previousCount !== null && nextCount > previousCount) {
        const difference = nextCount - previousCount
        setNotice(`${difference} nova${difference > 1 ? 's' : ''} mensagem${difference > 1 ? 'ns' : ''} recebida${difference > 1 ? 's' : ''} no atendimento.`)
      }
      previousCount = nextCount
      setUnreadSupportCount(nextCount)
    }

    void checkNewSupportMessages()
    const interval = window.setInterval(checkNewSupportMessages, 30000)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void checkNewSupportMessages()
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      active = false
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])

  useEffect(() => {
    let active = true
    const loadCategories = async () => {
      const { data, error } = await supabase
        .from('categories')
        .select('id,name,slug')
        .order('name')

      if (!active) return
      if (error) {
        setNotice('Não foi possível carregar as categorias do banco de dados.')
      } else {
        setCategories((data || []).map(item => item.name))
      }
    }

    void loadCategories()
    return () => { active = false }
  }, [])

  const active = navMain.concat(navSystem).find(
    item => item.to === location.pathname
  )?.label || (
    location.pathname.startsWith('/livros/')
      ? 'Livros'
      : 'Dashboard'
  )

  const saveCategories = async (next) => {
    const removed = categories.filter(item => !next.includes(item))
    const added = next.filter(item => !categories.includes(item))

    try {
      if (removed.length === 1 && added.length === 1) {
        const slug = added[0]
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')

        const { error } = await supabase
          .from('categories')
          .update({ name: added[0], slug })
          .eq('name', removed[0])
        if (error) throw error
      } else if (added.length > 0) {
        const rows = added.map(name => ({
          name,
          slug: name
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '')
        }))
        const { error } = await supabase.from('categories').insert(rows)
        if (error) throw error
      } else if (removed.length > 0) {
        const { error } = await supabase
          .from('categories')
          .delete()
          .in('name', removed)
        if (error) throw error
      }

      setCategories(next)
      return true
    } catch (error) {
      console.error('Erro ao salvar categorias:', error)
      setNotice('Não foi possível salvar a categoria no banco de dados.')
      return false
    }
  }

  const nav = (items) => items.map(({ label, icon: Icon, to, vip }) => (
    <NavLink
      key={label}
      to={to}
      end={to === '/'}
      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
      onClick={() => setMobileOpen(false)}
    >
      <Icon size={18} strokeWidth={1.8} />
      <span>{label}</span>
      {label === 'Atendimento' && unreadSupportCount > 0 && (
        <span className="support-nav-badge" aria-label={`${unreadSupportCount} mensagens novas`}>
          {unreadSupportCount > 99 ? '99+' : unreadSupportCount}
        </span>
      )}
      {vip && <span className="vip-dot" />}
    </NavLink>
  ))

  return (
    <div className="app-shell">
      {mobileOpen && (
        <button
          className="mobile-scrim"
          onClick={() => setMobileOpen(false)}
          aria-label="Fechar menu"
        />
      )}

      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <BookOpen size={21} />
          </div>
          <div>
            <div className="brand-name">BOOK <span>PRIME</span></div>
            <div className="brand-caption">ADMINISTRAÇÃO</div>
          </div>
          <button
            className="close-menu"
            onClick={() => setMobileOpen(false)}
          >
            <X size={19} />
          </button>
        </div>

        <div className="workspace">
          <div className="workspace-icon">
            <ShieldCheck size={17} />
          </div>
          <div>
            <strong>Painel principal</strong>
            <small>Ambiente administrativo</small>
          </div>
          <ChevronDown size={15} />
        </div>

        <div className="nav-label">MENU PRINCIPAL</div>
        <nav>{nav(navMain)}</nav>

        <div className="nav-label system-label">SISTEMA</div>
        <nav>{nav(navSystem)}</nav>

        <div className="sidebar-bottom">
          <div className="storage-mini-head">
            <span>Armazenamento</span>
            <span>68%</span>
          </div>
          <div className="progress"><i /></div>
          <small>6,8 GB de 10 GB utilizados</small>

          <div className="admin-profile">
            <div className="avatar">AD</div>
            <div>
              <strong>Administrador</strong>
              <small>{userEmail}</small>
            </div>
            <button
              className="profile-logout"
              onClick={onLogout}
              title="Sair da conta"
            >
              <MoreHorizontal size={18} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="menu-toggle"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={21} />
            </button>
            <div className="breadcrumb">
              BOOK PRIME <span>/</span> <strong>{active}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <label className="search-box">
              <Search size={17} />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Buscar no painel..."
              />
            </label>

            <button
              className="icon-button notification support-notification-button"
              onClick={() => navigate('/atendimento')}
              title={unreadSupportCount > 0 ? `${unreadSupportCount} mensagens novas no atendimento` : 'Abrir atendimento'}
              aria-label={unreadSupportCount > 0 ? `Abrir atendimento, ${unreadSupportCount} mensagens novas` : 'Abrir atendimento'}
            >
              <Bell size={18} />
              {unreadSupportCount > 0 && <span className="support-topbar-badge">{unreadSupportCount > 99 ? '99+' : unreadSupportCount}</span>}
            </button>

            <button
              className="top-admin"
              onClick={onLogout}
              title={`Sair da conta ${userEmail}`}
            >
              <div className="avatar">AD</div>
              <ChevronDown size={15} />
            </button>
          </div>
        </header>

        {notice && (
          <div className="global-notice">
            <span>{notice}</span>
            <button onClick={() => setNotice('')}>
              <X size={15} />
            </button>
          </div>
        )}

        <Routes>
          <Route path="/" element={<Dashboard onNotice={setNotice} />} />

          <Route
            path="/livros"
            element={
              <BooksPage
                query={query}
                categories={categories}
                onNotice={setNotice}
              />
            }
          />

          <Route
            path="/livros/novo"
            element={<BookForm categories={categories} onNotice={setNotice} />}
          />

          <Route
            path="/livros/editar/:id"
            element={<BookForm categories={categories} onNotice={setNotice} />}
          />

          <Route
            path="/uploads"
            element={<UploadsPage onNotice={setNotice} />}
          />

          <Route
            path="/categorias"
            element={
              <CategoriesPage
                categories={categories}
                onSave={saveCategories}
                onNotice={setNotice}
              />
            }
          />

          <Route path="/listas" element={<EditorialListsPage onNotice={setNotice} />} />

          <Route path="/usuarios" element={<UsersPage onNotice={setNotice} />} />

          <Route path="/vip" element={<UsersPage supportersOnly />} />

          <Route
            path="/notificacoes"
            element={<NotificationAdminPage onNotice={setNotice} />}
          />

          <Route path="/armazenamento" element={<StorageAdminPage />} />\n\n          <Route path="/configuracoes" element={<SettingsAdminPage userEmail={userEmail} adminAccess={adminAccess} />} />

          <Route path="/atendimento" element={<SupportInboxPage onNotice={setNotice} />} />

          <Route path="*" element={<ComingSoon active={active} />} />
        </Routes>
      </main>
    </div>
  )
}

// ======================================================
// DASHBOARD - DADOS REAIS DO SUPABASE
// ======================================================


function SettingsAdminPage({ userEmail, adminAccess }) {
  const [databaseStatus, setDatabaseStatus] = useState('checking')
  const [databaseError, setDatabaseError] = useState('')
  const [allowNewAdmins, setAllowNewAdmins] = useState(Boolean(adminAccess?.allowNewAdmins))
  const [admins, setAdmins] = useState([])
  const [email, setEmail] = useState('')
  const [loadingAdmins, setLoadingAdmins] = useState(adminAccess?.role === 'owner')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const isOwner = adminAccess?.role === 'owner'

  const loadAdmins = async () => {
    if (!isOwner) return
    setLoadingAdmins(true)
    try {
      const result = await requestAdminApi('/api/admin/admins')
      setAdmins(result.admins || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoadingAdmins(false)
    }
  }

  const checkDatabase = async () => {
    setDatabaseStatus('checking')
    setDatabaseError('')
    const { error: queryError } = await supabase.from('books').select('id', { count: 'exact', head: true })
    if (queryError) {
      setDatabaseStatus('error')
      setDatabaseError(queryError.message)
    } else {
      setDatabaseStatus('connected')
    }
  }

  useEffect(() => {
    void checkDatabase()
    void loadAdmins()
  }, [])

  const updateAdminSetting = async (value) => {
    setSaving(true)
    setError('')
    try {
      const result = await requestAdminApi('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ allowNewAdmins: value })
      })
      setAllowNewAdmins(result.allowNewAdmins)
      setNotice(value ? 'A inclusão de administradores foi ativada.' : 'A inclusão de administradores foi desativada.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const inviteAdmin = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const result = await requestAdminApi('/api/admin/admins', {
        method: 'POST',
        body: JSON.stringify({ email })
      })
      setNotice(`Convite enviado para ${result.email}.`)
      setEmail('')
      await loadAdmins()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const removeAdmin = async (id) => {
    if (!window.confirm('Remover o acesso administrativo desta conta?')) return
    setError('')
    setNotice('')
    try {
      await requestAdminApi(`/api/admin/admins/${id}`, { method: 'DELETE' })
      setAdmins(current => current.map(item => item.user_id === id ? { ...item, active: false } : item))
      setNotice('Acesso administrativo removido.')
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="content">
      <div className="welcome-row">
        <div>
          <div className="eyebrow"><Settings size={14} /> BOOK PRIME ADMIN</div>
          <h1>Configurações</h1>
          <p>Conta, permissões e conexões do sistema.</p>
        </div>
        <button className="outline-button" onClick={() => { void checkDatabase(); void loadAdmins() }}><Activity size={15} /> Atualizar</button>
      </div>

      {adminAccess?.backendPending && <div className="notice error">A atualização do serviço de permissões ainda precisa ser publicada no Worker do BOOK PRIME. Até lá, os controles de novos administradores ficam bloqueados.</div>}
      {notice && <div className="notice">{notice}</div>}
      {error && <div className="notice error">{error}</div>}

      <section className="panel" style={{ marginBottom: 20 }}>
        <div className="panel-heading"><div><h2>Conta administrativa</h2><p>Identificação e nível de acesso desta conta.</p></div></div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div><strong>{userEmail}</strong><p style={{ margin: '6px 0 0', color: 'var(--muted)' }}>Autenticação por e-mail e senha · Supabase Auth</p></div>
          <span className="status" style={{ color: isOwner ? '#65a8ff' : '#a7b2c5' }}>{isOwner ? 'DONO' : 'ADMINISTRADOR'}</span>
        </div>
        {!isOwner && <p style={{ marginTop: 18, color: 'var(--muted)' }}>Esta conta pode operar as áreas administrativas, mas não pode alterar permissões, convidar administradores ou modificar configurações exclusivas do dono.</p>}
      </section>

      <section className="stats-grid" style={{ marginBottom: 20 }}>
        <div className="stat-card"><div className="stat-label">Banco principal</div><div className="stat-value" style={{ fontSize: 19 }}>{databaseStatus === 'checking' ? 'Verificando...' : databaseStatus === 'connected' ? 'Conectado' : 'Falha'}</div><div className="stat-detail">Projeto hujxjxagsyllntzpnghq</div></div>
        <div className="stat-card"><div className="stat-label">Armazenamento</div><div className="stat-value" style={{ fontSize: 19 }}>{storageSupabase ? 'Cliente configurado' : 'Não configurado'}</div><div className="stat-detail">Bucket book-prime-files · projeto qvwvfsxiodaeevzvvoay</div></div>
      </section>
      {databaseError && <p className="notice error">Falha ao consultar o banco principal: {databaseError}</p>}
      <p style={{ color: 'var(--muted)', fontSize: 12, marginTop: -8, marginBottom: 22 }}>O armazenamento indica que as credenciais do cliente estão configuradas; isso não representa um teste de leitura do bucket privado. Nenhuma chave ou senha é exibida.</p>

      {isOwner && (
        <section className="panel" style={{ marginBottom: 20 }}>
          <div className="panel-heading"><div><h2>Controle de administradores</h2><p>Somente o dono pode liberar ou remover acessos administrativos.</p></div></div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', padding: '16px 0', borderBottom: '1px solid var(--border)' }}>
            <div><strong>Permitir adicionar administradores</strong><p style={{ margin: '5px 0 0', color: 'var(--muted)' }}>Quando desativado, nenhum novo convite poderá ser enviado.</p></div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: saving ? 'wait' : 'pointer' }}>
              <input type="checkbox" checked={allowNewAdmins} disabled={saving || adminAccess?.backendPending} onChange={event => void updateAdminSetting(event.target.checked)} />
              <span>{allowNewAdmins ? 'Ativado' : 'Desativado'}</span>
            </label>
          </div>
          <form onSubmit={inviteAdmin} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
            <input type="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="E-mail da nova conta administrativa" disabled={!allowNewAdmins || saving || adminAccess?.backendPending} style={{ flex: '1 1 280px', minWidth: 0, padding: '12px 14px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--text)' }} />
            <button className="primary-button" type="submit" disabled={!allowNewAdmins || saving || adminAccess?.backendPending}>{saving ? 'Enviando...' : 'Enviar convite'}</button>
          </form>
          <div style={{ marginTop: 24 }}>
            <div className="panel-heading"><div><h2>Contas com acesso</h2><p>O dono não pode ser removido por administradores.</p></div></div>
            {loadingAdmins ? <p>Carregando contas...</p> : admins.map(item => (
              <div key={item.user_id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '13px 0', borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }}>
                <div><strong>{item.email}</strong><div style={{ color: 'var(--muted)', fontSize: 12, marginTop: 4 }}>{item.role === 'owner' ? 'Dono' : 'Administrador'} · {item.active ? 'Ativo' : 'Acesso removido'}</div></div>
                {item.role === 'admin' && item.active && <button className="outline-button" onClick={() => void removeAdmin(item.user_id)}>Remover acesso</button>}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function StorageAdminPage() {
  const [books, setBooks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const loadInventory = async () => {
    setLoading(true); setError('')
    const { data, error: queryError } = await supabase.from('books').select('id,title,cover_url,file_url').order('title')
    if (queryError) setError('Não foi possível consultar os arquivos associados aos livros.')
    else setBooks(data || [])
    setLoading(false)
  }
  useEffect(() => { void loadInventory() }, [])
  const covers = books.filter(book => Boolean(book.cover_url)).length
  const pdfs = books.filter(book => Boolean(book.file_url)).length
  const missing = books.filter(book => !book.cover_url || !book.file_url).length
  return (
    <div className="content">
      <div className="welcome-row"><div><div className="eyebrow"><HardDrive size={14} /> BOOK PRIME ADMIN</div><h1>Armazenamento</h1><p>Inventário dos arquivos vinculados ao catálogo.</p></div>
        <button className="outline-button" onClick={loadInventory} disabled={loading}><Activity size={15} /> {loading ? 'Atualizando...' : 'Atualizar dados'}</button>
      </div>
      {error && <div className="notice error">{error}</div>}
      <section className="stats-grid">
        <Stat icon={BookOpen} label="Livros cadastrados" value={loading ? '—' : books.length} change="Catálogo" detail="registros encontrados" />
        <Stat icon={ImagePlus} label="Capas vinculadas" value={loading ? '—' : covers} change="Imagens" detail="associadas aos livros" />
        <Stat icon={FileText} label="PDFs vinculados" value={loading ? '—' : pdfs} change="Documentos" detail="associados aos livros" />
        <Stat icon={Activity} label="Pendências" value={loading ? '—' : missing} change="Atenção" detail="livros sem capa ou PDF" />
      </section>
      <section className="panel"><div className="panel-heading"><div><h2>Arquivos por livro</h2><p>Estado dos vínculos registrados no catálogo</p></div></div>
        {loading ? <p>Carregando inventário...</p> : books.length === 0 ? <p>Nenhum livro cadastrado.</p> : (
          <div className="table-wrap"><table className="data-table"><thead><tr><th>Livro</th><th>Capa</th><th>Arquivo PDF</th></tr></thead>
            <tbody>{books.map(book => <tr key={book.id}><td><strong>{book.title || 'Sem título'}</strong></td>
              <td><span className={book.cover_url ? 'status published' : 'status processing'}><i />{book.cover_url ? 'Vinculada' : 'Ausente'}</span></td>
              <td><span className={book.file_url ? 'status published' : 'status processing'}><i />{book.file_url ? 'Vinculado' : 'Ausente'}</span></td></tr>)}</tbody>
          </table></div>
        )}
      </section>
      <p className="panel-note">Esta tela mostra os vínculos cadastrados no catálogo. O consumo em GB do bucket privado não é informado por esta consulta.</p>
    </div>
  )
}

function Dashboard({ onNotice }) {
  const [books, setBooks] = useState([])
  const [stats, setStats] = useState({ readers: 0, supporters: 0, newMessages: 0 })
  const [weekly, setWeekly] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDashboard = async () => {
    setLoading(true)
    setError('')

    const since = new Date()
    since.setDate(since.getDate() - 6)
    since.setHours(0, 0, 0, 0)
    const sinceIso = since.toISOString()

    const [booksResult, readersCountResult, readersWeekResult, supportersResult, messagesResult, booksWeekResult] = await Promise.all([
      supabase.from('books').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('profiles').select('created_at').gte('created_at', sinceIso),
      supabase.from('vip_subscriptions').select('user_id, expires_at').eq('status', 'active'),
      supabase.from('support_messages').select('id', { count: 'exact', head: true }).eq('status', 'new'),
      supabase.from('books').select('created_at').gte('created_at', sinceIso)
    ])

    if (booksResult.error) {
      setError('Não foi possível carregar os livros: ' + booksResult.error.message)
      setBooks([])
    } else {
      const mappedBooks = await Promise.all((booksResult.data || []).map(async book => {
        const mapped = mapBookFromDatabase(book)
        if (book.cover_url) {
          if (book.cover_url.startsWith('http')) {
            mapped.coverDisplayUrl = book.cover_url
          } else {
            const { data: signedData, error: signedError } = await storageSupabase.storage
              .from(BUCKET)
              .createSignedUrl(book.cover_url, 3600)
            if (!signedError) mapped.coverDisplayUrl = signedData?.signedUrl || ''
            else console.error('Erro ao gerar URL da capa:', signedError.message)
          }
        }
        return mapped
      }))
      setBooks(mappedBooks)
    }

    const queryErrors = [readersCountResult.error, readersWeekResult.error, supportersResult.error, messagesResult.error, booksWeekResult.error].filter(Boolean)
    if (queryErrors.length) {
      console.error('Erro ao carregar indicadores do Dashboard:', queryErrors.map(item => item.message))
    }

    const now = Date.now()
    const activeSupporters = (supportersResult.data || []).filter(item =>
      !item.expires_at || new Date(item.expires_at).getTime() > now
    )
    setStats({
      readers: readersCountResult.count ?? 0,
      supporters: new Set(activeSupporters.map(item => item.user_id)).size,
      newMessages: messagesResult.count ?? 0
    })

    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(since)
      date.setDate(since.getDate() + index)
      const key = date.toISOString().slice(0, 10)
      const label = date.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')
      return {
        key,
        label: label.charAt(0).toUpperCase() + label.slice(1),
        readers: (readersWeekResult.data || []).filter(item => item.created_at?.slice(0, 10) === key).length,
        books: (booksWeekResult.data || []).filter(item => item.created_at?.slice(0, 10) === key).length
      }
    })
    setWeekly(days)
    setLoading(false)
  }

  useEffect(() => {
    let active = true
    const run = async () => {
      await loadDashboard()
      if (!active) return
    }
    run()
    return () => { active = false }
  }, [])

  const publishedCount = books.filter(book => book.status === 'Publicado').length
  const processingCount = books.filter(book => book.status === 'Processando').length
  const maxWeekly = Math.max(1, ...weekly.flatMap(day => [day.readers, day.books]))

  return (
    <div className="content">
      <div className="welcome-row">
        <div>
          <div className="eyebrow"><Sparkles size={14} /> VISÃO GERAL</div>
          <h1>Bem-vindo de volta.</h1>
          <p>Acompanhe e gerencie sua biblioteca em um só lugar.</p>
        </div>
        <div className="welcome-actions">
          <button className="outline-button" onClick={loadDashboard} disabled={loading}>
            <Activity size={15} /> {loading ? 'Atualizando...' : 'Atualizar dados'}
          </button>
          <Link className="primary-button" to="/livros/novo">
            <Plus size={17} /> Adicionar livro
          </Link>
        </div>
      </div>

      <section className="stats-grid">
        <Stat icon={BookOpen} label="Total de livros" value={loading ? '...' : books.length.toLocaleString('pt-BR')} change={`${publishedCount} publicados`} detail={`${processingCount} em processamento`} />
        <Stat icon={Users} label="Usuários cadastrados" value={loading ? '...' : stats.readers.toLocaleString('pt-BR')} change="Contas registradas" detail="Total de leitores" />
        <Stat icon={Crown} label="Apoiadores ativos" value={loading ? '...' : stats.supporters.toLocaleString('pt-BR')} change="Assinaturas válidas" detail="Mensal, anual e vitalício" />
        <Stat icon={Mail} label="Mensagens novas" value={loading ? '...' : stats.newMessages.toLocaleString('pt-BR')} change="Aguardando atendimento" detail="Mensagens não respondidas" />
      </section>

      {error && <div className="empty-state">{error}</div>}

      <section className="middle-grid">
        <div className="panel analytics-panel">
          <div className="panel-heading">
            <div>
              <h2>Novos cadastros</h2>
              <p>Livros e leitores adicionados nos últimos 7 dias</p>
            </div>
          </div>
          <div className="chart-legend">
            <span><i className="legend-blue" /> Novos livros</span>
            <span><i className="legend-purple" /> Novos leitores</span>
          </div>
          <div className="weekly-activity">
            {weekly.map(day => (
              <div className="weekly-day" key={day.key}>
                <div className="weekly-bars">
                  <div className="weekly-bar books-bar" title={`${day.books} livros`} style={{ height: `${Math.max(4, day.books / maxWeekly * 100)}%` }} />
                  <div className="weekly-bar readers-bar" title={`${day.readers} leitores`} style={{ height: `${Math.max(4, day.readers / maxWeekly * 100)}%` }} />
                </div>
                <small>{day.label}</small>
                <span>{day.books + day.readers}</span>
              </div>
            ))}
          </div>
          {!loading && weekly.every(day => day.books === 0 && day.readers === 0) && (
            <p className="chart-empty">Nenhum novo cadastro nos últimos 7 dias.</p>
          )}
        </div>

        <div className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <h2>Atalhos de gestão</h2>
              <p>Acompanhe o que precisa de atenção</p>
            </div>
          </div>
          <div className="activity-list">
            <Link className="activity-item" to="/atendimento">
              <div className="activity-icon blue"><Mail size={16} /></div>
              <div><strong>Atendimento</strong><small>{stats.newMessages} mensagem(ns) aguardando resposta</small></div>
              <ArrowUpRight size={15} />
            </Link>
            <Link className="activity-item" to="/vip">
              <div className="activity-icon purple"><Crown size={16} /></div>
              <div><strong>Apoiadores</strong><small>{stats.supporters} apoiador(es) ativo(s)</small></div>
              <ArrowUpRight size={15} />
            </Link>
            <Link className="activity-item" to="/usuarios">
              <div className="activity-icon green"><Users size={16} /></div>
              <div><strong>Leitores</strong><small>{stats.readers} conta(s) cadastrada(s)</small></div>
              <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
      </section>

      <section className="bottom-grid">
        <div className="panel books-panel">
          <div className="panel-heading">
            <div>
              <h2>Livros recentes</h2>
              <p>Gerencie os títulos da sua biblioteca</p>
            </div>
            <Link className="outline-button" to="/livros">Ver biblioteca <ArrowUpRight size={14} /></Link>
          </div>
          <div className="table-wrap">
            {loading ? <div className="empty-state">Carregando livros...</div> : error ? <div className="empty-state">{error}</div> : books.length === 0 ? (
              <div className="empty-state">Nenhum livro cadastrado ainda.</div>
            ) : (
              <table>
                <thead><tr><th>TÍTULO</th><th>CATEGORIA</th><th>STATUS</th><th>LEITURAS</th></tr></thead>
                <tbody>
                  {books.slice(0, 3).map(book => (
                    <tr key={book.id}>
                      <td><BookCell book={book} /></td>
                      <td><span className="category-pill">{book.category || '—'}</span></td>
                      <td><Status value={book.status} /></td>
                      <td className="reads">{book.reads}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
        <StoragePanel />
      </section>

      <footer>© 2026 BOOK PRIME <span>•</span> Feito para quem ama ler.</footer>
    </div>
  )
}

// ======================================================
// LISTAGEM DE LIVROS - SUPABASE
// ======================================================

function BooksPage({ query, categories, onNotice }) {
  const [status, setStatus] = useState('Todos')
  const [category, setCategory] = useState('Todas')
  const [accessFilter, setAccessFilter] = useState('Todos')
  const [sortBy, setSortBy] = useState('recent')
  const [books, setBooks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const loadBooks = async () => {
    setLoading(true)
    setError('')

    const { data, error } = await supabase
      .from('books')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      setError('Não foi possível carregar os livros: ' + error.message)
      setBooks([])
      setLoading(false)
      return
    }

    const mappedBooks = await Promise.all(
      (data || []).map(async book => {
        const mapped = mapBookFromDatabase(book)

        if (book.cover_url) {
          if (book.cover_url.startsWith('http')) {
            mapped.coverDisplayUrl = book.cover_url
          } else {
            const { data: signedData, error: signedError } =
              await storageSupabase.storage
                .from(BUCKET)
                .createSignedUrl(book.cover_url, 3600)

            if (!signedError) {
              mapped.coverDisplayUrl = signedData?.signedUrl || ''
            } else {
              console.error('Erro ao gerar URL da capa:', signedError.message)
            }
          }
        }

        return mapped
      })
    )

    setBooks(mappedBooks)
    setLoading(false)
  }

  useEffect(() => {
    loadBooks()
  }, [])

  const filtered = useMemo(() => {
    const result = books.filter(book =>
      `${book.title} ${book.author}`.toLowerCase().includes(query.toLowerCase()) &&
      (status === 'Todos' || book.status === status) &&
      (category === 'Todas' || book.category === category) &&
      (accessFilter === 'Todos' || (accessFilter === 'Público' ? book.accessLevel === 'public' : book.accessLevel !== 'public'))
    )
    return result.sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title, 'pt-BR')
      if (sortBy === 'author') return a.author.localeCompare(b.author, 'pt-BR')
      return new Date(b.created_at || 0) - new Date(a.created_at || 0)
    })
  }, [books, query, status, category, accessFilter, sortBy])

  const remove = async (id) => {
    const { error } = await supabase
      .from('books')
      .delete()
      .eq('id', id)

    if (error) {
      onNotice('Erro ao excluir livro: ' + error.message)
      return
    }

    setBooks(previous => previous.filter(book => book.id !== id))
    onNotice('Livro excluído com sucesso.')
  }

  return (
    <div className="content">
      <div className="welcome-row">
        <div>
          <div className="eyebrow"><BookOpen size={14} /> BIBLIOTECA</div>
          <h1>Gerenciar livros</h1>
          <p>Consulte, organize e mantenha seu catálogo atualizado.</p>
        </div>
        <Link className="primary-button" to="/livros/novo">
          <Plus size={17} /> Adicionar livro
        </Link>
      </div>

      <div className="book-summary">
        <div>
          <span>Total no catálogo</span>
          <strong>{books.length.toLocaleString('pt-BR')}</strong>
        </div>
        <div>
          <span>Publicados</span>
          <strong>{books.filter(book => book.status === 'Publicado').length}</strong>
        </div>
        <div>
          <span>Em processamento</span>
          <strong>{books.filter(book => book.status === 'Processando').length}</strong>
        </div>
        <div>
          <span>Acesso público</span>
          <strong>{books.filter(book => book.accessLevel === 'public').length}</strong>
        </div>
        <div>
          <span>Acesso VIP</span>
          <strong>{books.filter(book => book.accessLevel !== 'public').length}</strong>
        </div>
      </div>

      <section className="panel library-panel">
        <div className="library-toolbar">
          <div>
            <h2>Todos os livros</h2>
            <p>{filtered.length} resultado(s) encontrado(s)</p>
          </div>

          <div className="filters">
            <label className="filter-select">
              <Filter size={14} />
              <select value={category} onChange={e => setCategory(e.target.value)} aria-label="Filtrar por categoria">
                <option value="Todas">Todas as categorias</option>
                {categories.map(item => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>

            <select className="status-select" value={status} onChange={e => setStatus(e.target.value)} aria-label="Filtrar por status">
              <option>Todos</option>
              <option>Publicado</option>
              <option>Processando</option>
            </select>

            <select className="status-select" value={accessFilter} onChange={e => setAccessFilter(e.target.value)} aria-label="Filtrar por acesso">
              <option value="Todos">Todos os acessos</option>
              <option value="Público">Público</option>
              <option value="VIP">VIP</option>
            </select>

            <select className="status-select" value={sortBy} onChange={e => setSortBy(e.target.value)} aria-label="Ordenar livros">
              <option value="recent">Mais recentes</option>
              <option value="title">Título A–Z</option>
              <option value="author">Autor A–Z</option>
            </select>

            <button type="button" className="outline-button" onClick={loadBooks} disabled={loading}>
              <Activity size={14} /> Atualizar
            </button>
          </div>
        </div>

        <div className="table-wrap">
          {loading ? (
            <div className="empty-state">Carregando livros...</div>
          ) : error ? (
            <div className="empty-state">{error}</div>
          ) : (
            <>
              <table className="library-table">
                <thead>
                  <tr>
                    <th>LIVRO</th>
                    <th>CATEGORIA</th>
                    <th>STATUS</th>
                    <th>ACESSO</th>
                    <th>LEITURAS</th>
                    <th>AÇÕES</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(book => (
                    <tr key={book.id}>
                      <td><BookCell book={book} /></td>
                      <td><span className="category-pill">{book.category || '—'}</span></td>
                      <td><Status value={book.status} /></td>
                      <td><AccessLevelBadge value={book.accessLevel} /></td>
                      <td className="reads">{book.reads}</td>
                      <td>
                        <div className="row-actions">
                          <button title="Editar" onClick={() => navigate(`/livros/editar/${book.id}`)}>
                            <Pencil size={15} />
                          </button>
                          <button
                            title="Excluir"
                            onClick={() => {
                              if (window.confirm(`Deseja excluir "${book.title}"?`)) {
                                remove(book.id)
                              }
                            }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filtered.length === 0 && (
                <div className="empty-state">Nenhum livro encontrado com esses filtros.</div>
              )}
            </>
          )}
        </div>
      </section>

      <footer>© 2026 BOOK PRIME <span>•</span> Feito para quem ama ler.</footer>
    </div>
  )
}

// ======================================================
// CADASTRO E EDIÇÃO DE LIVROS - SUPABASE
// ======================================================

function BookForm({ categories, onNotice }) {
  const navigate = useNavigate()
  const { id } = useParams()
  const editing = Boolean(id)

  const [loading, setLoading] = useState(editing)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})
  const [form, setForm] = useState({
    title: '',
    author: '',
    category: '',
    status: 'Publicado',
    accessLevel: 'public',
    description: ''
  })

  useEffect(() => {
    if (!editing) return

    let active = true

    const loadBook = async () => {
      const { data, error } = await supabase
        .from('books')
        .select('*')
        .eq('id', id)
        .single()

      if (!active) return

      if (error) {
        onNotice('Não foi possível carregar o livro: ' + error.message)
        navigate('/livros')
        return
      }

      setForm({
        title: data.title || '',
        author: data.author || '',
        category: data.genre || '',
        status: data.status === 'published' ? 'Publicado' : 'Processando',
        accessLevel: data.access_level || 'public',
        description: data.synopsis || ''
      })

      setLoading(false)
    }

    loadBook()

    return () => {
      active = false
    }
  }, [id, editing])

  const change = (key, value) => {
    setForm(previous => ({
      ...previous,
      [key]: value
    }))
  }

  const submit = async (e) => {
    e.preventDefault()

    const nextErrors = {}

    if (!form.title.trim()) nextErrors.title = 'Informe o título do livro.'
    if (!form.author.trim()) nextErrors.author = 'Informe o autor.'
    if (!form.category) nextErrors.category = 'Selecione uma categoria.'

    setErrors(nextErrors)

    if (Object.keys(nextErrors).length) return

    setSaving(true)

    try {
      const bookData = mapBookToDatabase(form)

      // Relaciona a categoria quando ela já existe no catálogo compartilhado.
      const { data: categoryData, error: categoryError } = await supabase
        .from('categories')
        .select('id')
        .eq('name', form.category)
        .maybeSingle()

      if (categoryError) throw categoryError
      bookData.category_id = categoryData?.id || null

      let result
      let newBookId = null

      if (editing) {
        result = await supabase.from('books').update(bookData).eq('id', id)
      } else {
        result = await supabase
          .from('books')
          .insert(bookData)
          .select('id')
          .single()
        newBookId = result.data?.id || null
      }

      if (result.error) {
        onNotice('Erro ao salvar livro: ' + result.error.message)
        return
      }

      let notificationWarning = ''

      // Ao cadastrar um livro já publicado, avisa todos os leitores.
      // Edições e livros em processamento não geram notificações.
      if (!editing && form.status === 'Publicado') {
        try {
          const { data: authData, error: authError } = await supabase.auth.getUser()
          if (authError || !authData?.user) {
            throw new Error('Não foi possível identificar o administrador.')
          }
          if (!newBookId) {
            throw new Error('O livro foi salvo, mas seu identificador não foi retornado.')
          }

          const { error: notificationError } = await supabase
            .from('notifications')
            .insert({
              title: 'Novo livro disponível: ' + form.title.trim(),
              message: form.author.trim() + ' acaba de chegar ao catálogo do BOOK PRIME. Confira agora!',
              type: 'book',
              link: '/livro/' + newBookId,
              recipient_user_id: null,
              created_by: authData.user.id
            })

          if (notificationError) throw notificationError
        } catch (notificationError) {
          console.error('Livro salvo, mas a notificação automática falhou:', notificationError)
          notificationWarning = ' O livro foi cadastrado, mas não foi possível enviar a notificação automática.'
        }
      }

      onNotice(
        (editing
          ? 'Livro atualizado com sucesso no Supabase!'
          : 'Livro cadastrado com sucesso no Supabase!') + notificationWarning
      )

      navigate('/livros')
    } catch (error) {
      console.error('Erro ao salvar livro:', error)
      onNotice('Erro ao salvar livro: ' + (error?.message || 'falha inesperada'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="content">
        <div className="empty-state">Carregando informações do livro...</div>
      </div>
    )
  }

  return (
    <div className="content">
      <div className="welcome-row">
        <div>
          <div className="eyebrow">
            <BookOpen size={14} /> BIBLIOTECA / {editing ? 'EDIÇÃO' : 'NOVO CADASTRO'}
          </div>
          <h1>{editing ? 'Editar livro' : 'Adicionar livro'}</h1>
          <p>Preencha as informações principais do título.</p>
        </div>

        <Link className="outline-button back-button" to="/livros">
          <ArrowLeft size={15} /> Voltar para livros
        </Link>
      </div>

      <form className="panel book-form" onSubmit={submit}>
        <div className="form-section-title">
          <div className="form-section-icon"><FileText size={17} /></div>
          <div>
            <h2>Informações do livro</h2>
            <p>Os campos marcados são necessários para o cadastro.</p>
          </div>
        </div>

        <div className="form-grid">
          <label className="field full">
            <span>Título do livro <b>*</b></span>
            <input value={form.title} onChange={e => change('title', e.target.value)} placeholder="Ex.: A Arte da Guerra" />
            {errors.title && <small className="field-error">{errors.title}</small>}
          </label>

          <label className="field">
            <span>Autor <b>*</b></span>
            <input value={form.author} onChange={e => change('author', e.target.value)} placeholder="Nome do autor" />
            {errors.author && <small className="field-error">{errors.author}</small>}
          </label>

          <label className="field">
            <span>Categoria <b>*</b></span>
            <select value={form.category} onChange={e => change('category', e.target.value)}>
              <option value="">Selecione uma categoria</option>
              {categories.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
            {errors.category && <small className="field-error">{errors.category}</small>}
          </label>

          <label className="field">
            <span>Status de publicação</span>
            <select value={form.status} onChange={e => change('status', e.target.value)}>
              <option>Publicado</option>
              <option>Processando</option>
            </select>
          </label>

          <label className="field full">
            <span>Nível de acesso</span>
            <select value={form.accessLevel} onChange={e => change('accessLevel', e.target.value)}>
              <option value="public">Público — todos os usuários</option>
              <option value="vip_monthly">Apoiador Nível Leitor — Mensal, Anual e Vitalício</option>
              <option value="vip_annual">Apoiador Nível Duque/Duquesa — Anual e Vitalício</option>
              <option value="vip_lifetime">Apoiador Nível Deus — somente Vitalício</option>
            </select>
            <small className="field-hint">O nível escolhido será validado pelo servidor antes de liberar o arquivo do livro.</small>
          </label>

          <label className="field full">
            <span>Descrição</span>
            <textarea rows="5" value={form.description} onChange={e => change('description', e.target.value)} placeholder="Escreva uma breve apresentação do livro..." />
          </label>
        </div>

        <div className="form-note">
          <ImagePlus size={17} />
          <span>O envio da capa e do arquivo PDF será feito na área de Uploads.</span>
        </div>

        <div className="form-actions">
          <Link className="cancel-button" to="/livros">Cancelar</Link>
          <button className="primary-button" type="submit" disabled={saving}>
            <Save size={16} />
            {saving ? 'Salvando...' : editing ? 'Salvar alterações' : 'Cadastrar livro'}
          </button>
        </div>
      </form>

      <footer>© 2026 BOOK PRIME <span>•</span> Feito para quem ama ler.</footer>
    </div>
  )
}

// ======================================================
// CATEGORIAS
// ======================================================

function CategoriesPage({ categories, onSave, onNotice }) {
  const [name, setName] = useState('')
  const [editingCategory, setEditingCategory] = useState(null)
  const [saving, setSaving] = useState(false)
  const [loadingCounts, setLoadingCounts] = useState(true)
  const [feedback, setFeedback] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [categoryCounts, setCategoryCounts] = useState({})

  const loadCategoryCounts = async () => {
    setLoadingCounts(true)
    const [{ data: categoryRows, error: categoryError }, { data: booksRows, error: booksError }] = await Promise.all([
      supabase.from('categories').select('id,name').order('name'),
      supabase.from('books').select('category_id,genre')
    ])

    if (categoryError || booksError) {
      console.error('Erro ao atualizar categorias:', categoryError || booksError)
      onNotice('Não foi possível atualizar os dados das categorias.')
      setLoadingCounts(false)
      return
    }

    const counts = {}
    ;(categoryRows || []).forEach(category => {
      counts[category.name] = (booksRows || []).filter(book =>
        book.category_id === category.id || book.genre === category.name
      ).length
    })
    setCategoryCounts(counts)
    setLoadingCounts(false)
  }

  useEffect(() => { void loadCategoryCounts() }, [categories.join('|')])

  const resetForm = () => {
    setName('')
    setEditingCategory(null)
  }

  const submit = async (e) => {
    e.preventDefault()
    if (saving) return
    const cleanName = name.trim()
    if (!cleanName) {
      onNotice('Digite o nome da categoria.')
      return
    }
    const duplicate = categories.some(item =>
      item.toLowerCase() === cleanName.toLowerCase() && item !== editingCategory
    )
    if (duplicate) {
      onNotice('Essa categoria já existe.')
      return
    }

    setSaving(true)
    setFeedback('')
    try {
      const next = editingCategory
        ? categories.map(item => item === editingCategory ? cleanName : item)
        : [...categories, cleanName]
      const saved = await onSave(next)
      if (!saved) {
        setFeedback('Não foi possível salvar. Confira a mensagem do painel e tente novamente.')
        return
      }
      setFeedback(editingCategory ? 'Categoria atualizada com sucesso.' : 'Categoria adicionada com sucesso.')
      onNotice(editingCategory ? 'Categoria atualizada com sucesso.' : 'Categoria adicionada com sucesso.')
      resetForm()
      await loadCategoryCounts()
    } catch (error) {
      console.error('Falha ao salvar categoria:', error)
      setFeedback(error?.message || 'Erro inesperado ao salvar a categoria.')
    } finally {
      setSaving(false)
    }
  }

  const edit = (category) => {
    setEditingCategory(category)
    setName(category)
    setFeedback('')
  }

  const remove = async (category) => {
    if (saving) return
    setSaving(true)
    setFeedback('')
    try {
      const { data: categoryRow, error: categoryLookupError } = await supabase
        .from('categories').select('id').eq('name', category).maybeSingle()
      if (categoryLookupError) throw categoryLookupError

      let linkedBooksQuery = supabase.from('books').select('id').eq('genre', category).limit(1)
      const { data: byGenre, error: genreError } = await linkedBooksQuery
      if (genreError) throw genreError
      let byId = []
      if (categoryRow?.id) {
        const { data, error } = await supabase.from('books').select('id').eq('category_id', categoryRow.id).limit(1)
        if (error) throw error
        byId = data || []
      }
      if ((byGenre || []).length || byId.length) {
        onNotice('Não é possível excluir: existem livros usando esta categoria. Altere a categoria desses livros primeiro.')
        return
      }
      if (!window.confirm(`Deseja realmente excluir a categoria "${category}"?`)) return

      const saved = await onSave(categories.filter(item => item !== category))
      if (!saved) return
      if (editingCategory === category) resetForm()
      setFeedback('Categoria excluída com sucesso.')
      onNotice('Categoria excluída com sucesso.')
      await loadCategoryCounts()
    } catch (error) {
      console.error('Falha ao excluir categoria:', error)
      setFeedback(error?.message || 'Erro inesperado ao excluir a categoria.')
      onNotice('Não foi possível excluir a categoria. Verifique se há livros vinculados.')
    } finally {
      setSaving(false)
    }
  }

  const visibleCategories = categories
    .filter(category => category.toLowerCase().includes(searchTerm.trim().toLowerCase()))
    .sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const usedCategories = categories.filter(category => (categoryCounts[category] || 0) > 0).length
  const classifiedBooks = Object.values(categoryCounts).reduce((sum, count) => sum + count, 0)

  return (
    <div className="content categories-admin-page">
      <div className="welcome-row">
        <div>
          <div className="eyebrow"><Tags size={14} /> ORGANIZAÇÃO DA BIBLIOTECA</div>
          <h1>Gerenciar categorias</h1>
          <p>Organize os livros por assunto e mantenha seu catálogo estruturado.</p>
        </div>
        <button className="outline-button" type="button" onClick={loadCategoryCounts} disabled={loadingCounts}>
          <Activity size={15} /> {loadingCounts ? 'Atualizando...' : 'Atualizar lista'}
        </button>
      </div>

      <section className="stats-grid categories-stats-grid" aria-label="Resumo das categorias">
        <div className="stat-card"><div className="stat-label">Total de categorias</div><div className="stat-value">{categories.length}</div></div>
        <div className="stat-card"><div className="stat-label">Categorias em uso</div><div className="stat-value">{usedCategories}</div></div>
        <div className="stat-card"><div className="stat-label">Livros classificados</div><div className="stat-value">{classifiedBooks}</div></div>
      </section>

      <section className="panel book-form">
        <div className="form-section-title">
          <div className="form-section-icon"><Tags size={17} /></div>
          <div>
            <h2>{editingCategory ? 'Editar categoria' : 'Adicionar categoria'}</h2>
            <p>As categorias cadastradas aparecerão automaticamente nos livros e filtros.</p>
          </div>
        </div>
        {feedback && <div className="global-notice" role="status">{feedback}</div>}
        <form onSubmit={submit}>
          <div className="form-grid">
            <label className="field full">
              <span>Nome da categoria <b>*</b></span>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="Ex.: Tecnologia, Romance, Educação..." required maxLength={80} />
            </label>
          </div>
          <div className="form-actions">
            {editingCategory && <button type="button" className="cancel-button" onClick={resetForm}>Cancelar edição</button>}
            <button className="primary-button" type="submit" disabled={saving}>
              {editingCategory ? <Save size={16} /> : <Plus size={17} />}
              {saving ? 'Salvando...' : editingCategory ? 'Salvar categoria' : 'Adicionar categoria'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel library-panel">
        <div className="library-toolbar categories-toolbar">
          <div><h2>Categorias cadastradas</h2><p>{visibleCategories.length} de {categories.length} categoria(s)</p></div>
          <input className="categories-search" value={searchTerm} onChange={event => setSearchTerm(event.target.value)} placeholder="Buscar categoria..." aria-label="Buscar categoria" />
        </div>
        <div className="table-wrap">
          <table className="library-table">
            <thead><tr><th>NOME DA CATEGORIA</th><th>LIVROS VINCULADOS</th><th>ORDEM</th><th>AÇÕES</th></tr></thead>
            <tbody>
              {visibleCategories.map((category, index) => (
                <tr key={category}>
                  <td><div className="book-cell"><div className="activity-icon blue"><Tags size={16} /></div><div><strong>{category}</strong></div></div></td>
                  <td><span className="category-book-count">{loadingCounts ? '—' : categoryCounts[category] || 0}</span></td>
                  <td>{String(index + 1).padStart(2, '0')}</td>
                  <td><div className="row-actions">
                    <button type="button" title="Editar categoria" aria-label={`Editar ${category}`} disabled={saving} onClick={() => edit(category)}><Pencil size={15} /></button>
                    <button type="button" title="Excluir categoria" aria-label={`Excluir ${category}`} disabled={saving || (categoryCounts[category] || 0) > 0} onClick={() => remove(category)}><Trash2 size={15} /></button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
          {visibleCategories.length === 0 && <div className="empty-state">{categories.length ? 'Nenhuma categoria corresponde à busca.' : 'Nenhuma categoria cadastrada.'}</div>}
        </div>
      </section>
      <footer>© 2026 BOOK PRIME <span>•</span> Feito para quem ama ler.</footer>
    </div>
  )
}

// ======================================================
// USUÁRIOS — GESTÃO DE LEITORES E BIBLIOTECA
// ======================================================

function UsersPage({ supportersOnly = false }) {
  const [searchTerm, setSearchTerm] = useState('')
  const [manualPlan, setManualPlan] = useState('monthly')
  const [filterPlan, setFilterPlan] = useState('all')
  const [filterSource, setFilterSource] = useState('all')
  const [filterReaderStatus, setFilterReaderStatus] = useState('all')
  const [readers, setReaders] = useState([])
  const [vipReaderIds, setVipReaderIds] = useState([])
  const [vipSubscriptions, setVipSubscriptions] = useState([])
  const [reader, setReader] = useState(null)
  const [vipSubscription, setVipSubscription] = useState(null)
  const [subscriptionHistory, setSubscriptionHistory] = useState([])
  const [expandedSubscriptionId, setExpandedSubscriptionId] = useState(null)
  const [loadingReaders, setLoadingReaders] = useState(true)
  const [searching, setSearching] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadVipReaderIds = async () => {
    const { data, error } = await supabase
      .from('vip_subscriptions')
      .select('user_id, expires_at, plan_name, billing_type, started_at, payment_provider, created_at')
      .eq('status', 'active')
      .range(0, 999)

    if (error) {
      console.error('Erro ao consultar apoiadores:', error.message)
      return
    }

    const now = Date.now()
    const activeSubscriptions = (data || []).filter(item => !item.expires_at || new Date(item.expires_at).getTime() > now)
    setVipSubscriptions(activeSubscriptions)
    setVipReaderIds(activeSubscriptions.map(item => item.user_id))
  }

  const loadReaders = async () => {
    setLoadingReaders(true)
    setError('')
    const { data, error: readersError } = await supabase
      .from('profiles')
      .select('id, full_name, email, created_at')
      .order('created_at', { ascending: false })
      .range(0, 999)

    if (readersError) {
      setReaders([])
      setError('Não foi possível carregar a lista de leitores: ' + readersError.message)
    } else {
      setReaders(data || [])
    }
    await loadVipReaderIds()
    setLoadingReaders(false)
  }

  useEffect(() => {
    let active = true
    const loadInitialData = async () => {
      const { data, error: readersError } = await supabase
        .from('profiles')
        .select('id, full_name, email, created_at')
        .order('created_at', { ascending: false })
        .range(0, 999)
      if (!active) return
      if (readersError) {
        setError('Não foi possível carregar a lista de leitores: ' + readersError.message)
        setReaders([])
      } else {
        setReaders(data || [])
      }
      await loadVipReaderIds()
      if (!active) return
      setLoadingReaders(false)
    }
    loadInitialData()
    return () => { active = false }
  }, [])

  const manageReader = async (profile) => {
    setSearching(true)
    setError('')
    setMessage('')
    setReader(null)
    setVipSubscription(null)
    setSubscriptionHistory([])
    setExpandedSubscriptionId(null)

    const { data, error: vipError } = await supabase
      .from('vip_subscriptions')
      .select('id, plan_name, status, started_at, expires_at, created_at, updated_at, payment_provider, billing_type, cakto_order_id, cakto_subscription_id, cakto_product_id, cakto_offer_id')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(50)

    if (vipError) {
      setError('Leitor localizado, mas não foi possível consultar o histórico de apoio: ' + vipError.message)
      setSearching(false)
      return
    }

    const history = data || []
    const currentVip = history.find(item => item.status === 'active' && (!item.expires_at || new Date(item.expires_at) > new Date())) || null
    setReader(profile)
    setSubscriptionHistory(history)
    setVipSubscription(currentVip)
    setSearching(false)
  }

  const searchReader = async (event) => {
    event.preventDefault()
    const term = searchTerm.trim()
    setError('')
    setMessage('')
    if (!term) {
      setError('Digite o nome ou o e-mail do leitor.')
      return
    }

    setSearching(true)
    const localMatch = readers.find(profile =>
      (profile.email || '').toLowerCase() === term.toLowerCase() ||
      (profile.full_name || '').toLowerCase().includes(term.toLowerCase())
    )

    let profile = localMatch || null
    if (!profile) {
      let query = supabase.from('profiles').select('id, full_name, email, created_at')
      query = term.includes('@')
        ? query.ilike('email', term.toLowerCase())
        : query.ilike('full_name', '%' + term + '%')
      const { data, error: profileError } = await query.limit(1).maybeSingle()
      if (profileError) {
        setError('Não foi possível localizar o leitor: ' + profileError.message)
        setSearching(false)
        return
      }
      profile = data
    }

    if (!profile) {
      setMessage('Nenhum leitor encontrado com esse nome ou e-mail.')
      setSearching(false)
      return
    }

    if (!readers.some(item => item.id === profile.id)) {
      setReaders(previous => [profile, ...previous])
    }
    await manageReader(profile)
  }

  const grantVip = async () => {
    if (!reader || saving) return
    setSaving(true)
    setError('')
    setMessage('')
    const { data, error: insertError } = await supabase
      .from('vip_subscriptions')
      .insert({
        user_id: reader.id,
        plan_name: manualPlan === 'monthly' ? 'VIP Mensal' : manualPlan === 'annual' ? 'VIP Anual' : 'VIP Vitalício',
        billing_type: manualPlan,
        payment_provider: 'manual',
        status: 'active',
        started_at: new Date().toISOString(),
        expires_at: manualPlan === 'monthly'
          ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
          : manualPlan === 'annual'
            ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
            : null
      })
      .select('id, plan_name, status, started_at, expires_at, created_at, payment_provider, billing_type')
      .single()

    if (insertError) {
      setError('Não foi possível ativar o apoio: ' + insertError.message)
    } else {
      setVipSubscription(data)
      setSubscriptionHistory(previous => [data, ...previous])
      setVipReaderIds(previous => previous.includes(reader.id) ? previous : [...previous, reader.id])
      setMessage('Apoiador ativado manualmente com o plano selecionado.')
    }
    setSaving(false)
  }

  const revokeVip = async () => {
    if (!reader || !vipSubscription || saving) return
    if (!window.confirm('Tem certeza de que deseja remover o status de apoiador deste leitor?')) return
    setSaving(true)
    setError('')
    setMessage('')
    const { error: updateError } = await supabase
      .from('vip_subscriptions')
      .update({ status: 'cancelled' })
      .eq('user_id', reader.id)
      .eq('status', 'active')

    if (updateError) {
      setError('Não foi possível remover o status de apoiador: ' + updateError.message)
    } else {
      setVipSubscription(null)
      setSubscriptionHistory(previous => previous.map(item => item.status === 'active' ? { ...item, status: 'cancelled' } : item))
      setVipReaderIds(previous => previous.filter(id => id !== reader.id))
      setVipSubscriptions(previous => previous.filter(item => item.user_id !== reader.id))
      setMessage('Status de apoiador removido deste leitor.')
    }
    setSaving(false)
  }

  const subscriptionForReader = (userId) => vipSubscriptions
    .filter(item => item.user_id === userId)
    .sort((a, b) => new Date(b.created_at || b.started_at || 0) - new Date(a.created_at || a.started_at || 0))[0] || null

  const planKey = (subscription) => {
    const type = (subscription?.billing_type || '').toLowerCase()
    const name = (subscription?.plan_name || '').toLowerCase()
    if (type === 'monthly' || name.includes('mensal')) return 'monthly'
    if (type === 'annual' || name.includes('anual')) return 'annual'
    if (type === 'lifetime' || name.includes('vital')) return 'lifetime'
    return 'other'
  }

  const sourceKey = (subscription) => (subscription?.payment_provider || '').toLowerCase() === 'manual' ? 'manual' : 'cakto'

  const filteredReaders = readers.filter(profile => {
    if (supportersOnly && !vipReaderIds.includes(profile.id)) return false
    const term = searchTerm.trim().toLowerCase()
    const matchesSearch = !term || (profile.full_name || '').toLowerCase().includes(term) ||
      (profile.email || '').toLowerCase().includes(term)
    if (!matchesSearch) return false
    if (!supportersOnly) {
      if (filterReaderStatus === 'supporters' && !vipReaderIds.includes(profile.id)) return false
      if (filterReaderStatus === 'regular' && vipReaderIds.includes(profile.id)) return false
      return true
    }
    const subscription = subscriptionForReader(profile.id)
    if (filterPlan !== 'all' && planKey(subscription) !== filterPlan) return false
    if (filterSource !== 'all' && sourceKey(subscription) !== filterSource) return false
    return true
  })

  const registrationsLast30Days = readers.filter(profile =>
    profile.created_at && new Date(profile.created_at).getTime() >= Date.now() - 30 * 24 * 60 * 60 * 1000
  ).length

  const exportSupportersCsv = () => {
    const columns = ['Leitor', 'E-mail', 'Plano', 'Origem', 'Status', 'Ativação', 'Validade', 'Cadastro']
    const csvCell = value => {
      let text = value == null ? '' : String(value)
      if (/^[=+@\-\t\r]/.test(text)) text = "'" + text
      return '"' + text.replace(/"/g, '""') + '"'
    }
    const formatDate = value => value ? new Date(value).toLocaleDateString('pt-BR') : '—'
    const rows = filteredReaders.map(profile => {
      const subscription = subscriptionForReader(profile.id)
      const key = planKey(subscription)
      const labels = { monthly: 'Leitor — Mensal', annual: 'Duque/Duquesa — Anual', lifetime: 'Deus/Deusa — Vitalício', other: subscription?.plan_name || 'VIP' }
      return [
        profile.full_name || 'Leitor',
        profile.email || '',
        labels[key],
        sourceKey(subscription) === 'manual' ? 'Manual' : 'Cakto',
        'Ativo',
        formatDate(subscription?.started_at),
        subscription?.expires_at ? formatDate(subscription.expires_at) : (key === 'lifetime' ? 'Vitalício' : '—'),
        formatDate(profile.created_at)
      ]
    })
    const csv = '\uFEFF' + [columns, ...rows].map(row => row.map(csvCell).join(';')).join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'book-prime-apoiadores-' + new Date().toISOString().slice(0, 10) + '.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="content reader-management">
      <div className="welcome-row">
        <div>
          <div className="eyebrow"><Crown size={14} /> {supportersOnly ? 'GESTÃO DE APOIADORES' : 'GESTÃO DE LEITORES'}</div>
          <h1>{supportersOnly ? 'Apoiadores' : 'Gestão de leitores'}</h1>
          <p>{supportersOnly ? 'Acompanhe os apoiadores ativos e gerencie concessões manuais de VIP.' : 'Consulte os cadastros e gerencie o status de apoiador dos leitores.'}</p>
        </div>
      </div>

      {!supportersOnly && (
        <section className="stats-grid">
          <Stat icon={Users} label="Total de leitores" value={loadingReaders ? '...' : readers.length.toLocaleString('pt-BR')} change="Contas cadastradas" detail="Todos os leitores" />
          <Stat icon={Crown} label="Apoiadores ativos" value={loadingReaders ? '...' : vipReaderIds.length.toLocaleString('pt-BR')} change="VIP vigente" detail="Assinaturas válidas" />
          <Stat icon={BookOpen} label="Leitores comuns" value={loadingReaders ? '...' : Math.max(0, readers.length - readers.filter(item => vipReaderIds.includes(item.id)).length).toLocaleString('pt-BR')} change="Sem VIP ativo" detail="Contas regulares" />
          <Stat icon={Activity} label="Novos em 30 dias" value={loadingReaders ? '...' : registrationsLast30Days.toLocaleString('pt-BR')} change="Cadastros recentes" detail="Últimos 30 dias" />
        </section>
      )}

      {supportersOnly && (
        <section className="stats-grid">
          <Stat icon={Crown} label="Apoiadores ativos" value={vipReaderIds.length.toLocaleString('pt-BR')} change="VIP ativo" detail="Assinaturas vigentes" />
          <Stat icon={Users} label="Nível Leitor" value={vipSubscriptions.filter(item => item.billing_type === 'monthly' || (item.plan_name || '').toLowerCase().includes('mensal')).length.toLocaleString('pt-BR')} change="Mensal" detail="Apoio recorrente" />
          <Stat icon={ShieldCheck} label="Nível Duque/Duquesa" value={vipSubscriptions.filter(item => item.billing_type === 'annual' || (item.plan_name || '').toLowerCase().includes('anual')).length.toLocaleString('pt-BR')} change="Anual" detail="Apoio de 12 meses" />
          <Stat icon={Sparkles} label="Nível Deus da Biblioteca" value={vipSubscriptions.filter(item => item.billing_type === 'lifetime' || (item.plan_name || '').toLowerCase().includes('vital')).length.toLocaleString('pt-BR')} change="Vitalício" detail="Apoio permanente" />
        </section>
      )}

      <section className="panel reader-search-panel">
        <div className="form-section-title">
          <div className="form-section-icon"><Search size={17} /></div>
          <div>
            <h2>Localizar leitor</h2>
            <p>Pesquise pelo nome ou pelo e-mail cadastrado no BOOK PRIME.</p>
          </div>
        </div>
        <form className="reader-search-form" onSubmit={searchReader}>
          <label className="field">
            <span>Nome ou e-mail do leitor</span>
            <input
              type="search"
              value={searchTerm}
              onChange={event => setSearchTerm(event.target.value)}
              placeholder="Digite o nome ou leitor@gmail.com"
              autoComplete="off"
              required
            />
          </label>
          <button className="primary-button" type="submit" disabled={searching}>
            <Search size={16} />
            {searching ? 'Buscando...' : 'Buscar leitor'}
          </button>
        </form>
        {error && <div className="reader-feedback reader-feedback-error" role="alert">{error}</div>}
        {message && <div className="reader-feedback" role="status">{message}</div>}
      </section>

      <section className="panel library-panel reader-list-panel">
        <div className="library-toolbar">
          <div>
            <h2>{supportersOnly ? 'Apoiadores ativos' : 'Todos os leitores'}</h2>
            <p>{loadingReaders ? 'Carregando cadastros...' : (supportersOnly ? filteredReaders.length + ' apoiador(es) ativo(s)' : readers.length + ' leitor(es) cadastrado(s)')}</p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {supportersOnly && (
              <button type="button" className="outline-button" onClick={exportSupportersCsv} disabled={loadingReaders || filteredReaders.length === 0}>
                <Download size={14} /> Exportar CSV
              </button>
            )}
            <button type="button" className="outline-button reader-refresh-button" onClick={loadReaders} disabled={loadingReaders}>
              <Activity size={14} /> Atualizar lista
            </button>
          </div>
        </div>
        {!supportersOnly && (
          <div className="supporter-filter-row reader-status-filter" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: '0 20px 18px' }}>
            <label className="field" style={{ flex: '1 1 220px', maxWidth: 360 }}>
              <span>Filtrar leitores</span>
              <select value={filterReaderStatus} onChange={event => setFilterReaderStatus(event.target.value)}>
                <option value="all">Todos os leitores</option>
                <option value="supporters">Somente apoiadores ativos</option>
                <option value="regular">Somente leitores comuns</option>
              </select>
            </label>
          </div>
        )}
        {supportersOnly && (
          <div className="supporter-filter-row" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: '0 20px 18px' }}>
            <label className="field" style={{ flex: '1 1 190px' }}>
              <span>Filtrar por plano</span>
              <select value={filterPlan} onChange={event => setFilterPlan(event.target.value)}>
                <option value="all">Todos os planos</option>
                <option value="monthly">Leitor — Mensal</option>
                <option value="annual">Duque/Duquesa — Anual</option>
                <option value="lifetime">Deus/Deusa — Vitalício</option>
              </select>
            </label>
            <label className="field" style={{ flex: '1 1 190px' }}>
              <span>Origem da ativação</span>
              <select value={filterSource} onChange={event => setFilterSource(event.target.value)}>
                <option value="all">Todas as origens</option>
                <option value="manual">Manual</option>
                <option value="cakto">Cakto</option>
              </select>
            </label>
          </div>
        )}
        <div className="table-wrap">
          {loadingReaders ? (
            <div className="empty-state">Carregando leitores...</div>
          ) : readers.length === 0 ? (
            <div className="empty-state">{supportersOnly ? 'Nenhum apoiador ativo foi encontrado.' : 'Nenhum leitor cadastrado foi encontrado.'}</div>
          ) : filteredReaders.length === 0 ? (
            <div className="empty-state">Nenhum leitor corresponde à pesquisa.</div>
          ) : (
            <table className="library-table reader-table">
              <thead>
                <tr><th>LEITOR</th><th>E-MAIL</th>{supportersOnly && <><th>PLANO</th><th>ORIGEM</th><th>VALIDADE</th></>}<th>DATA DE CADASTRO</th><th>AÇÃO</th></tr>
              </thead>
              <tbody>
                {filteredReaders.map(profile => (
                  <tr key={profile.id} className={reader?.id === profile.id ? 'reader-row-active' : ''}>
                    <td>
                      <div className="reader-name-cell">
                        <div className="reader-mini-avatar"><Users size={15} /></div>
                        <strong>{profile.full_name || profile.email || 'Leitor'}</strong>
                        {vipReaderIds.includes(profile.id) && (
                          <span
                            title="Apoiador ativo"
                            aria-label="Apoiador ativo"
                            style={{ display: 'inline-flex', alignItems: 'center', marginLeft: 8, color: '#55a5ff', verticalAlign: 'middle' }}
                          >
                            <Crown size={15} fill="currentColor" />
                          </span>
                        )}
                      </div>
                    </td>
                    <td>{profile.email || '—'}</td>
                    {supportersOnly && (() => {
                      const subscription = subscriptionForReader(profile.id)
                      const key = planKey(subscription)
                      const labels = { monthly: 'Leitor — Mensal', annual: 'Duque/Duquesa — Anual', lifetime: 'Deus/Deusa — Vitalício', other: subscription?.plan_name || 'VIP' }
                      const source = sourceKey(subscription)
                      return <>
                        <td>{labels[key]}</td>
                        <td><span className={source === 'manual' ? 'support-status support-status-in_progress' : 'support-status support-status-new'}>{source === 'manual' ? 'Manual' : 'Cakto'}</span></td>
                        <td>{subscription?.expires_at ? new Date(subscription.expires_at).toLocaleDateString('pt-BR') : 'Vitalício'}</td>
                      </>
                    })()}
                    <td>{profile.created_at ? new Date(profile.created_at).toLocaleDateString('pt-BR') : '—'}</td>
                    <td>
                      <button type="button" className="reader-manage-button" onClick={() => manageReader(profile)} disabled={searching}>
                        <Users size={14} /> Gerenciar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {reader && (
        <section className="panel reader-profile-panel reader-vip-panel">
          <div className="reader-profile-avatar"><Users size={20} /></div>
          <div className="reader-profile-info">
            <span className="reader-overline">LEITOR</span>
            <h2>{reader.full_name || reader.email || 'Leitor'}</h2>
            {reader.full_name && reader.email && <p>{reader.email}</p>}
          </div>
          <div className={vipSubscription ? 'reader-vip-status is-vip' : 'reader-vip-status'}>
            <Crown size={17} />
            <span>{vipSubscription ? 'APOIADOR ATIVO' : 'SEM APOIO'}</span>
          </div>
          <div className="reader-vip-actions">
            {vipSubscription ? (
              <button type="button" className="reader-vip-remove" onClick={revokeVip} disabled={saving}>
                <ShieldCheck size={16} /> {saving ? 'Salvando...' : 'Remover apoiador'}
              </button>
            ) : (
              <div className="reader-manual-vip">
                <label className="field">
                  <span>Plano para ativação manual</span>
                  <select value={manualPlan} onChange={event => setManualPlan(event.target.value)} disabled={saving}>
                    <option value="monthly">Leitor — Mensal (30 dias)</option>
                    <option value="annual">Duque/Duquesa — Anual (365 dias)</option>
                    <option value="lifetime">Deus/Deusa da Biblioteca — Vitalício</option>
                  </select>
                </label>
                <button type="button" className="reader-vip-grant" onClick={grantVip} disabled={saving}>
                  <Crown size={16} /> {saving ? 'Salvando...' : 'Ativar VIP manual'}
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {reader && (
        <section className="panel reader-history-panel">
          <div className="library-toolbar">
            <div>
              <h2>Histórico de apoio</h2>
              <p>Planos, origem da ativação e datas registradas para este leitor.</p>
            </div>
            <span className="support-status support-status-new">{subscriptionHistory.length} registro(s)</span>
          </div>
          {subscriptionHistory.length === 0 ? (
            <div className="empty-state">Este leitor ainda não possui registros de apoio.</div>
          ) : (
            <div className="table-wrap">
              <table className="library-table reader-table">
                <thead>
                  <tr><th>PLANO</th><th>ORIGEM</th><th>STATUS</th><th>ATIVAÇÃO</th><th>VALIDADE</th><th>REGISTRADO EM</th><th>DETALHES</th></tr>
                </thead>
                <tbody>
                  {subscriptionHistory.map(item => {
                    const key = planKey(item)
                    const labels = { monthly: 'Leitor — Mensal', annual: 'Duque/Duquesa — Anual', lifetime: 'Deus/Deusa — Vitalício', other: item.plan_name || 'VIP' }
                    const statusLabels = { active: 'Ativo', pending: 'Pendente', cancelled: 'Cancelado', expired: 'Expirado' }
                    const source = sourceKey(item)
                    const expanded = expandedSubscriptionId === item.id
                    return (
                      <React.Fragment key={item.id}>
                        <tr>
                          <td>{labels[key]}</td>
                          <td>{source === 'manual' ? 'Manual' : 'Cakto'}</td>
                          <td><span className={item.status === 'active' ? 'support-status support-status-new' : 'support-status support-status-in_progress'}>{statusLabels[item.status] || item.status}</span></td>
                          <td>{item.started_at ? new Date(item.started_at).toLocaleDateString('pt-BR') : '—'}</td>
                          <td>{item.expires_at ? new Date(item.expires_at).toLocaleDateString('pt-BR') : (key === 'lifetime' ? 'Vitalício' : '—')}</td>
                          <td>{item.created_at ? new Date(item.created_at).toLocaleDateString('pt-BR') : '—'}</td>
                          <td><button type="button" className="reader-manage-button" onClick={() => setExpandedSubscriptionId(expanded ? null : item.id)}>{expanded ? 'Fechar' : 'Ver detalhes'}</button></td>
                        </tr>
                        {expanded && (
                          <tr>
                            <td colSpan={7}>
                              <div className="reader-subscription-details" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, padding: 16, background: 'rgba(49,136,255,.06)', borderRadius: 12 }}>
                                <div><strong>Identificador do registro</strong><p>{item.id}</p></div>
                                <div><strong>Provedor</strong><p>{item.payment_provider || (source === 'manual' ? 'manual' : 'Cakto')}</p></div>
                                <div><strong>Tipo de cobrança</strong><p>{item.billing_type || '—'}</p></div>
                                <div><strong>ID do pedido Cakto</strong><p>{item.cakto_order_id || '—'}</p></div>
                                <div><strong>ID da assinatura Cakto</strong><p>{item.cakto_subscription_id || '—'}</p></div>
                                <div><strong>ID do produto Cakto</strong><p>{item.cakto_product_id || '—'}</p></div>
                                <div><strong>ID da oferta Cakto</strong><p>{item.cakto_offer_id || '—'}</p></div>
                                <div><strong>Última atualização</strong><p>{item.updated_at ? new Date(item.updated_at).toLocaleString('pt-BR') : '—'}</p></div>
                              </div>
                              {item.status === 'cancelled' && <p style={{ padding: '8px 16px 0', color: 'var(--text-muted, #9aa4b2)', fontSize: 12 }}>O banco não possui uma data de cancelamento separada; a última atualização é exibida apenas como referência.</p>}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
      <footer>© 2026 BOOK PRIME <span>•</span> Feito para quem ama ler.</footer>
    </div>
  )
}

function NotificationAdminPage({ onNotice }) {
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [type, setType] = useState('info')
  const [link, setLink] = useState('')
  const [audience, setAudience] = useState('all')
  const [recipientId, setRecipientId] = useState('')
  const [readers, setReaders] = useState([])
  const [history, setHistory] = useState([])
  const [loadingReaders, setLoadingReaders] = useState(true)
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [sending, setSending] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const loadReaders = async () => {
    setLoadingReaders(true)
    const { data, error: readersError } = await supabase
      .from('profiles')
      .select('id, full_name, email')
      .order('full_name', { ascending: true })
      .range(0, 999)

    if (readersError) {
      setError('Não foi possível carregar os leitores: ' + readersError.message)
    } else {
      setReaders(data || [])
    }
    setLoadingReaders(false)
  }

  const loadHistory = async () => {
    setLoadingHistory(true)
    const { data, error: historyError } = await supabase
      .from('notifications')
      .select('id, title, message, type, link, recipient_user_id, created_at')
      .order('created_at', { ascending: false })
      .limit(20)

    if (historyError) {
      setError('Não foi possível carregar o histórico: ' + historyError.message)
    } else {
      setHistory(data || [])
    }
    setLoadingHistory(false)
  }

  useEffect(() => {
    void loadReaders()
    void loadHistory()
  }, [])

  const submit = async (event) => {
    event.preventDefault()
    setFeedback('')
    setError('')

    const cleanTitle = title.trim()
    const cleanMessage = message.trim()

    if (!cleanTitle || !cleanMessage) {
      setError('Preencha o título e a mensagem.')
      return
    }
    if (audience === 'specific' && !recipientId) {
      setError('Selecione o leitor que receberá a notificação.')
      return
    }

    setSending(true)
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (authError || !authData?.user) {
        throw new Error('Sua sessão administrativa expirou. Entre novamente.')
      }

      const { error: insertError } = await supabase
        .from('notifications')
        .insert({
          title: cleanTitle,
          message: cleanMessage,
          type,
          link: link.trim() || null,
          recipient_user_id: audience === 'all' ? null : recipientId,
          created_by: authData.user.id
        })

      if (insertError) throw insertError

      setTitle('')
      setMessage('')
      setLink('')
      setType('info')
      setAudience('all')
      setRecipientId('')
      setFeedback(
        audience === 'all'
          ? 'Notificação enviada para todos os leitores.'
          : 'Notificação enviada para o leitor selecionado.'
      )
      await loadHistory()
    } catch (sendError) {
      console.error('Erro ao enviar notificação:', sendError)
      setError(sendError?.message || 'Não foi possível enviar a notificação.')
    } finally {
      setSending(false)
    }
  }

  const typeLabels = {
    info: 'Informativo',
    book: 'Novo livro',
    vip: 'Apoiadores',
    system: 'Sistema',
    promotion: 'Promoção'
  }

  return (
    <div className="content notification-admin-page">
      <div className="welcome-row">
        <div>
          <div className="eyebrow"><Bell size={14} /> COMUNICAÇÃO COM LEITORES</div>
          <h1>Central de notificações</h1>
          <p>Envie avisos que aparecerão no sininho do site BOOK PRIME.</p>
        </div>
      </div>

      <section className="panel notification-compose-panel">
        <div className="form-section-title">
          <div className="form-section-icon"><Bell size={17} /></div>
          <div>
            <h2>Nova notificação</h2>
            <p>Os avisos são exibidos dentro do site. Nenhum e-mail será enviado.</p>
          </div>
        </div>

        {feedback && <div className="notification-feedback" role="status">{feedback}</div>}
        {error && <div className="reader-feedback reader-feedback-error" role="alert">{error}</div>}

        <form onSubmit={submit}>
          <div className="form-grid">
            <label className="field full">
              <span>Título da notificação <b>*</b></span>
              <input
                value={title}
                onChange={event => setTitle(event.target.value)}
                maxLength={120}
                placeholder="Ex.: Novo livro disponível na biblioteca"
                required
              />
            </label>

            <label className="field full">
              <span>Mensagem <b>*</b></span>
              <textarea
                value={message}
                onChange={event => setMessage(event.target.value)}
                maxLength={2000}
                rows={4}
                placeholder="Escreva o aviso que os leitores verão..."
                required
              />
            </label>

            <label className="field">
              <span>Tipo de notificação</span>
              <select value={type} onChange={event => setType(event.target.value)}>
                <option value="info">Informativo</option>
                <option value="book">Novo livro</option>
                <option value="vip">Apoiadores</option>
                <option value="system">Sistema</option>
                <option value="promotion">Promoção</option>
              </select>
            </label>

            <label className="field">
              <span>Enviar para</span>
              <select value={audience} onChange={event => setAudience(event.target.value)}>
                <option value="all">Todos os leitores</option>
                <option value="specific">Um leitor específico</option>
              </select>
            </label>

            {audience === 'specific' && (
              <label className="field full">
                <span>Selecionar leitor <b>*</b></span>
                <select
                  value={recipientId}
                  onChange={event => setRecipientId(event.target.value)}
                  required
                  disabled={loadingReaders}
                >
                  <option value="">
                    {loadingReaders ? 'Carregando leitores...' : 'Escolha um leitor'}
                  </option>
                  {readers.map(reader => (
                    <option key={reader.id} value={reader.id}>
                      {(reader.full_name || 'Leitor') + (reader.email ? ' — ' + reader.email : '')}
                    </option>
                  ))}
                </select>
                {!loadingReaders && readers.length === 0 && (
                  <small className="field-hint">Nenhum leitor foi encontrado no cadastro.</small>
                )}
              </label>
            )}

            <label className="field full">
              <span>Link de destino (opcional)</span>
              <input
                value={link}
                onChange={event => setLink(event.target.value)}
                maxLength={2048}
                placeholder="/livros ou /minha-conta"
              />
              <small className="field-hint">Ao tocar na notificação, o leitor poderá abrir esta página do site.</small>
            </label>
          </div>

          <div className="form-actions">
            <button className="primary-button" type="submit" disabled={sending}>
              <Bell size={16} />
              {sending ? 'Enviando...' : 'Enviar notificação'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel notification-history-panel">
        <div className="library-toolbar">
          <div>
            <h2>Notificações recentes</h2>
            <p>Últimos 20 avisos enviados pelo painel.</p>
          </div>
          <button
            type="button"
            className="outline-button"
            onClick={loadHistory}
            disabled={loadingHistory}
          >
            <Activity size={14} /> Atualizar
          </button>
        </div>

        {loadingHistory ? (
          <div className="empty-state">Carregando histórico...</div>
        ) : history.length === 0 ? (
          <div className="empty-state">Nenhuma notificação enviada ainda.</div>
        ) : (
          <div className="notification-admin-list">
            {history.map(item => (
              <article className="notification-admin-item" key={item.id}>
                <div className="notification-admin-icon"><Bell size={17} /></div>
                <div className="notification-admin-copy">
                  <div className="notification-admin-meta">
                    <span>{typeLabels[item.type] || 'Notificação'}</span>
                    <time>{item.created_at ? new Date(item.created_at).toLocaleString('pt-BR') : ''}</time>
                  </div>
                  <strong>{item.title}</strong>
                  <p>{item.message}</p>
                  <small>{item.recipient_user_id ? 'Leitor específico' : 'Todos os leitores'}</small>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <footer>© 2026 BOOK PRIME <span>•</span> Feito para quem ama ler.</footer>
    </div>
  )
}

// ======================================================
// CENTRAL DE ATENDIMENTO
// ======================================================

function SupportInboxPage() {
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [updating, setUpdating] = useState('')

  const loadMessages = async () => {
    setLoading(true)
    setError('')
    const { data, error: loadError } = await supabase
      .from('support_messages')
      .select('id,name,email,subject,message,status,created_at,updated_at')
      .order('created_at', { ascending: false })
    if (loadError) {
      setError('Não foi possível carregar as mensagens. Verifique a conexão com o banco de dados.')
      setMessages([])
    } else {
      setMessages(data || [])
    }
    setLoading(false)
  }

  useEffect(() => { void loadMessages() }, [])

  const updateStatus = async (id, status) => {
    setUpdating(id)
    const { error: updateError } = await supabase
      .from('support_messages')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id)
    if (updateError) {
      setError('Não foi possível atualizar o status desta mensagem.')
    } else {
      setMessages(current => current.map(item => item.id === id ? { ...item, status } : item))
    }
    setUpdating('')
  }

  const normalizedQuery = query.trim().toLowerCase()
  const visibleMessages = messages.filter(item => {
    const matchesFilter = filter === 'all' || item.status === filter
    const matchesQuery = !normalizedQuery || [item.name, item.email, item.subject, item.message]
      .some(value => (value || '').toLowerCase().includes(normalizedQuery))
    return matchesFilter && matchesQuery
  })
  const newCount = messages.filter(item => item.status === 'new').length
  const progressCount = messages.filter(item => item.status === 'in_progress').length
  const resolvedCount = messages.filter(item => item.status === 'resolved').length
  const statusLabels = { new: 'Nova', in_progress: 'Em andamento', resolved: 'Concluída' }

  return (
    <div className="content support-inbox-page">
      <div className="welcome-row">
        <div>
          <div className="eyebrow"><Mail size={14} /> RELACIONAMENTO COM LEITORES</div>
          <h1>Central de atendimento</h1>
          <p>Mensagens enviadas pelo formulário do site BOOK PRIME.</p>
        </div>
        <button className="outline-button" type="button" onClick={loadMessages} disabled={loading}>
          <Activity size={15} /> {loading ? 'Atualizando...' : 'Atualizar'}
        </button>
      </div>

      <section className="support-stats-grid">
        <div className="support-stat-card"><span>Novas mensagens</span><strong>{newCount}</strong></div>
        <div className="support-stat-card"><span>Em andamento</span><strong>{progressCount}</strong></div>
        <div className="support-stat-card"><span>Concluídas</span><strong>{resolvedCount}</strong></div>
      </section>

      <section className="panel support-inbox-panel">
        <div className="support-toolbar">
          <div><h2>Caixa de entrada</h2><p>{messages.length} mensagem(ns) recebida(s)</p></div>
          <input className="support-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar por nome, e-mail ou assunto..." aria-label="Buscar mensagens" />
        </div>
        <div className="support-filters">
          {[
            ['all', 'Todas'],
            ['new', 'Novas'],
            ['in_progress', 'Em andamento'],
            ['resolved', 'Concluídas']
          ].map(([value, label]) => (
            <button key={value} type="button" className={filter === value ? 'support-filter active' : 'support-filter'} onClick={() => setFilter(value)}>{label}</button>
          ))}
        </div>

        {error && <div className="support-error" role="alert">{error}</div>}
        {loading ? (
          <div className="empty-state">Carregando mensagens...</div>
        ) : visibleMessages.length === 0 ? (
          <div className="support-empty">
            <div className="support-empty-icon"><Mail size={23} /></div>
            <strong>{messages.length ? 'Nenhuma mensagem encontrada' : 'Sua caixa de entrada está vazia'}</strong>
            <p>{messages.length ? 'Tente mudar a busca ou o filtro selecionado.' : 'Quando alguém enviar o formulário de contato do site, a mensagem aparecerá aqui.'}</p>
          </div>
        ) : (
          <div className="support-message-list">
            {visibleMessages.map(item => (
              <article className="support-message-card" key={item.id}>
                <div className="support-message-top">
                  <div className="support-message-person"><strong>{item.name}</strong><a href={`mailto:${item.email}`}>{item.email}</a></div>
                  <time>{item.created_at ? new Date(item.created_at).toLocaleString('pt-BR') : ''}</time>
                </div>
                <h3>{item.subject}</h3>
                <p className="support-message-body">{item.message}</p>
                <div className="support-message-actions">
                  <span className={`support-status support-status-${item.status}`}>{statusLabels[item.status] || item.status}</span>
                  <div>
                    <a className="support-reply-link" href={`mailto:${item.email}?subject=${encodeURIComponent('[BOOK PRIME] ' + item.subject)}`}>Responder por e-mail</a>
                    <select aria-label={`Status da mensagem de ${item.name}`} value={item.status} disabled={updating === item.id} onChange={event => updateStatus(item.id, event.target.value)}>
                      <option value="new">Nova</option><option value="in_progress">Em andamento</option><option value="resolved">Concluída</option>
                    </select>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <footer>© 2026 BOOK PRIME <span>•</span> Atendimento aos leitores.</footer>
    </div>
  )
}

// ======================================================
// PÁGINAS AINDA EM DESENVOLVIMENTO
// ======================================================

function ComingSoon({ active }) {
  return (
    <div className="content">
      <div className="welcome-row">
        <div>
          <div className="eyebrow"><Sparkles size={14} /> BOOK PRIME ADMIN</div>
          <h1>{active}</h1>
          <p>Esta seção será desenvolvida nas próximas etapas.</p>
        </div>
      </div>

      <div className="panel coming-soon">
        <div className="coming-icon"><Activity size={25} /></div>
        <h2>Estamos preparando esta área</h2>
        <p>A navegação está pronta. Em breve você poderá gerenciar esta seção por aqui.</p>
        <Link className="outline-button" to="/">Voltar ao Dashboard</Link>
      </div>
    </div>
  )
}

// ======================================================
// COMPONENTES VISUAIS
// ======================================================

function BookCell({ book }) {
  return (
    <div className="book-cell">
      <div className={`book-cover ${book.color || 'cover-blue'}`}>
        {book.coverDisplayUrl ? (
          <img
            src={book.coverDisplayUrl}
            alt={`Capa de ${book.title}`}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
              borderRadius: 'inherit'
            }}
          />
        ) : (
          book.initials || 'BK'
        )}
      </div>
      <div>
        <strong>{book.title}</strong>
        <small>{book.author}</small>
      </div>
    </div>
  )
}

function AccessLevelBadge({ value }) {
  const labels = {
    public: 'Público',
    vip_monthly: 'Apoiador Nível Leitor',
    vip_annual: 'Apoiador Nível Duque/Duquesa',
    vip_lifetime: 'Apoiador Nível Deus'
  }
  return <span className={`access-level-badge access-${value || 'public'}`}>{labels[value] || labels.public}</span>
}

function Status({ value }) {
  return (
    <span className={`status ${value === 'Publicado' ? 'published' : 'processing'}`}>
      <i />{value}
    </span>
  )
}

function Stat({ icon: Icon, label, value, change, detail }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <div className="stat-icon"><Icon size={18} /></div>
        <button className="stat-more"><MoreHorizontal size={18} /></button>
      </div>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-foot">
        <span className="positive"><ArrowUpRight size={14} />{change}</span>
        <small>{detail}</small>
      </div>
    </div>
  )
}

function StoragePanel() {
  return (
    <div className="panel storage-panel">
      <div className="panel-heading">
        <div>
          <h2>Armazenamento</h2>
          <p>Uso do espaço disponível</p>
        </div>
        <MoreHorizontal size={19} />
      </div>

      <div className="storage-chart">
        <div className="donut">
          <div>
            <strong>68%</strong>
            <small>utilizado</small>
          </div>
        </div>
      </div>

      <div className="storage-total">
        <strong>6,8 GB <span>/ 10 GB</span></strong>
        <small>Espaço utilizado no total</small>
      </div>

      <div className="storage-breakdown">
        <div>
          <span><i className="file-dot blue-dot" />Arquivos PDF</span>
          <strong>4,9 GB</strong>
        </div>
        <div>
          <span><i className="file-dot purple-dot" />Capas e imagens</span>
          <strong>1,9 GB</strong>
        </div>
      </div>
    </div>
  )
}

export default App
