import React, { useState } from 'react'
import {
  LayoutDashboard, BookOpen, CloudUpload, Tags, Users, Crown, HardDrive,
  Settings, Search, Bell, ChevronDown, Plus, ArrowUpRight, ArrowDownRight,
  MoreHorizontal, Eye, FileText, Activity, Menu, X, Sparkles, ShieldCheck
} from 'lucide-react'

const navMain = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'Livros', icon: BookOpen },
  { label: 'Uploads', icon: CloudUpload },
  { label: 'Categorias', icon: Tags },
  { label: 'Usuários', icon: Users },
  { label: 'Gerenciar VIP', icon: Crown, vip: true },
]
const navSystem = [
  { label: 'Armazenamento', icon: HardDrive },
  { label: 'Configurações', icon: Settings },
]
const books = [
  { title: 'A Arte da Guerra', author: 'Sun Tzu', category: 'Estratégia', status: 'Publicado', reads: '2.481', color: 'cover-blue', initials: 'AG' },
  { title: 'O Príncipe', author: 'Nicolau Maquiavel', category: 'Filosofia', status: 'Publicado', reads: '1.936', color: 'cover-violet', initials: 'OP' },
  { title: 'Dom Casmurro', author: 'Machado de Assis', category: 'Literatura', status: 'Publicado', reads: '1.204', color: 'cover-copper', initials: 'DC' },
  { title: 'Meditações', author: 'Marco Aurélio', category: 'Filosofia', status: 'Processando', reads: '—', color: 'cover-green', initials: 'ME' },
]
const activity = [
  { icon: BookOpen, title: 'Novo livro adicionado', detail: 'A Arte da Guerra · há 12 min', tone: 'blue' },
  { icon: Crown, title: 'Acesso VIP ativado', detail: 'contato@exemplo.com · há 38 min', tone: 'gold' },
  { icon: Users, title: 'Novo usuário cadastrado', detail: 'há 1 hora', tone: 'purple' },
  { icon: CloudUpload, title: 'Upload concluído', detail: 'meditacoes.pdf · há 2 horas', tone: 'green' },
]

function App() {
  const [active, setActive] = useState('Dashboard')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [period, setPeriod] = useState('Últimos 7 dias')
  const [notice, setNotice] = useState('')

  const nav = (items) => items.map(({ label, icon: Icon, vip }) => (
    <button key={label} className={`nav-link ${active === label ? 'active' : ''}`} onClick={() => { setActive(label); setMobileOpen(false) }}>
      <Icon size={18} strokeWidth={1.8} />
      <span>{label}</span>
      {vip && <span className="vip-dot" />}
    </button>
  ))

  return (
    <div className="app-shell">
      {mobileOpen && <button className="mobile-scrim" onClick={() => setMobileOpen(false)} aria-label="Fechar menu" />}
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><BookOpen size={21} /></div>
          <div><div className="brand-name">BOOK <span>PRIME</span></div><div className="brand-caption">ADMINISTRAÇÃO</div></div>
          <button className="close-menu" onClick={() => setMobileOpen(false)}><X size={19} /></button>
        </div>
        <div className="workspace"><div className="workspace-icon"><ShieldCheck size={17} /></div><div><strong>Painel principal</strong><small>Ambiente administrativo</small></div><ChevronDown size={15} /></div>
        <div className="nav-label">MENU PRINCIPAL</div>
        <nav>{nav(navMain)}</nav>
        <div className="nav-label system-label">SISTEMA</div>
        <nav>{nav(navSystem)}</nav>
        <div className="sidebar-bottom">
          <div className="storage-mini-head"><span>Armazenamento</span><span>68%</span></div>
          <div className="progress"><i /></div>
          <small>6,8 GB de 10 GB utilizados</small>
          <div className="admin-profile"><div className="avatar">AD</div><div><strong>Administrador</strong><small>Conta principal</small></div><MoreHorizontal size={18} /></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="menu-toggle" onClick={() => setMobileOpen(true)}><Menu size={21} /></button>
            <div className="breadcrumb">BOOK PRIME <span>/</span> <strong>{active}</strong></div>
          </div>
          <div className="topbar-actions">
            <label className="search-box"><Search size={17} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar no painel..." /></label>
            <button className="icon-button notification" onClick={() => setNotice('Você está em dia. Não há novas notificações.')}><Bell size={18} /><i /></button>
            <div className="top-admin"><div className="avatar">AD</div><ChevronDown size={15} /></div>
          </div>
        </header>

        <div className="content">
          <div className="welcome-row">
            <div><div className="eyebrow"><Sparkles size={14} /> VISÃO GERAL</div><h1>{active === 'Dashboard' ? 'Bem-vindo de volta.' : active}</h1><p>Acompanhe e gerencie sua biblioteca em um só lugar.</p></div>
            <button className="primary-button" onClick={() => setNotice('A área de cadastro será conectada na próxima etapa.')}><Plus size={17} /> Adicionar livro</button>
          </div>

          {notice && <div className="notice"><span>{notice}</span><button onClick={() => setNotice('')}><X size={15} /></button></div>}

          <section className="stats-grid">
            <Stat icon={BookOpen} label="Total de livros" value="1.284" change="+12,8%" up detail="em relação ao mês passado" />
            <Stat icon={Users} label="Usuários cadastrados" value="8.492" change="+8,2%" up detail="em relação ao mês passado" />
            <Stat icon={Crown} label="Membros VIP" value="1.036" change="+5,4%" up detail="em relação ao mês passado" />
            <Stat icon={Eye} label="Leituras realizadas" value="24.8k" change="+18,6%" up detail="em relação ao mês passado" />
          </section>

          <section className="middle-grid">
            <div className="panel analytics-panel">
              <div className="panel-heading"><div><h2>Visão de crescimento</h2><p>Atividade da biblioteca ao longo do tempo</p></div><select value={period} onChange={e => setPeriod(e.target.value)}><option>Últimos 7 dias</option><option>Últimos 30 dias</option><option>Últimos 12 meses</option></select></div>
              <div className="chart-legend"><span><i className="legend-blue" /> Leituras</span><span><i className="legend-purple" /> Novos usuários</span></div>
              <div className="chart">
                <div className="y-labels"><span>5k</span><span>4k</span><span>3k</span><span>2k</span><span>1k</span><span>0</span></div>
                <div className="chart-plot">
                  {[0,1,2,3,4,5].map(n => <div className="grid-line" key={n} />)}
                  <svg viewBox="0 0 700 210" preserveAspectRatio="none" role="img" aria-label="Gráfico de crescimento"><defs><linearGradient id="areaBlue" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#2685ff" stopOpacity=".25"/><stop offset="100%" stopColor="#2685ff" stopOpacity="0"/></linearGradient></defs><path d="M0 166 C45 153 60 160 100 135 S165 145 200 116 S260 130 300 94 S365 110 400 78 S465 91 500 60 S565 83 600 45 S660 53 700 20 L700 210 L0 210Z" fill="url(#areaBlue)"/><path d="M0 166 C45 153 60 160 100 135 S165 145 200 116 S260 130 300 94 S365 110 400 78 S465 91 500 60 S565 83 600 45 S660 53 700 20" fill="none" stroke="#368cff" strokeWidth="3" vectorEffect="non-scaling-stroke"/><path d="M0 188 C55 181 70 190 100 174 S165 181 200 160 S265 170 300 151 S365 165 400 139 S465 151 500 130 S565 142 600 116 S660 125 700 105" fill="none" stroke="#9b83ff" strokeWidth="2" strokeDasharray="5 5" vectorEffect="non-scaling-stroke"/></svg>
                  <div className="x-labels"><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span><span>Dom</span></div>
                </div>
              </div>
            </div>
            <div className="panel activity-panel">
              <div className="panel-heading"><div><h2>Atividade recente</h2><p>Últimas movimentações</p></div><button className="more-button" onClick={() => setNotice('Exibindo as atividades mais recentes.')}><MoreHorizontal size={20} /></button></div>
              <div className="activity-list">{activity.map((item, i) => { const Icon = item.icon; return <div className="activity-item" key={i}><div className={`activity-icon ${item.tone}`}><Icon size={16} /></div><div><strong>{item.title}</strong><small>{item.detail}</small></div></div> })}</div>
              <button className="text-link" onClick={() => setNotice('O histórico completo estará disponível em breve.')}>Ver todas as atividades <ArrowUpRight size={14} /></button>
            </div>
          </section>

          <section className="bottom-grid">
            <div className="panel books-panel">
              <div className="panel-heading"><div><h2>Livros recentes</h2><p>Gerencie os títulos da sua biblioteca</p></div><button className="outline-button" onClick={() => setActive('Livros')}>Ver biblioteca <ArrowUpRight size={14} /></button></div>
              <div className="table-wrap"><table><thead><tr><th>TÍTULO</th><th>CATEGORIA</th><th>STATUS</th><th>LEITURAS</th><th /></tr></thead><tbody>{books.filter(b => `${b.title} ${b.author}`.toLowerCase().includes(query.toLowerCase())).map(book => <tr key={book.title}><td><div className="book-cell"><div className={`book-cover ${book.color}`}>{book.initials}</div><div><strong>{book.title}</strong><small>{book.author}</small></div></div></td><td><span className="category-pill">{book.category}</span></td><td><span className={`status ${book.status === 'Publicado' ? 'published' : 'processing'}`}><i />{book.status}</span></td><td className="reads">{book.reads}</td><td><button className="row-more" onClick={() => setNotice(`Opções de ${book.title} estarão disponíveis em breve.`)}><MoreHorizontal size={18} /></button></td></tr>)}</tbody></table>{books.filter(b => `${b.title} ${b.author}`.toLowerCase().includes(query.toLowerCase())).length === 0 && <div className="empty-state">Nenhum livro encontrado para “{query}”.</div>}</div>
            </div>
            <div className="panel storage-panel">
              <div className="panel-heading"><div><h2>Armazenamento</h2><p>Uso do espaço disponível</p></div><MoreHorizontal size={19} /></div>
              <div className="storage-chart"><div className="donut"><div><strong>68%</strong><small>utilizado</small></div></div></div>
              <div className="storage-total"><strong>6,8 GB <span>/ 10 GB</span></strong><small>Espaço utilizado no total</small></div>
              <div className="storage-breakdown"><div><span><i className="file-dot blue-dot" />Arquivos PDF</span><strong>4,9 GB</strong></div><div><span><i className="file-dot purple-dot" />Capas e imagens</span><strong>1,9 GB</strong></div></div>
            </div>
          </section>
          <footer>© 2026 BOOK PRIME <span>•</span> Feito para quem ama ler.</footer>
        </div>
      </main>
    </div>
  )
}

function Stat({ icon: Icon, label, value, change, up, detail }) {
  return <div className="stat-card"><div className="stat-top"><div className="stat-icon"><Icon size={18} /></div><button className="stat-more"><MoreHorizontal size={18} /></button></div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-foot"><span className={up ? 'positive' : 'negative'}>{up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}{change}</span><small>{detail}</small></div></div>
}

export default App