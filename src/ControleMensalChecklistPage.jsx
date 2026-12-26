import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { hasSupabaseEnv, supabase } from './lib/supabaseClient';

const CHECKLIST_STORAGE_KEY = 'Checklist_Veiculo_Data';

function getCurrentMonthValue() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function getDaysInMonth(yearMonth) {
  const [yearStr, monthStr] = (yearMonth || '').split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) {
    return 30;
  }
  return new Date(year, month, 0).getDate();
}

function formatMonthLabel(yearMonth) {
  const [yearStr, monthStr] = (yearMonth || '').split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) {
    return yearMonth || '-';
  }
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(
    new Date(year, month - 1, 1)
  );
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
    fotosAvaria: Array.isArray(row.fotos_avaria) ? row.fotos_avaria : [],
    observacoes: row.observacoes ?? '',
    possuiAvaria: Boolean(row.possui_avaria),
    criadoEm: row.criado_em ?? ''
  };
}

function escapeCsvCell(value) {
  const text = String(value ?? '').replace(/"/g, '""');
  return `"${text}"`;
}

export default function ControleMensalChecklistPage({
  turnoOptions,
  turmaOptions,
  formatDateOnly
}) {
  const [checklists, setChecklists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [mesSelecionado, setMesSelecionado] = useState(getCurrentMonthValue);
  const [filtroVeiculo, setFiltroVeiculo] = useState('TODOS');
  const [filtroTurno, setFiltroTurno] = useState('TODOS');
  const [filtroTurma, setFiltroTurma] = useState('TODAS');
  const [diaSelecionado, setDiaSelecionado] = useState(null);

  useEffect(() => {
    void carregarChecklists();
  }, []);

  useEffect(() => {
    setDiaSelecionado(null);
  }, [mesSelecionado, filtroVeiculo, filtroTurno, filtroTurma]);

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

  async function carregarChecklists() {
    setLoading(true);
    setErro('');

    if (hasSupabaseEnv && supabase) {
      const { data, error } = await supabase
        .from('checklists_veiculo')
        .select('*')
        .order('data_referencia', { ascending: false })
        .order('id', { ascending: false });

      if (error) {
        setErro('Supabase indisponivel para controle mensal. Exibindo dados locais.');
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

  const veiculosDisponiveis = useMemo(() => {
    const set = new Set();
    checklists.forEach((item) => {
      const nome = (item.veiculo || '').trim();
      if (nome) {
        set.add(nome);
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [checklists]);

  const checklistsDoMes = useMemo(() => {
    return checklists.filter((item) => {
      if (!item.dataReferencia || !item.dataReferencia.startsWith(mesSelecionado)) {
        return false;
      }
      if (filtroVeiculo !== 'TODOS' && (item.veiculo || '').trim() !== filtroVeiculo) {
        return false;
      }
      if (filtroTurno !== 'TODOS' && item.turno !== filtroTurno) {
        return false;
      }
      if (filtroTurma !== 'TODAS' && item.turma !== filtroTurma) {
        return false;
      }
      return true;
    });
  }, [checklists, mesSelecionado, filtroVeiculo, filtroTurno, filtroTurma]);

  const resumoMensal = useMemo(() => {
    const total = checklistsDoMes.length;
    const comAvaria = checklistsDoMes.filter((item) => item.possuiAvaria).length;
    const conformes = total - comAvaria;
    const diasComRegistro = new Set(checklistsDoMes.map((item) => item.dataReferencia)).size;
    const totalDiasMes = getDaysInMonth(mesSelecionado);

    let kmRodadosTotal = 0;
    checklistsDoMes.forEach((item) => {
      if (
        item.kmInicio !== '' &&
        item.kmInicio != null &&
        item.kmFim !== '' &&
        item.kmFim != null
      ) {
        const diff = Number(item.kmFim) - Number(item.kmInicio);
        if (!Number.isNaN(diff) && diff >= 0) {
          kmRodadosTotal += diff;
        }
      }
    });

    return {
      total,
      comAvaria,
      conformes,
      taxaConformidade: total > 0 ? Math.round((conformes / total) * 100) : 0,
      diasComRegistro,
      totalDiasMes,
      kmRodadosTotal
    };
  }, [checklistsDoMes, mesSelecionado]);

  const resumoPorVeiculo = useMemo(() => {
    const mapa = new Map();

    checklistsDoMes.forEach((item) => {
      const chave = (item.veiculo || '').trim() || 'Veiculo nao identificado';
      const atual = mapa.get(chave) ?? {
        veiculo: chave,
        total: 0,
        conformes: 0,
        comAvaria: 0,
        kmMin: null,
        kmMax: null,
        kmRodados: 0,
        ultimaData: '',
        ultimoResponsavel: ''
      };

      atual.total += 1;
      if (item.possuiAvaria) {
        atual.comAvaria += 1;
      } else {
        atual.conformes += 1;
      }

      if (item.kmInicio !== '' && item.kmInicio != null) {
        const kmI = Number(item.kmInicio);
        if (!Number.isNaN(kmI)) {
          atual.kmMin = atual.kmMin === null ? kmI : Math.min(atual.kmMin, kmI);
        }
      }
      if (item.kmFim !== '' && item.kmFim != null) {
        const kmF = Number(item.kmFim);
        if (!Number.isNaN(kmF)) {
          atual.kmMax = atual.kmMax === null ? kmF : Math.max(atual.kmMax, kmF);
        }
      }
      if (
        item.kmInicio !== '' &&
        item.kmInicio != null &&
        item.kmFim !== '' &&
        item.kmFim != null
      ) {
        const diff = Number(item.kmFim) - Number(item.kmInicio);
        if (!Number.isNaN(diff) && diff >= 0) {
          atual.kmRodados += diff;
        }
      }

      if (!atual.ultimaData || item.dataReferencia > atual.ultimaData) {
        atual.ultimaData = item.dataReferencia;
        atual.ultimoResponsavel = item.nome;
      }

      mapa.set(chave, atual);
    });

    return Array.from(mapa.values()).sort((a, b) => b.total - a.total);
  }, [checklistsDoMes]);

  const calendarioMensal = useMemo(() => {
    const totalDias = getDaysInMonth(mesSelecionado);
    const porDia = new Map();

    checklistsDoMes.forEach((item) => {
      const lista = porDia.get(item.dataReferencia) ?? [];
      lista.push(item);
      porDia.set(item.dataReferencia, lista);
    });

    const dias = [];
    for (let dia = 1; dia <= totalDias; dia += 1) {
      const diaStr = String(dia).padStart(2, '0');
      const dataIso = `${mesSelecionado}-${diaStr}`;
      const registros = porDia.get(dataIso) ?? [];
      const comAvaria = registros.some((item) => item.possuiAvaria);
      const turnos = Array.from(new Set(registros.map((item) => item.turno))).sort();

      dias.push({
        dia,
        diaStr,
        dataIso,
        registros,
        comAvaria,
        turnos
      });
    }
    return dias;
  }, [checklistsDoMes, mesSelecionado]);

  const checklistsDiaSelecionado = useMemo(() => {
    if (!diaSelecionado) {
      return checklistsDoMes;
    }
    return checklistsDoMes.filter((item) => item.dataReferencia === diaSelecionado);
  }, [checklistsDoMes, diaSelecionado]);

  function exportarCsvMensal() {
    const cabecalho = [
      'Data',
      'Horario',
      'Nome',
      'Veiculo',
      'Turno',
      'Turma',
      'KM Inicio',
      'KM Fim',
      'KM Rodados',
      'Situacao',
      'Qtd Fotos',
      'Observacoes'
    ];

    const linhas = checklistsDoMes.map((item) => {
      const kmRodados =
        item.kmInicio !== '' &&
        item.kmInicio != null &&
        item.kmFim !== '' &&
        item.kmFim != null
          ? Number(item.kmFim) - Number(item.kmInicio)
          : '';

      return [
        formatDateOnly(item.dataReferencia),
        item.horario || '',
        item.nome || '',
        item.veiculo || '',
        item.turno || '',
        item.turma || '',
        item.kmInicio ?? '',
        item.kmFim ?? '',
        kmRodados,
        item.possuiAvaria ? 'Com Avaria' : 'Conforme',
        item.fotosAvaria?.length || 0,
        item.observacoes || ''
      ]
        .map(escapeCsvCell)
        .join(';');
    });

    const conteudo = '\uFEFF' + [cabecalho.map(escapeCsvCell).join(';'), ...linhas].join('\n');
    const blob = new Blob([conteudo], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `controle-mensal-checklist-${mesSelecionado}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <section className="panel mensal-panel">
      <div className="relatorio-header">
        <div className="avarias-title-row">
          <div>
            <h2>Controle Mensal - Checklist de Veiculo</h2>
            <p>
              Acompanhamento consolidado de {formatMonthLabel(mesSelecionado)} com dias preenchidos, KM rodados e
              avarias por veiculo.
            </p>
          </div>
          <div className="avarias-top-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={exportarCsvMensal}
              disabled={checklistsDoMes.length === 0}
            >
              Exportar CSV do Mes
            </button>
            <Link to="/checklist-veiculo" className="btn-primary avarias-link-btn">
              Novo Checklist
            </Link>
          </div>
        </div>

        <div className="avarias-kpis">
          <article className="relatorio-kpi">
            <span>Checklists no mes</span>
            <strong>{resumoMensal.total}</strong>
          </article>
          <article className="relatorio-kpi">
            <span>Dias com registro</span>
            <strong>
              {resumoMensal.diasComRegistro} / {resumoMensal.totalDiasMes}
            </strong>
          </article>
          <article className="relatorio-kpi">
            <span>KM rodados no mes</span>
            <strong>{resumoMensal.kmRodadosTotal.toLocaleString('pt-BR')} km</strong>
          </article>
          <article className="relatorio-kpi">
            <span>Conformes</span>
            <strong>
              {resumoMensal.conformes} ({resumoMensal.taxaConformidade}%)
            </strong>
          </article>
          <article className="relatorio-kpi">
            <span>Com avarias</span>
            <strong>{resumoMensal.comAvaria}</strong>
          </article>
        </div>
      </div>

      <div className="relatorio-filtros">
        <div className="checklist-filtros-group">
          <label htmlFor="mensalMes">Mes/Ano</label>
          <input
            id="mensalMes"
            type="month"
            value={mesSelecionado}
            onChange={(event) => setMesSelecionado(event.target.value)}
          />
        </div>

        <div className="checklist-filtros-group">
          <label htmlFor="mensalVeiculo">Veiculo</label>
          <select
            id="mensalVeiculo"
            value={filtroVeiculo}
            onChange={(event) => setFiltroVeiculo(event.target.value)}
          >
            <option value="TODOS">Todos</option>
            {veiculosDisponiveis.map((veiculo) => (
              <option key={veiculo} value={veiculo}>
                {veiculo}
              </option>
            ))}
          </select>
        </div>

        <div className="checklist-filtros-group">
          <label htmlFor="mensalTurno">Turno</label>
          <select
            id="mensalTurno"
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
          <label htmlFor="mensalTurma">Turma</label>
          <select
            id="mensalTurma"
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
      </div>

      {erro && <p className="msg-err">{erro}</p>}

      {loading ? (
        <p className="empty">Carregando controle mensal...</p>
      ) : (
        <>
          <div className="relatorio-form-card">
            <div className="checklist-section-header">
              <h3>Calendario Diario do Mes</h3>
              {diaSelecionado && (
                <button type="button" className="btn-secondary btn-small" onClick={() => setDiaSelecionado(null)}>
                  Mostrar todos os dias ({formatDateOnly(diaSelecionado)} selecionado)
                </button>
              )}
            </div>
            <div className="mensal-calendario-grid">
              {calendarioMensal.map((diaObj) => {
                const qtd = diaObj.registros.length;
                const statusClass =
                  qtd === 0 ? 'dia-vazio' : diaObj.comAvaria ? 'dia-avaria' : 'dia-conforme';
                const ativo = diaSelecionado === diaObj.dataIso;

                return (
                  <button
                    key={diaObj.dataIso}
                    type="button"
                    className={`mensal-dia-card ${statusClass} ${ativo ? 'dia-selecionado' : ''}`}
                    onClick={() => setDiaSelecionado(ativo ? null : diaObj.dataIso)}
                    title={`${formatDateOnly(diaObj.dataIso)}: ${qtd} checklist(s)`}
                  >
                    <span className="mensal-dia-num">Dia {diaObj.diaStr}</span>
                    <strong>{qtd > 0 ? `${qtd} reg.` : 'Sem reg.'}</strong>
                    <small>{diaObj.turnos.length > 0 ? `T: ${diaObj.turnos.join(',')}` : '-'}</small>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relatorio-form-card">
            <h3>Resumo Mensal por Veiculo</h3>
            {resumoPorVeiculo.length === 0 ? (
              <p className="empty">Nenhum checklist registrado neste mes.</p>
            ) : (
              <div className="table-wrap relatorio-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Veiculo</th>
                      <th>Checklists</th>
                      <th>Conformes</th>
                      <th>Com Avaria</th>
                      <th>KM Inicial / Final</th>
                      <th>KM Rodados</th>
                      <th>Ultima Inspecao</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumoPorVeiculo.map((item) => (
                      <tr key={item.veiculo}>
                        <td>{item.veiculo}</td>
                        <td>{item.total}</td>
                        <td>{item.conformes}</td>
                        <td>{item.comAvaria}</td>
                        <td>
                          {item.kmMin !== null ? item.kmMin : '-'} / {item.kmMax !== null ? item.kmMax : '-'}
                        </td>
                        <td>{item.kmRodados.toLocaleString('pt-BR')} km</td>
                        <td>
                          {formatDateOnly(item.ultimaData)} ({item.ultimoResponsavel || '-'})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="relatorio-form-card">
            <h3>
              Registros do Mes{' '}
              {diaSelecionado ? `- Dia ${formatDateOnly(diaSelecionado)}` : `(${checklistsDoMes.length})`}
            </h3>
            {checklistsDiaSelecionado.length === 0 ? (
              <p className="empty">Nenhum registro encontrado para o periodo selecionado.</p>
            ) : (
              <div className="table-wrap relatorio-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Horario</th>
                      <th>Nome</th>
                      <th>Veiculo</th>
                      <th>Turno / Turma</th>
                      <th>KM (Inicio / Fim)</th>
                      <th>KM Rodados</th>
                      <th>Situacao</th>
                    </tr>
                  </thead>
                  <tbody>
                    {checklistsDiaSelecionado.map((item) => {
                      const kmRodados =
                        item.kmInicio !== '' &&
                        item.kmInicio != null &&
                        item.kmFim !== '' &&
                        item.kmFim != null
                          ? Number(item.kmFim) - Number(item.kmInicio)
                          : null;

                      return (
                        <tr key={item.id}>
                          <td>{formatDateOnly(item.dataReferencia)}</td>
                          <td>{item.horario || '-'}</td>
                          <td>{item.nome}</td>
                          <td>{item.veiculo || '-'}</td>
                          <td>
                            Turno {item.turno} / Turma {item.turma}
                          </td>
                          <td>
                            {item.kmInicio !== '' && item.kmInicio != null ? item.kmInicio : '-'} /{' '}
                            {item.kmFim !== '' && item.kmFim != null ? item.kmFim : '-'}
                          </td>
                          <td>{kmRodados !== null ? `${kmRodados} km` : '-'}</td>
                          <td>
                            <span className={`checklist-badge ${item.possuiAvaria ? 'badge-avaria' : 'badge-conforme'}`}>
                              {item.possuiAvaria ? 'Com Avaria' : 'Conforme'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}

