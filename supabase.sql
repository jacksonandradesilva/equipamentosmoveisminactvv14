@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');

:root {
  --text: #0f080a;
  --background: #fcfafb;
  --primary: #8c043c;
  --secondary: #c9b39e;
  --accent: #baae83;
  --surface: #ffffff;
  --surface-muted: #f5f0ed;
  --line: #ded2cc;
  --muted: #66575b;
  --primary-hover: #6f032f;
  --focus: rgba(140, 4, 60, 0.2);
  --ok: #2f7545;
  --warn: #9a6110;
  --danger: #a72b2b;
  --status-restriction: #ffd200;
  --status-preventive: #2d6cdf;
  --status-labor: #8f3fb5;
  --status-reform: #ffe45f;
  --status-stopped: #d9534f;
  --status-released: #5cb85c;
  --status-material: #f39c12;
  --status-access-approved: #2f8f46;
  --status-access-blocked: #bf2f24;
  --status-crew-bg: #dff5e6;
  --status-crew-line: #8bc7a0;
  --status-crew-text: #1c4c37;
  --status-crew-filter-line: var(--line);
  --status-crew-filter-bg: var(--surface-muted);
  --status-row-selected: #f6e8ee;
  --status-row-hover: #f9f5f3;
  --status-row-line: var(--line);
  --status-text-shadow: rgba(0, 0, 0, 0.95);
  --status-text-shadow-soft: rgba(0, 0, 0, 0.85);
  --status-preventive-shadow: rgba(255, 255, 255, 0.75);
  --white: #ffffff;
  --black: #111111;
  --table-line: #ded2cc;
  --ok-glow: rgba(46, 143, 70, 0.75);
  --bg: var(--background);
  --panel: var(--surface);
  --brand: var(--primary);
  --brand-strong: var(--primary-hover);
  --radius-control: 4px;
  --radius-surface: 8px;
  --space-unit: 8px;
  --space-large: 16px;
  --button-shadow: 0 2px 0 rgba(15, 8, 10, 0.18);
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: 'Inter', sans-serif;
  background:
    radial-gradient(circle at 10% 5%, rgba(201, 179, 158, 0.2) 0, rgba(201, 179, 158, 0) 30%),
    radial-gradient(circle at 85% 10%, rgba(186, 174, 131, 0.18) 0, rgba(186, 174, 131, 0) 34%),
    var(--background);
  color: var(--text);
}

#root {
  min-height: 100vh;
}

.app-shell {
  width: min(1200px, 92vw);
  margin: 2.2rem auto;
  display: grid;
  gap: 1.35rem;
}

.app-shell,
.panel,
.hero,
.form-grid,
.table-wrap {
  min-width: 0;
}

.hero {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 1rem;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 1.15rem;
  box-shadow: 0 12px 28px rgba(15, 8, 10, 0.08);
  animation: cardRise 440ms ease-out;
}

.kicker {
  margin: 0 0 0.3rem;
  font-size: 0.78rem;
  letter-spacing: 0.12em;
  color: var(--primary);
  font-weight: 800;
}

.hero h1 {
  margin: 0 0 0.55rem;
  font-size: clamp(1.35rem, 2.4vw, 2.1rem);
  font-family: 'Inter', sans-serif;
}

.welcome-text {
  margin: 0;
  color: var(--muted);
  font-weight: 700;
}

.hero-side {
  display: flex;
  justify-content: flex-end;
  align-items: flex-start;
}

.hero-side img {
  width: 150px;
  max-width: 100%;
  height: auto;
  object-fit: contain;
}

.hero-brand {
  background: linear-gradient(145deg, var(--surface) 0%, var(--surface-muted) 100%);
  border: 1px solid var(--line);
  border-radius: var(--radius-surface);
  padding: 1rem;
  display: grid;
  gap: 0.7rem;
  align-content: center;
}

.hero-brand img {
  max-height: 120px;
  object-fit: contain;
  background: var(--surface);
  padding: 0.4rem;
}

.hero-brand p {
  margin: 0;
  color: var(--text);
  font-weight: 700;
  line-height: 1.45;
}

.badge {
  display: inline-block;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  color: var(--primary);
  border-radius: var(--radius-control);
  padding: 0.4rem 0.84rem;
  font-size: 0.84rem;
  font-weight: 700;
}

.panel {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius-surface);
  padding: 1.1rem;
  box-shadow: 0 10px 24px rgba(15, 8, 10, 0.06);
  animation: cardRise 520ms ease-out;
}

.panel h2 {
  margin: 0 0 1rem;
  border-bottom: 2px solid var(--brand);
  padding-bottom: 0.4rem;
  font-family: 'Inter', sans-serif;
  font-size: 1.15rem;
}

.nav-tabs {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.logout-link {
  margin-left: auto;
}

.tab-link {
  text-decoration: none;
  color: var(--primary);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-control);
  box-shadow: var(--button-shadow);
  padding: 0.5rem 0.9rem;
  font-weight: 700;
  transition: background-color 180ms ease, color 180ms ease;
}

.tab-link:hover {
  background: var(--secondary);
  color: var(--text);
}

.auth-shell {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 1rem;
}

.auth-card {
  width: min(440px, 95vw);
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius-surface);
  padding: 1.3rem;
  box-shadow: 0 12px 28px rgba(15, 8, 10, 0.08);
  display: grid;
  gap: 0.7rem;
}

.auth-card h1 {
  margin: 0;
  font-family: 'Inter', sans-serif;
  font-size: clamp(1.15rem, 2vw, 1.55rem);
}

.auth-brand {
  display: flex;
  justify-content: center;
}

.auth-brand img {
  width: 140px;
  height: auto;
  object-fit: contain;
}

.auth-card p {
  margin: 0;
  color: var(--muted);
}

.auth-form {
  display: grid;
  gap: 0.45rem;
}

.auth-form input {
  width: 100%;
  border: 1px solid var(--line);
  border-radius: var(--radius-control);
  padding: var(--space-unit) var(--space-large);
  margin-bottom: 0.65rem;
  background: var(--surface);
  font-size: 0.96rem;
  transition: border-color 200ms ease, box-shadow 200ms ease;
}

.auth-form input:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px var(--focus);
}

.dash-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(180px, 1fr));
  gap: 0.8rem;
  margin-bottom: 1rem;
}

.dash-card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-surface);
  padding: 0.9rem;
}

.dash-card h3 {
  margin: 0 0 0.35rem;
  font-size: 0.92rem;
  color: var(--primary);
}

.dash-card p {
  margin: 0;
  font-size: 1.9rem;
  font-weight: 800;
  line-height: 1;
}

.dash-card small {
  display: block;
  margin-top: 0.35rem;
  color: var(--muted);
  font-weight: 700;
}

.dash-card.total p {
  color: var(--primary);
}

.dash-card.stopped p {
  color: var(--status-stopped);
}

.dash-card.released p {
  color: var(--ok);
}

.dash-card.labor p {
  color: var(--status-labor);
}

.dash-list {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-surface);
  padding: 0.9rem;
}

.dash-list h3 {
  margin: 0 0 0.65rem;
  color: var(--primary);
}

.dash-list ul {
  margin: 0;
  padding-left: 1rem;
  display: grid;
  gap: 0.45rem;
}

.form-grid {
  display: grid;
  gap: 0.5rem;
  width: min(100%, 760px);
}

.form-grid input,
.form-grid select,
.form-grid textarea {
  width: 100%;
  border: 1px solid var(--line);
  border-radius: var(--radius-control);
  padding: var(--space-unit) var(--space-large);
  margin-bottom: 0.7rem;
  background: var(--surface);
  font-size: 0.96rem;
  transition: border-color 200ms ease, box-shadow 200ms ease;
}

.form-grid input:focus,
.form-grid select:focus,
.form-grid textarea:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px var(--focus);
}

.form-grid textarea {
  resize: vertical;
  min-height: 92px;
}

.actions {
  display: flex;
  gap: 0.6rem;
  flex-wrap: wrap;
}

button {
  background: var(--brand);
  color: var(--white);
  border: 0;
  border-radius: var(--radius-control);
  padding: var(--space-unit) var(--space-large);
  font-weight: 700;
  box-shadow: var(--button-shadow);
  cursor: pointer;
  transition: transform 150ms ease, background-color 180ms ease;
}

button:hover {
  background: var(--brand-strong);
  transform: translateY(-1px);
}

button.ghost {
  background: var(--text);
  color: var(--background);
}

button.small {
  padding: var(--space-unit);
  font-size: 0.84rem;
}

button.danger {
  background: var(--danger);
}

.feedback {
  margin: 0.8rem 0 0;
  font-weight: 600;
}

.link-button {
  border: 0;
  background: transparent;
  color: var(--primary);
  padding: 0;
  justify-self: start;
  font-weight: 700;
  text-decoration: underline;
}

.link-button:hover {
  background: transparent;
  color: var(--primary-hover);
  transform: none;
}

.feedback.success {
  color: var(--ok);
}

.feedback.error {
  color: var(--danger);
}

.table-wrap {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  min-width: 950px;
  background: var(--surface);
}

.jps-status-table th:first-child,
.jps-status-table td:first-child {
  min-width: 100px;
}

th,
td {
  text-align: left;
  padding: 0.65rem;
  border-bottom: 1px solid var(--table-line);
}

thead {
  background: var(--primary);
  color: var(--white);
}

tbody tr {
  transition: background-color 160ms ease;
}

tbody tr:hover {
  background: var(--surface-muted);
}

.actions-cell {
  display: flex;
  gap: 0.5rem;
}

.status-chip {
  display: inline-block;
  color: var(--white);
  border-radius: 999px;
  padding: 0.2rem 0.6rem;
  font-size: 0.86rem;
}

.status-parado {
  background: var(--status-stopped);
}

.status-liberado {
  background: var(--status-released);
  animation: liberadoBlink 1s linear infinite;
}

.status-restricao {
  color: var(--white);
  background: repeating-linear-gradient(
    135deg,
    var(--status-restriction) 0 8px,
    var(--black) 8px 16px
  );
  border: 1px solid var(--black);
  font-weight: 800;
  text-shadow: 0 1px 0 var(--status-text-shadow), 0 0 3px var(--status-text-shadow-soft);
}

.status-preventiva {
  color: var(--black);
  background: repeating-linear-gradient(
    135deg,
    var(--white) 0 8px,
    var(--status-preventive) 8px 16px
  );
  border: 1px solid var(--status-preventive);
  font-weight: 800;
  text-shadow: 0 1px 0 var(--status-preventive-shadow);
}

.status-aguardandoMaterial {
  background: var(--status-material);
}

.status-faltaMaoDeObra {
  background: var(--status-labor);
}

.status-EquipamentoEmReforma {
  color: var(--text);
  background: var(--status-reform);
}

.admin-badge {
  display: inline-block;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-control);
  padding: 0.55rem 0.85rem;
  font-weight: 700;
  color: var(--primary);
}

.access-chip {
  display: inline-block;
  color: var(--white);
  border-radius: 999px;
  padding: 0.2rem 0.6rem;
  font-size: 0.82rem;
  font-weight: 700;
  text-transform: capitalize;
}

.access-pendente {
  background: var(--status-material);
}

.access-aprovado {
  background: var(--status-access-approved);
}

.access-bloqueado {
  background: var(--status-access-blocked);
}

.page-access-grid {
  display: grid;
  gap: 0.2rem;
}

.page-access-grid label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.86rem;
  color: var(--text);
}

.page-access-grid input[type='checkbox'] {
  accent-color: var(--primary);
}

.relatorio-panel {
  display: grid;
  gap: 1rem;
}

.relatorio-header {
  display: grid;
  gap: 0.8rem;
}

.relatorio-header p {
  margin: 0;
  color: var(--muted);
}

.relatorio-kpis {
  display: grid;
  grid-template-columns: repeat(3, minmax(160px, 1fr));
  gap: 0.65rem;
}

.relatorio-kpi {
  background: linear-gradient(160deg, var(--surface) 0%, var(--surface-muted) 100%);
  border: 1px solid var(--line);
  border-radius: var(--radius-surface);
  padding: 0.8rem;
  display: grid;
  gap: 0.35rem;
}

.relatorio-kpi span {
  color: var(--muted);
  font-size: 0.82rem;
  font-weight: 700;
}

.relatorio-kpi strong {
  color: var(--primary);
  font-size: 1rem;
}

.relatorio-form-card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-surface);
  padding: 0.9rem;
}

.relatorio-form-card h3 {
  margin: 0 0 0.75rem;
  color: var(--primary);
}

.relatorio-form {
  width: 100%;
}

.relatorio-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(140px, 1fr));
  gap: 0.6rem;
}

.relatorio-row label {
  display: block;
}

.relatorio-table-wrap table {
  min-width: 1080px;
}

.relatorio-row-item {
  cursor: pointer;
}

.relatorio-row-item.is-selected td {
  background: var(--status-row-selected);
}

.relatorio-read-card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-surface);
  padding: 0.9rem;
  display: grid;
  gap: 0.6rem;
}

.relatorio-read-card h3 {
  margin: 0;
  color: var(--primary);
}

.relatorio-read-card p,
.relatorio-read-card small {
  margin: 0;
  color: var(--muted);
}

.relatorio-read-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(180px, 1fr));
  gap: 0.6rem;
}

.relatorio-read-grid article,
.relatorio-read-summary {
  border: 1px solid var(--status-row-line);
  border-radius: var(--radius-control);
  padding: 0.65rem;
  background: var(--status-row-hover);
}

.relatorio-read-grid h4,
.relatorio-read-summary h4 {
  margin: 0 0 0.35rem;
  color: var(--text);
}

.turno-chip,
.turma-chip {
  display: inline-block;
  border-radius: 999px;
  padding: 0.2rem 0.58rem;
  font-size: 0.82rem;
  font-weight: 700;
}

.turno-chip {
  color: var(--primary);
  background: var(--surface-muted);
  border: 1px solid var(--line);
}

.turma-chip {
  color: var(--status-crew-text);
  background: var(--status-crew-bg);
  border: 1px solid var(--status-crew-line);
}

.turno-filter-bar {
  display: flex;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.turno-filter-btn {
  border: 1px solid var(--status-crew-filter-line);
  background: var(--status-crew-filter-bg);
  color: var(--primary);
  border-radius: var(--radius-control);
  padding: 0.42rem 0.78rem;
  font-size: 0.84rem;
  font-weight: 700;
}

.turno-filter-btn:hover {
  background: var(--secondary);
}

.turno-filter-btn.active {
  background: var(--primary);
  border-color: var(--primary);
  color: var(--white);
}

@media (max-width: 860px) {
  .hero {
    grid-template-columns: 1fr;
  }

  .logout-link {
    margin-left: 0;
  }

  .app-shell {
    width: 94vw;
    margin: 1rem auto;
  }

  .dash-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .relatorio-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .relatorio-row {
    grid-template-columns: 1fr;
  }

  .relatorio-read-grid {
    grid-template-columns: 1fr;
  }
}

@keyframes cardRise {
  from {
    opacity: 0;
    transform: translateY(8px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes liberadoBlink {
  0%,
  100% {
    opacity: 1;
    box-shadow: 0 0 0 transparent;
  }

  50% {
    opacity: 0.35;
    box-shadow: 0 0 12px var(--ok-glow);
  }
}
@media (max-width: 600px) {
  .app-shell {
    width: calc(100% - 1rem);
    margin: 0.5rem auto;
    gap: 0.75rem;
  }

  .hero,
  .panel {
    padding: 0.8rem;
    border-radius: 12px;
  }

  .hero {
    grid-template-columns: minmax(0, 1fr);
  }

  .hero-side {
    justify-content: flex-start;
  }

  .hero-side img {
    width: 110px;
  }

  .nav-tabs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
  }

  .logout-link {
    grid-column: 1 / -1;
  }

  .tab-link {
    text-align: center;
    padding: 0.65rem 0.5rem;
  }

  .form-grid {
    width: 100%;
  }

  .dash-grid,
  .relatorio-kpis,
  .relatorio-row,
  .relatorio-read-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .actions,
  .actions-cell {
    flex-wrap: wrap;
  }

  .actions > button {
    flex: 1 1 auto;
  }

  .admin-badge {
    max-width: 100%;
    overflow-wrap: anywhere;
  }

  .form-grid input,
  .form-grid select,
  .form-grid textarea,
  .auth-form input {
    font-size: 16px;
  }

  button {
    min-height: 44px;
  }

  .table-wrap {
    max-width: 100%;
    overflow-x: auto;
    overscroll-behavior-inline: contain;
    -webkit-overflow-scrolling: touch;
  }

  .checklist-kpis,
  .checklist-ident-grid,
  .checklist-fotos-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .checklist-item-row {
    grid-template-columns: minmax(0, 1fr);
  }
}

.checklist-panel {
  display: grid;
  gap: 1rem;
}

.checklist-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(140px, 1fr));
  gap: 0.65rem;
}

.checklist-ident-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(160px, 1fr));
  gap: 0.75rem;
}

.checklist-ident-grid label {
  display: block;
  margin-bottom: 0.25rem;
}

.checklist-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  margin-top: 0.5rem;
}

.checklist-section-header h4 {
  margin: 0;
  color: var(--primary);
}

.checklist-hint {
  margin: 0.2rem 0 0;
  font-size: 0.84rem;
  color: var(--muted);
}

.checklist-items-list {
  display: grid;
  gap: 0.55rem;
}

.checklist-item-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.75rem;
  align-items: center;
  padding: 0.7rem;
  border: 1px solid var(--line);
  border-radius: var(--radius-surface);
  background: var(--surface);
}

.checklist-item-row.checklist-item-avaria {
  border-color: var(--status-stopped);
  background: #fff6f6;
}

.checklist-item-info {
  display: grid;
  gap: 0.35rem;
}

.checklist-item-info strong {
  font-size: 0.92rem;
}

.checklist-item-options {
  display: flex;
  gap: 0.35rem;
  flex-wrap: wrap;
}

.checklist-status-btn {
  padding: 0.4rem 0.7rem;
  border: 1px solid var(--line);
  border-radius: var(--radius-control);
  background: var(--surface-muted);
  color: var(--text);
  font-weight: 600;
  font-size: 0.82rem;
  cursor: pointer;
}

.checklist-status-btn.active.status-btn-conforme {
  background: var(--status-released);
  border-color: var(--status-released);
  color: var(--white);
}

.checklist-status-btn.active.status-btn-avaria {
  background: var(--status-stopped);
  border-color: var(--status-stopped);
  color: var(--white);
}

.checklist-status-btn.active.status-btn-na {
  background: var(--muted);
  border-color: var(--muted);
  color: var(--white);
}

.checklist-fotos-box {
  display: grid;
  gap: 0.75rem;
  padding: 0.85rem;
  border: 1px dashed var(--line);
  border-radius: var(--radius-surface);
  background: var(--surface-muted);
}

.checklist-file-input {
  display: none;
}

.checklist-upload-label {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.55rem 0.95rem;
  border-radius: var(--radius-control);
  background: var(--primary);
  color: var(--white);
  font-weight: 700;
  font-size: 0.88rem;
  cursor: pointer;
}

.checklist-upload-label:hover {
  background: var(--primary-hover);
}

.checklist-fotos-empty {
  padding: 1rem;
  text-align: center;
  color: var(--muted);
  font-size: 0.9rem;
  background: var(--surface);
  border-radius: var(--radius-control);
  border: 1px solid var(--line);
}

.checklist-fotos-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 0.75rem;
}

.checklist-foto-card {
  display: grid;
  gap: 0.45rem;
  padding: 0.6rem;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-surface);
}

.checklist-foto-thumb-btn {
  padding: 0;
  border: 0;
  background: transparent;
  cursor: zoom-in;
  border-radius: var(--radius-control);
  overflow: hidden;
}

.checklist-foto-thumb-btn img {
  width: 100%;
  height: 150px;
  object-fit: cover;
  display: block;
}

.checklist-foto-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
}

.checklist-foto-footer span {
  font-size: 0.76rem;
  color: var(--muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.checklist-foto-desc {
  margin: 0;
  font-size: 0.85rem;
  color: var(--text);
}

.checklist-filtros-group {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.checklist-badge {
  display: inline-block;
  padding: 0.22rem 0.55rem;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--white);
}

.badge-conforme {
  background: var(--status-released);
}

.badge-avaria {
  background: var(--status-stopped);
}

.badge-na {
  background: var(--muted);
}

.checklist-detalhe-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  font-size: 0.9rem;
  margin-bottom: 0.75rem;
}

.checklist-detalhe-itens {
  display: grid;
  gap: 0.4rem;
  margin-bottom: 0.85rem;
}

.checklist-detalhe-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  padding: 0.45rem 0.6rem;
  background: var(--surface-muted);
  border-radius: var(--radius-control);
  font-size: 0.88rem;
}

.checklist-detalhe-item-right {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.checklist-detalhe-item-right small {
  color: var(--muted);
}

.checklist-detalhe-obs {
  margin: 0.5rem 0 0.9rem;
  font-size: 0.9rem;
}

.checklist-detalhe-fotos h4 {
  margin: 0 0 0.6rem;
  color: var(--primary);
}

.checklist-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 8, 10, 0.78);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  z-index: 1000;
}

.checklist-modal-content {
  max-width: min(900px, 95vw);
  max-height: 90vh;
  background: var(--surface);
  border-radius: var(--radius-surface);
  padding: 0.75rem;
  display: grid;
  gap: 0.65rem;
}

.checklist-modal-content img {
  max-width: 100%;
  max-height: 75vh;
  object-fit: contain;
  border-radius: var(--radius-control);
}

.checklist-modal-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  font-size: 0.9rem;
}

.avarias-panel {
  display: grid;
  gap: 1rem;
}

.avarias-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.avarias-top-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.avarias-link-btn {
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.55rem 0.9rem;
  border-radius: var(--radius-control);
  font-weight: 700;
  font-size: 0.86rem;
}

.avarias-kpis {
  display: grid;
  grid-template-columns: repeat(5, minmax(130px, 1fr));
  gap: 0.65rem;
}

.avaria-origem-badge {
  display: inline-block;
  padding: 0.2rem 0.5rem;
  border-radius: var(--radius-control);
  font-size: 0.76rem;
  font-weight: 700;
}

.avaria-origem-badge.origem-checklist {
  background: var(--status-crew-bg);
  color: var(--status-crew-text);
  border: 1px solid var(--status-crew-line);
}

.avaria-origem-badge.origem-manual {
  background: var(--surface-muted);
  color: var(--text);
  border: 1px solid var(--line);
}

.avaria-status-aberta {
  background: var(--status-stopped);
}

.avaria-status-em_analise {
  background: var(--status-material);
}

.avaria-status-em_reparo {
  background: var(--status-preventive);
}

.avaria-status-resolvida {
  background: var(--status-released);
}

.prioridade-baixa {
  background: var(--muted);
}

.prioridade-media {
  background: var(--status-preventive);
}

.prioridade-alta {
  background: var(--status-material);
}

.prioridade-critica {
  background: var(--status-stopped);
}

.avaria-prewrap {
  white-space: pre-line;
}

.mensal-panel {
  display: grid;
  gap: 1rem;
}

.mensal-calendario-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.mensal-dia-card {
  display: grid;
  gap: 0.2rem;
  padding: 0.55rem;
  border-radius: var(--radius-surface);
  border: 1px solid var(--line);
  text-align: left;
  cursor: pointer;
  background: var(--surface);
  color: var(--text);
}

.mensal-dia-card .mensal-dia-num {
  font-size: 0.75rem;
  color: var(--muted);
  font-weight: 700;
}

.mensal-dia-card strong {
  font-size: 0.88rem;
}

.mensal-dia-card small {
  font-size: 0.72rem;
  color: var(--muted);
}

.mensal-dia-card.dia-vazio {
  background: var(--surface-muted);
  opacity: 0.75;
}

.mensal-dia-card.dia-conforme {
  background: #eef9f1;
  border-color: var(--status-released);
}

.mensal-dia-card.dia-avaria {
  background: #fff3f3;
  border-color: var(--status-stopped);
}

.mensal-dia-card.dia-selecionado {
  outline: 2px solid var(--primary);
}

@media (max-width: 600px) {
  .avarias-kpis,
  .status-veiculos-kpis {
    grid-template-columns: minmax(0, 1fr);
  }

  .mensal-calendario-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.status-veiculos-panel {
  display: grid;
  gap: 1rem;
}

.status-veiculos-kpis {
  display: grid;
  grid-template-columns: repeat(6, minmax(120px, 1fr));
  gap: 0.65rem;
}

.sv-status-liberado {
  background: var(--status-released);
}

.sv-status-parado {
  background: var(--status-stopped);
}

.sv-status-preventiva {
  background: var(--status-preventive);
}

.sv-status-falta_peca {
  background: var(--status-material);
}

.sv-status-aguardando_mao_obra {
  background: var(--status-labor);
}

.avarias-veiculos-status-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 0.65rem;
  margin-top: 0.75rem;
}

.avarias-veiculo-status-card {
  display: grid;
  gap: 0.4rem;
  padding: 0.7rem;
  border: 1px solid var(--line);
  border-radius: var(--radius-surface);
  background: var(--surface);
  color: var(--text);
  text-align: left;
  cursor: pointer;
}

.avarias-veiculo-status-card:hover {
  background: var(--status-row-hover);
}

.avarias-veiculo-status-card.card-selecionado {
  outline: 2px solid var(--primary);
  background: var(--status-row-selected);
}

.avarias-veiculo-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.avarias-veiculo-card-info {
  display: grid;
  gap: 0.15rem;
  color: var(--muted);
}
