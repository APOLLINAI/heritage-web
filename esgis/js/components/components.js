// ============================================================
// js/components/toast.js
// Description : Système de notifications (toasts).
// Affiche des messages de succès, erreur, info en bas de page.
// ============================================================

const Toast = (() => {
  let _container = null;

  function _getContainer() {
    if (_container) return _container;
    _container = document.createElement('div');
    _container.id = 'toast-container';
    _container.setAttribute('aria-live', 'polite'); // accessibilité
    document.body.appendChild(_container);
    return _container;
  }

  // type : 'success' | 'error' | 'info' | 'warning'
  function show(message, type = 'success', duration = 4000) {
    const container = _getContainer();
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    const icons = { success:'✓', error:'✕', info:'ℹ', warning:'⚠' };
    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || icons.info}</span>
      <span class="toast-msg">${Security.escapeHtml(message)}</span>
      <button class="toast-close" aria-label="Fermer">✕</button>`;

    // Fermeture manuelle
    toast.querySelector('.toast-close').addEventListener('click', () => _remove(toast));

    container.appendChild(toast);

    // Fermeture automatique
    setTimeout(() => _remove(toast), duration);
  }

  function _remove(toast) {
    toast.classList.add('toast-hiding');
    setTimeout(() => toast.remove(), 300);
  }

  const success = (msg) => show(msg, 'success');
  const error   = (msg) => show(msg, 'error', 6000);
  const info    = (msg) => show(msg, 'info');
  const warning = (msg) => show(msg, 'warning', 5000);

  return { show, success, error, info, warning };
})();


// ============================================================
// js/components/modal.js
// Description : Modale générique réutilisable.
// ============================================================

const Modal = (() => {
  let _overlay = null;
  let _onCloseCallback = null;

  // ─────────────────────────────────────────────
  // OUVRIR UNE MODALE
  // options :
  //   title    : titre de la modale
  //   body     : HTML du contenu
  //   footer   : HTML des boutons (optionnel)
  //   onClose  : callback à la fermeture
  //   size     : 'sm' | 'md' (défaut) | 'lg'
  // ─────────────────────────────────────────────
  function open(options) {
    close(); // Ferme une éventuelle modale déjà ouverte

    _onCloseCallback = options.onClose || null;

    _overlay = document.createElement('div');
    _overlay.className = 'modal-overlay';
    _overlay.setAttribute('role', 'dialog');
    _overlay.setAttribute('aria-modal', 'true');
    _overlay.setAttribute('aria-labelledby', 'modal-title');

    _overlay.innerHTML = `
      <div class="modal modal-${options.size || 'md'}">
        <div class="modal-header">
          <h2 class="modal-title" id="modal-title">${Security.escapeHtml(options.title || '')}</h2>
          <button class="modal-close btn btn-ghost btn-sm" aria-label="Fermer la modale">✕</button>
        </div>
        <div class="modal-body">${options.body || ''}</div>
        ${options.footer ? `<div class="modal-footer">${options.footer}</div>` : ''}
      </div>`;

    // Fermeture en cliquant sur l'overlay (pas sur la modale)
    _overlay.addEventListener('click', (e) => {
      if (e.target === _overlay) close();
    });

    _overlay.querySelector('.modal-close').addEventListener('click', close);

    // Fermeture avec Escape
    document.addEventListener('keydown', _handleEscape);

    document.body.appendChild(_overlay);
    document.body.style.overflow = 'hidden'; // bloque le scroll

    // Focus sur le premier champ (accessibilité)
    setTimeout(() => {
      const firstInput = _overlay.querySelector('input, select, textarea');
      if (firstInput) firstInput.focus();
    }, 100);
  }

  function close() {
    if (!_overlay) return;
    document.removeEventListener('keydown', _handleEscape);
    document.body.style.overflow = '';
    _overlay.remove();
    _overlay = null;
    if (_onCloseCallback) { _onCloseCallback(); _onCloseCallback = null; }
  }

  function _handleEscape(e) {
    if (e.key === 'Escape') close();
  }

  // Accès au contenu de la modale ouverte
  function getBody() {
    return _overlay ? _overlay.querySelector('.modal-body') : null;
  }

  function setLoading(isLoading, buttonSelector = '.btn-submit') {
    if (!_overlay) return;
    const btn = _overlay.querySelector(buttonSelector);
    if (!btn) return;
    btn.disabled = isLoading;
    btn.dataset.originalText = btn.dataset.originalText || btn.innerHTML;
    btn.innerHTML = isLoading
      ? '<span class="spinner spinner-sm"></span> Enregistrement...'
      : btn.dataset.originalText;
  }

  return { open, close, getBody, setLoading };
})();


// ============================================================
// js/components/confirm.js
// Description : Dialogue de confirmation avant action destructive.
// ============================================================

const Confirm = (() => {

  // Retourne une Promise : true si confirmé, false sinon
  function ask(options) {
    return new Promise((resolve) => {
      const { title, message, confirmLabel, confirmClass } = options;

      Modal.open({
        title: title || 'Confirmation',
        size: 'sm',
        body: `
          <div class="confirm-body">
            <div class="confirm-icon">⚠️</div>
            <p>${Security.escapeHtml(message || 'Êtes-vous sûr(e) ?')}</p>
            <p class="text-sm text-muted">Cette action est irréversible.</p>
          </div>`,
        footer: `
          <button class="btn btn-secondary" id="confirm-cancel">Annuler</button>
          <button class="btn ${confirmClass || 'btn-danger'} btn-submit" id="confirm-ok">
            ${Security.escapeHtml(confirmLabel || 'Confirmer')}
          </button>`,
        onClose: () => resolve(false),
      });

      // Les boutons sont dans l'overlay, on les lie après insertion
      setTimeout(() => {
        document.getElementById('confirm-cancel')?.addEventListener('click', () => {
          Modal.close();
          resolve(false);
        });
        document.getElementById('confirm-ok')?.addEventListener('click', () => {
          Modal.close();
          resolve(true);
        });
      }, 50);
    });
  }

  // Raccourci pour suppression
  function deleteConfirm(itemName) {
    return ask({
      title:        'Confirmer la suppression',
      message:      `Supprimer "${itemName}" ?`,
      confirmLabel: 'Supprimer',
      confirmClass: 'btn-danger',
    });
  }

  return { ask, deleteConfirm };
})();


// ============================================================
// js/components/table.js
// Description : Composant de tableau générique avec tri et
// affichage vide. Génère le HTML d'un tableau à partir
// d'une configuration de colonnes et d'un tableau de données.
// ============================================================

const Table = (() => {

  // config.columns : [{ key, label, render?, sortable? }]
  // config.actions : fn(row) → HTML des boutons d'action
  // config.emptyIcon, config.emptyTitle, config.emptySub
  function build(data, config) {
    if (!data || data.length === 0) {
      return Helpers.emptyStateHtml(
        config.emptyIcon || '📭',
        config.emptyTitle || 'Aucune donnée',
        config.emptySub || ''
      );
    }

    const headerCells = config.columns.map(col =>
      `<th class="${col.sortable ? 'sortable' : ''}" data-key="${col.key}">${Security.escapeHtml(col.label)}</th>`
    ).join('');

    const actionsHeader = config.actions ? '<th>Actions</th>' : '';

    const rows = data.map(row => {
      const cells = config.columns.map(col => {
        // Si la colonne a une fonction render personnalisée, on l'utilise
        const content = col.render
          ? col.render(row[col.key], row)
          : Security.escapeHtml(String(row[col.key] ?? '—'));
        return `<td>${content}</td>`;
      }).join('');

      const actionsCell = config.actions
        ? `<td class="actions-cell">${config.actions(row)}</td>`
        : '';

      return `<tr data-id="${row.id}">${cells}${actionsCell}</tr>`;
    }).join('');

    return `
      <div class="table-wrap">
        <table>
          <thead><tr>${headerCells}${actionsHeader}</tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  }

  return { build };
})();
