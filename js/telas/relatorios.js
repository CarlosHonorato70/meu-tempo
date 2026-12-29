import { html, useState, Icone, Opcoes, Vazio } from './ui.js';
import { nav, ir, hoje } from '../app/nav.js';
import { baixar } from '../app/aparelho.js';
import { resumo, errosDeEstimativa } from '../nucleo/relatorio.js';
import { csvRegistros, csvResumo } from '../nucleo/csv.js';
import { feitasNoDia } from '../nucleo/dia.js';
import { somaDias, somaMeses, inicioMes, inicioSemana, duracao, comSinal, dataCurta, dataLonga, diaSemana, DIAS_CURTOS, MESES } from '../nucleo/datas.js';

const limites = (p, d) => (p === 'dia' ? [d, somaDias(d, 1)] : p === 'semana' ? [inicioSemana(d), somaDias(inicioSemana(d), 7)] : [inicioMes(d), somaMeses(d, 1)]);
const pct = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v * 100))}%`;

export function Relatorios({ e, agora }) {
  const h = hoje(), p = nav.periodo, [a, b] = limites(p, nav.dia), r = resumo(e, a, b, agora), dif = r.real - r.planejado, [por, setPor] = useState('projeto');
  const andar = n => ir({ dia: p === 'mes' ? somaMeses(nav.dia, n) : somaDias(nav.dia, n * (p === 'dia' ? 1 : 7)) });
  const nome = p === 'dia' ? dataLonga(a) : p === 'semana' ? `${dataCurta(a, h)} a ${dataCurta(somaDias(b, -1), h)}` : `${MESES[+a.slice(5, 7) - 1]} de ${a.slice(0, 4)}`;
  const feitas = r.dias.reduce((n, d) => n + feitasNoDia(e, d.dia).length, 0), erros = errosDeEstimativa(e, a, b, por), max = Math.max(1, ...r.projetos.flatMap(x => [x.real, x.planejado])), arq = `meu-tempo-${a}`;
  return html`<div class="tela relatorios"><header class="topo-tela"><h1>Relatórios</h1><${Opcoes} nome="Período" valor=${p} itens=${[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']]} mudar=${periodo => ir({ periodo })} />
      <div class="dias"><button class="so-icone" aria-label="Período anterior" onClick=${() => andar(-1)}><${Icone} n="esq" /></button><p class="periodo">${nome}</p><button class="so-icone" aria-label="Próximo período" onClick=${() => andar(1)}><${Icone} n="dir" /></button></div></header>
    ${!r.real && !r.planejado ? html`<${Vazio} titulo="Sem dados neste período"><p>Planeje blocos na tela Hoje e use o Foco. A comparação aparece aqui sozinha.</p><button onClick=${() => ir({ aba: 'hoje', dia: h })}>Ir para hoje</button><//>` : html`
    <section class="frase-resumo"><p>${r.planejado ? html`Você planejou <b>${duracao(r.planejado)}</b> e trabalhou <b>${duracao(r.real)}</b>${Math.round(dif) ? html`: <b>${duracao(dif)}</b> ${dif > 0 ? 'a mais' : 'a menos'}` : ', exatamente o previsto'}.` : html`Você trabalhou <b>${duracao(r.real)}</b> sem ter planejado.`} ${feitas ? `${feitas} ${feitas === 1 ? 'tarefa concluída' : 'tarefas concluídas'}.` : ''}</p></section>
    <div class="paineis">${p !== 'dia' && html`<section class="painel largura"><h2>Por dia</h2><${Dias} dias=${r.dias} mes=${p === 'mes'} h=${h} /></section>`}
      <section class="painel"><h2>Por projeto</h2><div class="leg-linha"><span class="leg lapis">Plano</span><span class="leg caneta">Real</span></div><ul class="barras">${r.projetos.map(x => html`<li key=${x.id} class=${'c' + x.cor} title=${`${x.nome}: planejado ${duracao(x.planejado)}, real ${duracao(x.real)}`}><div class="barras-t"><span class="proj c${x.cor}">${x.nome}</span><b>${duracao(x.real)}</b></div>${x.planejado > 0 && html`<i class="b-plano" style=${{ width: (x.planejado / max) * 100 + '%' }}></i>`}${x.real > 0 && html`<i class="b-real" style=${{ width: (x.real / max) * 100 + '%' }}></i>`}<small>planejado ${duracao(x.planejado)}, ${comSinal(x.real - x.planejado)}</small></li>`)}</ul></section>
      <section class="painel"><h2>Onde erro mais a estimativa</h2><${Opcoes} nome="Agrupar por" valor=${por} itens=${[['projeto', 'Projeto'], ['tamanho', 'Tamanho']]} mudar=${setPor} />
        ${erros.length ? html`<table><thead><tr><th>${por === 'projeto' ? 'Projeto' : 'Estimativa'}</th><th>Tarefas</th><th>Estimei</th><th>Gastei</th><th>Desvio</th></tr></thead><tbody>${erros.map(x => html`<tr key=${x.nome}><th scope="row">${x.nome}</th><td>${x.n}</td><td>${duracao(x.est)}</td><td>${duracao(x.real)}</td><td><b>${pct(x.desvio)}</b></td></tr>`)}</tbody></table><p class="nota">${conselho(erros[0])}</p>` : html`<p class="nota">Conclua tarefas que tenham tempo registrado para ver em quais a estimativa falha.</p>`}</section>
      <section class="painel largura"><h2>Por tarefa</h2><div class="rola-x"><table><thead><tr><th>Tarefa</th><th>Plano</th><th>Real</th><th>Diferença</th></tr></thead><tbody>${r.tarefas.map(t => html`<tr key=${t.id}><th scope="row">${t.titulo}</th><td>${duracao(t.planejado)}</td><td>${duracao(t.real)}</td><td>${comSinal(t.real - t.planejado)}</td></tr>`)}</tbody></table></div></section></div>`}
    <section class="exportar"><h2>Levar para a planilha</h2><p class="nota">Abre no Excel, no Numbers e no Google Planilhas.</p><div class="linha-botoes"><button onClick=${() => baixar(arq + '-resumo.csv', csvResumo(e, a, b, agora), 'text/csv')}>Baixar resumo</button><button onClick=${() => baixar(arq + '-registros.csv', csvRegistros(e, a, b), 'text/csv')}>Baixar registros</button></div></section></div>`;
}
const conselho = x => (Math.abs(x.desvio) < .1 ? `Em “${x.nome}” os erros se compensam, mas cada tarefa varia cerca de ${duracao(x.erroMedio)}.` : x.desvio > 0 ? `“${x.nome}” leva mais do que você imagina. Para 30 min de estimativa, reserve ${duracao(30 * (1 + x.desvio))}.` : `“${x.nome}” leva menos do que você imagina. Para 30 min de estimativa, ${duracao(30 * (1 + x.desvio))} costumam bastar.`);

function Dias({ dias, mes, h }) {
  const [sel, set] = useState(null), max = Math.max(60, ...dias.flatMap(d => [d.planejado, d.real])), passo = [60, 120, 180, 240, 360, 480, 720].find(x => max / x <= 4) || 720, teto = Math.ceil(max / passo) * passo, d = dias.find(x => x.dia === sel);
  const marcas = []; for (let v = 0; v <= teto; v += passo) marcas.push(v);
  return html`<div class="leg-linha"><span class="leg lapis">Plano</span><span class="leg caneta">Real</span><span class="nota" aria-live="polite">${d ? `${DIAS_CURTOS[diaSemana(d.dia)]} ${+d.dia.slice(8)}: plano ${duracao(d.planejado)}, real ${duracao(d.real)}` : 'Toque em um dia para ver os números'}</span></div>
    <div class=${'colunas-g' + (mes ? ' mes' : '')} onMouseLeave=${() => set(null)}><div class="eixo" aria-hidden="true">${marcas.map(v => html`<span key=${v} style=${{ bottom: (v / teto) * 100 + '%' }}><b>${v / 60}h</b></span>`)}</div>
    ${dias.map((x, i) => html`<button key=${x.dia} class=${'col-g' + (sel === x.dia ? ' sel' : '') + (x.dia === h ? ' hoje' : '')} onMouseEnter=${() => set(x.dia)} onFocus=${() => set(x.dia)} onClick=${() => set(x.dia)} aria-label=${`${dataLonga(x.dia)}: plano ${duracao(x.planejado)}, real ${duracao(x.real)}`}><span class="par"><i class="g-plano" style=${{ height: (x.planejado / teto) * 100 + '%' }}></i><i class="g-real" style=${{ height: (x.real / teto) * 100 + '%' }}></i></span><small>${mes ? (i % 5 === 0 ? i + 1 : '') : DIAS_CURTOS[diaSemana(x.dia)]}</small></button>`)}</div>
    <details><summary>Ver em tabela</summary><table><thead><tr><th>Dia</th><th>Plano</th><th>Real</th><th>Diferença</th></tr></thead><tbody>${dias.filter(x => x.planejado || x.real).map(x => html`<tr key=${x.dia}><th scope="row">${DIAS_CURTOS[diaSemana(x.dia)]}, ${dataCurta(x.dia, h)}</th><td>${duracao(x.planejado)}</td><td>${duracao(x.real)}</td><td>${comSinal(x.real - x.planejado)}</td></tr>`)}</tbody></table></details>`;
}
