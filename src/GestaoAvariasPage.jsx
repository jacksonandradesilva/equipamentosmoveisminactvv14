import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { hasSupabaseEnv, supabase } from './lib/supabaseClient';

export const AVARIAS_STORAGE_KEY = 'Gestao_Avarias_Veiculo_Data';
const CHECKLIST_STORAGE_KEY = 'Checklist_Veiculo_Data';
const STATUS_VEICULOS_STORAGE_KEY = 'Status_Veiculos_Data';

const VEICULO_STATUS_LABELS = {
  liberado: 'LIBERADO',
  parado: 'PARADO',
  preventiva: 'PREVENTIVA',
  falta_peca: 'FALTA DE PECA',
  aguardando_mao_obra: 'AGUARDANDO MAO DE OBRA'
};

const STATUS_AVARIA_OPTIONS = [
  { value: 'aberta', label: 'Aberta' },
  { value: 'em_analise', label: 'Em Analise' },
  { value: 'em_reparo', label: 'Em Reparo' },
  { value: 'resolvida', label: 'Resolvida' }
];

const PRIORIDADE_OPTIONS = [
  { value: 'baixa', label: 'Baixa' },
  { value: 'media', label: 'Media' },
  { value: 'alta', label: 'Alta' },
  { value: 'critica', label: 'Critica' }
];

const STATUS_LABELS = {
  aberta: 'Aberta',
  em_analise: 'Em Analise',
  em_reparo: 'Em Reparo',
  resolvida: 'Resolvida'
};

const PRIORIDADE_LABELS = {
  baixa: 'Baixa',
  media: 'Media',
  alta: 'Alta',
  critica: 'Critica'
};

function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createEmptyAvariaForm() {
  return {
    veiculo: '',
    titulo: '',
    descricao: '',
    status: 'aberta',
    prioridade: 'media',
    responsavelRegistro: '',
    responsavelTratativa: '',
    dataOcorrencia: getTodayIsoDate(),
    horarioOcorrencia: '',
    turno: 'A',
    turma: 'A',
    previsaoResolucao: '',
    dataResolucao: '',
    observacaoTratativa: ''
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
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function fromSupabaseAvariaRow(row) {
  return {
    id: row.id,
    checklistId: row.checklist_id ?? null,
    veiculo: row.veiculo ?? '',
    titulo: row.titulo ?? '',
    descricao: row.descricao ?? '',
    origem: row.origem ?? 'manual',
    status: row.status ?? 'aberta',
    prioridade: row.prioridade ?? 'media',
    responsavelRegistro: row.responsavel_registro ?? '',
    responsavelTratativa: row.responsavel_tratativa ?? '',
    dataOcorrencia: row.data_ocorrencia ?? '',
    horarioOcorrencia: row.horario_ocorrencia ?? '',
    turno: row.turno ?? '',
    turma: row.turma ?? '',
    previsaoResolucao: row.previsao_resolucao ?? '',
    dataResolucao: row.data_resolucao ?? '',
    observacaoTratativa: row.observacao_tratativa ?? '',
    fotos: Array.isArray(row.fotos) ? row.fotos : [],
    criadoEm: row.criado_em ?? '',
    atualizadoEm: row.atualizado_em ?? ''
  };
}

export function toSupabaseAvariaPayload(item) {
  return {
    checklist_id: item.checklistId ?? null,
    veiculo: item.veiculo,
    titulo: item.titulo,
    descricao: item.descricao || null,
    origem: item.origem || 'manual',
    status: item.status || 'aberta',
    prioridade: item.prioridade || 'media',
    responsavel_registro: item.responsavelRegistro || null,
    responsavel_tratativa: item.responsavelTratativa || null,
    data_ocorrencia: item.dataOcorrencia || null,
    horario_ocorrencia: item.horarioOcorrencia || null,
    turno: item.turno || null,
    turma: item.turma || null,
    previsao_resolucao: item.previsaoResolucao || null,
    data_resolucao: item.dataResolucao || null,
    observacao_tratativa: item.observacaoTratativa || null,
    fotos: Array.isArray(item.fotos) ? item.fotos : []
  };
}

export function buildAvariaFromChecklist(checklist) {
  const itensComAvaria = (checklist.itens || []).filter((item) => item.status === 'avaria');
  const titulo =
    itensComAvaria.length > 0
      ? `Checklist: ${itensComAvaria.map((item) => item.label.split('(')[0].trim()).slice(0, 2).join(', ')}${
          itensComAvaria.length > 2 ? ` (+${itensComAvaria.length - 2})` : ''
        }`
      : 'Avaria registrada no checklist de veiculo';

  const partesDescricao = [];
  if (itensComAvaria.length > 0) {
    partesDescricao.push(
      `Itens com avaria: ${itensComAvaria
        .map((item) => (item.observacao ? `${item.label} (${item.observacao})` : item.label))
        .join('; ')}`
    );
  }
  if (checklist.observacoes) {
    partesDescricao.push(`Observacoes do checklist: ${checklist.observacoes}`);
  }
  const fotosComDesc = (checklist.fotosAvaria || []).filter((foto) => foto.descricao);
  if (fotosComDesc.length > 0) {
    partesDescricao.push(`Fotos: ${fotosComDesc.map((foto) => foto.descricao).join('; ')}`);
  }

  return {
    checklistId: checklist.id ?? null,
    veiculo: checklist.veiculo || 'Veiculo nao identificado',
    titulo,
    descricao: partesDescricao.join('\n'),
    origem: 'checklist',
    status: 'aberta',
    prioridade: itensComAvaria.length >= 2 ? 'alta' : 'media',
    responsavelRegistro: checklist.nome || '',
    responsavelTratativa: '',
    dataOcorrencia: checklist.dataReferencia || getTodayIsoDate(),
    horarioOcorrencia: checklist.horario || '',
    turno: checklist.turno || 'A',
    turma: checklist.turma || 'A',
    previsaoResolucao: '',
    dataResolucao: '',
    observacaoTratativa: '',
    fotos: Array.isArray(checklist.fotosAvaria) ? checklist.fotosAvaria : []
  };
}

export default function GestaoAvariasPage({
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
  const canEditar = Boolean(isAdmin || statusActions?.editar);
  const canResolver = Boolean(isAdmin || statusActions?.resolver);
  const canExcluir = Boolean(isAdmin || statusActions?.excluir);
  const [avarias, setAvarias] = useState([]);
  const [statusVeiculos, setStatusVeiculos] = useState([]);
  const [filtroVeiculoStatus, setFiltroVeiculoStatus] = useState('');
  const [formData, setFormData] = useState(createEmptyAvariaForm);
  const [fotosForm, setFotosForm] = useState([]);
  const [editandoId, setEditandoId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);
  const [processandoFotos, setProcessandoFotos] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('TODOS');
  const [filtroPrioridade, setFiltroPrioridade] = useState('TODAS');
  const [filtroOrigem, setFiltroOrigem] = useState('TODAS');
  const [selecionadaId, setSelecionadaId] = useState(null);
  const [fotoAmpliada, setFotoAmpliada] = useState(null);

  useEffect(() => {
    void carregarAvarias();
    void carregarStatusVeiculos();
  }, []);

  function carregarStatusVeiculosLocais() {
    const raw = localStorage.getItem(STATUS_VEICULOS_STORAGE_KEY);
    if (!raw) {
      setStatusVeiculos([]);
      return;
    }

    try {
      const parsed = JSON.parse(raw);
      setStatusVeiculos(Array.isArray(parsed) ? parsed : []);
    } catch {
      setStatusVeiculos([]);
    }
  }

  async function carregarStatusVeiculos() {
    if (hasSupabaseEnv && supabase) {
      const { data, error } = await supabase
        .from('status_veiculos')
        .select('*')
        .order('id', { ascending: false });

      if (!error && Array.isArray(data)) {
        setStatusVeiculos(
          data.map((row) => ({
            id: row.id,
            veiculo: row.veiculo ?? '',
            status: row.status ?? 'liberado',
            motivo: row.motivo ?? '',
            qualPeca: row.qual_peca ?? '',
            dataInicio: row.data_inicio ?? '',
            dataFim: row.data_fim ?? ''
          }))
        );
        return;
      }
    }

    carregarStatusVeiculosLocais();
  }

  useEffect(() => {
    if (avarias.length === 0) {
      setSelecionadaId(null);
      return;
    }

    setSelecionadaId((atual) => (avarias.some((item) => item.id === atual) ? atual : avarias[0].id));
  }, [avarias]);

  function carregarLocais() {
    const raw = localStorage.getItem(AVARIAS_STORAGE_KEY);
    if (!raw) {
      setAvarias([]);
      return [];
    }

    try {
      const parsed = JSON.parse(raw);
      const lista = Array.isArray(parsed) ? parsed : [];
      setAvarias(lista);
      return lista;
    } catch {
      setAvarias([]);
      return [];
    }
  }

  function salvarLocal(lista) {
    localStorage.setItem(AVARIAS_STORAGE_KEY, JSON.stringify(lista));
  }

  async function carregarAvarias() {
    setLoading(true);
    setErro('');

    if (hasSupabaseEnv && supabase) {
      const { data, error } = await supabase
        .from('avarias_veiculos')
        .select('*')
        .order('id', { ascending: false });

      if (error) {
        setErro('Supabase indisponivel para gestao de avarias (verifique a tabela avarias_veiculos). Exibindo dados locais.');
        carregarLocais();
      } else {
        setAvarias((data ?? []).map(fromSupabaseAvariaRow));
      }

      setLoading(false);
      return;
    }

    carregarLocais();
    setLoading(false);
  }

  async function sincronizarChecklistsAnteriores() {
    setMensagem('');
    setErro('');
    setSincronizando(true);

    try {
      let checklistsComAvaria = [];

      if (hasSupabaseEnv && supabase) {
        const { data, error } = await supabase
          .from('checklists_veiculo')
          .select('*')
          .eq('possui_avaria', true)
          .order('id', { ascending: false });

        if (!error && Array.isArray(data)) {
          checklistsComAvaria = data.map((row) => ({
            id: row.id,
            nome: row.nome ?? '',
            veiculo: row.veiculo ?? '',
            dataReferencia: row.data_referencia ?? '',
            horario: row.horario ?? '',
            turno: row.turno ?? 'A',
            turma: row.turma ?? 'A',
            itens: Array.isArray(row.itens) ? row.itens : [],
            fotosAvaria: Array.isArray(row.fotos_avaria) ? row.fotos_avaria : [],
            observacoes: row.observacoes ?? '',
            possuiAvaria: Boolean(row.possui_avaria)
          }));
        }
      }

      if (checklistsComAvaria.length === 0) {
        const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            checklistsComAvaria = parsed.filter((item) => item.possuiAvaria);
          }
        }
      }

      const idsJaVinculados = new Set(
        avarias.filter((item) => item.checklistId != null).map((item) => Number(item.checklistId))
      );

      const pendentes = checklistsComAvaria.filter((chk) => !idsJaVinculados.has(Number(chk.id)));

      if (pendentes.length === 0) {
        setMensagem('Todas as avarias dos checklists ja estao sincronizadas.');
        setSincronizando(false);
        return;
      }

      const novosPayloads = pendentes.map(buildAvariaFromChecklist);

      if (hasSupabaseEnv && supabase) {
        const { error } = await supabase
          .from('avarias_veiculos')
          .insert(novosPayloads.map(toSupabaseAvariaPayload));

        if (!error) {
          setMensagem(`${novosPayloads.length} avaria(s) importada(s) dos checklists com sucesso.`);
          await onRegistrarHistorico({
            email: currentUserEmail,
            acao: 'sincronizacao_avarias_checklist',
            detalhes: `${novosPayloads.length} avaria(s) importada(s) de checklists`
          });
          await carregarAvarias();
          setSincronizando(false);
          return;
        }
      }

      let nextId = avarias.length > 0 ? Math.max(...avarias.map((item) => Number(item.id) || 0)) + 1 : 1;
      const novosLocais = novosPayloads.map((item) => ({
        id: nextId++,
        ...item,
        criadoEm: new Date().toISOString(),
        atualizadoEm: new Date().toISOString()
      }));
      const lista = [...novosLocais, ...avarias];
      setAvarias(lista);
      salvarLocal(lista);
      setMensagem(`${novosLocais.length} avaria(s) importada(s) localmente dos checklists.`);
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha ao sincronizar checklists.');
    } finally {
      setSincronizando(false);
    }
  }

  function onInputChange(event) {
    const { name, value } = event.target;
    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'status' && value === 'resolvida' && !prev.dataResolucao) {
        next.dataResolucao = getTodayIsoDate();
      }
      return next;
    });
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
          descricao: ''
        });
      }

      if (novas.length > 0) {
        setFotosForm((prev) => [...prev, ...novas]);
      } else {
        setErro('Nenhuma imagem valida selecionada.');
      }
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao processar imagem.');
    } finally {
      setProcessandoFotos(false);
    }
  }

  function onFotoDescricaoChange(fotoId, descricao) {
    setFotosForm((prev) => prev.map((foto) => (foto.id === fotoId ? { ...foto, descricao } : foto)));
  }

  function removerFoto(fotoId) {
    setFotosForm((prev) => prev.filter((foto) => foto.id !== fotoId));
  }

  function limparFormulario() {
    setFormData(createEmptyAvariaForm());
    setFotosForm([]);
    setEditandoId(null);
  }

  function editarAvaria(item) {
    setMensagem('');
    setErro('');
    setEditandoId(item.id);
    setSelecionadaId(item.id);
    setFormData({
      veiculo: item.veiculo || '',
      titulo: item.titulo || '',
      descricao: item.descricao || '',
      status: item.status || 'aberta',
      prioridade: item.prioridade || 'media',
      responsavelRegistro: item.responsavelRegistro || '',
      responsavelTratativa: item.responsavelTratativa || '',
      dataOcorrencia: item.dataOcorrencia || getTodayIsoDate(),
      horarioOcorrencia: item.horarioOcorrencia || '',
      turno: item.turno || 'A',
      turma: item.turma || 'A',
      previsaoResolucao: item.previsaoResolucao || '',
      dataResolucao: item.dataResolucao || '',
      observacaoTratativa: item.observacaoTratativa || ''
    });
    setFotosForm(Array.isArray(item.fotos) ? item.fotos : []);
  }

  async function onSubmitAvaria(event) {
    event.preventDefault();
    setMensagem('');
    setErro('');

    if (!formData.veiculo.trim() || !formData.titulo.trim()) {
      setErro('Informe o veiculo e o titulo da avaria.');
      return;
    }

    const existente = editandoId ? avarias.find((item) => item.id === editandoId) : null;

    const payload = {
      checklistId: existente?.checklistId ?? null,
      origem: existente?.origem ?? 'manual',
      veiculo: formData.veiculo.trim(),
      titulo: formData.titulo.trim(),
      descricao: formData.descricao.trim(),
      status: formData.status,
      prioridade: formData.prioridade,
      responsavelRegistro: formData.responsavelRegistro.trim(),
      responsavelTratativa: formData.responsavelTratativa.trim(),
      dataOcorrencia: formData.dataOcorrencia,
      horarioOcorrencia: formData.horarioOcorrencia,
      turno: formData.turno,
      turma: formData.turma,
      previsaoResolucao: formData.previsaoResolucao,
      dataResolucao: formData.status === 'resolvida' ? formData.dataResolucao || getTodayIsoDate() : formData.dataResolucao,
      observacaoTratativa: formData.observacaoTratativa.trim(),
      fotos: fotosForm
    };

    setSalvando(true);

    if (hasSupabaseEnv && supabase) {
      if (editandoId) {
        const { error } = await supabase
          .from('avarias_veiculos')
          .update({
            ...toSupabaseAvariaPayload(payload),
            atualizado_em: new Date().toISOString()
          })
          .eq('id', editandoId);

        if (!error) {
          setMensagem('Avaria atualizada com sucesso.');
          await onRegistrarHistorico({
            email: currentUserEmail,
            acao: 'atualizacao_avaria_veiculo',
            detalhes: `Avaria #${editandoId} (${payload.veiculo}) atualizada para status ${payload.status}`
          });
          limparFormulario();
          await carregarAvarias();
          setSalvando(false);
          return;
        }
        setErro(`Falha ao atualizar no Supabase (${error.message}). Salvando localmente...`);
      } else {
        const { error } = await supabase.from('avarias_veiculos').insert(toSupabaseAvariaPayload(payload));

        if (!error) {
          setMensagem('Avaria registrada com sucesso.');
          await onRegistrarHistorico({
            email: currentUserEmail,
            acao: 'cadastro_avaria_veiculo',
            detalhes: `Nova avaria em ${payload.veiculo}: ${payload.titulo}`
          });
          limparFormulario();
          await carregarAvarias();
          setSalvando(false);
          return;
        }
        setErro(`Falha ao salvar no Supabase (${error.message}). Salvando localmente...`);
      }
    }

    const agora = new Date().toISOString();
    if (editandoId) {
      const lista = avarias.map((item) =>
        item.id === editandoId ? { ...item, ...payload, atualizadoEm: agora } : item
      );
      setAvarias(lista);
      salvarLocal(lista);
      setMensagem('Avaria atualizada localmente.');
    } else {
      const nextId = avarias.length > 0 ? Math.max(...avarias.map((item) => Number(item.id) || 0)) + 1 : 1;
      const nova = { id: nextId, ...payload, criadoEm: agora, atualizadoEm: agora };
      const lista = [nova, ...avarias];
      setAvarias(lista);
      salvarLocal(lista);
      setSelecionadaId(nova.id);
      setMensagem('Avaria salva localmente.');
    }

    limparFormulario();
    setSalvando(false);
  }

  async function atualizarStatusRapido(item, novoStatus) {
    setMensagem('');
    setErro('');

    const dataResolucao = novoStatus === 'resolvida' ? item.dataResolucao || getTodayIsoDate() : item.dataResolucao;

    if (hasSupabaseEnv && supabase) {
      const { error } = await supabase
        .from('avarias_veiculos')
        .update({
          status: novoStatus,
          data_resolucao: dataResolucao || null,
          atualizado_em: new Date().toISOString()
        })
        .eq('id', item.id);

      if (!error) {
        setMensagem(`Status da avaria atualizado para "${STATUS_LABELS[novoStatus]}".`);
        await onRegistrarHistorico({
          email: currentUserEmail,
          acao: 'status_avaria_veiculo',
          detalhes: `Avaria #${item.id} (${item.veiculo}) alterada para ${novoStatus}`
        });
        await carregarAvarias();
        return;
      }
    }

    const lista = avarias.map((av) =>
      av.id === item.id ? { ...av, status: novoStatus, dataResolucao, atualizadoEm: new Date().toISOString() } : av
    );
    setAvarias(lista);
    salvarLocal(lista);
    setMensagem(`Status da avaria atualizado localmente para "${STATUS_LABELS[novoStatus]}".`);
  }

  async function excluirAvaria(item) {
    setMensagem('');
    setErro('');

    const confirmou = window.confirm(`Deseja excluir a avaria "${item.titulo}" do veiculo ${item.veiculo}?`);
    if (!confirmou) {
      return;
    }

    if (hasSupabaseEnv && supabase) {
      const { error } = await supabase.from('avarias_veiculos').delete().eq('id', item.id);
      if (!error) {
        setMensagem('Avaria excluida com sucesso.');
        await onRegistrarHistorico({
          email: currentUserEmail,
          acao: 'exclusao_avaria_veiculo',
          detalhes: `Avaria #${item.id} excluida (${item.veiculo})`
        });
        if (editandoId === item.id) {
          limparFormulario();
        }
        await carregarAvarias();
        return;
      }
    }

    const lista = avarias.filter((av) => av.id !== item.id);
    setAvarias(lista);
    salvarLocal(lista);
    if (editandoId === item.id) {
      limparFormulario();
    }
    setMensagem('Avaria excluida localmente.');
  }

  const resumo = useMemo(() => {
    const total = avarias.length;
    const abertas = avarias.filter((item) => item.status === 'aberta').length;
    const emAndamento = avarias.filter((item) => item.status === 'em_analise' || item.status === 'em_reparo').length;
    const resolvidas = avarias.filter((item) => item.status === 'resolvida').length;
    const criticas = avarias.filter(
      (item) => item.status !== 'resolvida' && (item.prioridade === 'alta' || item.prioridade === 'critica')
    ).length;

    return { total, abertas, emAndamento, resolvidas, criticas };
  }, [avarias]);

  const statusPorVeiculoMap = useMemo(() => {
    const mapa = new Map();
    statusVeiculos.forEach((item) => {
      const chave = (item.veiculo || '').trim().toLowerCase();
      if (chave && !mapa.has(chave)) {
        mapa.set(chave, item);
      }
    });
    return mapa;
  }, [statusVeiculos]);

  const avariasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return avarias.filter((item) => {
      if (filtroVeiculoStatus && (item.veiculo || '').trim().toLowerCase() !== filtroVeiculoStatus) {
        return false;
      }
      if (filtroStatus !== 'TODOS' && item.status !== filtroStatus) {
        return false;
      }
      if (filtroPrioridade !== 'TODAS' && item.prioridade !== filtroPrioridade) {
        return false;
      }
      if (filtroOrigem !== 'TODAS' && item.origem !== filtroOrigem) {
        return false;
      }
      if (termo) {
        const alvo = `${item.veiculo} ${item.titulo} ${item.responsavelRegistro} ${item.responsavelTratativa}`.toLowerCase();
        if (!alvo.includes(termo)) {
          return false;
        }
      }
      return true;
    });
  }, [avarias, busca, filtroStatus, filtroPrioridade, filtroOrigem, filtroVeiculoStatus]);

  const avariaSelecionada = useMemo(
    () => avarias.find((item) => item.id === selecionadaId) ?? null,
    [avarias, selecionadaId]
  );

  return (
    <section className="panel avarias-panel">
      <div className="relatorio-header">
        <div className="avarias-title-row">
          <div>
            <h2>Gestao de Avarias de Veiculos</h2>
            <p>
              Acompanhamento, priorizacao e tratativa das avarias registradas no{' '}
              <Link to="/checklist-veiculo">Checklist de Veiculo</Link> ou lancadas manualmente.
            </p>
          </div>
          <div className="avarias-top-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={sincronizarChecklistsAnteriores}
              disabled={sincronizando}
            >
              {sincronizando ? 'Sincronizando...' : 'Importar do Checklist'}
            </button>
            <Link to="/checklist-veiculo" className="btn-primary avarias-link-btn">
              Ir para Checklist
            </Link>
          </div>
        </div>

        <div className="avarias-kpis">
          <article className="relatorio-kpi">
            <span>Total de avarias</span>
            <strong>{resumo.total}</strong>
          </article>
          <article className="relatorio-kpi">
            <span>Abertas</span>
            <strong>{resumo.abertas}</strong>
          </article>
          <article className="relatorio-kpi">
            <span>Em analise / reparo</span>
            <strong>{resumo.emAndamento}</strong>
          </article>
          <article className="relatorio-kpi">
            <span>Resolvidas</span>
            <strong>{resumo.resolvidas}</strong>
          </article>
          <article className="relatorio-kpi">
            <span>Alta / Critica pendentes</span>
            <strong>{resumo.criticas}</strong>
          </article>
        </div>
      </div>

      <div className="relatorio-form-card">
        <div className="checklist-section-header">
          <div>
            <h3>Status Atual dos Veiculos (Conexao com Status Veiculos)</h3>
            <p className="checklist-hint">
              Clique em um veiculo para filtrar suas avarias abaixo ou atualize na pagina Status Veiculos.
            </p>
          </div>
          <div className="avarias-top-actions">
            {filtroVeiculoStatus && (
              <button
                type="button"
                className="btn-secondary btn-small"
                onClick={() => setFiltroVeiculoStatus('')}
              >
                Limpar filtro de veiculo
              </button>
            )}
            <Link to="/status-veiculos" className="btn-secondary btn-small avarias-link-btn">
              Abrir Status Veiculos
            </Link>
          </div>
        </div>

        {statusVeiculos.length === 0 ? (
          <p className="empty">
            Nenhum veiculo cadastrado em Status Veiculos ainda.
          </p>
        ) : (
          <div className="avarias-veiculos-status-grid">
            {statusVeiculos.map((sv) => {
              const chave = (sv.veiculo || '').trim().toLowerCase();
              const ativo = filtroVeiculoStatus === chave;
              const avariasAbertasVeiculo = avarias.filter(
                (av) => (av.veiculo || '').trim().toLowerCase() === chave && av.status !== 'resolvida'
              ).length;

              return (
                <button
                  key={sv.id}
                  type="button"
                  className={`avarias-veiculo-status-card ${ativo ? 'card-selecionado' : ''}`}
                  onClick={() => setFiltroVeiculoStatus(ativo ? '' : chave)}
                >
                  <div className="avarias-veiculo-card-top">
                    <strong>{sv.veiculo}</strong>
                    <span className={`checklist-badge sv-status-${sv.status}`}>
                      {VEICULO_STATUS_LABELS[sv.status] || sv.status}
                    </span>
                  </div>
                  <div className="avarias-veiculo-card-info">
                    {sv.status === 'parado' && sv.motivo && <small>Motivo: {sv.motivo}</small>}
                    {sv.status === 'falta_peca' && sv.qualPeca && <small>Peca: {sv.qualPeca}</small>}
                    {(sv.status === 'parado' || sv.status === 'preventiva') && (sv.dataInicio || sv.dataFim) && (
                      <small>
                        Periodo: {sv.dataInicio ? formatDateOnly(sv.dataInicio) : '-'} ate{' '}
                        {sv.dataFim ? formatDateOnly(sv.dataFim) : '-'}
                      </small>
                    )}
                    <small>Avarias pendentes: {avariasAbertasVeiculo}</small>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="relatorio-form-card">
        <h3>{editandoId ? `Tratar / Editar Avaria #${editandoId}` : 'Registrar Nova Avaria Manual'}</h3>
        <form className="form-grid relatorio-form" onSubmit={onSubmitAvaria}>
          <div className="checklist-ident-grid">
            <div>
              <label htmlFor="avariaVeiculo">Veiculo / Placa / Tag *</label>
              <input
                id="avariaVeiculo"
                name="veiculo"
                type="text"
                required
                placeholder="Ex.: Hilux 04 / ABC-1234"
                value={formData.veiculo}
                onChange={onInputChange}
              />
            </div>

            <div>
              <label htmlFor="avariaTitulo">Titulo da Avaria *</label>
              <input
                id="avariaTitulo"
                name="titulo"
                type="text"
                required
                placeholder="Ex.: Lanterna traseira quebrada"
                value={formData.titulo}
                onChange={onInputChange}
              />
            </div>

            <div>
              <label htmlFor="avariaStatus">Status</label>
              <select id="avariaStatus" name="status" value={formData.status} onChange={onInputChange}>
                {STATUS_AVARIA_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="avariaPrioridade">Prioridade</label>
              <select id="avariaPrioridade" name="prioridade" value={formData.prioridade} onChange={onInputChange}>
                {PRIORIDADE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="avariaRespRegistro">Responsavel pelo Registro</label>
              <input
                id="avariaRespRegistro"
                name="responsavelRegistro"
                type="text"
                placeholder="Quem identificou"
                value={formData.responsavelRegistro}
                onChange={onInputChange}
              />
            </div>

            <div>
              <label htmlFor="avariaRespTratativa">Responsavel pela Tratativa</label>
              <input
                id="avariaRespTratativa"
                name="responsavelTratativa"
                type="text"
                placeholder="Oficina / Mecanico / Lider"
                value={formData.responsavelTratativa}
                onChange={onInputChange}
              />
            </div>

            <div>
              <label htmlFor="avariaData">Data da Ocorrencia</label>
              <input
                id="avariaData"
                name="dataOcorrencia"
                type="date"
                value={formData.dataOcorrencia}
                onChange={onInputChange}
              />
            </div>

            <div>
              <label htmlFor="avariaPrevisao">Previsao de Resolucao</label>
              <input
                id="avariaPrevisao"
                name="previsaoResolucao"
                type="date"
                value={formData.previsaoResolucao}
                onChange={onInputChange}
              />
            </div>

            <div>
              <label htmlFor="avariaDataResolucao">Data de Resolucao</label>
              <input
                id="avariaDataResolucao"
                name="dataResolucao"
                type="date"
                value={formData.dataResolucao}
                onChange={onInputChange}
              />
            </div>

            <div>
              <label htmlFor="avariaTurno">Turno</label>
              <select id="avariaTurno" name="turno" value={formData.turno} onChange={onInputChange}>
                {turnoOptions.map((turno) => (
                  <option key={turno} value={turno}>
                    Turno {turno}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="avariaTurma">Turma</label>
              <select id="avariaTurma" name="turma" value={formData.turma} onChange={onInputChange}>
                {turmaOptions.map((turma) => (
                  <option key={turma} value={turma}>
                    Turma {turma}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label htmlFor="avariaDescricao">Descricao da Avaria</label>
          <textarea
            id="avariaDescricao"
            name="descricao"
            rows={2}
            placeholder="Detalhes da avaria encontrada..."
            value={formData.descricao}
            onChange={onInputChange}
          />

          <label htmlFor="avariaObsTratativa">Observacao da Tratativa / Reparo</label>
          <textarea
            id="avariaObsTratativa"
            name="observacaoTratativa"
            rows={2}
            placeholder="Acoes tomadas, pecas solicitadas ou conclusao do reparo..."
            value={formData.observacaoTratativa}
            onChange={onInputChange}
          />

          <div className="checklist-fotos-box">
            <div className="checklist-section-header">
              <div>
                <h4>Fotos da Avaria / Reparo</h4>
                <p className="checklist-hint">Fotos vindas do checklist aparecem aqui e voce pode anexar novas.</p>
              </div>
              <label htmlFor="avariaFotosInput" className="btn-primary checklist-upload-label">
                {processandoFotos ? 'Processando...' : '+ Adicionar Fotos'}
              </label>
              <input
                id="avariaFotosInput"
                type="file"
                accept="image/*"
                multiple
                onChange={onAdicionarFotos}
                className="checklist-file-input"
                disabled={processandoFotos}
              />
            </div>

            {fotosForm.length === 0 ? (
              <div className="checklist-fotos-empty">Nenhuma foto anexada a esta avaria.</div>
            ) : (
              <div className="checklist-fotos-grid">
                {fotosForm.map((foto, index) => (
                  <article key={foto.id || index} className="checklist-foto-card">
                    <button
                      type="button"
                      className="checklist-foto-thumb-btn"
                      onClick={() => setFotoAmpliada(foto)}
                    >
                      <img src={foto.dataUrl} alt={foto.descricao || `Foto ${index + 1}`} />
                    </button>
                    <input
                      type="text"
                      placeholder="Descricao da foto"
                      value={foto.descricao || ''}
                      onChange={(event) => onFotoDescricaoChange(foto.id, event.target.value)}
                    />
                    <div className="checklist-foto-footer">
                      <span>{foto.nomeArquivo || 'Imagem'}</span>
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
              {salvando ? 'Salvando...' : editandoId ? 'Salvar Tratativa' : 'Registrar Avaria'}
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
          <label htmlFor="buscaAvaria">Buscar</label>
          <input
            id="buscaAvaria"
            type="text"
            placeholder="Veiculo, titulo ou responsavel"
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
          />
        </div>

        <div className="checklist-filtros-group">
          <label htmlFor="filtroAvariaStatus">Status</label>
          <select id="filtroAvariaStatus" value={filtroStatus} onChange={(event) => setFiltroStatus(event.target.value)}>
            <option value="TODOS">Todos</option>
            {STATUS_AVARIA_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="checklist-filtros-group">
          <label htmlFor="filtroAvariaPrioridade">Prioridade</label>
          <select
            id="filtroAvariaPrioridade"
            value={filtroPrioridade}
            onChange={(event) => setFiltroPrioridade(event.target.value)}
          >
            <option value="TODAS">Todas</option>
            {PRIORIDADE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="checklist-filtros-group">
          <label htmlFor="filtroAvariaOrigem">Origem</label>
          <select id="filtroAvariaOrigem" value={filtroOrigem} onChange={(event) => setFiltroOrigem(event.target.value)}>
            <option value="TODAS">Todas</option>
            <option value="checklist">Checklist</option>
            <option value="manual">Manual</option>
          </select>
        </div>

        <span>Exibindo {avariasFiltradas.length} avaria(s)</span>
      </div>

      {loading ? (
        <p className="empty">Carregando avarias...</p>
      ) : avariasFiltradas.length === 0 ? (
        <p className="empty">Nenhuma avaria encontrada para os filtros selecionados.</p>
      ) : (
        <div className="table-wrap relatorio-table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Origem</th>
                <th>Veiculo</th>
                <th>Status Veiculo</th>
                <th>Avaria</th>
                <th>Data</th>
                <th>Prioridade</th>
                <th>Status Avaria</th>
                <th>Fotos</th>
                <th>Acoes</th>
              </tr>
            </thead>
            <tbody>
              {avariasFiltradas.map((item) => {
                const statusVeiculoAtual = statusPorVeiculoMap.get((item.veiculo || '').trim().toLowerCase());
                return (
                <tr key={item.id} className={item.id === selecionadaId ? 'selected-row' : ''}>
                  <td>#{item.id}</td>
                  <td>
                    <span className={`avaria-origem-badge origem-${item.origem}`}>
                      {item.origem === 'checklist'
                        ? `Checklist${item.checklistId ? ` #${item.checklistId}` : ''}`
                        : 'Manual'}
                    </span>
                  </td>
                  <td>{item.veiculo}</td>
                  <td>
                    {statusVeiculoAtual ? (
                      <span className={`checklist-badge sv-status-${statusVeiculoAtual.status}`}>
                        {VEICULO_STATUS_LABELS[statusVeiculoAtual.status] || statusVeiculoAtual.status}
                      </span>
                    ) : (
                      <span className="checklist-badge badge-na">Sem status</span>
                    )}
                  </td>
                  <td>{item.titulo}</td>
                  <td>{formatDateOnly(item.dataOcorrencia)}</td>
                  <td>
                    <span className={`checklist-badge prioridade-${item.prioridade}`}>
                      {PRIORIDADE_LABELS[item.prioridade] || item.prioridade}
                    </span>
                  </td>
                  <td>
                    <span className={`checklist-badge avaria-status-${item.status}`}>
                      {STATUS_LABELS[item.status] || item.status}
                    </span>
                  </td>
                  <td>{item.fotos?.length || 0}</td>
                  <td>
                    <div className="table-actions">
                      {canVer && (
                        <button
                          type="button"
                          className="btn-secondary btn-small"
                          onClick={() => setSelecionadaId(item.id)}
                        >
                          Ver
                        </button>
                      )}
                      {canEditar && (
                        <button
                          type="button"
                          className="btn-secondary btn-small"
                          onClick={() => editarAvaria(item)}
                        >
                          Tratar
                        </button>
                      )}
                      {canResolver && item.status !== 'resolvida' && (
                        <button
                          type="button"
                          className="btn-primary btn-small"
                          onClick={() => atualizarStatusRapido(item, 'resolvida')}
                        >
                          Resolver
                        </button>
                      )}
                      {canExcluir && (
                        <button type="button" className="btn-danger btn-small" onClick={() => excluirAvaria(item)}>
                          Excluir
                        </button>
                      )}
                      {!canVer && !canEditar && !canResolver && !canExcluir && <span>-</span>}
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {canVer && avariaSelecionada && (
        <div className="relatorio-detalhe-card">
          <div className="avarias-title-row">
            <h3>
              Avaria #{avariaSelecionada.id} - {avariaSelecionada.veiculo}
            </h3>
            {canEditar && (
              <button type="button" className="btn-secondary btn-small" onClick={() => editarAvaria(avariaSelecionada)}>
                Editar / Registrar Tratativa
              </button>
            )}
          </div>
          <div className="checklist-detalhe-meta">
            <span>
              <strong>Origem:</strong>{' '}
              {avariaSelecionada.origem === 'checklist'
                ? `Checklist de Veiculo${avariaSelecionada.checklistId ? ` (#${avariaSelecionada.checklistId})` : ''}`
                : 'Cadastro Manual'}
            </span>
            <span>
              <strong>Ocorrencia:</strong> {formatDateOnly(avariaSelecionada.dataOcorrencia)}{' '}
              {avariaSelecionada.horarioOcorrencia || ''}
            </span>
            <span>
              <strong>Turno / Turma:</strong> {avariaSelecionada.turno || '-'} / {avariaSelecionada.turma || '-'}
            </span>
            <span>
              <strong>Registrado por:</strong> {avariaSelecionada.responsavelRegistro || '-'}
            </span>
            <span>
              <strong>Responsavel tratativa:</strong> {avariaSelecionada.responsavelTratativa || '-'}
            </span>
            <span>
              <strong>Previsao:</strong> {formatDateOnly(avariaSelecionada.previsaoResolucao)}
            </span>
            <span>
              <strong>Resolvida em:</strong> {formatDateOnly(avariaSelecionada.dataResolucao)}
            </span>
            <span>
              <strong>Criado em:</strong>{' '}
              {avariaSelecionada.criadoEm ? formatDateTime(new Date(avariaSelecionada.criadoEm)) : '-'}
            </span>
          </div>

          <p className="checklist-detalhe-obs">
            <strong>Titulo:</strong> {avariaSelecionada.titulo}
          </p>
          {avariaSelecionada.descricao && (
            <p className="checklist-detalhe-obs avaria-prewrap">
              <strong>Descricao:</strong> {avariaSelecionada.descricao}
            </p>
          )}
          {avariaSelecionada.observacaoTratativa && (
            <p className="checklist-detalhe-obs avaria-prewrap">
              <strong>Observacao da tratativa:</strong> {avariaSelecionada.observacaoTratativa}
            </p>
          )}

          <div className="checklist-detalhe-fotos">
            <h4>Fotos da Avaria ({avariaSelecionada.fotos?.length || 0})</h4>
            {!avariaSelecionada.fotos || avariaSelecionada.fotos.length === 0 ? (
              <p className="empty">Nenhuma foto vinculada a esta avaria.</p>
            ) : (
              <div className="checklist-fotos-grid">
                {avariaSelecionada.fotos.map((foto, idx) => (
                  <article key={foto.id || idx} className="checklist-foto-card">
                    <button
                      type="button"
                      className="checklist-foto-thumb-btn"
                      onClick={() => setFotoAmpliada(foto)}
                    >
                      <img src={foto.dataUrl} alt={foto.descricao || `Foto ${idx + 1}`} />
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
