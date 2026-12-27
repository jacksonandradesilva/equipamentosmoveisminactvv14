import { useEffect, useMemo, useState } from 'react';
import { hasSupabaseEnv, supabase } from './lib/supabaseClient';

const STATUS_VEICULOS_STORAGE_KEY = 'Status_Veiculos_Data';

const STATUS_OPTIONS = [
  { value: 'liberado', label: 'LIBERADO' },
  { value: 'parado', label: 'PARADO' },
  { value: 'preventiva', label: 'PREVENTIVA' },
  { value: 'falta_peca', label: 'FALTA DE PECA' },
  { value: 'aguardando_mao_obra', label: 'AGUARDANDO MAO DE OBRA' }
];

const STATUS_LABELS = {
  liberado: 'LIBERADO',
  parado: 'PARADO',
  preventiva: 'PREVENTIVA',
  falta_peca: 'FALTA DE PECA',
  aguardando_mao_obra: 'AGUARDANDO MAO DE OBRA'
};

function createEmptyForm() {
  return {
    veiculo: '',
    status: 'liberado',
    motivo: '',
    qualPeca: '',
    dataInicio: '',
    dataFim: '',
    observacoes: ''
  };
}

function fromSupabaseRow(row) {
  return {
    id: row.id,
    veiculo: row.veiculo ?? '',
    status: row.status ?? 'liberado',
    motivo: row.motivo ?? '',
    qualPeca: row.qual_peca ?? '',
    dataInicio: row.data_inicio ?? '',
    dataFim: row.data_fim ?? '',
    observacoes: row.observacoes ?? '',
    criadoEm: row.criado_em ?? '',
    atualizadoEm: row.atualizado_em ?? ''
  };
}

function toSupabasePayload(item) {
  return {
    veiculo: item.veiculo,
    status: item.status,
    motivo: item.status === 'parado' ? item.motivo || null : null,
    qual_peca: item.status === 'falta_peca' ? item.qualPeca || null : null,
    data_inicio: item.status === 'parado' || item.status === 'preventiva' ? item.dataInicio || null : null,
    data_fim: item.status === 'parado' || item.status === 'preventiva' ? item.dataFim || null : null,
    observacoes: item.observacoes || null
  };
}

export default function StatusVeiculosPage({
  currentUserEmail,
  onRegistrarHistorico,
  formatDateOnly,
  formatDateTime,
  isAdmin = false,
  statusActions = {}
}) {
  const canEditar = Boolean(isAdmin || statusActions?.editar);
  const canExcluir = Boolean(isAdmin || statusActions?.excluir);
  const [registros, setRegistros] = useState([]);
  const [formData, setFormData] = useState(createEmptyForm);
  const [editandoId, setEditandoId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('TODOS');
  const [busca, setBusca] = useState('');

  useEffect(() => {
    void carregarRegistros();
  }, []);

  function carregarLocais() {
    const raw = localStorage.getItem(STATUS_VEICULOS_STORAGE_KEY);
    if (!raw) {
      setRegistros([]);
      return;
    }

    try {
      const parsed = JSON.parse(raw);
      setRegistros(Array.isArray(parsed) ? parsed : []);
    } catch {
      setRegistros([]);
    }
  }

  function salvarLocal(lista) {
    localStorage.setItem(STATUS_VEICULOS_STORAGE_KEY, JSON.stringify(lista));
  }

  async function carregarRegistros() {
    setLoading(true);
    setErro('');

    if (hasSupabaseEnv && supabase) {
      const { data, error } = await supabase
        .from('status_veiculos')
        .select('*')
        .order('id', { ascending: false });

      if (error) {
        setErro('Supabase indisponivel para status de veiculos (verifique a tabela status_veiculos). Exibindo dados locais.');
        carregarLocais();
      } else {
        setRegistros((data ?? []).map(fromSupabaseRow));
      }

      setLoading(false);
      return;
    }

    carregarLocais();
    setLoading(false);
  }

  function onInputChange(event) {
    const { name, value } = event.target;
    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'status') {
        if (value !== 'parado') {
          next.motivo = '';
        }
        if (value !== 'falta_peca') {
          next.qualPeca = '';
        }
        if (value !== 'parado' && value !== 'preventiva') {
          next.dataInicio = '';
          next.dataFim = '';
        }
      }
      return next;
    });
  }

  function limparFormulario() {
    setFormData(createEmptyForm());
    setEditandoId(null);
  }

  function editarRegistro(item) {
    setMensagem('');
    setErro('');
    setEditandoId(item.id);
    setFormData({
      veiculo: item.veiculo || '',
      status: item.status || 'liberado',
      motivo: item.motivo || '',
      qualPeca: item.qualPeca || '',
      dataInicio: item.dataInicio || '',
      dataFim: item.dataFim || '',
      observacoes: item.observacoes || ''
    });
  }

  async function onSubmit(event) {
    event.preventDefault();
    setMensagem('');
    setErro('');

    if (!formData.veiculo.trim() || !formData.status) {
      setErro('Informe o veiculo e o status.');
      return;
    }

    if (formData.status === 'parado' && !formData.motivo.trim()) {
      setErro('Informe o motivo quando o status for PARADO.');
      return;
    }

    if (formData.status === 'falta_peca' && !formData.qualPeca.trim()) {
      setErro('Informe qual peca esta faltando.');
      return;
    }

    if (
      (formData.status === 'parado' || formData.status === 'preventiva') &&
      formData.dataInicio &&
      formData.dataFim &&
      formData.dataFim < formData.dataInicio
    ) {
      setErro('Data fim nao pode ser menor que Data inicio.');
      return;
    }

    const payload = {
      veiculo: formData.veiculo.trim(),
      status: formData.status,
      motivo: formData.status === 'parado' ? formData.motivo.trim() : '',
      qualPeca: formData.status === 'falta_peca' ? formData.qualPeca.trim() : '',
      dataInicio: formData.status === 'parado' || formData.status === 'preventiva' ? formData.dataInicio : '',
      dataFim: formData.status === 'parado' || formData.status === 'preventiva' ? formData.dataFim : '',
      observacoes: formData.observacoes.trim()
    };

    setSalvando(true);

    if (hasSupabaseEnv && supabase) {
      if (editandoId) {
        const { error } = await supabase
          .from('status_veiculos')
          .update({
            ...toSupabasePayload(payload),
            atualizado_em: new Date().toISOString()
          })
          .eq('id', editandoId);

        if (!error) {
          setMensagem('Status do veiculo atualizado com sucesso.');
          await onRegistrarHistorico({
            email: currentUserEmail,
            acao: 'atualizacao_status_veiculo',
            detalhes: `Veiculo ${payload.veiculo} atualizado para ${STATUS_LABELS[payload.status]}`
          });
          limparFormulario();
          await carregarRegistros();
          setSalvando(false);
          return;
        }
        setErro(`Falha ao atualizar no Supabase (${error.message}). Salvando localmente...`);
      } else {
        const { error } = await supabase.from('status_veiculos').insert(toSupabasePayload(payload));

        if (!error) {
          setMensagem('Status do veiculo registrado com sucesso.');
          await onRegistrarHistorico({
            email: currentUserEmail,
            acao: 'cadastro_status_veiculo',
            detalhes: `Veiculo ${payload.veiculo} cadastrado como ${STATUS_LABELS[payload.status]}`
          });
          limparFormulario();
          await carregarRegistros();
          setSalvando(false);
          return;
        }
        setErro(`Falha ao salvar no Supabase (${error.message}). Salvando localmente...`);
      }
    }

    const agora = new Date().toISOString();
    if (editandoId) {
      const lista = registros.map((item) =>
        item.id === editandoId ? { ...item, ...payload, atualizadoEm: agora } : item
      );
      setRegistros(lista);
      salvarLocal(lista);
      setMensagem('Status do veiculo atualizado localmente.');
    } else {
      const nextId = registros.length > 0 ? Math.max(...registros.map((item) => Number(item.id) || 0)) + 1 : 1;
      const novo = { id: nextId, ...payload, criadoEm: agora, atualizadoEm: agora };
      const lista = [novo, ...registros];
      setRegistros(lista);
      salvarLocal(lista);
      setMensagem('Status do veiculo salvo localmente.');
    }

    limparFormulario();
    setSalvando(false);
  }

  async function excluirRegistro(item) {
    setMensagem('');
    setErro('');

    const confirmou = window.confirm(`Deseja excluir o registro do veiculo ${item.veiculo}?`);
    if (!confirmou) {
      return;
    }

    if (hasSupabaseEnv && supabase) {
      const { error } = await supabase.from('status_veiculos').delete().eq('id', item.id);
      if (!error) {
        setMensagem('Registro excluido com sucesso.');
        await onRegistrarHistorico({
          email: currentUserEmail,
          acao: 'exclusao_status_veiculo',
          detalhes: `Status do veiculo ${item.veiculo} excluido`
        });
        if (editandoId === item.id) {
          limparFormulario();
        }
        await carregarRegistros();
        return;
      }
    }

    const lista = registros.filter((reg) => reg.id !== item.id);
    setRegistros(lista);
    salvarLocal(lista);
    if (editandoId === item.id) {
      limparFormulario();
    }
    setMensagem('Registro excluido localmente.');
  }

  const resumo = useMemo(() => {
    return {
      total: registros.length,
      liberado: registros.filter((item) => item.status === 'liberado').length,
      parado: registros.filter((item) => item.status === 'parado').length,
      preventiva: registros.filter((item) => item.status === 'preventiva').length,
      faltaPeca: registros.filter((item) => item.status === 'falta_peca').length,
      aguardandoMaoObra: registros.filter((item) => item.status === 'aguardando_mao_obra').length
    };
  }, [registros]);

  const registrosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return registros.filter((item) => {
      if (filtroStatus !== 'TODOS' && item.status !== filtroStatus) {
        return false;
      }
      if (termo) {
        const alvo = `${item.veiculo} ${item.motivo} ${item.qualPeca} ${item.observacoes}`.toLowerCase();
        if (!alvo.includes(termo)) {
          return false;
        }
      }
      return true;
    });
  }, [registros, filtroStatus, busca]);

  return (
    <section className="panel status-veiculos-panel">
      <div className="relatorio-header">
        <div>
          <h2>Status dos Veiculos</h2>
          <p>Controle operacional da frota por veiculo, status, motivo de parada, preventiva e pendencia de pecas.</p>
        </div>

        <div className="status-veiculos-kpis">
          <article className="relatorio-kpi">
            <span>Total</span>
            <strong>{resumo.total}</strong>
          </article>
          <article className="relatorio-kpi">
            <span>Liberados</span>
            <strong>{resumo.liberado}</strong>
          </article>
          <article className="relatorio-kpi">
            <span>Parados</span>
            <strong>{resumo.parado}</strong>
          </article>
          <article className="relatorio-kpi">
            <span>Preventiva</span>
            <strong>{resumo.preventiva}</strong>
          </article>
          <article className="relatorio-kpi">
            <span>Falta de Peca</span>
            <strong>{resumo.faltaPeca}</strong>
          </article>
          <article className="relatorio-kpi">
            <span>Aguard. Mao de Obra</span>
            <strong>{resumo.aguardandoMaoObra}</strong>
          </article>
        </div>
      </div>

      <div className="relatorio-form-card">
        <h3>{editandoId ? `Editar Status - ${formData.veiculo}` : 'Registrar Status do Veiculo'}</h3>
        <form className="form-grid relatorio-form" onSubmit={onSubmit}>
          <div className="checklist-ident-grid">
            <div>
              <label htmlFor="svVeiculo">Veiculo *</label>
              <input
                id="svVeiculo"
                name="veiculo"
                type="text"
                required
                placeholder="Ex.: Hilux 04 / ABC-1234"
                value={formData.veiculo}
                onChange={onInputChange}
              />
            </div>

            <div>
              <label htmlFor="svStatus">Status *</label>
              <select id="svStatus" name="status" required value={formData.status} onChange={onInputChange}>
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {formData.status === 'parado' && (
              <div>
                <label htmlFor="svMotivo">Motivo *</label>
                <input
                  id="svMotivo"
                  name="motivo"
                  type="text"
                  required
                  placeholder="Descreva o motivo da parada"
                  value={formData.motivo}
                  onChange={onInputChange}
                />
              </div>
            )}

            {formData.status === 'falta_peca' && (
              <div>
                <label htmlFor="svQualPeca">Qual Peca *</label>
                <input
                  id="svQualPeca"
                  name="qualPeca"
                  type="text"
                  required
                  placeholder="Informe qual peca esta faltando"
                  value={formData.qualPeca}
                  onChange={onInputChange}
                />
              </div>
            )}

            {(formData.status === 'parado' || formData.status === 'preventiva') && (
              <>
                <div>
                  <label htmlFor="svDataInicio">Data Inicio</label>
                  <input
                    id="svDataInicio"
                    name="dataInicio"
                    type="date"
                    value={formData.dataInicio}
                    onChange={onInputChange}
                  />
                </div>

                <div>
                  <label htmlFor="svDataFim">Data Fim</label>
                  <input
                    id="svDataFim"
                    name="dataFim"
                    type="date"
                    value={formData.dataFim}
                    onChange={onInputChange}
                  />
                </div>
              </>
            )}
          </div>

          <label htmlFor="svObservacoes">Observacoes (opcional)</label>
          <textarea
            id="svObservacoes"
            name="observacoes"
            rows={2}
            placeholder="Informacoes adicionais sobre o veiculo..."
            value={formData.observacoes}
            onChange={onInputChange}
          />

          <div className="form-actions">
            <button type="submit" className="btn-primary" disabled={salvando}>
              {salvando ? 'Salvando...' : editandoId ? 'Salvar Alteracoes' : 'Salvar Status'}
            </button>
            <button type="button" className="btn-secondary" onClick={limparFormulario}>
              {editandoId ? 'Cancelar Edicao' : 'Limpar'}
            </button>
          </div>
        </form>

        {mensagem && <p className="msg-ok">{mensagem}</p>}
        {erro && <p className="msg-err">{erro}</p>}
      </div>

      <div className="relatorio-filtros">
        <div className="checklist-filtros-group">
          <label htmlFor="svBusca">Buscar</label>
          <input
            id="svBusca"
            type="text"
            placeholder="Veiculo, motivo ou peca"
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
          />
        </div>

        <div className="checklist-filtros-group">
          <label htmlFor="svFiltroStatus">Status</label>
          <select id="svFiltroStatus" value={filtroStatus} onChange={(event) => setFiltroStatus(event.target.value)}>
            <option value="TODOS">Todos</option>
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <span>Exibindo {registrosFiltrados.length} veiculo(s)</span>
      </div>

      {loading ? (
        <p className="empty">Carregando status dos veiculos...</p>
      ) : registrosFiltrados.length === 0 ? (
        <p className="empty">Nenhum veiculo encontrado para os filtros selecionados.</p>
      ) : (
        <div className="table-wrap relatorio-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Veiculo</th>
                <th>Status</th>
                <th>Motivo / Peca</th>
                <th>Data Inicio</th>
                <th>Data Fim</th>
                <th>Observacoes</th>
                <th>Atualizado em</th>
                <th>Acoes</th>
              </tr>
            </thead>
            <tbody>
              {registrosFiltrados.map((item) => (
                <tr key={item.id}>
                  <td>{item.veiculo}</td>
                  <td>
                    <span className={`checklist-badge sv-status-${item.status}`}>
                      {STATUS_LABELS[item.status] || item.status}
                    </span>
                  </td>
                  <td>{item.status === 'parado' ? item.motivo || '-' : item.status === 'falta_peca' ? item.qualPeca || '-' : '-'}</td>
                  <td>{item.dataInicio ? formatDateOnly(item.dataInicio) : '-'}</td>
                  <td>{item.dataFim ? formatDateOnly(item.dataFim) : '-'}</td>
                  <td>{item.observacoes || '-'}</td>
                  <td>{item.atualizadoEm ? formatDateTime(new Date(item.atualizadoEm)) : item.criadoEm ? formatDateTime(new Date(item.criadoEm)) : '-'}</td>
                  <td>
                    <div className="table-actions">
                      {canEditar && (
                        <button type="button" className="btn-secondary btn-small" onClick={() => editarRegistro(item)}>
                          Editar
                        </button>
                      )}
                      {canExcluir && (
                        <button type="button" className="btn-danger btn-small" onClick={() => excluirRegistro(item)}>
                          Excluir
                        </button>
                      )}
                      {!canEditar && !canExcluir && <span>-</span>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
