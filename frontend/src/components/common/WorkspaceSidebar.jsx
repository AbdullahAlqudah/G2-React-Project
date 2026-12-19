import { Menu } from 'lucide-react'
import { useMarketplaceLocale } from '../../features/marketplace/theme/languageContext'

export function WorkspaceMenuButton({ menu }) {
  const { language } = useMarketplaceLocale()
  const label = language === 'ar' ? 'القائمة الجانبية' : 'Sidebar'
  return <button type="button" ref={menu.trigger} className="workspace-toggle"
    aria-label={label} title={label} aria-expanded={menu.expanded}
    aria-controls={menu.id} onClick={menu.toggle}>
    <Menu size={22} aria-hidden="true" />
  </button>
}

// Each workspace keeps its own routes and sign-out logic.
export default function WorkspaceSidebar({ title, children, footer, menu }) {
  const { t } = useMarketplaceLocale()
  return <aside id={menu.id} className="workspace-sidebar" data-open={menu.expanded} inert={!menu.expanded}
    onKeyDown={event => { if (event.key === 'Escape') menu.close() }}>
    <div className="workspace-sidebar-clip">
      <div className="workspace-sidebar-inner">
        <div className="workspace-sidebar-heading"><span>{t(title)}</span></div>
        <div className="workspace-sidebar-content" onClick={event => {
          if (menu.mobile && event.target.closest('a[href]')) menu.close()
        }}>
          <nav aria-label={t(title)} className="workspace-nav">{children}</nav>
          <div className="workspace-sidebar-footer">{footer}</div>
        </div>
      </div>
    </div>
  </aside>
}
