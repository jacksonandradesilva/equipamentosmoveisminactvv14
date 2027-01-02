import { useEffect, useMemo, useState } from 'react';
import { hasSupabaseEnv, supabase } from './lib/supabaseClient';

const STATUS_VEICULOS_STORAGE_KEY = 'Status_Veiculos_Data';
const CHECKLIST_STORAGE_KEY = 'Checklist_Veiculo_Data';
export const MAPA_AVARIAS_STORAGE_KEY = 'Mapa_Avarias_Historico_Veiculos';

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

function fromSupabaseMapaAvariaRow(row) {
  return {
    id: row.id,
    veiculo: row.veiculo ?? '',
    zona: row.zona ?? '',
    titulo: row.titulo ?? '',
    descricao: row.descricao ?? '',
    prioridade: row.prioridade ?? 'media',
    responsavelRegistro: row.responsavel_registro ?? '',
    fotos: Array.isArray(row.fotos) ? row.fotos : [],
    dataOcorrencia: row.data_ocorrencia ?? '',
    criadoEm: row.criado_em ?? '',
    atualizadoEm: row.atualizado_em ?? ''
  };
}

function toSupabaseMapaAvariaPayload(item) {
  return {
    veiculo: item.veiculo,
    zona: item.zona,
    titulo: item.titulo,
    descricao: item.descricao || null,
    prioridade: item.prioridade || 'media',
    responsavel_registro: item.responsavelRegistro || null,
    fotos: Array.isArray(item.fotos) ? item.fotos : [],
    data_ocorrencia: item.dataOcorrencia || null
  };
}

function chaveFotoChecklist(checklist, foto, indice) {
  const identificador = foto.id != null ? `id:${foto.id}` : `indice:${indice}`;
  return `${checklist.origem}:${checklist.id}:${identificador}`;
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
  formatDateOnly,
  isAdmin = false,
  statusActions = {}
}) {
  const canEditar = Boolean(isAdmin || statusActions?.editarMapaAvarias);
  const canExcluir = Boolean(isAdmin || statusActions?.excluirMapaAvarias);
  const [avarias, setAvarias] = useState([]);
  const [editandoId, setEditandoId] = useState(null);
  const [carregandoHistorico, setCarregandoHistorico] = useState(true);
  const [erroHistorico, setErroHistorico] = useState('');
  const [veiculosCadastrados, setVeiculosCadastrados] = useState([]);
  const [checklists, setChecklists] = useState([]);
  const [carregandoChecklists, setCarregandoChecklists] = useState(true);
  const [erroChecklists, setErroChecklists] = useState('');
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
    void carregarChecklists();
  }, []);

  async function carregarChecklists() {
    setCarregandoChecklists(true);
    setErroChecklists('');
    let locais = [];
    try {
      const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
          throw new Error('Formato invalido dos checklists locais.');
        }
        locais = parsed.map((item) => ({
          id: item.id,
          origem: 'local',
          veiculo: item.veiculo || '',
          dataReferencia: item.dataReferencia || '',
          fotos: Array.isArray(item.fotosAvaria) ? item.fotosAvaria : []
        }));
      }
    } catch (error) {
      setErroChecklists(`Nao foi possivel carregar os checklists locais: ${error.message}`);
    }

    if (hasSupabaseEnv && supabase) {
      try {
        const remotos = [];
        const tamanhoPagina = 100;
        let pagina;
        do {
          const { data, error } = await supabase
            .from('checklists_veiculo')
            .select('id, veiculo, data_referencia, fotos_avaria')
            .order('id', { ascending: false })
            .range(remotos.length, remotos.length + tamanhoPagina - 1);
          if (error) throw error;
          pagina = data ?? [];
          remotos.push(...pagina);
        } while (pagina.length === tamanhoPagina);
        setChecklists([
          ...remotos.map((item) => ({
            id: item.id,
            origem: 'supabase',
            veiculo: item.veiculo || '',
            dataReferencia: item.data_referencia || '',
            fotos: Array.isArray(item.fotos_avaria) ? item.fotos_avaria : []
          })),
          ...locais
        ]);
      } catch (error) {
        setChecklists(locais);
        setErroChecklists((anterior) =>
          [anterior, `Nao foi possivel carregar as fotos dos checklists no Supabase: ${error.message}`]
            .filter(Boolean)
            .join(' ')
        );
      }
    } else {
      setChecklists(locais);
    }
    setCarregandoChecklists(false);
  }

  async function carregarAvarias() {
    setCarregandoHistorico(true);
    setErroHistorico('');
    try {
      if (hasSupabaseEnv && supabase) {
        const registros = [];
        const tamanhoPagina = 100;
        let pagina;
        do {
          const { data, error } = await supabase
            .from('historico_avarias_mapa')
            .select('*')
            .order('id', { ascending: false })
            .range(registros.length, registros.length + tamanhoPagina - 1);
          if (error) throw error;
          pagina = data ?? [];
          registros.push(...pagina);
        } while (pagina.length === tamanhoPagina);
        setAvarias(registros.map(fromSupabaseMapaAvariaRow));
      } else {
        const raw = localStorage.getItem(MAPA_AVARIAS_STORAGE_KEY);
        const registros = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(registros)) throw new Error('Formato invalido do historico local.');
        setAvarias(registros);
      }
    } catch (error) {
      setErroHistorico(`Nao foi possivel carregar o historico do mapa: ${error.message}`);
    } finally {
      setCarregandoHistorico(false);
    }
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

  function selecionarFotoChecklist(checklist, foto, indice) {
    const origemChecklist = chaveFotoChecklist(checklist, foto, indice);
    setFotos((anteriores) => {
      if (anteriores.some((item) => item.origemChecklist === origemChecklist)) {
        return anteriores;
      }
      return [...anteriores, { ...foto, id: `checklist:${origemChecklist}`, origemChecklist }];
    });
  }

  function alterarVeiculo(valor) {
    if (valor.trim().toLowerCase() !== veiculoSelecionado.trim().toLowerCase()) {
      if (fotos.some((foto) => foto.origemChecklist)) {
        setMensagem('Fotos do checklist removidas da selecao porque o veiculo foi alterado.');
      }
      setFotos((anteriores) => anteriores.filter((foto) => !foto.origemChecklist));
    }
    setVeiculoSelecionado(valor);
  }

  function cancelarEdicao() {
    setEditandoId(null);
    setDescricao('');
    setFotos([]);
    setPrioridade('media');
    setResponsavel('');
  }

  function editarAvaria(item) {
    if (!canEditar || salvando) return;
    if ((descricao.trim() || fotos.length > 0) &&
      !window.confirm('Descartar as alteracoes atuais e editar esta avaria?')) return;

    const prefixo = `Local no veiculo: ${item.zona}`;
    const descricaoSalva = item.descricao || '';
    setEditandoId(item.id);
    setVeiculoSelecionado(item.veiculo);
    setZonaSelecionada(ZONAS_VEICULO.find((zona) => zona.label === item.zona) || zonaSelecionada);
    setDescricao(descricaoSalva.startsWith(prefixo) ? descricaoSalva.slice(prefixo.length).trim() : descricaoSalva);
    setPrioridade(item.prioridade || 'media');
    setResponsavel(item.responsavelRegistro || '');
    setFotos(Array.isArray(item.fotos) ? item.fotos.map((foto) => ({ ...foto })) : []);
    setMensagem('');
    setErro('');
  }

  async function excluirAvaria(item) {
    if (!canExcluir || salvando || carregandoHistorico || erroHistorico) return;
    if (!window.confirm(`Excluir a avaria "${item.titulo}" do veiculo ${item.veiculo}? As fotos do checklist voltarao a ficar disponiveis se nao estiverem em outra area.`)) return;

    setMensagem('');
    setErro('');
    setSalvando(true);
    try {
      if (hasSupabaseEnv && supabase) {
        const { data, error } = await supabase.from('historico_avarias_mapa').delete().eq('id', item.id).select('id');
        if (error) throw error;
        if (data?.length !== 1) throw new Error('Registro nao encontrado ou exclusao nao autorizada.');
        if (editandoId === item.id) cancelarEdicao();
        setMensagem('Avaria excluida do historico do mapa.');
        await carregarAvarias();
        try {
          await onRegistrarHistorico({
            email: currentUserEmail,
            acao: 'exclusao_mapa_avaria',
            detalhes: `Avaria visual #${item.id} excluida (${item.veiculo})`
          });
        } catch (error) {
          setErro(`A avaria foi excluida, mas falhou o registro da atividade: ${error.message}`);
        }
      } else {
        const lista = avarias.filter((avaria) => avaria.id !== item.id);
        localStorage.setItem(MAPA_AVARIAS_STORAGE_KEY, JSON.stringify(lista));
        setAvarias(lista);
        if (editandoId === item.id) cancelarEdicao();
        setMensagem('Avaria excluida do historico local do mapa.');
      }
    } catch (error) {
      setErro(`Falha ao excluir a avaria: ${error.message}`);
    } finally {
      setSalvando(false);
    }
  }

  async function onSubmitMapaAvaria(event) {
    event.preventDefault();
    setMensagem('');
    setErro('');

    if (carregandoHistorico || erroHistorico) {
      setErro('Carregue o historico do mapa antes de salvar.');
      return;
    }

    const existente = editandoId === null ? null : avarias.find((item) => item.id === editandoId);
    if (editandoId !== null && (!canEditar || !existente)) {
      setErro('Avaria nao encontrada ou edicao nao autorizada.');
      return;
    }

    if (!veiculoSelecionado.trim()) {
      setErro('Informe ou selecione o veiculo.');
      return;
    }

    if (!descricao.trim() && fotos.length === 0) {
      setErro('Adicione uma descricao ou pelo menos uma foto da avaria.');
      return;
    }

    const payload = {
      veiculo: veiculoSelecionado.trim(),
      zona: zonaSelecionada.label,
      titulo: `[${zonaSelecionada.label}] ${descricao.trim() || 'Avaria fotografada'}`,
      descricao: `Local no veiculo: ${zonaSelecionada.label}${descricao.trim() ? `\n${descricao.trim()}` : ''}`,
      prioridade,
      responsavelRegistro: responsavel.trim(),
      dataOcorrencia: existente ? existente.dataOcorrencia : getTodayIsoDate(),
      fotos
    };

    setSalvando(true);
    try {
      if (hasSupabaseEnv && supabase) {
        const tabela = supabase.from('historico_avarias_mapa');
        const { data, error } = existente
          ? await tabela.update({ ...toSupabaseMapaAvariaPayload(payload), atualizado_em: new Date().toISOString() })
              .eq('id', existente.id).select('id')
          : await tabela.insert(toSupabaseMapaAvariaPayload(payload));
        if (error) throw error;
        if (existente && data?.length !== 1) throw new Error('Registro nao encontrado ou edicao nao autorizada.');

        setMensagem(`Avaria ${existente ? 'atualizada' : 'registrada'} no historico visual de "${zonaSelecionada.label}".`);
        if (existente) cancelarEdicao();
        else {
          setDescricao('');
          setFotos([]);
        }
        await carregarAvarias();
        try {
          await onRegistrarHistorico({
            email: currentUserEmail,
            acao: existente ? 'atualizacao_mapa_avaria' : 'cadastro_mapa_avaria',
            detalhes: `Avaria visual em ${payload.veiculo} (${zonaSelecionada.label}), fotos: ${fotos.length}`
          });
        } catch (error) {
          setErro(`A avaria foi salva, mas falhou o registro da atividade: ${error.message}`);
        }
      } else {
        const agora = new Date().toISOString();
        const nextId = avarias.length > 0 ? Math.max(...avarias.map((item) => Number(item.id) || 0)) + 1 : 1;
        const lista = existente
          ? avarias.map((item) => item.id === existente.id ? { ...item, ...payload, atualizadoEm: agora } : item)
          : [{ id: nextId, ...payload, criadoEm: agora, atualizadoEm: agora }, ...avarias];
        localStorage.setItem(MAPA_AVARIAS_STORAGE_KEY, JSON.stringify(lista));
        setAvarias(lista);
        setMensagem(`Avaria ${existente ? 'atualizada' : 'registrada'} no historico local de "${zonaSelecionada.label}".`);
        if (existente) cancelarEdicao();
        else {
          setDescricao('');
          setFotos([]);
        }
      }
    } catch (error) {
      setErro(`Falha ao salvar a avaria: ${error.message}`);
    } finally {
      setSalvando(false);
    }
  }

  const avariasDoVeiculo = useMemo(() => {
    const filtro = veiculoSelecionado.trim().toLowerCase();
    if (!filtro) {
      return avarias;
    }
    return avarias.filter((item) => (item.veiculo || '').trim().toLowerCase() === filtro);
  }, [avarias, veiculoSelecionado]);

  const nomesVeiculos = useMemo(
    () => Array.from(new Set([...veiculosCadastrados, ...checklists.map((item) => item.veiculo.trim()).filter(Boolean)])),
    [veiculosCadastrados, checklists]
  );

  const fotosSalvas = useMemo(() => {
    const salvas = new Map();
    avarias.forEach((avaria) => {
      (Array.isArray(avaria.fotos) ? avaria.fotos : []).forEach((foto) => {
        if (foto?.origemChecklist) {
          if (!salvas.has(foto.origemChecklist)) salvas.set(foto.origemChecklist, new Set());
          salvas.get(foto.origemChecklist).add(foto.dataUrl);
        }
      });
    });
    return salvas;
  }, [avarias]);

  const fotosDisponiveis = useMemo(() => {
    const veiculo = veiculoSelecionado.trim().toLowerCase();
    if (!veiculo) return [];
    return checklists
      .filter((item) => !item.veiculo.trim() || item.veiculo.trim().toLowerCase() === veiculo)
      .flatMap((checklist) =>
        checklist.fotos.flatMap((foto, indice) => {
          if (!foto?.dataUrl) return [];
          const origemChecklist = chaveFotoChecklist(checklist, foto, indice);
          const chaveAnterior = `${checklist.origem}:${checklist.id}:${indice}`;
          if (fotosSalvas.has(origemChecklist) || fotosSalvas.get(chaveAnterior)?.has(foto.dataUrl)) return [];
          return [{ checklist, foto, indice, origemChecklist }];
        })
      );
  }, [checklists, veiculoSelecionado, fotosSalvas]);

  const contagemPorZona = useMemo(() => {
    const mapa = {};
    ZONAS_VEICULO.forEach((z) => {
      mapa[z.id] = 0;
    });

    avariasDoVeiculo.forEach((item) => {
      const texto = `${item.titulo} ${item.descricao}`.toLowerCase();
      ZONAS_VEICULO.forEach((z) => {
        if (item.zona ? item.zona === z.label : texto.includes(z.label.toLowerCase())) {
          mapa[z.id] += 1;
        }
      });
    });
    return mapa;
  }, [avariasDoVeiculo]);

  const avariasDaZonaSelecionada = useMemo(() => {
    const alvo = zonaSelecionada.label.toLowerCase();
    return avariasDoVeiculo.filter(
      (item) =>
        item.zona ? item.zona === zonaSelecionada.label : `${item.titulo} ${item.descricao}`.toLowerCase().includes(alvo)
    );
  }, [avariasDoVeiculo, zonaSelecionada]);

  return (
    <section className="panel mapa-avarias-panel">
      <div className="relatorio-header">
        <div className="avarias-title-row">
          <div>
            <h2>Mapa Visual de Avarias do Veiculo</h2>
            <p>
              Historico visual das avarias por veiculo. Clique em uma parte do diagrama para consultar ou registrar
              um ponto. Selecione fotos dos checklists, nomeie-as e salve-as na area escolhida.
            </p>
          </div>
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
              onChange={(event) => alterarVeiculo(event.target.value)}
              disabled={editandoId !== null || salvando}
            />
            <datalist id="mapaVeiculosList">
              {nomesVeiculos.map((v) => (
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
          <h3>{editandoId !== null ? 'Editar' : 'Registrar'} Avaria: {zonaSelecionada.label}</h3>
          {editandoId !== null && (
            <p className="checklist-hint">
              Altere a area no diagrama, os dados ou as fotos. O veiculo e a data original serao mantidos.
            </p>
          )}
          <div className="checklist-fotos-box">
            <h4>Fotos dos checklists</h4>
            <p className="checklist-hint">
              Selecione o veiculo e a area no mapa. Depois, escolha as fotos e informe seus nomes abaixo.
              Apos salvar, as fotos ficam apenas no historico da area. Fotos de checklists sem veiculo identificado
              aparecem para todos os veiculos ate serem salvas.
            </p>
            {erroChecklists && <p className="msg-err" role="alert">{erroChecklists}</p>}
            {erroHistorico && (
              <div role="alert">
                <p className="msg-err">{erroHistorico}</p>
                <button type="button" className="btn-secondary btn-small" onClick={() => void carregarAvarias()}>
                  Tentar carregar historico novamente
                </button>
              </div>
            )}
            {carregandoChecklists || carregandoHistorico ? (
              <p className="empty">Carregando fotos e historico...</p>
            ) : erroHistorico ? (
              <p className="empty">Carregue o historico para verificar quais fotos ja foram salvas.</p>
            ) : !veiculoSelecionado.trim() ? (
              <p className="empty">Informe um veiculo para consultar as fotos.</p>
            ) : fotosDisponiveis.length === 0 ? (
              <p className="empty">Nenhuma foto de checklist disponivel para este veiculo.</p>
            ) : (
              <div className="checklist-fotos-grid">
                {fotosDisponiveis.map(({ checklist, foto, indice, origemChecklist }) => {
                    const selecionada = fotos.some((item) => item.origemChecklist === origemChecklist);
                    return (
                      <article key={origemChecklist} className="checklist-foto-card">
                        <button type="button" className="checklist-foto-thumb-btn" onClick={() => setFotoAmpliada(foto)}>
                          <img src={foto.dataUrl} alt={foto.descricao || foto.nomeArquivo || 'Foto do checklist'} />
                        </button>
                        <p className="checklist-foto-desc">{foto.descricao || foto.nomeArquivo || 'Foto sem nome'}</p>
                        <small>
                          {checklist.veiculo || 'Veiculo nao identificado'} ·{' '}
                          {checklist.dataReferencia ? formatDateOnly(checklist.dataReferencia) : 'Data nao informada'}
                          {checklist.origem === 'local' ? ' · Local' : ''}
                        </small>
                        <button
                          type="button"
                          className="btn-secondary btn-small"
                          disabled={selecionada || salvando}
                          onClick={() => selecionarFotoChecklist(checklist, foto, indice)}
                        >
                          {selecionada ? 'Selecionada' : 'Selecionar foto'}
                        </button>
                      </article>
                    );
                  })}
              </div>
            )}
          </div>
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
                  disabled={processandoFotos || salvando}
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
                      <label htmlFor={`mapaFotoNome${index}`}>Nome da foto</label>
                      <input
                        id={`mapaFotoNome${index}`}
                        type="text"
                        placeholder="Nome da avaria na foto"
                        value={foto.descricao || ''}
                        onChange={(event) => {
                          const nome = event.target.value;
                          setFotos((anteriores) =>
                            anteriores.map((item) => (item.id === foto.id ? { ...item, descricao: nome } : item))
                          );
                        }}
                      />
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
              <button
                type="submit"
                className="btn-primary"
                disabled={salvando || processandoFotos || carregandoHistorico || Boolean(erroHistorico)}
              >
                {salvando ? 'Salvando...' : editandoId !== null ? 'Salvar Alteracoes' : 'Salvar Avaria no Ponto'}
              </button>
              {editandoId !== null && (
                <button type="button" className="btn-secondary" onClick={cancelarEdicao} disabled={salvando}>
                  Cancelar Edicao
                </button>
              )}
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
                      {av.fotos?.map((foto, index) => (
                        <button
                          key={foto.id || index}
                          type="button"
                          className="btn-secondary btn-small"
                          onClick={() => setFotoAmpliada(foto)}
                        >
                          {foto.descricao || `Ver foto ${index + 1}`}
                        </button>
                      ))}
                      {canEditar && (
                        <button
                          type="button"
                          className="btn-secondary btn-small mapa-editar-btn"
                          onClick={() => editarAvaria(av)}
                          disabled={salvando || carregandoHistorico || Boolean(erroHistorico)}
                        >
                          Editar
                        </button>
                      )}
                      {canExcluir && (
                        <button
                          type="button"
                          className="btn-danger btn-small mapa-excluir-btn"
                          onClick={() => void excluirAvaria(av)}
                          disabled={salvando || carregandoHistorico || Boolean(erroHistorico)}
                        >
                          Excluir
                        </button>
                      )}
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
