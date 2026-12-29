import { html, useEffect, useState, Icone, Opcoes, Passos, Vazio, Projeto, corDe } from './ui.js';
import { Grade } from './agenda.js';
import { hoje, abrirFolha } from '../app/nav.js';
import * as A from '../app/acoes.js';
import { mudar } from '../app/loja.js';
import { telaAcesa } from '../app/aparelho.js';
import { acharTarefa, abertas } from '../nucleo/estado.js';
import { decorrido, restante, pausaLonga } from '../nucleo/cronometro.js';
import { doDia } from '../nucleo/blocos.js';
import { blocoFeito, carga, semHorario } from '../nucleo/dia.js';
import { registrosCom, real } from '../nucleo/relatorio.js';
import { relogio, hm, duracao, minutoDe, somaDias, MIN } from '../nucleo/datas.js';

export function useSegundo(ligado = true) {
  const [, f] = useState(0); useEffect(() => { if (!ligado) return; const i = setInterval(() => f(n => n + 1), 500); return () => clearInterval(i); }, [ligado]);
  return Date.now();
}
export const MODOS = [['livre', 'Livre'], ['pomodoro', 'Pomodoro'], ['regressiva', 'Regressiva']];
export const visor = (a, agora) => (a.fase === 'fim' ? '00:00' : a.alvo ? relogio(Math.ceil(restante(a, agora) / 1000) * 1000) : relogio(decorrido(a, agora)));
export const estadoDe = a => (a.fase === 'fim' ? (a.acabou === 'foco' ? 'Tempo de foco cumprido' : 'A pausa acabou') : a.rodando == null ? 'Em espera' : a.fase === 'pausa' ? 'Pausa' : 'Em foco');

/** Barra fixa com o cronômetro, nas outras telas. */
export function BarraFoco({ e }) {
  const a = e.ativo, agora = useSegundo(), t = acharTarefa(e, a.tarefa);
  return html`<div class=${`barra-foco ${corDe(e, t.projeto)} f-${a.fase}`}><button class="barra-meio" onClick=${() => A.trocarAba('foco')} aria-label=${`Abrir foco: ${t.titulo}`}><b class="num">${visor(a, agora)}</b><span>${a.fase === 'foco' && a.rodando != null ? t.titulo : `${estadoDe(a)}: ${t.titulo}`}</span></button>
    ${a.fase !== 'fim' && html`<button class="so-icone" aria-label=${a.rodando == null ? 'Continuar' : 'Pausar'} onClick=${A.alternarPausa}><${Icone} n=${a.rodando == null ? 'play' : 'pausa'} /></button>`}<button class="so-icone" aria-label="Parar cronômetro" onClick=${A.parar}><${Icone} n="parar" /></button></div>`;
}

export function Foco({ e, agora, amplo }) {
  const a = e.ativo; const acesa = !!a && a.rodando != null && e.ajustes.telaAcesa;
  useEffect(() => { telaAcesa(acesa); return () => telaAcesa(false); }, [acesa]);
  return a ? html`<${Correndo} e=${e} a=${a} />` : html`<${Escolher} e=${e} agora=${agora} amplo=${amplo} />`;
}

function Correndo({ e, a }) {
  const agora = useSegundo(a.rodando != null || a.fase === 'fim'), t = acharTarefa(e, a.tarefa), h = hoje();
  const gasto = registrosCom(e, agora).reduce((n, r) => (r.tarefa === t.id && (!t.repetir || r.inicio >= +new Date(h + 'T00:00')) ? n + r.fim - r.inicio : n), 0) / MIN;
  const max = Math.max(gasto, t.est), extra = agora - a.fimEm;
  return html`<div class=${`tela foco ${corDe(e, t.projeto)} f-${a.fase}`}><p class="foco-estado" role="status">${estadoDe(a)}${a.modo === 'pomodoro' ? `, ${a.ciclo}º ciclo` : ''}</p>
    <p class="foco-hora num" role="timer" aria-live="off">${visor(a, agora)}</p>
    <h1>${t.titulo}</h1><p class="meta"><${Projeto} e=${e} id=${t.projeto} /></p>
    <div class="regua" role="img" aria-label=${`Estimado ${duracao(t.est)}, gasto ${duracao(gasto)}`}><i class="regua-plano" style=${{ width: (t.est / max) * 100 + '%' }}></i><i class="regua-real" style=${{ width: (gasto / max) * 100 + '%' }}></i></div>
    <p class="regua-t"><span>Gasto ${duracao(gasto)}</span><span>${gasto > t.est ? `${duracao(gasto - t.est)} além da estimativa` : `Estimado ${duracao(t.est)}`}</span></p>
    ${a.fase === 'fim' ? html`<div class="foco-botoes">${a.acabou === 'foco' ? html`${a.modo === 'pomodoro' && html`<button class="p" onClick=${A.fazerPausa}>Fazer pausa de ${pausaLonga(e, a.ciclo) ? e.ajustes.pausaLonga : e.ajustes.pausa} min</button>`}<button class=${a.modo === 'pomodoro' ? '' : 'p'} onClick=${A.voltarAoFoco}>Mais um período</button>
        ${extra >= 60000 && html`<button onClick=${A.somarExtra}>Não parei: somar mais ${duracao(extra / MIN)}</button>`}` : html`<button class="p" onClick=${A.voltarAoFoco}>Voltar ao foco</button>`}
        <button onClick=${() => A.concluir(t.id)}>Concluir tarefa</button><button class="leve" onClick=${A.parar}>Encerrar</button></div>`
      : html`<div class="foco-botoes"><button class="p" onClick=${A.alternarPausa}><${Icone} n=${a.rodando == null ? 'play' : 'pausa'} /> ${a.rodando == null ? 'Continuar' : 'Pausar'}</button>
        ${a.fase === 'pausa' ? html`<button onClick=${A.voltarAoFoco}>Pular a pausa</button>` : html`<button onClick=${() => A.concluir(t.id)}><${Icone} n="certo" /> Concluir</button>`}<button onClick=${A.parar}><${Icone} n="parar" /> Parar</button></div>`}
    ${t.subs.length > 0 && html`<ul class="foco-subs" aria-label="Passos">${t.subs.map(s => html`<li key=${s.id}><label class="check"><input type="checkbox" checked=${s.feita} onChange=${() => mudar(x => { const q = x.tarefas.find(y => y.id === t.id).subs.find(y => y.id === s.id); q.feita = !q.feita; })} /><span>${s.titulo}</span></label></li>`)}</ul>`}</div>`;
}

function Escolher({ e, agora, amplo }) {
  const h = hoje(), aj = e.ajustes, min = minutoDe(Date.now()), blocos = doDia(e, h).filter(b => !blocoFeito(e, b) && !acharTarefa(e, b.tarefa).excluida);
  const vez = blocos.find(b => min < b.inicio + b.dur) || blocos.at(-1), ids = [...new Set([vez?.tarefa, ...blocos.map(b => b.tarefa), ...semHorario(e, h).map(t => t.id), ...abertas(e).filter(t => t.prio === 1).map(t => t.id)].filter(Boolean))].slice(0, 8);
  const set = (k, v) => mudar(x => { x.ajustes[k] = v; }, { desfazer: false }), feito = real(e, h, somaDias(h, 1), Date.now());
  const P = (k, rotulo, o) => html`<div class="linha"><span>${rotulo}</span><${Passos} rotulo=${rotulo} valor=${aj[k]} mudar=${v => set(k, v)} mostrar=${v => v + ' min'} ...${o} /></div>`;
  // Diz por que esta é a primeira: é a vez dela, falta pouco ou ficou para trás.
  const quando = b => (min < b.inicio ? `começa em ${duracao(b.inicio - min)}` : min < b.inicio + b.dur ? 'é a vez dela no plano' : 'o horário já passou');
  const itens = ids.map(id => { const t = acharTarefa(e, id), b = blocos.find(x => x.tarefa === id); return { id, t, b: id === vez?.tarefa ? vez : b }; }), [um, ...outros] = itens;
  const hora = ({ t, b }) => (b ? `${hm(b.inicio)} – ${hm(b.inicio + b.dur)}` : `estimativa ${duracao(t.est)}`);
  const ajustes = html`<section class="cronometro"><h2>Cronômetro</h2><${Opcoes} nome="Modo" valor=${aj.modo} itens=${MODOS} cheio mudar=${v => set('modo', v)} />
    <div class="quadro">${aj.modo === 'livre' ? html`<p class="nota">Conta para cima, até você parar.</p>${P('lembretePausa', 'Lembrar de pausar após', { min: 0, passo: 10, max: 240, mostrar: v => (v ? v + ' min' : 'Não lembrar') })}` : aj.modo === 'pomodoro' ? html`${P('foco', 'Foco')}${P('pausa', 'Pausa', { passo: 1, min: 1, max: 60 })}${P('pausaLonga', 'Pausa longa', { max: 90 })}${P('ciclos', 'Ciclos até a pausa longa', { passo: 1, min: 2, max: 12, mostrar: v => v })}` : P('regressiva', 'Contar de', { max: 240 })}</div></section>`;
  const tela = html`<div class="tela foco-escolha coluna-texto"><header class="topo-tela"><h1>Foco</h1>${feito >= 1 && html`<p class="nota">${duracao(feito)} de trabalho registrado hoje</p>`}</header>
    ${um ? html`<button class=${`comecar vez ${corDe(e, um.t.projeto)}`} onClick=${() => A.focar(um.id)}><span><b>${um.t.titulo}</b><small>${hora(um)}${um.b ? `, ${quando(um.b)}` : ''}</small></span><span class="comecar-ja"><${Icone} n="play" /> Começar</span></button>`
      : html`<${Vazio} titulo="Escolha no que focar"><p>Planeje o dia para as tarefas aparecerem aqui, ou crie uma agora.</p><div class="linha-botoes"><button class="p" onClick=${() => abrirFolha('nova', { dia: h })}>Criar tarefa</button><button onClick=${() => A.trocarAba('tarefas')}>Ver tarefas</button></div><//>`}
    ${ajustes}
    ${outros.length > 0 && html`<h2>Ou comece por outra</h2><ul class="lista escolha">${outros.map(x => html`<li key=${x.id}><button class=${`comecar ${corDe(e, x.t.projeto)}`} onClick=${() => A.focar(x.id)}><${Icone} n="play" /><span><b>${x.t.titulo}</b><small>${hora(x)}</small></span></button></li>`)}</ul>`}</div>`;
  // No computador, a agenda de hoje ocupa o lado direito e ajuda a decidir.
  if (!amplo) return tela;
  return html`<div class="foco-duplo">${tela}<section class="agenda-area" aria-label="Agenda de hoje"><h2>Agenda de hoje</h2><${Grade} e=${e} dias=${[h]} agora=${agora} totais=${[duracao(carga(e, h).total), duracao(feito)]} /></section></div>`;
}
