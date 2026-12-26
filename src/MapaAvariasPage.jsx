import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { hasSupabaseEnv, supabase } from './lib/supabaseClient';
import {
  AVARIAS_STORAGE_KEY,
  fromSupabaseAvariaRow,
  toSupabaseAvariaPayload
} from './GestaoAvariasPage';

const STATUS_VEICULOS_STORAGE_KEY = 'Status_Veiculos_Data';

const ZONAS_VEICULO = [
  { id: 'lateral_esquerda', label: 'Lateral Esquerda', x: 18, y: 18, w: 360, h: 120 },
  { id: 'frente', label: 'Vista Frontal (Para-choque / Grade / Farois)', x: 405, y: 18, w: 175, h: 120 },
  { id: 'lateral_direita', label: 'Lateral Direita', x: 18, y: 158, w: 360, h: 120 },
  { id: 'traseira', label: 'Vista Traseira (Tampa / Lanternas / Para-choque)', x: 405, y: 158, w: 175, h: 120 },
  { id: 'superior_capo', label: 'Superior - Capo', x: 24, y: 304, w: 96, h: 112 },
  { id: 'superior_teto', label: 'Superior - Teto / Cabine', x: 122, y: 304, w: 126, h: 112 },
  { id: 'superior_cacamba', label: 'Superior - Cacamba', x: 250, y: 304, w: 126, h: 112 }
];

const PRIORIDADE_OPTIONS = [
  { value: 'baixa', label: 'Baixa' },
  { value: 'media', label: 'Media' },
  { value: 'alta', label: 'Alta' },
  { value: 'critica', label: 'Critica' }
];

function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function comprimirImagemArquivo(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Falha ao ler arquivo ${file.name}`));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error(`Arquivo ${file.name} nao e uma imagem valida.`));
      img.onload = () => {
        const maxDim = 1024;
        let { width, height } = img;

        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          reject(new Error('Nao foi possivel processar a imagem.'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function MapaAvariasPage({
  currentUserEmail,
  onRegistrarHistorico,
  formatDateOnly
}) {
  const [avarias, setAvarias] = useState([]);
  const [veiculosCadastrados, setVeiculosCadastrados] = useState([]);
  const [veiculoSelecionado, setVeiculoSelecionado] = useState('');
  const [zonaSelecionada, setZonaSelecionada] = useState(ZONAS_VEICULO[0]);
  const [descricao, setDescricao] = useState('');
  const [prioridade, setPrioridade] = useState('media');
  const [responsavel, setResponsavel] = useState('');
  const [fotos, setFotos] = useState([]);
  const [processandoFotos, setProcessandoFotos] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const [fotoAmpliada, setFotoAmpliada] = useState(null);

  useEffect(() => {
    void carregarAvarias();
    void carregarVeiculos();
  }, []);

  function carregarAvariasLocais() {
    const raw = localStorage.getItem(AVARIAS_STORAGE_KEY);
    if (!raw) {
      setAvarias([]);
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      setAvarias(Array.isArray(parsed) ? parsed : []);
    } catch {
      setAvarias([]);
    }
  }

  async function carregarAvarias() {
    if (hasSupabaseEnv && supabase) {
      const { data, error } = await supabase
        .from('avarias_veiculos')
        .select('*')
        .order('id', { ascending: false });

      if (!error && Array.isArray(data)) {
        setAvarias(data.map(fromSupabaseAvariaRow));
        return;
      }
    }
    carregarAvariasLocais();
  }

  async function carregarVeiculos() {
    if (hasSupabaseEnv && supabase) {
      const { data, error } = await supabase
        .from('status_veiculos')
        .select('veiculo')
        .order('veiculo', { ascending: true });

      if (!error && Array.isArray(data)) {
        const nomes = Array.from(new Set(data.map((r) => (r.veiculo || '').trim()).filter(Boolean)));
        setVeiculosCadastrados(nomes);
        return;
      }
    }

    const raw = localStorage.getItem(STATUS_VEICULOS_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const nomes = Array.from(new Set(parsed.map((r) => (r.veiculo || '').trim()).filter(Boolean)));
          setVeiculosCadastrados(nomes);
        }
      } catch {
        setVeiculosCadastrados([]);
      }
    }
  }

  async function onAdicionarFotos(event) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) {
      return;
    }

    setErro('');
    setProcessandoFotos(true);

    try {
      const novas = [];
      for (const file of files) {
        if (!file.type.startsWith('image/')) {
          continue;
        }
        const dataUrl = await comprimirImagemArquivo(file);
        novas.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          nomeArquivo: file.name,
          dataUrl,
          descricao: zonaSelecionada.label
        });
      }
      if (novas.length > 0) {
        setFotos((prev) => [...prev, ...novas]);
      } else {
        setErro('Nenhuma imagem valida selecionada.');
      }
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao processar imagem.');
    } finally {
      setProcessandoFotos(false);
    }
  }

  function removerFoto(fotoId) {
    setFotos((prev) => prev.filter((foto) => foto.id !== fotoId));
  }

  async function onSubmitMapaAvaria(event) {
    event.preventDefault();
    setMensagem('');
    setErro('');

    if (!veiculoSelecionado.trim()) {
      setErro('Informe ou selecione o veiculo.');
      return;
    }

    if (!descricao.trim() && fotos.length === 0) {
      setErro('Adicione uma descricao ou pelo menos uma foto da avaria.');
      return;
    }

    const payload = {
      checklistId: null,
      origem: 'manual',
      veiculo: veiculoSelecionado.trim(),
      titulo: `[${zonaSelecionada.label}] ${descricao.trim() || 'Avaria fotografada'}`,
      descricao: `Local no veiculo: ${zonaSelecionada.label}${descricao.trim() ? `\n${descricao.trim()}` : ''}`,
      status: 'aberta',
      prioridade,
      responsavelRegistro: responsavel.trim(),
      responsavelTratativa: '',
      dataOcorrencia: getTodayIsoDate(),
      horarioOcorrencia: '',
      turno: 'A',
      turma: 'A',
      previsaoResolucao: '',
      dataResolucao: '',
      observacaoTratativa: '',
      fotos
    };

    setSalvando(true);

    if (hasSupabaseEnv && supabase) {
      const { error } = await supabase.from('avarias_veiculos').insert(toSupabaseAvariaPayload(payload));

      if (!error) {
        setMensagem(`Avaria registrada em "${zonaSelecionada.label}" e enviada para Gestao de Avarias.`);
        await onRegistrarHistorico({
          email: currentUserEmail,
          acao: 'cadastro_mapa_avaria',
          detalhes: `Avaria visual em ${payload.veiculo} (${zonaSelecionada.label}), fotos: ${fotos.length}`
        });
        setDescricao('');
        setFotos([]);
        await carregarAvarias();
        setSalvando(false);
        return;
      }
      setErro(`Falha ao salvar no Supabase (${error.message}). Salvando localmente...`);
    }

    const agora = new Date().toISOString();
    const nextId = avarias.length > 0 ? Math.max(...avarias.map((item) => Number(item.id) || 0)) + 1 : 1;
    const nova = { id: nextId, ...payload, criadoEm: agora, atualizadoEm: agora };
    const lista = [nova, ...avarias];
    setAvarias(lista);
    localStorage.setItem(AVARIAS_STORAGE_KEY, JSON.stringify(lista));
    setMensagem(`Avaria registrada localmente em "${zonaSelecionada.label}".`);
    setDescricao('');
    setFotos([]);
    setSalvando(false);
  }

  const avariasDoVeiculo = useMemo(() => {
    const filtro = veiculoSelecionado.trim().toLowerCase();
    if (!filtro) {
      return avarias;
    }
    return avarias.filter((item) => (item.veiculo || '').trim().toLowerCase() === filtro);
  }, [avarias, veiculoSelecionado]);

  const contagemPorZona = useMemo(() => {
    const mapa = {};
    ZONAS_VEICULO.forEach((z) => {
      mapa[z.id] = 0;
    });

    avariasDoVeiculo.forEach((item) => {
      if (item.status === 'resolvida') {
        return;
      }
      const texto = `${item.titulo} ${item.descricao}`.toLowerCase();
      ZONAS_VEICULO.forEach((z) => {
        if (texto.includes(z.label.toLowerCase())) {
          mapa[z.id] += 1;
        }
      });
    });
    return mapa;
  }, [avariasDoVeiculo]);

  const avariasDaZonaSelecionada = useMemo(() => {
    const alvo = zonaSelecionada.label.toLowerCase();
    return avariasDoVeiculo.filter((item) => `${item.titulo} ${item.descricao}`.toLowerCase().includes(alvo));
  }, [avariasDoVeiculo, zonaSelecionada]);

  return (
    <section className="panel mapa-avarias-panel">
      <div className="relatorio-header">
        <div className="avarias-title-row">
          <div>
            <h2>Mapa Visual de Avarias do Veiculo</h2>
            <p>
              Clique na parte do veiculo no diagrama abaixo para marcar o ponto da avaria e anexar fotos. Os registros
              vao direto para a <Link to="/gestao-avarias">Gestao de Avarias</Link>.
            </p>
          </div>
          <Link to="/gestao-avarias" className="btn-secondary avarias-link-btn">
            Abrir Gestao de Avarias
          </Link>
        </div>
      </div>

      <div className="mapa-avarias-layout">
        <div className="relatorio-form-card mapa-diagrama-card">
          <div className="mapa-veiculo-select-row">
            <label htmlFor="mapaVeiculoInput">Veiculo / Placa / Tag *</label>
            <input
              id="mapaVeiculoInput"
              list="mapaVeiculosList"
              type="text"
              placeholder="Digite ou selecione o veiculo"
              value={veiculoSelecionado}
              onChange={(event) => setVeiculoSelecionado(event.target.value)}
            />
            <datalist id="mapaVeiculosList">
              {veiculosCadastrados.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </div>

          <p className="checklist-hint">Clique em uma area do veiculo para selecionar:</p>

          <div className="mapa-svg-wrap">
            <svg viewBox="0 0 600 435" className="mapa-veiculo-svg" role="img" aria-label="Diagrama 5 vistas da caminhonete">
              <g transform="translate(22, 22)" fill="#ffffff" stroke="#3b3335" strokeWidth="2">
                <path d="M12 68 L22 44 L96 36 L142 12 L222 12 L238 40 L342 42 L348 76 L336 86 L296 86 A22 22 0 0 0 252 86 L104 86 A22 22 0 0 0 60 86 L16 86 Z" />
                <path d="M106 38 L144 17 L180 17 L180 38 Z" fill="#ece7e4" />
                <path d="M186 17 L218 17 L230 38 L186 38 Z" fill="#ece7e4" />
                <circle cx="82" cy="86" r="21" fill="#4f484a" />
                <circle cx="82" cy="86" r="10" fill="#d9d2ce" />
                <circle cx="274" cy="86" r="21" fill="#4f484a" />
                <circle cx="274" cy="86" r="10" fill="#d9d2ce" />
                <rect x="336" y="45" width="10" height="22" rx="2" fill="#c93b3b" stroke="none" />
                <text x="4" y="10" fontSize="10" fontWeight="700" fill="#66575b" stroke="none">
                  LATERAL ESQUERDA
                </text>
              </g>

              <g transform="translate(425, 22)" fill="#ffffff" stroke="#3b3335" strokeWidth="2">
                <path d="M22 42 L34 14 L106 14 L118 42 L126 52 L126 88 L14 88 L14 52 Z" />
                <path d="M36 18 L104 18 L112 38 L28 38 Z" fill="#ece7e4" />
                <rect x="46" y="48" width="48" height="22" rx="4" fill="#3b3335" />
                <rect x="22" y="50" width="18" height="14" rx="2" fill="#ece7e4" />
                <rect x="100" y="50" width="18" height="14" rx="2" fill="#ece7e4" />
                <rect x="20" y="88" width="18" height="16" rx="3" fill="#4f484a" />
                <rect x="102" y="88" width="18" height="16" rx="3" fill="#4f484a" />
                <text x="38" y="10" fontSize="10" fontWeight="700" fill="#66575b" stroke="none">
                  FRENTE
                </text>
              </g>

              <g transform="translate(22, 162)" fill="#ffffff" stroke="#3b3335" strokeWidth="2">
                <path d="M342 68 L332 44 L258 36 L212 12 L132 12 L116 40 L12 42 L6 76 L18 86 L58 86 A22 22 0 0 0 102 86 L250 86 A22 22 0 0 0 294 86 L338 86 Z" />
                <path d="M248 38 L210 17 L174 17 L174 38 Z" fill="#ece7e4" />
                <path d="M168 17 L136 17 L124 38 L168 38 Z" fill="#ece7e4" />
                <circle cx="80" cy="86" r="21" fill="#4f484a" />
                <circle cx="80" cy="86" r="10" fill="#d9d2ce" />
                <circle cx="272" cy="86" r="21" fill="#4f484a" />
                <circle cx="272" cy="86" r="10" fill="#d9d2ce" />
                <rect x="8" y="45" width="10" height="22" rx="2" fill="#c93b3b" stroke="none" />
                <text x="4" y="10" fontSize="10" fontWeight="700" fill="#66575b" stroke="none">
                  LATERAL DIREITA
                </text>
              </g>

              <g transform="translate(425, 162)" fill="#ffffff" stroke="#3b3335" strokeWidth="2">
                <path d="M24 42 L34 14 L106 14 L116 42 L124 46 L124 88 L16 88 L16 46 Z" />
                <rect x="38" y="18" width="64" height="20" rx="3" fill="#ece7e4" />
                <rect x="20" y="48" width="12" height="26" rx="2" fill="#c93b3b" />
                <rect x="108" y="48" width="12" height="26" rx="2" fill="#c93b3b" />
                <rect x="36" y="48" width="68" height="32" rx="3" fill="#f5f0ed" />
                <rect x="20" y="88" width="18" height="16" rx="3" fill="#4f484a" />
                <rect x="102" y="88" width="18" height="16" rx="3" fill="#4f484a" />
                <text x="34" y="10" fontSize="10" fontWeight="700" fill="#66575b" stroke="none">
                  TRASEIRA
                </text>
              </g>

              <g transform="translate(26, 308)" fill="#ffffff" stroke="#3b3335" strokeWidth="2">
                <rect x="4" y="8" width="340" height="96" rx="18" />
                <path d="M84 14 L118 14 L118 98 L84 98 Z" fill="#ece7e4" />
                <rect x="122" y="14" width="100" height="84" rx="8" fill="#f5f0ed" />
                <rect x="230" y="14" width="104" height="84" rx="6" fill="#4f484a" />
                <text x="4" y="2" fontSize="10" fontWeight="700" fill="#66575b" stroke="none">
                  VISTA SUPERIOR (CAPO / TETO / CACAMBA)
                </text>
              </g>

              {ZONAS_VEICULO.map((zona) => {
                const selecionada = zonaSelecionada.id === zona.id;
                const qtd = contagemPorZona[zona.id] || 0;

                return (
                  <g
                    key={zona.id}
                    className="mapa-zona-grupo"
                    onClick={() => setZonaSelecionada(zona)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={zona.x}
                      y={zona.y}
                      width={zona.w}
                      height={zona.h}
                      rx="8"
                      fill={
                        selecionada
                          ? 'rgba(140, 4, 60, 0.28)'
                          : qtd > 0
                            ? 'rgba(217, 83, 79, 0.22)'
                            : 'rgba(92, 184, 92, 0.12)'
                      }
                      stroke={selecionada ? '#8c043c' : qtd > 0 ? '#d9534f' : '#2f7545'}
                      strokeWidth={selecionada ? 3 : 1.5}
                      strokeDasharray={selecionada ? undefined : '4 2'}
                    />
                    {qtd > 0 && (
                      <g transform={`translate(${zona.x + zona.w - 10}, ${zona.y + 10})`}>
                        <circle r="11" fill="#d9534f" />
                        <text textAnchor="middle" dy="4" fill="#ffffff" fontSize="11" fontWeight="700">
                          {qtd}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mapa-zonas-botoes">
            {ZONAS_VEICULO.map((zona) => {
              const qtd = contagemPorZona[zona.id] || 0;
              return (
                <button
                  key={zona.id}
                  type="button"
                  className={`checklist-status-btn ${zonaSelecionada.id === zona.id ? 'active status-btn-avaria' : ''}`}
                  onClick={() => setZonaSelecionada(zona)}
                >
                  {zona.label} {qtd > 0 ? `(${qtd})` : ''}
                </button>
              );
            })}
          </div>
        </div>

        <div className="relatorio-form-card">
          <h3>Registrar Avaria: {zonaSelecionada.label}</h3>
          <form className="form-grid relatorio-form" onSubmit={onSubmitMapaAvaria}>
            <label htmlFor="mapaPrioridade">Prioridade</label>
            <select id="mapaPrioridade" value={prioridade} onChange={(event) => setPrioridade(event.target.value)}>
              {PRIORIDADE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <label htmlFor="mapaResponsavel">Responsavel pelo Registro</label>
            <input
              id="mapaResponsavel"
              type="text"
              placeholder="Seu nome"
              value={responsavel}
              onChange={(event) => setResponsavel(event.target.value)}
            />

            <label htmlFor="mapaDescricao">Descricao da Avaria</label>
            <textarea
              id="mapaDescricao"
              rows={3}
              placeholder={`Descreva o dano em ${zonaSelecionada.label}...`}
              value={descricao}
              onChange={(event) => setDescricao(event.target.value)}
            />

            <div className="checklist-fotos-box">
              <div className="checklist-section-header">
                <div>
                  <h4>Fotos desta parte do veiculo</h4>
                  <p className="checklist-hint">Clique para tirar foto ou escolher da galeria.</p>
                </div>
                <label htmlFor="mapaFotosInput" className="btn-primary checklist-upload-label">
                  {processandoFotos ? 'Processando...' : '+ Adicionar Foto'}
                </label>
                <input
                  id="mapaFotosInput"
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={onAdicionarFotos}
                  className="checklist-file-input"
                  disabled={processandoFotos}
                />
              </div>

              {fotos.length === 0 ? (
                <div className="checklist-fotos-empty">Nenhuma foto selecionada para esta avaria.</div>
              ) : (
                <div className="checklist-fotos-grid">
                  {fotos.map((foto, index) => (
                    <article key={foto.id} className="checklist-foto-card">
                      <button
                        type="button"
                        className="checklist-foto-thumb-btn"
                        onClick={() => setFotoAmpliada(foto)}
                      >
                        <img src={foto.dataUrl} alt={foto.descricao || `Foto ${index + 1}`} />
                      </button>
                      <div className="checklist-foto-footer">
                        <span>{foto.nomeArquivo}</span>
                        <button type="button" className="btn-danger btn-small" onClick={() => removerFoto(foto.id)}>
                          Remover
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>

            <div className="form-actions">
              <button type="submit" className="btn-primary" disabled={salvando || processandoFotos}>
                {salvando ? 'Salvando...' : 'Salvar Avaria no Ponto'}
              </button>
            </div>
          </form>

          {mensagem && <p className="msg-ok">{mensagem}</p>}
          {erro && <p className="msg-err">{erro}</p>}

          <div className="mapa-historico-zona">
            <h4>
              Avarias registradas em "{zonaSelecionada.label}" ({avariasDaZonaSelecionada.length})
            </h4>
            {avariasDaZonaSelecionada.length === 0 ? (
              <p className="empty">Nenhuma avaria registrada neste ponto para o filtro atual.</p>
            ) : (
              <div className="checklist-detalhe-itens">
                {avariasDaZonaSelecionada.map((av) => (
                  <div key={av.id} className="checklist-detalhe-item">
                    <div>
                      <strong>{av.veiculo}</strong> - {av.titulo}
                      <br />
                      <small>{formatDateOnly(av.dataOcorrencia)}</small>
                    </div>
                    <div className="checklist-detalhe-item-right">
                      {av.fotos?.length > 0 && (
                        <button
                          type="button"
                          className="btn-secondary btn-small"
                          onClick={() => setFotoAmpliada(av.fotos[0])}
                        >
                          Ver foto ({av.fotos.length})
                        </button>
                      )}
                      <span className={`checklist-badge avaria-status-${av.status}`}>{av.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {fotoAmpliada && (
        <div className="checklist-modal-backdrop" onClick={() => setFotoAmpliada(null)} role="presentation">
          <div
            className="checklist-modal-content"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <img src={fotoAmpliada.dataUrl} alt={fotoAmpliada.descricao || 'Foto de avaria'} />
            <div className="checklist-modal-footer">
              <span>{fotoAmpliada.descricao || fotoAmpliada.nomeArquivo || 'Foto de avaria'}</span>
              <button type="button" className="btn-secondary btn-small" onClick={() => setFotoAmpliada(null)}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

