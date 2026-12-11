const days = (year, month, date) => {
  const value = new Date(year, month, date);
  return [value.getFullYear(), String(value.getMonth() + 1).padStart(2, '0'), String(value.getDate()).padStart(2, '0')].join('-');
};

const definitions = [
  ['Ações do plano concluídas no prazo', 'Ações no prazo ÷ ações previstas no mês × 100', '%', 'maior', 85, 10, 'Gestão de Projetos', 'u1'],
  ['Prazo de fechamento contábil', 'Dias úteis entre o fim do mês e o fechamento', 'dias', 'menor', 5, 20, 'Financeiro', 'u4'],
  ['Não conformidades abertas', 'Quantidade de NCs abertas no mês', 'qtde', 'menor', 3, 0, 'Qualidade', 'u5'],
  ['Produtividade no recebimento', 'Toneladas recebidas ÷ horas de operação da doca', 't/h', 'maior', 120, 5, 'Operações', 'u6'],
  ['Disponibilidade do ERP', 'Tempo de sistema no ar ÷ tempo total × 100', '%', 'maior', 99.5, 0.3, 'TI', 'u3'],
  ['Horas de treinamento por pessoa', 'Horas de treinamento no mês ÷ número de pessoas', 'h', 'maior', 4, 10, 'Pessoas', 'u2']
];

const results = [
  [86, 76, 74, 73, 90, 85, 95, 76, 80, 75],
  [4, 4, 6, 6, 7, 7, 4, 7, 7, 8],
  [5, 4, 3, 5, 4, 5, 2, 2, 4],
  [116.3, 124.5, 131.9, 125.5, 114.7, 114.2, 117.8, 121.3, 106.3, 133.1],
  [99.61, 99.39, 99.51, 99.94, 99.8, 99.56, 99.79, 99.49, 99.37, 99.52],
  [5.7, 3.5, 4.2, 3.1, 4.9, 2.2, 5.9, 5.4]
];

const checklist = {
  1: ['Conciliações bancárias', 'Provisões e apropriações', 'Depreciação e amortização',
    'Conciliação das contas patrimoniais', 'Apuração de impostos', 'Revisão e aprovação do balancete'],
  2: ['Levantar as NCs abertas no mês', 'Classificar por gravidade', 'Validar com os donos dos processos']
};

// Pessoas de outros departamentos vinculadas a alguns indicadores (1.16.0).
const vinculos = { 1: ['u2'], 4: ['u6'] };

export function demoGoals(users, today = new Date()) {
  const year = today.getFullYear();
  const current = today.getMonth();
  return definitions.map(([nome, descricao, unidade, polaridade, metaPadrao, tolerancia, area, responsavel], index) => {
    const etapas = (checklist[index] || []).map((step, i) => ({ id: 'e' + (i + 1), nome: step }));
    const valores = {};
    for (let month = 0; month < 12; month++) {
      const key = days(year, month, 1).slice(0, 7);
      const real = month < current ? results[index][month] : undefined;
      const value = { meta: metaPadrao };
      if (real !== undefined) {
        Object.assign(value, { real, lancadoEm: days(year, month + 1, (month + index) % 4 === 0 ? 15 : 6), por: responsavel });
        if (index === 1 && month === 9) value.obs = 'O banco trocou o layout do extrato. Revisar o processo de conciliação.';
      }
      if (etapas.length && month <= current) {
        const completed = month === current ? 2 : real === undefined ? 1 : etapas.length;
        value.etapas = Object.fromEntries(etapas.slice(0, completed).map((step, i) => [step.id, {
          feita: true, data: month === current ? days(year, month, today.getDate()) : days(year, month + 1, 3 + i),
          por: responsavel, obs: ''
        }]));
      }
      valores[key] = value;
    }
    // 1.16.0: indicadores de gestores foram criados por eles; os demais, pela administradora.
    const owner = users.find((user) => user.id === responsavel);
    const criadoPor = owner?.perfil === 'Gestor' ? responsavel : users.find((user) => user.perfil === 'Administrador')?.id;
    return { id: 'mt' + (index + 1), nome, descricao, unidade, polaridade, metaPadrao, tolerancia, area, responsavel,
      projetoId: '', ativo: true, valores, etapas, historico: [], ...(criadoPor ? { criadoPor } : {}),
      ...(vinculos[index] ? { vinculados: vinculos[index].filter((key) => users.some((user) => user.id === key)) } : {}) };
  }).filter((goal) => users.some((user) => user.id === goal.responsavel));
}
