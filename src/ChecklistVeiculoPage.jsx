import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { hasSupabaseEnv, supabase } from './lib/supabaseClient';
import {
  AVARIAS_STORAGE_KEY,
  buildAvariaFromChecklist,
  toSupabaseAvariaPayload
} from './GestaoAvariasPage';

const CHECKLIST_STORAGE_KEY = 'Checklist_Veiculo_Data';

const CHECKLIST_ITENS_PADRAO = [
  { id: 'pneus_rodas', label: 'Pneus e Rodas (calibragem, desgaste e parafusos)' },
  { id: 'freios', label: 'Freios (servico e estacionamento)' },
  { id: 'iluminacao', label: 'Farois, Lanternas, Setas e Luz de Re' },
  { id: 'buzina_alarme', label: 'Buzina e Alarme Sonoro de Re' },
  { id: 'retrovisores_parabrisa', label: 'Espelhos Retrovisores, Para-brisa e Limpadores' },
  { id: 'cinto_bancos', label: 'Cinto de Seguranca e Bancos' },
  { id: 'extintor_emergencia', label: 'Extintor de Incendio, Triangulo e Kit Emergencia' },
  { id: 'oleo_agua', label: 'Nivel de Oleo, Agua e Vazamentos' },
  { id: 'giroflex_radio', label: 'GiroLed, Pisca Alerta e Calço para Estacionamento do Veículo' },
  { id: 'lataria_estrutura', label: 'Lataria, Para-choques, Portas e Vidros (Avarias)' }
];

const ITEM_STATUS_LABELS = {
  conforme: 'Conforme',
  avaria: 'Com Avaria',
  na: 'N/A'
};

function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getCurrentTimeHHMM() {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function createInitialItens() {
  return CHECKLIST_ITENS_PADRAO.map((item) => ({
    id: item.id,
    label: item.label,
    status: 'conforme',
    observacao: ''
  }));
}

function createEmptyChecklistForm() {
  return {
    nome: '',
    veiculo: '',
    dataReferencia: getTodayIsoDate(),
    horario: getCurrentTimeHHMM(),
    turno: 'A',
    turma: 'A',
    kmInicio: '',
    kmFim: '',
    observacoes: ''
  };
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
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function fromSupabaseChecklistRow(row) {
  return {
    id: row.id,
    nome: row.nome ?? '',
    veiculo: row.veiculo ?? '',
    dataReferencia: row.data_referencia ?? '',
    horario: row.horario ?? '',
    turno: row.turno ?? 'A',
    turma: row.turma ?? 'A',
    kmInicio: row.km_inicio ?? '',
    kmFim: row.km_fim ?? '',
    itens: Array.isArray(row.itens) ? row.itens : [],
    fotosAvaria: Array.isArray(row.fotos_avaria) ? row.fotos_avaria : [],
    observacoes: row.observacoes ?? '',
    possuiAvaria: Boolean(row.possui_avaria),
    criadoEm: row.criado_em ?? ''
  };
}

function toSupabaseChecklistPayload(item) {
  return {
    nome: item.nome,
    veiculo: item.veiculo,
    data_referencia: item.dataReferencia,
    horario: item.horario,
    turno: item.turno,
    turma: item.turma,
    km_inicio: item.kmInicio === '' || item.kmInicio == null ? null : Number(item.kmInicio),
    km_fim: item.kmFim === '' || item.kmFim == null ? null : Number(item.kmFim),
    itens: item.itens,
    fotos_avaria: item.fotosAvaria,
    observacoes: item.observacoes,
    possui_avaria: item.possuiAvaria
  };
}

export default function ChecklistVeiculoPage({
  currentUserEmail,
  onRegistrarHistorico,
  turnoOptions,
  turmaOptions,
  formatDateOnly,
  formatDateTime,
  isAdmin = false,
  statusActions = {}
}) {
  const canVer = Boolean(isAdmin || statusActions?.ver);
  const canEditar = Boolean(isAdmin || statusActions?.editarChecklist);
  const canExcluir = Boolean(isAdmin || statusActions?.excluir);
  const [checklists, setChecklists] = useState([]);
  const [formData, setFormData] = useState(createEmptyChecklistForm);
  const [itens, setItens] = useState(createInitialItens);
  const [fotosAvaria, setFotosAvaria] = useState([]);
  const [processandoFotos, setProcessandoFotos] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const [filtroTurno, setFiltroTurno] = useState('TODOS');
  const [filtroTurma, setFiltroTurma] = useState('TODAS');
  const [filtroSituacao, setFiltroSituacao] = useState('TODOS');
  const [selecionadoId, setSelecionadoId] = useState(null);
  const [editingChecklistId, setEditingChecklistId] = useState(null);
  const [fotoAmpliada, setFotoAmpliada] = useState(null);

  useEffect(() => {
    void carregarChecklists();
  }, []);

  useEffect(() => {
    if (checklists.length === 0) {
      setSelecionadoId(null);
      return;
    }

    setSelecionadoId((atual) => (checklists.some((item) => item.id === atual) ? atual : checklists[0].id));
  }, [checklists]);

  function carregarLocais() {
    const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) {
      setChecklists([]);
      return;
    }

    try {
      const parsed = JSON.parse(raw);
      setChecklists(Array.isArray(parsed) ? parsed : []);
    } catch {
      setChecklists([]);
    }
  }

  function salvarLocal(lista) {
    localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(lista));
  }

  async function carregarChecklists() {
    setLoading(true);
    setErro('');

    if (hasSupabaseEnv && supabase) {
      const { data, error } = await supabase
        .from('checklists_veiculo')
        .select('*')
        .order('id', { ascending: false });

      if (error) {
        setErro('Supabase indisponivel para checklist (verifique a tabela checklists_veiculo). Exibindo dados locais.');
        carregarLocais();
      } else {
        setChecklists((data ?? []).map(fromSupabaseChecklistRow));
      }

      setLoading(false);
      return;
    }

    carregarLocais();
    setLoading(false);
  }

  function onInputChange(event) {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  function onItemStatusChange(itemId, status) {
    setItens((prev) => prev.map((item) => (item.id === itemId ? { ...item, status } : item)));
  }

  function onItemObservacaoChange(itemId, observacao) {
    setItens((prev) => prev.map((item) => (item.id === itemId ? { ...item, observacao } : item)));
  }

  function marcarTodosConformes() {
    setItens((prev) => prev.map((item) => ({ ...item, status: 'conforme' })));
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
      const novasFotos = [];

      for (const file of files) {
        if (!file.type.startsWith('image/')) {
          continue;
        }
        const dataUrl = await comprimirImagemArquivo(file);
        novasFotos.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          nomeArquivo: file.name,
          dataUrl,
          descricao: ''
        });
      }

      if (novasFotos.length === 0) {
        setErro('Nenhuma imagem valida selecionada.');
      } else {
        setFotosAvaria((prev) => [...prev, ...novasFotos]);
      }
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao processar fotos de avaria.');
    } finally {
      setProcessandoFotos(false);
    }
  }

  function onFotoDescricaoChange(fotoId, descricao) {
    setFotosAvaria((prev) => prev.map((foto) => (foto.id === fotoId ? { ...foto, descricao } : foto)));
  }

  function removerFoto(fotoId) {
    setFotosAvaria((prev) => prev.filter((foto) => foto.id !== fotoId));
  }

  function limparFormulario() {
    setFormData(createEmptyChecklistForm());
    setItens(createInitialItens());
    setFotosAvaria([]);
    setEditingChecklistId(null);
  }

  function iniciarEdicaoChecklist(item) {
    if (!canEditar) {
      setErro('Seu usuario nao possui permissao para editar checklists.');
      return;
    }

    setEditingChecklistId(item.id);
    setSelecionadoId(item.id);
    setFormData({
      nome: item.nome ?? '',
      veiculo: item.veiculo ?? '',
      dataReferencia: item.dataReferencia ?? '',
      horario: item.horario ?? '',
      turno: item.turno ?? 'A',
      turma: item.turma ?? 'A',
      kmInicio: item.kmInicio ?? '',
      kmFim: item.kmFim ?? '',
      observacoes: item.observacoes ?? ''
    });
    setItens(
      Array.isArray(item.itens) && item.itens.length > 0
        ? item.itens.map((checklistItem) => ({ ...checklistItem }))
        : createInitialItens()
    );
    setFotosAvaria(Array.isArray(item.fotosAvaria) ? item.fotosAvaria.map((foto) => ({ ...foto })) : []);
    setErro('');
    setMensagem('');
  }

  async function onSubmitChecklist(event) {
    event.preventDefault();
    setMensagem('');
    setErro('');

    if (editingChecklistId != null && !canEditar) {
      setErro('Seu usuario nao possui permissao para editar checklists.');
      return;
    }

    if (
      !formData.nome.trim() ||
      !formData.dataReferencia ||
      !formData.horario ||
      !formData.turno ||
      !formData.turma
    ) {
      setErro('Preencha nome, data, horario, turno e turma para salvar o checklist.');
      return;
    }

    if (
      formData.kmInicio !== '' &&
      formData.kmFim !== '' &&
      Number(formData.kmFim) < Number(formData.kmInicio)
    ) {
      setErro('Quilometragem Fim nao pode ser menor que Quilometragem Inicio.');
      return;
    }

    const possuiItemAvaria = itens.some((item) => item.status === 'avaria');
    const possuiAvaria = possuiItemAvaria || fotosAvaria.length > 0;

    const payload = {
      nome: formData.nome.trim(),
      veiculo: formData.veiculo.trim(),
      dataReferencia: formData.dataReferencia,
      horario: formData.horario,
      turno: formData.turno,
      turma: formData.turma,
      kmInicio: formData.kmInicio === '' ? '' : Number(formData.kmInicio),
      kmFim: formData.kmFim === '' ? '' : Number(formData.kmFim),
      itens,
      fotosAvaria,
      observacoes: formData.observacoes.trim(),
      possuiAvaria
    };

    setSalvando(true);

    if (editingChecklistId != null) {
      if (hasSupabaseEnv && supabase) {
        const { data, error } = await supabase
          .from('checklists_veiculo')
          .update(toSupabaseChecklistPayload(payload))
          .eq('id', editingChecklistId)
          .select('id')
          .maybeSingle();

        if (error || !data) {
          setErro(
            error
              ? `Falha ao editar checklist no Supabase: ${error.message}`
              : 'Checklist nao encontrado ou sem permissao para edicao.'
          );
          setSalvando(false);
          return;
        }
      } else {
        const checklistExiste = checklists.some((item) => item.id === editingChecklistId);
        if (!checklistExiste) {
          setErro('Checklist nao encontrado para edicao.');
          setSalvando(false);
          return;
        }

        const listaAtualizada = checklists.map((item) =>
          item.id === editingChecklistId ? { ...item, ...payload } : item
        );
        setChecklists(listaAtualizada);
        salvarLocal(listaAtualizada);
      }

      setMensagem('Checklist atualizado com sucesso.');
      await onRegistrarHistorico({
        email: currentUserEmail,
        acao: 'edicao_checklist_veiculo',
        detalhes: `Checklist ID ${editingChecklistId} atualizado (${payload.nome}, ${payload.dataReferencia})`
      });
      limparFormulario();
      await carregarChecklists();
      setSalvando(false);
      return;
    }

    if (hasSupabaseEnv && supabase) {
      const { data: insertedRow, error } = await supabase
        .from('checklists_veiculo')
        .insert(toSupabaseChecklistPayload(payload))
        .select('id')
        .single();

      if (!error) {
        if (possuiAvaria) {
          const avariaPayload = buildAvariaFromChecklist({
            id: insertedRow?.id ?? null,
            ...payload
          });
          await supabase.from('avarias_veiculos').insert(toSupabaseAvariaPayload(avariaPayload));
        }

        setMensagem(
          possuiAvaria
            ? 'Checklist registrado com sucesso e avaria enviada para Gestao de Avarias.'
            : 'Checklist de veiculo registrado com sucesso.'
        );
        await onRegistrarHistorico({
          email: currentUserEmail,
          acao: 'cadastro_checklist_veiculo',
          detalhes: `Checklist por ${payload.nome} (${payload.veiculo || 'Sem placa/tag'}), turno ${payload.turno}, turma ${payload.turma}, fotos: ${payload.fotosAvaria.length}`
        });
        limparFormulario();
        await carregarChecklists();
        setSalvando(false);
        return;
      }

      setErro(`Falha ao salvar no Supabase (${error.message}). Salvando localmente...`);
    }

    const nextId = checklists.length > 0 ? Math.max(...checklists.map((item) => Number(item.id) || 0)) + 1 : 1;
    const novo = {
      id: nextId,
      ...payload,
      criadoEm: new Date().toISOString()
    };
    const lista = [novo, ...checklists];
    setChecklists(lista);
    salvarLocal(lista);
    if (possuiAvaria) {
      try {
        const avariasRaw = localStorage.getItem(AVARIAS_STORAGE_KEY);
        const avariasAtuais = avariasRaw ? JSON.parse(avariasRaw) : [];
        const listaAvarias = Array.isArray(avariasAtuais) ? avariasAtuais : [];
        const nextAvariaId =
          listaAvarias.length > 0 ? Math.max(...listaAvarias.map((item) => Number(item.id) || 0)) + 1 : 1;
        const novaAvaria = {
          id: nextAvariaId,
          ...buildAvariaFromChecklist(novo),
          criadoEm: new Date().toISOString(),
          atualizadoEm: new Date().toISOString()
        };
        localStorage.setItem(AVARIAS_STORAGE_KEY, JSON.stringify([novaAvaria, ...listaAvarias]));
      } catch {
        // Ignora erro ao gravar avaria local secundaria
      }
    }
    setSelecionadoId(novo.id);
    setMensagem(
      possuiAvaria
        ? 'Checklist salvo localmente e avaria enviada para Gestao de Avarias.'
        : 'Checklist de veiculo salvo localmente.'
    );
    limparFormulario();
    setSalvando(false);
  }

  async function excluirChecklist(item) {
    setMensagem('');
    setErro('');

    const confirmou = window.confirm(
      `Deseja excluir o checklist de ${item.nome || '-'} (${formatDateOnly(item.dataReferencia)} ${item.horario || ''})?`
    );

    if (!confirmou) {
      return;
    }

    if (hasSupabaseEnv && supabase) {
      const { error } = await supabase.from('checklists_veiculo').delete().eq('id', item.id);

      if (!error) {
        setMensagem('Checklist excluido com sucesso.');
        await onRegistrarHistorico({
          email: currentUserEmail,
          acao: 'exclusao_checklist_veiculo',
          detalhes: `Checklist ID ${item.id} excluido (${item.nome}, ${item.dataReferencia})`
        });
        await carregarChecklists();
        return;
      }
    }

    const lista = checklists.filter((registro) => registro.id !== item.id);
    setChecklists(lista);
    salvarLocal(lista);
    setMensagem('Checklist excluido localmente.');
  }

  const resumo = useMemo(() => {
    const total = checklists.length;
    const comAvaria = checklists.filter((item) => item.possuiAvaria).length;
    const totalFotos = checklists.reduce((acc, item) => acc + (item.fotosAvaria?.length || 0), 0);
    return {
      total,
      comAvaria,
      conformes: total - comAvaria,
      totalFotos
    };
  }, [checklists]);

  const checklistsFiltrados = useMemo(() => {
    return checklists.filter((item) => {
      if (filtroTurno !== 'TODOS' && item.turno !== filtroTurno) {
        return false;
      }
      if (filtroTurma !== 'TODAS' && item.turma !== filtroTurma) {
        return false;
      }
      if (filtroSituacao === 'COM_AVARIA' && !item.possuiAvaria) {
        return false;
      }
      if (filtroSituacao === 'CONFORME' && item.possuiAvaria) {
        return false;
      }
      return true;
    });
  }, [checklists, filtroTurno, filtroTurma, filtroSituacao]);

  const checklistSelecionado = useMemo(
    () => checklists.find((item) => item.id === selecionadoId) ?? null,
    [checklists, selecionadoId]
  );

  return (
    <section className="panel checklist-panel">
      <div className="relatorio-header">
        <div>
          <h2>Checklist de Veiculo</h2>
          <p>Inspecao diaria com registro de nome, data, horario, turno, turma e fotos de avarias encontradas.</p>
        </div>
        <div className="checklist-kpis">
          <article className="relatorio-kpi">
            <span>Total de checklists</span>
            <strong>{resumo.total}</strong>
          </article>
          <article className="relatorio-kpi">
            <span>Sem avarias</span>
            <strong>{resumo.conformes}</strong>
          </article>
          <article className="relatorio-kpi">
            <span>Com avarias</span>
            <strong>{resumo.comAvaria}</strong>
          </article>
          <article className="relatorio-kpi">
            <span>Fotos registradas</span>
            <strong>{resumo.totalFotos}</strong>
          </article>
        </div>
      </div>

      <div className="relatorio-form-card">
        <h3>{editingChecklistId != null ? 'Editar Checklist de Veiculo' : 'Novo Checklist de Veiculo'}</h3>
        <form className="form-grid relatorio-form" onSubmit={onSubmitChecklist}>
          <div className="checklist-ident-grid">
            <div>
              <label htmlFor="checklistNome">Nome do Responsavel *</label>
              <input
                id="checklistNome"
                name="nome"
                type="text"
                required
                placeholder="Nome completo"
                value={formData.nome}
                onChange={onInputChange}
              />
            </div>

            <div>
              <label htmlFor="checklistVeiculo">Veiculo / Placa / Tag</label>
              <input
                id="checklistVeiculo"
                name="veiculo"
                type="text"
                placeholder="Ex.: JP123"
                value={formData.veiculo}
                onChange={onInputChange}
              />
            </div>

            <div>
              <label htmlFor="checklistData">Data *</label>
              <input
                id="checklistData"
                name="dataReferencia"
                type="date"
                required
                value={formData.dataReferencia}
                onChange={onInputChange}
              />
            </div>

            <div>
              <label htmlFor="checklistHorario">Horario *</label>
              <input
                id="checklistHorario"
                name="horario"
                type="time"
                required
                value={formData.horario}
                onChange={onInputChange}
              />
            </div>

            <div>
              <label htmlFor="checklistTurno">Turno *</label>
              <select id="checklistTurno" name="turno" required value={formData.turno} onChange={onInputChange}>
                {turnoOptions.map((turno) => (
                  <option key={turno} value={turno}>
                    Turno {turno}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="checklistTurma">Turma *</label>
              <select id="checklistTurma" name="turma" required value={formData.turma} onChange={onInputChange}>
                {turmaOptions.map((turma) => (
                  <option key={turma} value={turma}>
                    Turma {turma}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="checklistKmInicio">Quilometragem Inicio (km)</label>
              <input
                id="checklistKmInicio"
                name="kmInicio"
                type="number"
                min="0"
                step="1"
                placeholder="Ex.: 45200"
                value={formData.kmInicio}
                onChange={onInputChange}
              />
            </div>

            <div>
              <label htmlFor="checklistKmFim">Quilometragem Fim (km)</label>
              <input
                id="checklistKmFim"
                name="kmFim"
                type="number"
                min="0"
                step="1"
                placeholder="Ex.: 45310"
                value={formData.kmFim}
                onChange={onInputChange}
              />
            </div>
          </div>

          <div className="checklist-section-header">
            <h4>Itens de Inspecao</h4>
            <button type="button" className="btn-secondary btn-small" onClick={marcarTodosConformes}>
              Marcar todos Conforme
            </button>
          </div>

          <div className="checklist-items-list">
            {itens.map((item) => (
              <div key={item.id} className={`checklist-item-row checklist-item-${item.status}`}>
                <div className="checklist-item-info">
                  <strong>{item.label}</strong>
                  <input
                    type="text"
                    placeholder="Observacao do item (opcional)"
                    value={item.observacao}
                    onChange={(event) => onItemObservacaoChange(item.id, event.target.value)}
                  />
                </div>
                <div className="checklist-item-options" role="group" aria-label={item.label}>
                  {['conforme', 'avaria', 'na'].map((status) => (
                    <button
                      key={status}
                      type="button"
                      className={`checklist-status-btn ${item.status === status ? `active status-btn-${status}` : ''}`}
                      onClick={() => onItemStatusChange(item.id, status)}
                    >
                      {ITEM_STATUS_LABELS[status]}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="checklist-fotos-box">
            <div className="checklist-section-header">
              <div>
                <h4>Fotos de Avaria Encontrada</h4>
                <p className="checklist-hint">
                  Adicione fotos de avarias ja encontradas no veiculo durante o checklist (comprimidas automaticamente).
                </p>
              </div>
              <label htmlFor="fotosAvariaInput" className="btn-primary checklist-upload-label">
                {processandoFotos ? 'Processando...' : '+ Adicionar Fotos'}
              </label>
              <input
                id="fotosAvariaInput"
                type="file"
                accept="image/*"
                multiple
                onChange={onAdicionarFotos}
                className="checklist-file-input"
                disabled={processandoFotos}
              />
            </div>

            {fotosAvaria.length === 0 ? (
              <div className="checklist-fotos-empty">
                Nenhuma foto de avaria adicionada. Clique em "+ Adicionar Fotos" para anexar imagens da camera ou galeria.
              </div>
            ) : (
              <div className="checklist-fotos-grid">
                {fotosAvaria.map((foto, index) => (
                  <article key={foto.id} className="checklist-foto-card">
                    <button
                      type="button"
                      className="checklist-foto-thumb-btn"
                      onClick={() => setFotoAmpliada(foto)}
                      title="Clique para ampliar"
                    >
                      <img src={foto.dataUrl} alt={foto.descricao || `Foto de avaria ${index + 1}`} />
                    </button>
                    <input
                      type="text"
                      placeholder="Descreva a avaria (ex.: para-choque riscado)"
                      value={foto.descricao}
                      onChange={(event) => onFotoDescricaoChange(foto.id, event.target.value)}
                    />
                    <div className="checklist-foto-footer">
                      <span>{foto.nomeArquivo}</span>
                      <button
                        type="button"
                        className="btn-danger btn-small"
                        onClick={() => removerFoto(foto.id)}
                      >
                        Remover
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          <label htmlFor="checklistObservacoes">Observacoes Gerais</label>
          <textarea
            id="checklistObservacoes"
            name="observacoes"
            rows={3}
            placeholder="Descreva detalhes adicionais sobre o estado do veiculo..."
            value={formData.observacoes}
            onChange={onInputChange}
          />

          <div className="form-actions">
            <button type="submit" className="btn-primary" disabled={salvando || processandoFotos}>
              {salvando
                ? editingChecklistId != null
                  ? 'Salvando alteracoes...'
                  : 'Salvando...'
                : editingChecklistId != null
                  ? 'Salvar alteracoes'
                  : 'Salvar Checklist'}
            </button>
            <button type="button" className="btn-secondary" onClick={limparFormulario} disabled={salvando}>
              {editingChecklistId != null ? 'Cancelar edicao' : 'Limpar'}
            </button>
          </div>
        </form>

        {mensagem && <p className="msg-ok">{mensagem}</p>}
        {erro && <p className="msg-err">{erro}</p>}
      </div>

      <div className="relatorio-filtros">
        <div className="checklist-filtros-group">
          <label htmlFor="filtroChecklistTurno">Turno</label>
          <select
            id="filtroChecklistTurno"
            value={filtroTurno}
            onChange={(event) => setFiltroTurno(event.target.value)}
          >
            <option value="TODOS">Todos</option>
            {turnoOptions.map((turno) => (
              <option key={turno} value={turno}>
                Turno {turno}
              </option>
            ))}
          </select>
        </div>

        <div className="checklist-filtros-group">
          <label htmlFor="filtroChecklistTurma">Turma</label>
          <select
            id="filtroChecklistTurma"
            value={filtroTurma}
            onChange={(event) => setFiltroTurma(event.target.value)}
          >
            <option value="TODAS">Todas</option>
            {turmaOptions.map((turma) => (
              <option key={turma} value={turma}>
                Turma {turma}
              </option>
            ))}
          </select>
        </div>

        <div className="checklist-filtros-group">
          <label htmlFor="filtroChecklistSituacao">Situacao</label>
          <select
            id="filtroChecklistSituacao"
            value={filtroSituacao}
            onChange={(event) => setFiltroSituacao(event.target.value)}
          >
            <option value="TODOS">Todos</option>
            <option value="COM_AVARIA">Com Avaria</option>
            <option value="CONFORME">Sem Avaria</option>
          </select>
        </div>

        <span>Exibindo {checklistsFiltrados.length} checklist(s)</span>
      </div>

      {loading ? (
        <p className="empty">Carregando checklists...</p>
      ) : checklistsFiltrados.length === 0 ? (
        <p className="empty">Nenhum checklist registrado para os filtros selecionados.</p>
      ) : (
        <div className="table-wrap relatorio-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Horario</th>
                <th>Nome</th>
                <th>Veiculo</th>
                <th>KM (Inicio / Fim)</th>
                <th>Turno / Turma</th>
                <th>Situacao</th>
                <th>Fotos</th>
                <th>Acoes</th>
              </tr>
            </thead>
            <tbody>
              {checklistsFiltrados.map((item) => (
                <tr key={item.id} className={item.id === selecionadoId ? 'selected-row' : ''}>
                  <td>{formatDateOnly(item.dataReferencia)}</td>
                  <td>{item.horario || '-'}</td>
                  <td>{item.nome}</td>
                  <td>{item.veiculo || '-'}</td>
                  <td>
                    {item.kmInicio !== '' && item.kmInicio != null ? item.kmInicio : '-'} /{' '}
                    {item.kmFim !== '' && item.kmFim != null ? item.kmFim : '-'}
                  </td>
                  <td>
                    Turno {item.turno} / Turma {item.turma}
                  </td>
                  <td>
                    <span className={`checklist-badge ${item.possuiAvaria ? 'badge-avaria' : 'badge-conforme'}`}>
                      {item.possuiAvaria ? 'Com Avaria' : 'Conforme'}
                    </span>
                  </td>
                  <td>{item.fotosAvaria?.length || 0}</td>
                  <td>
                    <div className="table-actions">
                      {canVer && (
                        <button
                          type="button"
                          className="btn-secondary btn-small"
                          onClick={() => setSelecionadoId(item.id)}
                        >
                          Ver
                        </button>
                      )}
                      {canEditar && (
                        <button
                          type="button"
                          className="btn-secondary btn-small"
                          onClick={() => iniciarEdicaoChecklist(item)}
                        >
                          Editar
                        </button>
                      )}
                      {canExcluir && (
                        <button
                          type="button"
                          className="btn-danger btn-small"
                          onClick={() => excluirChecklist(item)}
                        >
                          Excluir
                        </button>
                      )}
                      {!canVer && !canEditar && !canExcluir && <span>-</span>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {canVer && checklistSelecionado && (
        <div className="relatorio-detalhe-card">
          <div className="avarias-title-row">
            <h3>
              Detalhes do Checklist - {checklistSelecionado.nome} ({formatDateOnly(checklistSelecionado.dataReferencia)} as{' '}
              {checklistSelecionado.horario || '-'})
            </h3>
            {checklistSelecionado.possuiAvaria && (
              <Link to="/gestao-avarias" className="btn-secondary btn-small avarias-link-btn">
                Ver na Gestao de Avarias
              </Link>
            )}
          </div>
          <div className="checklist-detalhe-meta">
            <span>
              <strong>Veiculo:</strong> {checklistSelecionado.veiculo || '-'}
            </span>
            <span>
              <strong>Turno:</strong> {checklistSelecionado.turno}
            </span>
            <span>
              <strong>Turma:</strong> {checklistSelecionado.turma}
            </span>
            <span>
              <strong>KM Inicio:</strong>{' '}
              {checklistSelecionado.kmInicio !== '' && checklistSelecionado.kmInicio != null
                ? `${checklistSelecionado.kmInicio} km`
                : '-'}
            </span>
            <span>
              <strong>KM Fim:</strong>{' '}
              {checklistSelecionado.kmFim !== '' && checklistSelecionado.kmFim != null
                ? `${checklistSelecionado.kmFim} km`
                : '-'}
            </span>
            {checklistSelecionado.kmInicio !== '' &&
              checklistSelecionado.kmInicio != null &&
              checklistSelecionado.kmFim !== '' &&
              checklistSelecionado.kmFim != null && (
                <span>
                  <strong>KM Rodados:</strong>{' '}
                  {Number(checklistSelecionado.kmFim) - Number(checklistSelecionado.kmInicio)} km
                </span>
              )}
            <span>
              <strong>Registrado em:</strong>{' '}
              {checklistSelecionado.criadoEm ? formatDateTime(new Date(checklistSelecionado.criadoEm)) : '-'}
            </span>
          </div>

          {checklistSelecionado.itens?.length > 0 && (
            <div className="checklist-detalhe-itens">
              {checklistSelecionado.itens.map((it) => (
                <div key={it.id} className="checklist-detalhe-item">
                  <span>{it.label}</span>
                  <div className="checklist-detalhe-item-right">
                    {it.observacao && <small>{it.observacao}</small>}
                    <span className={`checklist-badge badge-${it.status}`}>
                      {ITEM_STATUS_LABELS[it.status] || it.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {checklistSelecionado.observacoes && (
            <p className="checklist-detalhe-obs">
              <strong>Observacoes gerais:</strong> {checklistSelecionado.observacoes}
            </p>
          )}

          <div className="checklist-detalhe-fotos">
            <h4>Fotos de Avaria ({checklistSelecionado.fotosAvaria?.length || 0})</h4>
            {!checklistSelecionado.fotosAvaria || checklistSelecionado.fotosAvaria.length === 0 ? (
              <p className="empty">Nenhuma foto de avaria anexada neste checklist.</p>
            ) : (
              <div className="checklist-fotos-grid">
                {checklistSelecionado.fotosAvaria.map((foto, idx) => (
                  <article key={foto.id || idx} className="checklist-foto-card">
                    <button
                      type="button"
                      className="checklist-foto-thumb-btn"
                      onClick={() => setFotoAmpliada(foto)}
                      title="Clique para ampliar"
                    >
                      <img src={foto.dataUrl} alt={foto.descricao || `Avaria ${idx + 1}`} />
                    </button>
                    <p className="checklist-foto-desc">{foto.descricao || 'Sem descricao informada'}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {fotoAmpliada && (
        <div className="checklist-modal-backdrop" onClick={() => setFotoAmpliada(null)} role="presentation">
          <div className="checklist-modal-content" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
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
